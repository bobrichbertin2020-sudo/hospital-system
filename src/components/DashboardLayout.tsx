'use client';
import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import ThemeToggle from './ThemeToggle';
import { useTranslation } from './LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import { motion, useMotionValue, useTransform } from 'framer-motion';

export interface StoredUser {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  role: string;
  tin?: string;
  profilePicture?: string;
}

interface NavItem {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
  badge?: number;
  color?: string;
}

interface Props {
  requiredRole: string;
  title: string;
  navItems: NavItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Instagram-style sidebar motion:
 *  - Icons: fixed position, never move.
 *  - Text labels: always in the DOM.
 *    Collapsed → opacity:0 + translate3d(-12px,0,0)   (instant out)
 *    Expanded  → opacity:1 + translate3d(0,0,0)       (slides in after 80ms delay)
 *  - Sidebar width + main margin: CSS cubic-bezier(0.4,0,0.2,1) — same as Instagram/Material.
 */
export default function DashboardLayout({
  requiredRole, title, navItems, actions, children,
}: Props) {
  const router = useRouter();
  const { t, language } = useTranslation();
  const [user, setUser]         = useState<StoredUser | null>(null);
  const [loading, setLoading]   = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const roleLabels: Record<string, string> = useMemo(() => ({
    ADMIN:        t('roleAdmin'),
    DOCTOR:       t('roleDoctor'),
    RECEPTIONIST: t('roleReceptionist'),
    PHARMACIST:   t('rolePharmacist'),
    PATIENT:      t('rolePatient'),
    NURSE:        t('roleNurse'),
  }), [t]);

  useEffect(() => {
    const stored = localStorage.getItem('hms_user');
    if (!stored) { router.push('/'); return; }
    const u: StoredUser = JSON.parse(stored);
    if (u.role !== requiredRole) { router.push('/'); return; }
    setUser(u);
    setLoading(false);

    // Mark as online
    fetch('/api/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: u.id, isOnline: true }),
    }).catch(err => console.error("Presence update failed", err));

    const handleUnload = () => {
      const blob = new Blob([JSON.stringify({ userId: u.id, isOnline: false })], { type: 'application/json' });
      navigator.sendBeacon('/api/presence', blob);
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [requiredRole, router]);

  // Global Right-to-Left Swipe Gesture for Locking
  useEffect(() => {
    let startX = 0;
    const handleMouseDown = (e: MouseEvent) => {
      startX = e.clientX;
    };
    const handleMouseUp = (e: MouseEvent) => {
      const diff = startX - e.clientX; // Right to Left
      // Trigger if swipe is long enough (e.g. > 250px)
      if (diff > 250) {
        setIsLocked(true);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const logout   = async () => { 
    if (user) await fetch('/api/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, isOnline: false }) });
    localStorage.removeItem('hms_user'); 
    router.push('/'); 
  };
  const initials = useMemo(
    () => user ? `${user.firstName[0]}${user.lastName[0]}` : '??',
    [user],
  );

  /* ─── Loading ───────────────────────────────────────────────── */
  if (loading) return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', flexDirection: 'column', gap: '1rem',
    }}>
      <div style={{ fontSize: '2.5rem' }}>🏥</div>
      <p style={{ opacity: 0.6 }}>{t('loadingPortal')}</p>
    </div>
  );

  /* ─── Animation helpers ─────────────────────────────────────── */
  const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
  const SIDEBAR_W = isCollapsed ? 80 : 260;

  /**
   * textSlide — the key Instagram trick.
   * Text is ALWAYS rendered; we toggle opacity + translate3d via transition.
   * On collapse  → fast fade-out   (0.12 s, no delay)
   * On expand    → slide in after  (0.22 s, 0.08 s delay so width settles first)
   */
  const textSlide = (collapsed: boolean): React.CSSProperties => ({
    opacity:       collapsed ? 0 : 1,
    transform:     collapsed ? 'translate3d(-12px, 0, 0)' : 'translate3d(0, 0, 0)',
    transition:    collapsed
      ? `opacity 0.04s ${EASE}, transform 0.04s ${EASE}`
      : `opacity 0.07s ${EASE} 0.03s, transform 0.07s ${EASE} 0.03s`,
    whiteSpace:    'nowrap',
    overflow:      'hidden',
    pointerEvents: collapsed ? 'none' : 'auto',
    willChange:    'transform, opacity',
    flexShrink:    0,
  });

  /* ─── Layout ────────────────────────────────────────────────── */
  return (
    <div className={`dash-layout ${isCollapsed ? 'sidebar-collapsed' : ''}`}>

      {/* ══ SIDEBAR ═══════════════════════════════════════════════ */}
      <aside
        className="dash-sidebar"
        style={{
          width:      SIDEBAR_W,
          transition: `width 0.1s ${EASE}`,
        }}
        onMouseEnter={() => setIsCollapsed(false)}
        onMouseLeave={() => setIsCollapsed(true)}
      >

        {/* ── Logo header ───────────────────────────────────────── */}
        <div
          className="dash-sidebar-header"
          style={{
            padding:    '1rem',
            display:    'flex',
            alignItems: 'center',
            gap:        '0.75rem',
            minHeight:  72,
            overflow:   'hidden',
          }}
        >
          {/* Icon — always visible, never moves */}
          <img
            src="/moh-logo.svg"
            alt="MoH Logo"
            style={{ width: 36, height: 36, objectFit: 'contain', flexShrink: 0 }}
          />

          {/* Text — always in DOM, translate3d animated */}
          <div style={textSlide(isCollapsed)}>
            <div className="dash-logo">{t('systemTitle')}</div>
            <div className="dash-logo-sub">{t('ministryPortal')}</div>
          </div>
        </div>

        {/* ── Nav items ─────────────────────────────────────────── */}
        <nav className="dash-nav" style={{ padding: '0.5rem', flex: 1 }}>
          {navItems.map((item, i) => (
            <button
              key={i}
              className={`dash-nav-item${item.active ? ' active' : ''}`}
              onClick={item.onClick}
              title={isCollapsed ? item.label : ''}
              style={{
                display:        'flex',
                alignItems:     'center',
                gap:            '0.75rem',
                color:          item.color || 'inherit',
                padding:        '0.75rem 1rem',
                position:       'relative',
                width:          '100%',
                overflow:       'hidden',
              }}
            >
              {/* Icon — fixed, never moves */}
              <span style={{
                fontSize:       '1.25rem',
                minWidth:       24,
                display:        'flex',
                justifyContent: 'center',
                flexShrink:     0,
              }}>
                {item.icon}
              </span>

              {/* Label — always in DOM, translate3d slide */}
              <span style={textSlide(isCollapsed)}>
                {item.label}
              </span>

              {/* Badge pill — slides in with text */}
              {item.badge !== undefined && item.badge > 0 && (
                <span style={{
                  ...textSlide(isCollapsed),
                  marginLeft:     'auto',
                  display:        'inline-flex',
                  background:     'linear-gradient(135deg,#ff4d4f,#cf1322)',
                  color:          'white',
                  borderRadius:   '999px',
                  minWidth:       20,
                  height:         20,
                  padding:        '0 6px',
                  fontSize:       '0.68rem',
                  fontWeight:     800,
                  alignItems:     'center',
                  justifyContent: 'center',
                  boxShadow:      '0 0 0 3px rgba(255,77,79,0.3)',
                  animation:      'notif-pulse 1.8s ease-in-out infinite',
                }}>
                  {item.badge}
                </span>
              )}

              {/* Badge dot — shows only when collapsed */}
              {item.badge !== undefined && item.badge > 0 && (
                <div style={{
                  position:     'absolute',
                  top:          8,
                  right:        12,
                  width:        8,
                  height:       8,
                  borderRadius: '50%',
                  background:   '#ff4d4f',
                  border:       '2px solid var(--surface)',
                  opacity:      isCollapsed ? 1 : 0,
                  transition:   `opacity 0.05s ${EASE}`,
                  pointerEvents:'none',
                }} />
              )}
            </button>
          ))}
        </nav>
        

        {/* ── Footer ────────────────────────────────────────────── */}
        <div className="dash-sidebar-footer" style={{ padding: '0.5rem' }}>

          {/* Unified Parallel Footer with Slide-to-Logout */}
          {/* User Footer (Avatar always visible) */}
          <div 
            style={{
              margin:       '0.4rem',
              padding:      isCollapsed ? '0' : '0.35rem',
              background:   isCollapsed ? 'transparent' : 'var(--surface-hover)',
              borderRadius: '20px', 
              display:      'flex',
              alignItems:   'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              gap:          isCollapsed ? '0' : '0.4rem',
              minHeight:    isCollapsed ? 'auto' : 48,
              position:     'relative',
              userSelect:   'none',
              border:       isCollapsed ? 'none' : '1px solid var(--border)',
              transition:   'all 0.1s ease',
            }}
          >
            {/* Avatar (Always Visible) */}
            <div className="dash-avatar" style={{
              width: 38, height: 38, borderRadius: '50%', 
              background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
              display:    'flex', alignItems: 'center', justifyContent: 'center', 
              color:      'white', fontSize: '0.85rem', fontWeight: 700,
              flexShrink: 0,
              boxShadow:  isCollapsed ? '0 4px 12px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.1s ease'
            }}>
              {user?.profilePicture ? (
                <img src={user.profilePicture} alt="User" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              ) : initials}
            </div>

            {/* Info & Button (Hidden on collapse) */}
            {!isCollapsed && (
              <>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, marginLeft: '0.5rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--foreground)' }}>{user?.firstName}</div>
                  <div style={{ fontSize: '0.6rem', opacity: 0.5, color: 'var(--foreground)' }}>{roleLabels[requiredRole]}</div>
                </div>

                <button
                  onClick={logout}
                  title={t('logOut')}
                  style={{
                    width:          34,
                    height:         34,
                    borderRadius:   '50%',
                    background:     '#1e293b',
                    display:        'flex',
                    alignItems:     'center',
                    justifyContent: 'center',
                    cursor:         'pointer',
                    zIndex:         5,
                    boxShadow:      '0 4px 10px rgba(0,0,0,0.2)',
                    border:         'none',
                    flexShrink:     0,
                    transition:     'transform 0.2s ease'
                  }}
                  onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
                  onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div style={{ 
                    position: 'relative', 
                    fontWeight: 900, 
                    fontSize: '0.6rem', 
                    fontFamily: 'sans-serif',
                    color: 'white',
                    pointerEvents: 'none',
                  }}>
                    <span style={{ position: 'absolute', left: '-1px', top: '0.5px', color: '#ff4d4f', opacity: 0.8, zIndex: 1 }}>OUT</span>
                    <span style={{ position: 'absolute', left: '1px', top: '-0.5px', color: '#0ea5e9', opacity: 0.8, zIndex: 1 }}>OUT</span>
                    <span style={{ position: 'relative', zIndex: 2 }}>OUT</span>
                  </div>
                </button>
              </>
            )}
          </div>

          <div style={{ ...textSlide(isCollapsed), padding: '0.5rem 1rem 0' }}>
            <LanguageSwitcher variant="inline" />
          </div>
        </div>
      </aside>

      {/* ══ LOCK SCREEN OVERLAY ═════════════════════════════════════ */}
      {isLocked && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(255,255,255,0.7)',
          backdropFilter: 'blur(20px)',
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          animation: 'fade-in 0.4s ease',
        }}>
          <div style={{
            background: 'white',
            padding: '2.5rem',
            borderRadius: '32px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.1)',
            width: '90%',
            maxWidth: '400px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem'
          }}>
            <div style={{ fontSize: '3rem' }}>🏥</div>
            <h2 style={{ fontWeight: 800, color: '#1e293b' }}>{t('systemTitle')}</h2>
            <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>{t('signIn')}</p>
            
            <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.7 }}>TIN / Email</label>
              <input 
                type="text" 
                defaultValue={user?.email || user?.tin}
                readOnly
                style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: '12px', 
                  border: '1px solid #e2e8f0', 
                  background: '#f8fafc',
                  outline: 'none'
                }} 
              />
            </div>

            <button 
              onClick={() => setIsLocked(false)}
              style={{
                background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                color: 'white',
                padding: '1rem',
                borderRadius: '12px',
                border: 'none',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 10px 20px rgba(14, 165, 233, 0.2)'
              }}
            >
              Resume Session →
            </button>
            <button 
               onClick={() => { setIsLocked(false); logout(); }}
               style={{ background: 'none', border: 'none', color: '#ff4d4f', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem' }}
            >
               Switch Account / Sign Out
            </button>
          </div>
          <p style={{ marginTop: '2rem', fontSize: '0.8rem', opacity: 0.5, fontWeight: 600 }}>
             All tasks are running securely in the background.
          </p>
        </div>
      )}

      {/* ══ MAIN CONTENT ══════════════════════════════════════════ */}
      <main
        className="dash-main"
        style={{
          marginLeft: SIDEBAR_W,
          width:      `calc(100% - ${SIDEBAR_W}px)`,
          transition: `margin-left 0.1s ${EASE}, width 0.1s ${EASE}`,
        }}
      >
        <div className="dash-topbar">
          <h1 style={{
            fontSize:      '1.25rem',
            fontWeight:    900,
            letterSpacing: '-0.02em',
            color:         'var(--foreground)',
          }}>
            {title}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {actions && <div className="dash-topbar-actions">{actions}</div>}
            <span className="badge" style={{
              background: 'var(--surface-hover)',
              color:      'var(--foreground)',
              opacity:    0.7,
            }}>
              📅 {new Date().toLocaleDateString(
                language === 'en' ? 'en-RW'
                  : language === 'rw' ? 'rw-RW'
                  : language === 'fr' ? 'fr-FR'
                  : 'sw-KE',
                { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
              )}
            </span>
            <ThemeToggle />
          </div>
        </div>
        <div className="dash-content">{children}</div>
      </main>
    </div>
  );
}
