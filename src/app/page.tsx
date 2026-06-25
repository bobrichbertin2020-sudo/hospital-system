"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import styles from "./page.module.css";
import { RWANDA_LOCATION_DATA } from "@/lib/locationData";
import { useTranslation } from "@/components/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const ROLE_ROUTES: Record<string, string> = {
  ADMIN: "/admin/dashboard", DIRECTOR: "/director/dashboard", DOCTOR: "/doctor/dashboard",
  RECEPTIONIST: "/receptionist/dashboard", PHARMACIST: "/pharmacist/dashboard", PATIENT: "/patient/dashboard",
};

// Inline SVG social icons
function SocialIcon({ path, viewBox = "0 0 24 24" }: { path: string; viewBox?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox} fill="currentColor" width="18" height="18">
      <path d={path} />
    </svg>
  );
}

const SOCIALS = [
  { label: "Facebook", color: "#1877F2", url: "https://www.facebook.com/rwandahealth", path: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" },
  { label: "Instagram", color: "#E1306C", url: "https://www.instagram.com/rwandahealth/", path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" },
  { label: "Twitter / X", color: "#000000", url: "https://x.com/rwandahealth?s=11", path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
  { label: "YouTube", color: "#FF0000", url: "https://www.youtube.com/@rwandahealthofficial", path: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
];

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();

  const [loginType, setLoginType] = useState<"patient" | "staff">("staff");
  const [tin, setTin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [regError, setRegError] = useState("");
  const [showReg, setShowReg] = useState(false);
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showRecover, setShowRecover] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<1 | 2>(1);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryNewPassword, setRecoveryNewPassword] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoverySuccess, setRecoverySuccess] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isManualHospital, setIsManualHospital] = useState(false);
  const [regForm, setRegForm] = useState({ 
    firstName: "", lastName: "", email: "", password: "", role: "DOCTOR", specialization: "", 
    province: "", district: "", sector: "", cell: "", hospitalType: "PUBLIC", hospitalName: "", phone: "",
    isPrivatePharmacy: false, pharmacyName: ""
  });

  const selectedProvince = RWANDA_LOCATION_DATA.find(p => p.name === regForm.province);
  const districts = selectedProvince?.districts || [];
  const selectedDistrict = districts.find(d => d.name === regForm.district);
  const sectors = selectedDistrict?.sectors || [];
  const selectedSector = sectors.find(s => s.name === regForm.sector);
  const cells = selectedSector?.cells || [];
  const hospitals = selectedDistrict?.hospitals.filter(h => h.type === regForm.hospitalType) || [];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const body = loginType === "patient" ? { loginType: "patient", tin, password } : { loginType: "staff", email, password };
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { 
        setError(t(data.error as any) || data.error || t('loginError')); 
        setLoading(false); 
        return; 
      }
      localStorage.setItem("hms_user", JSON.stringify(data));
      router.push(ROLE_ROUTES[data.role] || "/");
    } catch { setError(t('networkError')); setLoading(false); }
  };

  const closeRegModal = () => {
    setShowReg(false);
    setRegStep(1);
    setConfirmPassword("");
    setRegError("");
    setIsManualHospital(false);
    setRegForm({ 
      firstName: "", lastName: "", email: "", password: "", role: "DOCTOR", specialization: "", 
      province: "", district: "", sector: "", cell: "", hospitalType: "PUBLIC", hospitalName: "", phone: "",
      isPrivatePharmacy: false, pharmacyName: ""
    });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regForm.password !== confirmPassword) {
      setRegError("Passwords do not match");
      return;
    }
    setLoading(true); setRegError("");
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(regForm) });
      const data = await res.json();
      if (!res.ok) { setRegError(data.error || t('networkError')); setLoading(false); return; }
      setError(`✅ ${t('regSuccess')}`);
      closeRegModal();
    } catch { setRegError(t('networkError')); }
    setLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryLoading(true); setRecoveryError(""); setRecoverySuccess("");
    try {
      const res = await fetch("/api/auth/forgot-password", { 
        method: "POST", headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify({ identifier: recoveryIdentifier }) 
      });
      const data = await res.json();
      if (!res.ok) { setRecoveryError(t(data.error as any) || data.error); setRecoveryLoading(false); return; }
      setRecoverySuccess(t('verificationSent'));
      setRecoveryStep(2);
    } catch { setRecoveryError(t('networkError')); }
    setRecoveryLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryLoading(true); setRecoveryError("");
    try {
      const res = await fetch("/api/auth/reset-password", { 
        method: "POST", headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify({ identifier: recoveryIdentifier, code: recoveryCode, newPassword: recoveryNewPassword }) 
      });
      const data = await res.json();
      if (!res.ok) { setRecoveryError(t(data.error as any) || data.error); setRecoveryLoading(false); return; }
      setRecoverySuccess(t('resetSuccess'));
      setTimeout(() => setShowRecover(false), 2000);
    } catch { setRecoveryError(t('networkError')); }
    setRecoveryLoading(false);
  };

  return (
    <main className={styles.main} data-theme="light">
      {/* ── Left visual panel ── */}
      <div className={styles.leftPanel}>
        {/* Top-left Brand Logo */}
        <div className={styles.brandLogo}>
          <Image src="/moh-logo.svg" alt="Coat of Arms" width={42} height={42} priority />
          <span>{t('brandName')}</span>
        </div>

        <div className={styles.blob1} />
        <div className={styles.blob2} />

        {/* Rwanda map — transparent watermark */}
        <div className={styles.mapWrap}>
          <Image
            src="/rwanda-map.svg"
            alt="Rwanda Map"
            width={520}
            height={480}
            className={styles.mapImg}
            priority
          />
        </div>

        {/* Branding */}
        <div className={styles.leftContent}>
          <div className={styles.leftBadge}>🏥 Ministry of Health</div>
          <h2 className={styles.leftTitle}>
            {t('ubuzima')}<br />
            <span>{t('ubuzimaSub')}</span>
          </h2>
          <p className={styles.leftSub}>
            {t('systemDesc')}
          </p>
          <div className={styles.leftStats}>
            {[["5", t('regions')], ["30", t('districts')], ["24/7", t('support')]].map(([v, l]) => (
              <div key={l} className={styles.statPill}>
                <span className={styles.statVal}>{v}</span>
                <span className={styles.statLbl}>{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right login panel ── */}
      <div className={styles.rightPanel}>
        {/* Top nav links */}
        <div className={styles.topNav} style={{ alignItems: 'center' }}>
          <a href="/help" className={styles.navLink}>{t('help')}</a>
          <a href="https://www.moh.gov.rw/about/overview#:~:text=The%20Ministry%20of%20Health%20has,curative%20and%20rehabilitative%20health%20services.&text=The%20Health%20Sector%20Strategic%20Plan,universal%20health%20coverage%20by%202030." target="_blank" rel="noopener noreferrer" className={styles.navLink}>{t('about')}</a>
        </div>

        <div className={styles.loginCard}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.logoMark}>🏥</div>
            <h1 className={styles.title}>{t('systemTitle')}</h1>
            <p className={styles.subtitle}>{t('signIn')}</p>
          </div>

          {/* Toggle */}
          <div className={styles.toggleContainer}>
            {(["staff", "patient"] as const).map(tp => (
              <div
                key={tp}
                className={`${styles.toggleBtn} ${loginType === tp ? styles.active : ""}`}
                onClick={() => { setLoginType(tp); setError(""); }}
              >
                {tp === "staff" ? t('staffTab') : t('patientTab')}
              </div>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="animate-fade-in">
            {error && <div className={`alert ${error.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1rem" }}>{error}</div>}

            {loginType === "patient" ? (
              <>
                <div className={styles.formGroup}>
                  <label className={styles.label}>{t('tinLabel')}</label>
                  <input type="text" className="input-base" value={tin} onChange={e => setTin(e.target.value)} required />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>{t('passwordLabel')}</label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type={showPassword ? "text" : "password"} 
                      className="input-base" 
                      value={password} 
                      onChange={e => setPassword(e.target.value)} 
                      required 
                      style={{ paddingRight: '40px' }}
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)}
                      style={{ 
                        position: 'absolute', 
                        right: '12px', 
                        top: '50%', 
                        transform: 'translateY(-50%)', 
                        background: 'none', 
                        border: 'none', 
                        cursor: 'pointer', 
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: 0.6,
                        color: 'inherit'
                      }}
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"></path></svg>
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.formGroup}>
                  <label className={styles.label}>{t('emailLabel')}</label>
                  <input type="text" className="input-base" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>{t('passwordLabel')}</label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type={showPassword ? "text" : "password"} 
                      className="input-base" 
                      value={password} 
                      onChange={e => setPassword(e.target.value)} 
                      required 
                      style={{ paddingRight: '40px' }}
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)}
                      style={{ 
                        position: 'absolute', 
                        right: '12px', 
                        top: '50%', 
                        transform: 'translateY(-50%)', 
                        background: 'none', 
                        border: 'none', 
                        cursor: 'pointer', 
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: 0.6,
                        color: 'inherit'
                      }}
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"></path></svg>
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button type="submit" className={`btn btn-primary ${styles.submitBtn}`} disabled={loading}>
              {loading ? t('authenticating') : t('signInBtn')}
            </button>
          </form>

          <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
            <button 
              type="button" 
              onClick={() => { setShowRecover(true); setRecoveryStep(1); setRecoveryError(""); setRecoverySuccess(""); }} 
              style={{ fontSize: '0.85rem', color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', opacity: 0.8, fontWeight: 600 }}
            >
              {t('forgotPassword')}
            </button>
          </div>

          {loginType === "staff" && (
            <>
              <div style={{ textAlign: "center", marginTop: "1rem" }}>
                <p style={{ fontSize: "0.85rem", opacity: 0.6 }}>
                  {t('newStaff')} <button className="btn btn-link" style={{ padding: 0, fontSize: "inherit", color: "var(--primary)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }} onClick={() => setShowReg(true)}>{t('joinMOH')}</button>
                </p>
              </div>
            </>
          )}

          {/* Help / Contact */}
          <div className={styles.helpBar}>
            <span>{t('helpLine')}</span>
            <a href="tel:114" className={styles.helpNum}>114</a>
            <span style={{ opacity: 0.4 }}>·</span>
            <a href="tel:912" className={styles.helpNum}>912</a>
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footerArea}>
          {/* Social icons */}
          <div className={styles.socialRow}>
            {SOCIALS.map(s => (
              <a key={s.label} href={s.url} target={s.url !== "#" ? "_blank" : "_self"} rel="noopener noreferrer" className={styles.socialBtn} title={s.label} style={{ "--sc": s.color } as React.CSSProperties}>
                <SocialIcon path={s.path} />
              </a>
            ))}
          </div>

          {/* ── Facebook-style language switcher ── */}
          <LanguageSwitcher variant="footer" />

          <p className={styles.footerText}>{t('copyright')} © {new Date().getFullYear()}</p>
        </div>
      </div>

      {showReg && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && closeRegModal()}>
          <div className="modal" style={{ maxWidth: "600px" }}>
            <h2 className="modal-title">{t('staffRegistration')}</h2>

            {regError && (
              <div className="alert alert-error" style={{ marginBottom: "1.5rem" }}>
                {regError}
              </div>
            )}
            
            <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem' }}>
              <div style={{ flex: 1, height: '4px', borderRadius: '2px', background: regStep >= 1 ? 'var(--primary)' : 'rgba(0,0,0,0.1)' }} />
              <div style={{ flex: 1, height: '4px', borderRadius: '2px', background: regStep >= 2 ? 'var(--primary)' : 'rgba(0,0,0,0.1)' }} />
            </div>

            <form onSubmit={handleRegister}>
              {regStep === 1 ? (
                <div className="animate-fade-in">
                  <div style={{ background: "rgba(14, 165, 233, 0.1)", border: "1px solid var(--primary)", borderRadius: "12px", padding: "1rem", marginBottom: "1.5rem" }}>
                    <p style={{ fontSize: "0.9rem", fontWeight: "700", color: "var(--primary)", textAlign: "center" }}>Step 1: Professional Identity</p>
                  </div>
                  <div className="form-grid">
                    <div className="form-group"><label className="form-label">{t('firstName')}</label><input className="input-base" value={regForm.firstName} onChange={e => setRegForm({ ...regForm, firstName: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">{t('lastName')}</label><input className="input-base" value={regForm.lastName} onChange={e => setRegForm({ ...regForm, lastName: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">{t('phoneLabel')}</label><input type="tel" className="input-base" value={regForm.phone} onChange={e => setRegForm({ ...regForm, phone: e.target.value })} required /></div>
                    <div className="form-group"><label className="form-label">{t('role')}</label>
                      <select className="select-base" value={regForm.role} onChange={e => setRegForm({ ...regForm, role: e.target.value })}>
                        <option value="DIRECTOR">Hospital Director</option>
                        <option value="DOCTOR">Doctor</option>
                        <option value="NURSE">Nurse</option>
                        <option value="RECEPTIONIST">Receptionist</option>
                        <option value="PHARMACIST">Pharmacist</option>
                      </select>
                    </div>
                    {regForm.role === "DOCTOR" && (
                      <div className="form-group" style={{ gridColumn: 'span 2' }}><label className="form-label">Specialization / Career</label>
                        <select className="select-base" value={regForm.specialization} onChange={e => setRegForm({ ...regForm, specialization: e.target.value })} required>
                          <option value="">Select Specialization</option>
                          <option value="Physician">Physician</option>
                          <option value="Nurse">Nurse</option>
                          <option value="Surgeon">Surgeon</option>
                          <option value="Pharmacist">Pharmacist</option>
                          <option value="Laboratory Technician / Medical Lab Scientist">Laboratory Technician / Medical Lab Scientist</option>
                          <option value="Radiologist">Radiologist</option>
                          <option value="Physiotherapist">Physiotherapist</option>
                          <option value="Dentist">Dentist</option>
                          <option value="Anesthesiologist">Anesthesiologist</option>
                          <option value="Midwife">Midwife</option>
                          <option value="Clinical Officer">Clinical Officer</option>
                          <option value="Nutritionist / Dietitian">Nutritionist / Dietitian</option>
                          <option value="Psychologist / Psychiatrist">Psychologist / Psychiatrist</option>
                          <option value="Paramedic">Paramedic</option>
                          <option value="Occupational Therapist">Occupational Therapist</option>
                          <option value="Cardiologist">Cardiologist</option>
                          <option value="Pediatrician">Pediatrician</option>
                          <option value="Dermatologist">Dermatologist</option>
                          <option value="Orthopedic Doctor">Orthopedic Doctor</option>
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="form-actions" style={{ marginTop: "2rem" }}>
                    <button type="button" className="btn btn-secondary" onClick={closeRegModal}>{t('cancelBtn')}</button>
                    <button type="button" className="btn btn-primary" onClick={() => (regForm.firstName && regForm.lastName && regForm.phone) ? (setRegStep(2), setRegError("")) : setRegError("Please fill all required professional fields")}>Next Step →</button>
                  </div>
                </div>
              ) : (
                <div className="animate-fade-in">
                  <div style={{ background: "rgba(14, 165, 233, 0.1)", border: "1px solid var(--primary)", borderRadius: "12px", padding: "1rem", marginBottom: "1.5rem" }}>
                    <p style={{ fontSize: "0.9rem", fontWeight: "700", color: "var(--primary)", textAlign: "center" }}>Step 2: Workplace & Security</p>
                  </div>
                  <div className="form-grid">
                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label className="form-label">{t('emailAddress')}</label>
                      <input type="email" className="input-base" value={regForm.email} onChange={e => setRegForm({ ...regForm, email: e.target.value })} required />
                    </div>
                    
                    <div className="form-group">
                      <label className="form-label">{t('password')}</label>
                      <div style={{ position: 'relative' }}>
                        <input type={showRegPassword ? "text" : "password"} className="input-base" value={regForm.password} onChange={e => setRegForm({ ...regForm, password: e.target.value })} required />
                        <button type="button" onClick={() => setShowRegPassword(!showRegPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', opacity: 0.6 }} > {showRegPassword ? '👁️' : '👁️‍G'} </button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t('confirmPasswordLabel') || 'Confirm Password'}</label>
                      <div style={{ position: 'relative' }}>
                        <input type={showConfirmPassword ? "text" : "password"} className="input-base" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', opacity: 0.6 }} > {showConfirmPassword ? '👁️' : '👁️‍G'} </button>
                      </div>
                    </div>

                    <div className="form-group"><label className="form-label">{t('province')}</label>
                      <select className="select-base" value={regForm.province} onChange={e => { setRegForm({ ...regForm, province: e.target.value, district: "", sector: "", cell: "", hospitalName: "" }); setIsManualHospital(false); }} required>
                        <option value="">{t('selectProvince')}</option>
                        {RWANDA_LOCATION_DATA.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label className="form-label">{t('district')}</label>
                      <select className="select-base" value={regForm.district} onChange={e => { setRegForm({ ...regForm, district: e.target.value, sector: "", cell: "", hospitalName: "" }); setIsManualHospital(false); }} disabled={!regForm.province} required>
                        <option value="">{t('selectDistrict')}</option>
                        {districts.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label className="form-label">{t('sector')}</label>
                      <select className="select-base" value={regForm.sector} onChange={e => setRegForm({ ...regForm, sector: e.target.value, cell: "" })} disabled={!regForm.district} required>
                        <option value="">{t('selectSector')}</option>
                        {sectors.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label className="form-label">{t('cell')}</label>
                      <input className="input-base" placeholder={t('typeName')} value={regForm.cell} onChange={e => setRegForm({ ...regForm, cell: e.target.value })} disabled={!regForm.sector} required />
                    </div>

                    {regForm.role === "PHARMACIST" && (
                      <div className="form-group" style={{ gridColumn: "span 2" }}>
                        <label className="form-label">{t('pharmacyType')}</label>
                        <select className="select-base" value={regForm.isPrivatePharmacy ? "PRIVATE" : "HOSPITAL"} onChange={e => setRegForm({ ...regForm, isPrivatePharmacy: e.target.value === "PRIVATE", hospitalName: "", hospitalType: "PUBLIC" })} >
                          <option value="HOSPITAL">{t('hospitalPharmacy')}</option>
                          <option value="PRIVATE">{t('privatePharmacy')}</option>
                        </select>
                      </div>
                    )}

                    {!regForm.isPrivatePharmacy || regForm.role !== "PHARMACIST" ? (
                      <>
                        <div className="form-group"><label className="form-label">{t('hospitalType')}</label>
                          <select className="select-base" value={regForm.hospitalType} onChange={e => { setRegForm({ ...regForm, hospitalType: e.target.value, hospitalName: "" }); setIsManualHospital(false); }} required>
                            <option value="PUBLIC">{t('publicNational')}</option>
                            <option value="PRIVATE">{t('privateClinic')}</option>
                          </select>
                        </div>
                        <div className="form-group" style={{ gridColumn: "span 1" }}><label className="form-label">{t('hospitalName')}</label>
                          <select className="select-base" value={isManualHospital ? "OTHER" : regForm.hospitalName} onChange={e => { if (e.target.value === "OTHER") { setIsManualHospital(true); setRegForm({...regForm, hospitalName: ""}); } else { setIsManualHospital(false); setRegForm({...regForm, hospitalName: e.target.value}); } }} disabled={!regForm.district} required>
                            <option value="">{t('selectHospital')}</option>
                            {hospitals.map(h => <option key={h.name} value={h.name}>{h.name}</option>)}
                            <option value="OTHER">{t('otherNotListed')}</option>
                          </select>
                        </div>
                        {isManualHospital && (
                          <div className="form-group" style={{ gridColumn: "span 2" }}>
                            <label className="form-label">{t('typeName')}</label>
                            <input className="input-base" placeholder={t('pleaseTypeClinic') || "Type Hospital Name..."} value={regForm.hospitalName} onChange={e => setRegForm({ ...regForm, hospitalName: e.target.value })} required />
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="form-group" style={{ gridColumn: "span 2" }}><label className="form-label">{t('pharmacyName')}</label><input className="input-base" placeholder={t('typeName')} value={regForm.pharmacyName} onChange={e => setRegForm({ ...regForm, pharmacyName: e.target.value })} required /></div>
                    )}
                  </div>
                  <div className="form-actions" style={{ marginTop: "2rem" }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setRegStep(1)}>← Back</button>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" className="btn btn-secondary" onClick={closeRegModal}>{t('cancelBtn')}</button>
                      <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? t('submitting') : t('sendRequest')}</button>
                    </div>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {showRecover && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowRecover(false)}>
          <div className="modal" style={{ maxWidth: "420px" }}>
            <h2 className="modal-title">{t('recoveryTitle')}</h2>
            
            {recoveryError && <div className="alert alert-error" style={{ marginBottom: "1rem" }}>{recoveryError}</div>}
            {recoverySuccess && <div className="alert alert-success" style={{ marginBottom: "1rem" }}>{recoverySuccess}</div>}

            {recoveryStep === 1 ? (
              <form onSubmit={handleForgotPassword}>
                <p style={{ fontSize: "0.88rem", opacity: 0.7, marginBottom: "1.5rem", textAlign: "center" }}>
                  {loginType === 'patient' ? t('enterPhoneIdentifier') : t('enterIdentifier')}
                </p>
                <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                  <label className="form-label">{loginType === 'patient' ? t('phoneOnlyLabel') : t('emailLabel')}</label>
                  <input 
                    className="input-base" 
                    value={recoveryIdentifier} 
                    onChange={e => setRecoveryIdentifier(e.target.value)} 
                    placeholder={loginType === 'patient' ? '+250...' : "email@moh.gov.rw / +250..."}
                    required 
                  />
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowRecover(false)}>{t('cancelBtn')}</button>
                  <button type="submit" className="btn btn-primary" disabled={recoveryLoading}>
                    {recoveryLoading ? t('submitting') : t('sendCode')}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleResetPassword}>
                <div className="form-group" style={{ marginBottom: "1rem" }}>
                  <label className="form-label">{t('enterCode')}</label>
                  <input 
                    className="input-base" 
                    value={recoveryCode} 
                    onChange={e => setRecoveryCode(e.target.value)} 
                    placeholder="123456"
                    required 
                    maxLength={6}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                  <label className="form-label">{t('passwordLabel')}</label>
                  <input 
                    type="password"
                    className="input-base" 
                    value={recoveryNewPassword} 
                    onChange={e => setRecoveryNewPassword(e.target.value)} 
                    required 
                  />
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setRecoveryStep(1)}>{t('backToLogin')}</button>
                  <button type="submit" className="btn btn-primary" disabled={recoveryLoading}>
                    {recoveryLoading ? t('submitting') : t('resetPasswordBtn')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>

  );
}
