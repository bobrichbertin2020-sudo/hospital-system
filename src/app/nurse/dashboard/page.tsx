"use client";
import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import StaffSettings from "@/components/StaffSettings";

export default function NurseDashboard() {
  const { t } = useTranslation();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [inpatients, setInpatients] = useState<any[]>([]);
  const [selectedInpatient, setSelectedInpatient] = useState<any>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const [logForm, setLogForm] = useState({ temp: "", bp: "", pulse: "", notes: "" });
  const [stayLogs, setStayLogs] = useState<any[]>([]);
  const [inpatientPrescriptions, setInpatientPrescriptions] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"inpatients" | "settings">("inpatients");
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 5000); };

  const loadInpatients = useCallback(async () => {
    const res = await fetch(`/api/admission?status=ACTIVE`);
    if (res.ok) {
      const data = await res.json();
      setInpatients(data.filter((a: any) => a.patient));
    }
  }, []);

  const loadStayLogs = useCallback(async (admissionId: string) => {
    const res = await fetch(`/api/inpatient-log?admissionId=${admissionId}`);
    if (res.ok) setStayLogs(await res.json());
  }, []);

  const loadInpatientPrescriptions = useCallback(async (visitId: string) => {
    const res = await fetch(`/api/prescription?visitId=${visitId}`);
    if (res.ok) setInpatientPrescriptions(await res.json());
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("hms_user");
    if (stored) setCurrentUser(JSON.parse(stored));
    loadInpatients();
    const interval = setInterval(loadInpatients, 60000);
    return () => clearInterval(interval);
  }, [loadInpatients]);

  const handleSelfPhotoUpdate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const res = await fetch(`/api/staff?id=${currentUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePicture: base64 }),
      });
      if (res.ok) {
        const updated = { ...currentUser, profilePicture: base64 };
        setCurrentUser(updated);
        localStorage.setItem('hms_user', JSON.stringify(updated));
        flash(`✅ ${t('profileUpdated')}`);
        setShowPhotoMenu(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    if (!currentUser) return;
    if (!confirm(t('confirmRemove'))) return;
    const res = await fetch(`/api/staff?id=${currentUser.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profilePicture: "" }),
    });
    if (res.ok) {
      const updated = { ...currentUser, profilePicture: "" };
      setCurrentUser(updated);
      localStorage.setItem('hms_user', JSON.stringify(updated));
      flash(`✅ ${t('photoRemoved')}`);
      setShowPhotoMenu(false);
    } else { flash("❌ Failed to remove photo."); }
  };

  const selectInpatient = async (adm: any) => {
    setSelectedInpatient(adm);
    loadStayLogs(adm.id);
    loadInpatientPrescriptions(adm.visitId);
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/inpatient-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admissionId: selectedInpatient.id,
        vitals: { temp: logForm.temp, bp: logForm.bp, pulse: logForm.pulse },
        notes: logForm.notes,
        staffName: `${currentUser.firstName} ${currentUser.lastName}`
      })
    });
    if (res.ok) {
      flash("✅ Daily log added!");
      setShowLogModal(false);
      setLogForm({ temp: "", bp: "", pulse: "", notes: "" });
      loadStayLogs(selectedInpatient.id);
    } else { flash("❌ Failed to add log."); }
    setSaving(false);
  };

  const navItems = [
    { label: t('admissions'), icon: "🛌", active: tab === "inpatients", onClick: () => setTab("inpatients"), badge: inpatients.length },
    { label: t('settings'), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];

  return (
    <DashboardLayout requiredRole="NURSE" title={t('roleNurse')} navItems={navItems}>
      {msg && <div className={`alert ${msg.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "inpatients" && (
        <div className="split-panel">
          <div className="panel-list">
             <div className="panel-list-header">
               <span>{t('activeAdmissions')} ({inpatients.length})</span>
               <button className="btn btn-secondary btn-sm" onClick={loadInpatients}>↻</button>
             </div>
             {inpatients.length === 0 && <div className="empty-state"><div className="empty-icon">🛌</div><p>{t('noActiveLogs')}</p></div>}
             {inpatients.map((adm: any) => (
                 <div key={adm.id} className={`panel-list-item${selectedInpatient?.id === adm.id ? " selected" : ""}`} onClick={() => selectInpatient(adm)}>
                    <div style={{ fontWeight: 600 }}>{adm.patient?.firstName} {adm.patient?.lastName}</div>
                    <div style={{ fontSize: "0.75rem", opacity: 0.6 }}>{adm.ward} · {t('bedNumber')}: {adm.bed}</div>
                 </div>
             ))}
          </div>

          <div>
             {!selectedInpatient ? (
                <div className="detail-panel"><div className="empty-state"><p>{t('selectArchiveView')}</p></div></div>
             ) : (
                <div className="detail-panel">
                   <div className="section-title">
                      <span>🧑‍⚕️ {selectedInpatient.patient?.firstName} {selectedInpatient.patient?.lastName}</span>
                      <span className="badge badge-consulting">{t('admitted')}</span>
                   </div>
                   <div className="info-grid">
                      {[ [t('ward'), selectedInpatient.ward], [t('bedNumber'), selectedInpatient.bed], [t('admissionDate'), new Date(selectedInpatient.admittedAt).toLocaleString()] ].map(([l, v]) => (
                         <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
                      ))}
                   </div>

                   <hr className="divider" />
                   <div className="section-title" style={{ marginBottom: "1rem" }}>
                      <span>{t('dailyLogs')}</span>
                      <button className="btn btn-secondary btn-sm" onClick={() => setShowLogModal(true)}>+ {t('addLog')}</button>
                   </div>
                   
                   <div className="timeline" style={{ marginBottom: "2rem" }}>
                      {stayLogs.map((log: any) => (
                         <div key={log.id} style={{ marginBottom: "1rem", padding: "1rem", background: "var(--surface)", borderRadius: "8px", border: "1px solid var(--border)" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                               <span style={{ fontSize: "0.8rem", fontWeight: 700 }}>{new Date(log.createdAt).toLocaleString()}</span>
                               <span style={{ fontSize: "0.75rem", opacity: 0.6 }}>{log.staffName}</span>
                            </div>
                            <div style={{ display: "flex", gap: "1rem", marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                               <span>🌡️ {log.vitals.temp}°C</span>
                               <span>💓 {log.vitals.pulse} bpm</span>
                               <span>🩺 {log.vitals.bp}</span>
                            </div>
                            <p style={{ fontSize: "0.9rem", color: "var(--foreground)", opacity: 0.8 }}>{log.notes}</p>
                         </div>
                      ))}
                      {stayLogs.length === 0 && <p style={{ opacity: 0.5 }}>{t('noRecords')}</p>}
                   </div>

                   <hr className="divider" />
                   <div className="section-title" style={{ marginBottom: "1rem" }}>
                      <span>💊 {t('prescriptionsTitle')}</span>
                   </div>
                   <div className="rx-history">
                      {inpatientPrescriptions.map((px: any) => (
                         <div key={px.id} className="rx-item" style={{ marginBottom: "1rem", flexDirection: "column", alignItems: "flex-start" }}>
                            <div style={{ fontSize: "0.75rem", opacity: 0.6, marginBottom: "0.5rem" }}>{new Date(px.createdAt).toLocaleString()}</div>
                            {px.items.map((it: any, k: number) => (
                               <div key={k} style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                                  • {it.medication} ({it.dosage}) — {it.duration}
                               </div>
                            ))}
                            <div style={{ marginTop: "0.5rem" }}>
                               <span className={`badge badge-${px.status.toLowerCase()}`}>{px.status}</span>
                            </div>
                         </div>
                      ))}
                      {inpatientPrescriptions.length === 0 && <p style={{ opacity: 0.5 }}>No prescriptions assigned yet.</p>}
                   </div>
                </div>
             )}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="detail-panel">
          <div className="section-title">{t('settingsBoard')}</div>
          <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 1.5rem' }}>
              <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--primary)', overflow: 'hidden', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {currentUser?.profilePicture ? (
                  <img src={currentUser.profilePicture} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--primary)' }}>
                    {currentUser?.firstName?.[0]}{currentUser?.lastName?.[0]}
                  </div>
                )}
              </div>
              <div style={{ position: 'absolute', bottom: '5px', right: '5px', width: '22px', height: '22px', background: '#22c55e', borderRadius: '50%', border: '3px solid var(--surface)', boxShadow: '0 0 10px rgba(34, 197, 94, 0.4)' }}></div>
            </div>
            <button className="btn btn-secondary" onClick={() => setShowPhotoMenu(true)} style={{ marginTop: '1.5rem' }}>
              {t('changePhoto')}
            </button>
            <p style={{ marginTop: '1rem', opacity: 0.6, fontSize: '0.9rem' }}>{t('updatePhotoDesc')}</p>
          </div>

          <StaffSettings 
            user={currentUser} 
            onUpdate={(updated) => {
              setCurrentUser(updated);
              localStorage.setItem("hms_user", JSON.stringify(updated));
            }} 
            flash={flash} 
          />
        </div>
      )}

      {showLogModal && selectedInpatient && (
         <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowLogModal(false)}>
            <div className="modal" style={{ maxWidth: "500px" }}>
               <h2 className="modal-title">{t('addLog')}</h2>
               <form onSubmit={handleLogSubmit}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem", marginBottom: "1rem" }}>
                     <div className="form-group">
                        <label className="form-label">{t('temperature')}</label>
                        <input className="input-base" placeholder="36.5" value={logForm.temp} onChange={e => setLogForm({...logForm, temp: e.target.value})} />
                     </div>
                     <div className="form-group">
                        <label className="form-label">{t('heartRate')}</label>
                        <input className="input-base" placeholder="72" value={logForm.pulse} onChange={e => setLogForm({...logForm, pulse: e.target.value})} />
                     </div>
                     <div className="form-group">
                        <label className="form-label">{t('bloodPressure')}</label>
                        <input className="input-base" placeholder="120/80" value={logForm.bp} onChange={e => setLogForm({...logForm, bp: e.target.value})} />
                     </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                     <label className="form-label">{t('nursingNotes')}</label>
                     <textarea className="textarea-base" placeholder="..." value={logForm.notes} onChange={e => setLogForm({...logForm, notes: e.target.value})} />
                  </div>
                  <div className="form-actions">
                     <button type="button" className="btn btn-secondary" onClick={() => setShowLogModal(false)}>{t('cancelBtn')}</button>
                     <button type="submit" className="btn btn-success" disabled={saving}>{saving ? t('submitting') : t('addLog')}</button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {showPhotoMenu && (
        <div className="modal-overlay" onClick={() => setShowPhotoMenu(false)}>
          <div className="photo-menu" onClick={e => e.stopPropagation()}>
            <div className="photo-menu-title">{t('changePhoto')}</div>
            <label className="photo-menu-btn" style={{ display: 'block', textAlign: 'center' }}>
              {t('uploadPhoto')}
              <input type="file" hidden accept="image/*" onChange={handleSelfPhotoUpdate} />
            </label>
            {currentUser?.profilePicture && (
              <button className="photo-menu-btn danger" onClick={handleRemovePhoto}>
                {t('removeCurrentPhoto')}
              </button>
            )}
            <button className="photo-menu-btn cancel" onClick={() => setShowPhotoMenu(false)}>
              {t('cancelBtn')}
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
