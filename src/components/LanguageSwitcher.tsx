'use client';
import { LANGUAGES, Language } from '@/lib/translations';
import { useTranslation } from './LanguageContext';

interface Props {
  /** 'footer' = Facebook-style full-width row of text links (for login page)
   *  'inline' = compact row for use inside dashboard sidebar footer */
  variant?: 'footer' | 'inline';
}

export default function LanguageSwitcher({ variant = 'footer' }: Props) {
  const { language, setLanguage } = useTranslation();

  if (variant === 'footer') {
    return (
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.15rem 0',
        justifyContent: 'center',
        padding: '0.5rem 0',
      }}>
        {LANGUAGES.map((lang, i) => (
          <span key={lang.code} style={{ display: 'inline-flex', alignItems: 'center' }}>
            <button
              onClick={() => setLanguage(lang.code as Language)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.82rem',
                color: language === lang.code ? 'var(--primary)' : 'var(--foreground)',
                fontWeight: language === lang.code ? 700 : 400,
                opacity: language === lang.code ? 1 : 0.65,
                padding: '0.2rem 0.5rem',
                borderRadius: '4px',
                transition: 'all 0.15s ease',
                textDecoration: language === lang.code ? 'underline' : 'none',
                textUnderlineOffset: '2px',
                letterSpacing: '0.01em',
              }}
              onMouseEnter={e => {
                if (language !== lang.code) {
                  (e.currentTarget as HTMLButtonElement).style.opacity = '1';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--primary)';
                }
              }}
              onMouseLeave={e => {
                if (language !== lang.code) {
                  (e.currentTarget as HTMLButtonElement).style.opacity = '0.65';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--foreground)';
                }
              }}
            >
              {lang.label}
            </button>
            {i < LANGUAGES.length - 1 && (
              <span style={{ opacity: 0.25, fontSize: '0.75rem', pointerEvents: 'none' }}>·</span>
            )}
          </span>
        ))}
      </div>
    );
  }

  // inline (dashboard sidebar)
  return (
    <div style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: '0.1rem',
      justifyContent: 'center',
      padding: '0.4rem 0 0',
      borderTop: '1px solid var(--border)',
      marginTop: '0.5rem',
    }}>
      {LANGUAGES.map((lang, i) => (
        <span key={lang.code} style={{ display: 'inline-flex', alignItems: 'center' }}>
          <button
            title={lang.label}
            onClick={() => setLanguage(lang.code as Language)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.72rem',
              color: language === lang.code ? 'var(--primary)' : 'var(--foreground)',
              fontWeight: language === lang.code ? 700 : 400,
              opacity: language === lang.code ? 1 : 0.5,
              padding: '0.15rem 0.3rem',
              borderRadius: '4px',
              transition: 'all 0.15s ease',
              textDecoration: language === lang.code ? 'underline' : 'none',
              textUnderlineOffset: '2px',
            }}
            onMouseEnter={e => {
              if (language !== lang.code) {
                (e.currentTarget as HTMLButtonElement).style.opacity = '1';
                (e.currentTarget as HTMLButtonElement).style.color = 'var(--primary)';
              }
            }}
            onMouseLeave={e => {
              if (language !== lang.code) {
                (e.currentTarget as HTMLButtonElement).style.opacity = '0.5';
                (e.currentTarget as HTMLButtonElement).style.color = 'var(--foreground)';
              }
            }}
          >
            {lang.nativeLabel}
          </button>
          {i < LANGUAGES.length - 1 && (
            <span style={{ opacity: 0.2, fontSize: '0.65rem', pointerEvents: 'none' }}>·</span>
          )}
        </span>
      ))}
    </div>
  );
}
