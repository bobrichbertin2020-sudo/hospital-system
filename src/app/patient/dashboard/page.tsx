"use client";
import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import PatientReportProblem from "@/components/PatientReportProblem";

export default function PatientDashboard() {
  const { t } = useTranslation();
  const [user, setUser] = useState<any>(null);
  const [visits, setVisits] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [admission, setAdmission] = useState<any>(null);
  const [stayLogs, setStayLogs] = useState<any[]>([]);
  const [details, setDetails] = useState<Record<string, { records: any[]; prescriptions: any[]; bills: any[] }>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("hms_user");
    if (!stored) return;
    const u = JSON.parse(stored);
    setUser(u);
    
    const fetchData = async () => {
       const [vRes, tRes, aRes] = await Promise.all([
          fetch(`/api/visit?patientId=${u.id}`),
          fetch(`/api/transfer?patientId=${u.id}`),
          fetch(`/api/admission?patientId=${u.id}&status=ACTIVE`)
       ]);
       const vData = await vRes.json();
       const tData = await tRes.json();
       const aData = await aRes.json();
       
       setVisits(vData);
       setTransfers(tData);
       if (aData.length > 0) {
          setAdmission(aData[0]);
          const lRes = await fetch(`/api/inpatient-log?admissionId=${aData[0].id}`);
          setStayLogs(await lRes.json());
       }
       setLoading(false);
    };
    
    fetchData();
  }, []);



  const loadVisitDetails = async (visitId: string) => {
    if (details[visitId]) { setExpanded(expanded === visitId ? null : visitId); return; }
    const [rRes, rxRes, bRes] = await Promise.all([fetch(`/api/medical-record?visitId=${visitId}`), fetch(`/api/prescription?visitId=${visitId}`), fetch(`/api/bill?visitId=${visitId}`)]);
    const [records, prescriptions, bills] = await Promise.all([rRes.json(), rxRes.json(), bRes.json()]);
    setDetails(d => ({ ...d, [visitId]: { records, prescriptions, bills } }));
    setExpanded(visitId);
  };

  const totalBills = Object.values(details).flatMap(d => d.bills);
  const unpaidTotal = totalBills.filter(b => b.status === "UNPAID").reduce((sum, b) => sum + b.amount, 0);
  const paidTotal = totalBills.filter(b => b.status === "PAID").reduce((sum, b) => sum + b.amount, 0);

  const statusBadge = (s: string) => <span className={`badge badge-${s.toLowerCase()}`}>{t(s.toLowerCase() as any) || s.replace("_", " ")}</span>;

  const [showReportModal, setShowReportModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isChangingPass, setIsChangingPass] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showActualPass, setShowActualPass] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("hms_user");
    if (!stored) return;
    const u = JSON.parse(stored);
    
    const fetchData = async () => {
       const [vRes, tRes, aRes, pRes] = await Promise.all([
          fetch(`/api/visit?patientId=${u.id}`),
          fetch(`/api/transfer?patientId=${u.id}`),
          fetch(`/api/admission?patientId=${u.id}&status=ACTIVE`),
          fetch(`/api/patient?id=${u.id}`)
       ]);
       const vData = await vRes.json();
       const tData = await tRes.json();
       const aData = await aRes.json();
       const pData = await pRes.json();
       
       setVisits(vData);
       setTransfers(tData);
       setUser(pData); // Use fresh data from API which contains password
       if (aData.length > 0) {
          setAdmission(aData[0]);
          const lRes = await fetch(`/api/inpatient-log?admissionId=${aData[0].id}`);
          setStayLogs(await lRes.json());
       }
       setLoading(false);
    };
    
    fetchData();
  }, []);

  const handleChangePassword = async () => {
    if (!newPassword) return;
    setSaving(true);
    const res = await fetch(`/api/patient?id=${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: newPassword })
    });
    if (res.ok) {
      const updated = await res.json();
      setUser(updated);
      setIsChangingPass(false);
      setNewPassword("");
      alert("✅ Password updated successfully.");
    } else {
      alert("❌ Failed to update password.");
    }
    setSaving(false);
  };

  const navItems = [
    { label: t('myHealthPortal'), icon: "❤️", active: !showReportModal && !showSettings, onClick: () => { setShowReportModal(false); setShowSettings(false); } },
    { label: t('reportProblem'), icon: "🗨️", active: showReportModal, onClick: () => { setShowReportModal(true); setShowSettings(false); } },
    { label: t('settingsBoard') || "Settings", icon: "⚙️", active: showSettings, onClick: () => { setShowSettings(true); setShowReportModal(false); } }
  ];

  // Filter for external prescriptions across all visits
  const externalPrescriptions = Object.values(details).flatMap(d => d.prescriptions).filter(rx => rx.status === "EXTERNAL_PENDING");

  return (
    <DashboardLayout requiredRole="PATIENT" title={t('rolePatient')} navItems={navItems}>
      {showReportModal ? (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <div className="section-title">🗨️ {t('reportProblem')}</div>
          <p style={{ opacity: 0.6, marginBottom: '2rem' }}>Please describe the issue you are facing or report any incorrect information in your records.</p>
          <PatientReportProblem user={user} flash={(m) => { alert(m); setShowReportModal(false); }} sidebarMode={true} />
        </div>
      ) : showSettings ? (
        <div className="detail-panel">
          <div className="section-title">⚙️ {t('settingsBoard') || "Account Settings"}</div>
          
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 0', borderBottom: '1px solid var(--border)' }}>
               <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', opacity: 0.6, marginBottom: '0.2rem' }}>{t('passwordLabel')}</label>
                  <span style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                    {showActualPass ? user?.password : "••••••••"}
                  </span>
               </div>
               <div style={{ display: 'flex', gap: '0.5rem' }}>
                 <button className="btn btn-secondary btn-sm" onClick={() => setShowActualPass(!showActualPass)}>
                    {showActualPass ? "👁️‍🗨️" : "👁️"}
                 </button>
                 <button className="btn btn-secondary btn-sm" onClick={() => setIsChangingPass(true)}>{t('editBtn')}</button>
               </div>
            </div>
            <p style={{ marginTop: '1rem', opacity: 0.6, fontSize: '0.9rem' }}>Keep your health records private by updating your portal credentials regularly.</p>
          </div>

          {isChangingPass && (
            <div className="modal-overlay" onClick={() => setIsChangingPass(false)}>
              <div className="modal" style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
                <h3 className="modal-title">{t('passwordLabel')}</h3>
                <div style={{ marginBottom: '1.5rem' }}>
                  <input 
                    type="password" 
                    className="input-base" 
                    placeholder="Enter New Password" 
                    value={newPassword} 
                    onChange={e => setNewPassword(e.target.value)} 
                  />
                </div>
                <div className="form-actions">
                  <button className="btn btn-secondary" onClick={() => setIsChangingPass(false)}>{t('cancelBtn')}</button>
                  <button className="btn btn-primary" onClick={handleChangePassword} disabled={saving}>
                    {saving ? t('saving') : t('approve')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div style={{ background: "linear-gradient(135deg, var(--primary), var(--secondary))", borderRadius: "20px", padding: "2rem", color: "white", marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ position: 'relative', width: 56, height: 56 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: "50%", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.5rem", fontWeight: 800, overflow: 'hidden' }}>
              {user?.profilePicture ? <img src={user.profilePicture} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : `${user?.firstName?.[0]}${user?.lastName?.[0]}`}
            </div>
            <div style={{ position: 'absolute', bottom: '2px', right: '2px', width: '12px', height: '12px', background: '#22c55e', borderRadius: '50%', border: '2px solid var(--primary)', boxShadow: '0 0 5px rgba(34, 197, 94, 0.5)' }}></div>
          </div>
          <div>
            <div style={{ fontSize: "1.4rem", fontWeight: 700 }}>{t('welcome')}, {user?.firstName}!</div>
            <div style={{ opacity: 0.85, fontSize: "0.9rem" }}>TIN: {user?.tin} · {user?.insurance ? `${t('insurance')}: ${user.insurance} (${user.insuranceCoverage || "0"}%)` : "No insurance on file"}</div>

          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginTop: "1.5rem" }}>
          {[{ label: "Total Visits", value: visits.length }, { label: t('unpaidBills'), value: unpaidTotal.toLocaleString() }, { label: t('paidBills'), value: paidTotal.toLocaleString() }].map(s => (
            <div key={s.label as string} style={{ background: "rgba(255,255,255,0.15)", borderRadius: "12px", padding: "1rem" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 800 }}>{s.value}</div>
              <div style={{ fontSize: "0.78rem", opacity: 0.8, marginTop: "0.2rem" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {externalPrescriptions.length > 0 && (
         <div className="glass-panel" style={{ marginBottom: "2rem", border: "2px dashed var(--accent)", background: "rgba(255, 77, 79, 0.05)" }}>
            <div className="section-title">📦 {t('externalPrescriptions')} (E-Pharmacy)</div>
            <p style={{ fontSize: "0.88rem", opacity: 0.7, marginBottom: "1rem" }}>The hospital pharmacy was out of stock. You can fulfill these medicines at any outside pharmacy using your TIN.</p>
            <div style={{ display: "grid", gap: "0.75rem" }}>
               {externalPrescriptions.map(rx => (
                  <div key={rx.id} className="rx-item" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                     <div>
                        <div style={{ fontWeight: 700 }}>{rx.medication}</div>
                        <div style={{ fontSize: "0.8rem", opacity: 0.6 }}>{rx.dosage} · {rx.duration}</div>
                     </div>
                     <span className="badge badge-warning">EXTERNAL PENDING</span>
                  </div>
               ))}
            </div>
            <div style={{ marginTop: "1.5rem", padding: "1rem", background: "var(--surface)", borderRadius: "12px", textAlign: "center", border: "1px solid var(--border)" }}>
               <div style={{ fontSize: "0.75rem", opacity: 0.6, textTransform: "uppercase", letterSpacing: "1px" }}>Outside Pharmacy Access Code</div>
               <div style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: "0.5rem", color: "var(--primary)" }}>{user?.tin}</div>
               <div style={{ fontSize: "0.8rem", opacity: 0.5, marginTop: "0.5rem" }}>Give this TIN to any external pharmacist.</div>
            </div>
         </div>
      )}

      {admission && (
         <div className="glass-panel" style={{ marginBottom: "2rem", border: "2px solid var(--accent)" }}>
            <div className="section-title">🏥 {t('activeAdmissions').replace('Active Admissions', 'Current Hospital Stay')}</div>
            <div className="info-grid">
               {[ [t('ward'), admission.ward], [t('bedNumber'), admission.bed], [t('admissionDate'), new Date(admission.admittedAt).toLocaleString()], [t('dailyRate'), `${admission.dailyRate} RWF`]].map(([l, v]) => (
                  <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
               ))}
            </div>
            
            <hr className="divider" />
            <div style={{ fontWeight: 700, marginBottom: "1rem" }}>{t('historyOfStay')} ({stayLogs.length})</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
               {stayLogs.slice(0, 3).map(log => (
                  <div key={log.id} style={{ padding: "0.75rem", background: "var(--surface)", borderRadius: "8px", fontSize: "0.85rem", border: "1px solid var(--border)" }}>
                     <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                        <span style={{ fontWeight: 600 }}>{new Date(log.createdAt).toLocaleDateString()}</span>
                        <span style={{ opacity: 0.6 }}>{log.staffName}</span>
                     </div>
                     <div>{log.notes}</div>
                  </div>
               ))}
               {stayLogs.length > 3 && <div style={{ textAlign: "center", fontSize: "0.8rem", opacity: 0.5 }}>View all records in medical files</div>}
            </div>
         </div>
      )}

      {user && (
        <div className="glass-panel" style={{ marginBottom: "2rem" }}>
          <div className="section-title">{t('personalInfo')}</div>
          <div className="info-grid">
            {[
              ["Full Name", `${user.firstName} ${user.lastName}`], 
              ["TIN", user.tin], 
              ["ID Number", user.idNumber || "—"], 
              [t('gender'), user.gender || "—"], 
              [t('dob'), user.dateOfBirth || "—"], 
              [t('phoneLabel'), user.phone || "—"], 
              [
                t('address'), 
                user.province ? `${user.province}, ${user.district}, ${user.sector}${user.cell ? `, ${user.cell}` : ''}` : (user.address || "—")
              ]
            ].map(([l, v]) => (
              <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
            ))}
          </div>
        </div>
      )}

      {transfers.filter(t => t.status === "APPROVED").length > 0 && (
        <div style={{ marginBottom: "2rem" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem", color: "var(--primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            🚑 {t('approvedTransfers')} ({transfers.filter(t => t.status === "APPROVED").length})
          </h2>
          <div className="grid-responsive" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1rem" }}>
            {transfers.filter(t => t.status === "APPROVED").map((t_item: any) => (
              <div key={t_item.id} className="glass-panel" style={{ padding: "1.25rem", border: "1px solid var(--primary)", borderLeftWidth: "6px" }}>
                <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "0.25rem" }}>To: {t_item.destinationHospital}</div>
                <div style={{ fontSize: "0.85rem", opacity: 0.6, marginBottom: "0.75rem" }}>Date: {new Date(t_item.createdAt).toLocaleDateString()}</div>
                <button className="btn btn-primary btn-sm" style={{ width: "100%" }} onClick={() => setSelectedTransfer(t_item)}>{t('viewTransferLetter')}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem" }}>{t('medicalHistory')} ({visits.length} {t('visits')})</h2>
        {visits.map((v: any) => (
          <div key={v.id} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "16px", marginBottom: "1rem", overflow: "hidden" }}>
            <div style={{ padding: "1.25rem 1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }} onClick={() => loadVisitDetails(v.id)}>
              <div>
                <div style={{ fontWeight: 600, marginBottom: "0.3rem" }}>{t('visitOnDate')} {new Date(v.createdAt).toLocaleDateString()}</div>
                <div style={{ fontSize: "0.82rem", opacity: 0.6 }}>{v.doctor ? `Dr. ${v.doctor.firstName} ${v.doctor.lastName}` : t('noDoctorAssigned')} · {statusBadge(v.status)}</div>
              </div>
              <span>{expanded === v.id ? "▲" : "▼"}</span>
            </div>
            {expanded === v.id && details[v.id] && (
              <div style={{ borderTop: "1px solid var(--border)", padding: "1.5rem" }}>
                {details[v.id].records.map((r: any) => (
                  <div key={r.id} style={{ marginBottom: "1rem" }}>
                    <div style={{ fontWeight: 700, color: "var(--primary)" }}>{t('diagnosisLabel')}</div>
                    <div>{r.diagnosis}</div>
                  </div>
                ))}
                {details[v.id].prescriptions.length > 0 && (
                   <div style={{ marginTop: "1rem" }}>
                      <div style={{ fontWeight: 700, color: "var(--secondary)" }}>{t('prescriptionsTitle')}</div>
                      {details[v.id].prescriptions.map((rx: any) => (
                        <div key={rx.id} className="rx-item" style={{ fontSize: "0.85rem", justifyContent: 'space-between' }}>
                           <span>{rx.medication} - {rx.dosage}</span>
                           <span className={`badge badge-${rx.status.toLowerCase()}`}>{rx.status.replace("_", " ")}</span>
                        </div>
                      ))}
                   </div>
                )}
                <div style={{ marginTop: "1rem" }}>
                   <div style={{ fontWeight: 700, color: "var(--accent)" }}>{t('billsShared')}</div>
                   {details[v.id].bills.map((b: any) => <div key={b.id} style={{ fontSize: "0.85rem" }}>{b.description}: {b.amount} RWF ({b.status})</div>)}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

          {selectedTransfer && (
            <div className="modal-overlay" onClick={() => setSelectedTransfer(null)}>
              <div className="modal">
                <button onClick={() => setSelectedTransfer(null)}>Close</button>
                <pre>{JSON.stringify(selectedTransfer, null, 2)}</pre>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
