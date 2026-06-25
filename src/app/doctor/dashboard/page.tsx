"use client";
import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import StaffSettings from "@/components/StaffSettings";

interface RxDraft { medication: string; dosage: string; duration: string; }

export default function DoctorDashboard() {
  const { t } = useTranslation();
  const [myId, setMyId] = useState("");
  const [queue, setQueue] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [patientHistory, setPatientHistory] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [pastRecords, setPastRecords] = useState<any[]>([]);
  const [pastPrescriptions, setPastPrescriptions] = useState<any[]>([]);
  const [form, setForm] = useState({ diagnosis: "", symptoms: "", notes: "" });
  const [transferForm, setTransferForm] = useState({ diagnosis: "", reason: "", destinationHospital: "", treatmentProvided: "" });
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [rxList, setRxList] = useState<RxDraft[]>([{ medication: "", dosage: "", duration: "" }]);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"queue" | "inpatients" | "history" | "settings">("queue");
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Inpatient specific state
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [admitForm, setAdmitForm] = useState({ ward: "General Ward", bed: "", dailyRate: 5000 });
  const [inpatients, setInpatients] = useState<any[]>([]);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [selectedInpatient, setSelectedInpatient] = useState<any>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const [logForm, setLogForm] = useState({ temp: "", bp: "", pulse: "", notes: "" });
  const [stayLogs, setStayLogs] = useState<any[]>([]);
  const [showInpatientRxModal, setShowInpatientRxModal] = useState(false);
  const [inpatientRxList, setInpatientRxList] = useState<RxDraft[]>([{ medication: "", dosage: "", duration: "" }]);
  const [inpatientPrescriptions, setInpatientPrescriptions] = useState<any[]>([]);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 5000); };

  const loadQueue = useCallback(async (id: string) => {
    const res = await fetch(`/api/visit?doctorId=${id}&status=CONSULTING`);
    const data = await res.json();
    setQueue(data.filter((v: any) => v.patient));
  }, []);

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
    if (!stored) return;
    const u = JSON.parse(stored);
    setMyId(u.id);
    setCurrentUser(u);
    loadQueue(u.id);
    loadInpatients();

    const interval = setInterval(() => {
      loadQueue(u.id);
      loadInpatients();
    }, 30000); // Faster 30s refresh
    return () => clearInterval(interval);
  }, [loadQueue, loadInpatients]);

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

  const selectVisit = async (visit: any) => {
    setSelected(visit); setForm({ diagnosis: "", symptoms: "", notes: "" }); setRxList([{ medication: "", dosage: "", duration: "" }]);
    setTransferForm({ diagnosis: "", reason: "", destinationHospital: "", treatmentProvided: "" });
    const [histRes, recRes, pastRecRes, pastRxRes] = await Promise.all([
      fetch(`/api/visit?patientId=${visit.patientId}`), 
      fetch(`/api/medical-record?visitId=${visit.id}`),
      fetch(`/api/medical-record?patientId=${visit.patientId}`),
      fetch(`/api/prescription?patientId=${visit.patientId}`)
    ]);
    const [history, recs, pastRecs, pastRxs] = await Promise.all([histRes.json(), recRes.json(), pastRecRes.json(), pastRxRes.json()]);
    setPatientHistory(history.filter((v: any) => v.id !== visit.id));
    setRecords(recs);
    setPastRecords(pastRecs.filter((r: any) => r.visitId !== visit.id));
    setPastPrescriptions(pastRxs.filter((r: any) => r.visitId !== visit.id));
  };

  const selectInpatient = async (adm: any) => {
    setSelectedInpatient(adm);
    loadStayLogs(adm.id);
    loadInpatientPrescriptions(adm.visitId);
  };

  const addRx = () => setRxList([...rxList, { medication: "", dosage: "", duration: "" }]);
  const removeRx = (i: number) => setRxList(rxList.filter((_, idx) => idx !== i));
  const updateRx = (i: number, field: keyof RxDraft, val: string) => setRxList(rxList.map((r, idx) => idx === i ? { ...r, [field]: val } : r));

  const addInpatientRx = () => setInpatientRxList([...inpatientRxList, { medication: "", dosage: "", duration: "" }]);
  const removeInpatientRx = (i: number) => setInpatientRxList(inpatientRxList.filter((_, idx) => idx !== i));
  const updateInpatientRx = (i: number, field: keyof RxDraft, val: string) => setInpatientRxList(inpatientRxList.map((r, idx) => idx === i ? { ...r, [field]: val } : r));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.diagnosis.trim()) { flash(t('diagnosisRequired')); return; }
    setSaving(true);
    const validRx = rxList.filter(r => r.medication.trim());
    const res = await fetch("/api/medical-record", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitId: selected.id, ...form, prescriptions: validRx }) });
    if (res.ok) {
      flash(t('diagnosisSubmitted'));
      setSelected(null); loadQueue(myId);
    } else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const handleInpatientRxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validRx = inpatientRxList.filter(r => r.medication.trim());
    if (validRx.length === 0) { flash("❌ Add at least one medication."); return; }
    setSaving(true);
    // We reuse prescription API. Inpatients prescriptions are linked to the stay's visitId.
    const res = await fetch("/api/prescription", {
       method: "POST",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({
          visitId: selectedInpatient.visitId,
          patientId: selectedInpatient.patientId,
          doctorId: myId,
          items: validRx
       })
    });
    if (res.ok) {
       flash("✅ Inpatient prescription sent to pharmacy.");
       setShowInpatientRxModal(false);
       setInpatientRxList([{ medication: "", dosage: "", duration: "" }]);
       loadInpatientPrescriptions(selectedInpatient.visitId);
    } else { flash("❌ Failed to send prescription."); }
    setSaving(false);
  };

  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admitForm.bed) { flash("❌ Bed number is required."); return; }
    setSaving(true);
    const res = await fetch("/api/admission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitId: selected.id,
        patientId: selected.patientId,
        ...admitForm
      })
    });
    if (res.ok) {
      flash(`✅ Patient ${t('admitted')}`);
      setShowAdmitModal(false);
      setSelected(null);
      loadQueue(myId);
      loadInpatients();
    } else { flash("❌ Admission failed."); }
    setSaving(false);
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

  const referToLab = async () => {
    if (!selected) return;
    setSaving(true);
    const res = await fetch(`/api/visit?id=${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "LAB_PENDING" })
    });
    if (res.ok) {
      flash(t('referredToLab'));
      setSelected(null);
      loadQueue(myId);
    } else {
      const d = await res.json();
      flash(`❌ ${d.error}`);
    }
    setSaving(false);
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.diagnosis || !transferForm.reason || !transferForm.destinationHospital) {
      flash(t('transferFieldsReq'));
      return;
    }
    setSaving(true);
    const res = await fetch("/api/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitId: selected.id,
        patientId: selected.patientId,
        doctorId: myId,
        ...transferForm
      })
    });
    if (res.ok) {
      flash(t('transferSent'));
      setShowTransferModal(false);
      setSelected(null);
      loadQueue(myId);
    } else {
      const d = await res.json();
      flash(`❌ ${d.error}`);
    }
    setSaving(false);
  };

  const handleGoHome = async () => {
    if (!selectedInpatient) return;
    if (!confirm("Confirm discharge? This will send the patient to the receptionist for final payment settlement.")) return;
    setSaving(true);
    const res = await fetch(`/api/admission?id=${selectedInpatient.id}`, {
       method: "PATCH",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({ status: "DISCHARGED" })
    });
    if (res.ok) {
       flash("🚀 Patient approved for discharge! Sent to Reception for billing.");
       setSelectedInpatient(null);
       loadInpatients();
    } else { flash("❌ Failed to approve discharge."); }
    setSaving(false);
  };

  const navItems = [
    { label: t('myQueue'), icon: "🩺", active: tab === "queue", onClick: () => { setTab("queue"); setSelected(null); }, badge: queue.length },
    { label: t('admissions'), icon: "🛌", active: tab === "inpatients", onClick: () => { setTab("inpatients"); setSelectedInpatient(null); }, badge: inpatients.length },
    { label: t('history'), icon: "📜", active: tab === "history", onClick: () => setTab("history") },
    { label: t('settings'), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];

  const actions = queue.length > 0 ? (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
      <button
        className="btn btn-secondary btn-sm"
        style={{ position: 'relative', padding: '0.4rem 0.6rem', fontSize: '1.1rem', animation: 'pulse 2s infinite' }}
        onClick={() => { setTab("queue"); setSelected(null); }}
        title={`${queue.length} ${queue.length === 1 ? t('patientWaiting') : t('patientsWaiting')}`}
      >
        🔔
        <span style={{
          position: 'absolute', top: '-5px', right: '-5px',
          background: '#FF0000', color: 'white', borderRadius: '50%',
          padding: '0.2rem 0.45rem', fontSize: '0.65rem', fontWeight: 900,
          boxShadow: '0 0 8px rgba(255,0,0,0.7)',
          animation: 'badge-pulse 1.5s ease-in-out infinite'
        }}>
          {queue.length}
        </span>
      </button>
      <span style={{ fontSize: '0.8rem', color: '#ff4d4f', fontWeight: 600 }}>
        {queue.length} {queue.length === 1 ? t('patientWaiting') : t('patientsWaiting')}
      </span>
    </div>
  ) : undefined;

  return (
    <DashboardLayout requiredRole="DOCTOR" title={t('roleDoctor')} navItems={navItems} actions={actions}>
      {msg && <div className={`alert ${msg.startsWith("✅") || msg.startsWith("🚀") || msg.startsWith("📩") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "queue" && (
        <div className="split-panel">
          <div className="panel-list">
            <div className="panel-list-header">
              <span>{t('consultationQueue')} ({queue.length})</span>
              <button className="btn btn-secondary btn-sm" onClick={() => loadQueue(myId)}>↻</button>
            </div>
            {queue.length === 0 && <div className="empty-state"><div className="empty-icon">✅</div><p>{t('noPatientsWaiting')}</p></div>}
            {queue.map((v: any) => (
              <div key={v.id} className={`panel-list-item${selected?.id === v.id ? " selected" : ""}`} onClick={() => selectVisit(v)}>
                <div style={{ fontWeight: 600, marginBottom: "0.2rem" }}>{v.patient?.firstName} {v.patient?.lastName}</div>
                <div style={{ fontSize: "0.78rem", opacity: 0.55 }}>TIN: {v.patient?.tin} · {new Date(v.createdAt).toLocaleTimeString("en-RW", { hour: "2-digit", minute: "2-digit" })}</div>
                {v.notes && <div style={{ fontSize: "0.78rem", opacity: 0.6, marginTop: "0.3rem", fontStyle: "italic" }}>"{v.notes}"</div>}
              </div>
            ))}
          </div>

          <div>
            {!selected ? (
              <div className="detail-panel"><div className="empty-state"><div className="empty-icon">👈</div><p>{t('selectPatientQueue')}</p></div></div>
            ) : (
              <div className="detail-panel">
                <div className="section-title">
                  <span>🧑‍⚕️ {selected.patient?.firstName} {selected.patient?.lastName}</span>
                  <span className="badge badge-consulting">{t('consulting')}</span>
                </div>
                <div className="info-grid">
                  {[
                    ["TIN", selected.patient?.tin], 
                    [t('gender'), selected.patient?.gender || "—"], 
                    [t('dob'), selected.patient?.dateOfBirth || "—"], 
                    [t('insurance'), selected.patient?.insurance || "None"], 
                    [t('coveragePercent'), (selected.patient?.insuranceCoverage || "0") + "%"], 
                    [t('phoneLabel'), selected.patient?.phone || "—"], 
                    [
                      t('address'), 
                      selected.patient?.province ? `${selected.patient.province}, ${selected.patient.district}, ${selected.patient.sector}${selected.patient.cell ? `, ${selected.patient.cell}` : ''}` : (selected.patient?.address || "—")
                    ]
                  ].map(([l, v]) => (
                    <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
                  ))}
                </div>

                {(pastRecords.length > 0 || pastPrescriptions.length > 0) && (
                  <div style={{ marginTop: "1.5rem", padding: "1rem", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "8px" }}>
                    <div className="section-title" style={{ fontSize: "1rem", marginBottom: "0.5rem" }}>📜 {t('patientHistory') || 'Patient Medical History'}</div>
                    <div style={{ maxHeight: "200px", overflowY: "auto", paddingRight: "0.5rem" }}>
                      {pastRecords.length > 0 && (
                        <div style={{ marginBottom: "1rem" }}>
                          <h4 style={{ fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.5rem" }}>{t('pastDiagnoses') || 'Past Diagnoses'}</h4>
                          {pastRecords.map((r: any, i: number) => (
                            <div key={i} style={{ marginBottom: "0.5rem", fontSize: "0.8rem", padding: "0.5rem", background: "rgba(128,128,128,0.05)", borderRadius: "4px" }}>
                              <div style={{ fontWeight: 600 }}>{r.diagnosis} {r.visit?.createdAt && <span style={{ opacity: 0.5, fontWeight: "normal", fontSize: "0.75rem" }}>({new Date(r.visit.createdAt).toLocaleDateString()})</span>}</div>
                              {r.symptoms && <div><span style={{ opacity: 0.7 }}>Symptoms:</span> {r.symptoms}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                      {pastPrescriptions.length > 0 && (
                        <div>
                          <h4 style={{ fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.5rem" }}>{t('pastPrescriptions') || 'Past Prescriptions'}</h4>
                          {pastPrescriptions.map((p: any, i: number) => (
                            <div key={i} style={{ fontSize: "0.8rem", display: "flex", gap: "0.5rem", marginBottom: "0.25rem" }}>
                              • <b>{p.medication}</b> <span>{p.dosage}</span> <span>({p.duration})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem" }}>
                   <button type="button" className="btn btn-primary" style={{ flex: 1, background: "var(--accent)" }} onClick={() => setShowAdmitModal(true)}>
                     🛏️ {t('admitPatient')}
                   </button>
                   <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowTransferModal(true)} disabled={saving}>
                      🔄 {t('createTransfer')}
                   </button>
                </div>

                <hr className="divider" />
                <form onSubmit={handleSubmit}>
                  <div style={{ marginBottom: "1rem" }}>
                    <div className="section-title" style={{ marginBottom: "1rem" }}>{t('diagnosisTitle')}</div>
                    <div className="form-group" style={{ marginBottom: "0.75rem" }}>
                      <label className="form-label">{t('diagnosisLabel')} *</label>
                      <input className="input-base" placeholder={t('diagnosisPlaceholder')} value={form.diagnosis} onChange={e => setForm({ ...form, diagnosis: e.target.value })} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: "0.75rem" }}>
                      <label className="form-label">{t('symptomsLabel')}</label>
                      <textarea className="textarea-base" placeholder={t('symptomsPlaceholder')} value={form.symptoms} onChange={e => setForm({ ...form, symptoms: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t('clinicalNotes')}</label>
                      <textarea className="textarea-base" placeholder={t('notesPlaceholder')} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
                    </div>
                  </div>

                  <hr className="divider" />
                  <div className="section-title" style={{ marginBottom: "1rem" }}>
                    <span>{t('prescriptionsTitle')}</span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={addRx}>+ Add</button>
                  </div>
                  {rxList.map((rx, i) => (
                    <div key={i} className="rx-item">
                      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "0.5rem" }}>
                        <input className="input-base" placeholder={t('medication')} value={rx.medication} onChange={e => updateRx(i, "medication", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                        <input className="input-base" placeholder={t('dosage')} value={rx.dosage} onChange={e => updateRx(i, "dosage", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                        <input className="input-base" placeholder={t('duration')} value={rx.duration} onChange={e => updateRx(i, "duration", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                      </div>
                      {rxList.length > 1 && <button type="button" className="btn btn-danger btn-sm" style={{ marginLeft: "0.5rem" }} onClick={() => removeRx(i)}>✕</button>}
                    </div>
                  ))}

                  <div style={{ marginTop: "1.5rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <button type="button" className="btn btn-secondary" style={{ width: "100%" }} onClick={referToLab} disabled={saving}>
                      {t('referToLab')}
                    </button>
                    <button type="submit" className="btn btn-success" style={{ width: "100%" }} disabled={saving}>
                      {saving ? t('submitting') : t('sendToReception')}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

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
                   <div className="info-grid" style={{ marginBottom: "1.5rem" }}>
                      {[
                        [t('gender'), selectedInpatient.patient?.gender], 
                        [t('dob'), selectedInpatient.patient?.dateOfBirth], 
                        [t('tin'), selectedInpatient.patient?.tin], 
                        [t('phoneLabel'), selectedInpatient.patient?.phone], 
                        [t('insurance'), selectedInpatient.patient?.insurance || "None"], 
                        [t('coveragePercent'), (selectedInpatient.patient?.insuranceCoverage || "0") + "%"]
                      ].map(([l, v]) => (
                         <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
                      ))}
                   </div>
                   <div className="info-grid">
                      {[ [t('ward'), selectedInpatient.ward], [t('bedNumber'), selectedInpatient.bed], [t('admissionDate'), new Date(selectedInpatient.admittedAt).toLocaleString()], [t('dailyRate'), selectedInpatient.dailyRate]].map(([l, v]) => (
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
                      <span>💊 {t('prescribeMedicine')}</span>
                      <button className="btn btn-secondary btn-sm" onClick={() => setShowInpatientRxModal(true)}>+ {t('prescribe')}</button>
                   </div>
                   <div className="rx-history">
                      {inpatientPrescriptions.map((px: any) => (
                         <div key={px.id} className="rx-item" style={{ marginBottom: "1rem", flexDirection: "column", alignItems: "flex-start" }}>
                            <div style={{ fontSize: "0.75rem", opacity: 0.6, marginBottom: "0.5rem" }}>{new Date(px.createdAt).toLocaleString()}</div>
                            {px.items?.map((it: any, k: number) => (
                               <div key={k} style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                                  • {it.medication} ({it.dosage}) — {it.duration}
                               </div>
                            ))}
                            <div style={{ marginTop: "0.5rem" }}>
                               <span className={`badge badge-${px.status.toLowerCase()}`}>{px.status}</span>
                            </div>
                         </div>
                      ))}
                      {inpatientPrescriptions.length === 0 && <p style={{ opacity: 0.5 }}>No prescriptions yet.</p>}
                   </div>

                   <div style={{ marginTop: "2.5rem", paddingTop: "1.5rem", borderTop: "2px solid var(--border)" }}>
                      <button className="btn btn-primary" style={{ width: "100%", height: "55px", fontSize: "1.2rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }} onClick={handleGoHome} disabled={saving}>
                         🏠 Go Home
                      </button>
                   </div>
                </div>
             )}
          </div>
        </div>
      )}

      {showAdmitModal && selected && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowAdmitModal(false)}>
           <div className="modal" style={{ maxWidth: "500px" }}>
              <h2 className="modal-title">{t('admitPatient')} — {selected.patient?.firstName} {selected.patient?.lastName}</h2>
              <form onSubmit={handleAdmitSubmit}>
                 <div className="form-group" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">{t('ward')}</label>
                    <select className="input-base" value={admitForm.ward} onChange={e => setAdmitForm({...admitForm, ward: e.target.value})}>
                       <option>General Ward</option>
                       <option>ICU</option>
                       <option>Pediatrics</option>
                       <option>Maternity</option>
                    </select>
                 </div>
                 <div className="form-group" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">{t('bedNumber')} *</label>
                    <input className="input-base" placeholder="e.g. B-12" value={admitForm.bed} onChange={e => setAdmitForm({...admitForm, bed: e.target.value})} required />
                 </div>
                 <div className="form-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setShowAdmitModal(false)}>{t('cancelBtn')}</button>
                    <button type="submit" className="btn btn-success" disabled={saving}>{saving ? t('submitting') : t('admitPatient')}</button>
                 </div>
              </form>
           </div>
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

      {showInpatientRxModal && selectedInpatient && (
         <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowInpatientRxModal(false)}>
            <div className="modal" style={{ maxWidth: "600px" }}>
               <h2 className="modal-title">{t('prescribeMedicine')}</h2>
               <p style={{ fontSize: "0.85rem", opacity: 0.6, marginBottom: "1.5rem" }}>{selectedInpatient.patient?.firstName} {selectedInpatient.patient?.lastName}</p>
               <form onSubmit={handleInpatientRxSubmit}>
                  {inpatientRxList.map((rx, i) => (
                    <div key={i} className="rx-item" style={{ marginBottom: "0.75rem" }}>
                      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "0.5rem" }}>
                        <input className="input-base" placeholder={t('medication')} value={rx.medication} onChange={e => updateInpatientRx(i, "medication", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                        <input className="input-base" placeholder={t('dosage')} value={rx.dosage} onChange={e => updateInpatientRx(i, "dosage", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                        <input className="input-base" placeholder={t('duration')} value={rx.duration} onChange={e => updateInpatientRx(i, "duration", e.target.value)} style={{ padding: "0.5rem 0.75rem", fontSize: "0.85rem" }} />
                      </div>
                      {inpatientRxList.length > 1 && <button type="button" className="btn btn-danger btn-sm" style={{ marginLeft: "0.5rem" }} onClick={() => removeInpatientRx(i)}>✕</button>}
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary btn-sm" style={{ width: "100%", marginBottom: "1.5rem" }} onClick={addInpatientRx}>+ Add Another Item</button>
                  
                  <div className="form-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setShowInpatientRxModal(false)}>{t('cancelBtn')}</button>
                    <button type="submit" className="btn btn-success" disabled={saving}>{saving ? t('sending') : t('prescribe')}</button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {showTransferModal && selected && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowTransferModal(false)}>
          <div className="modal" style={{ maxWidth: "600px" }}>
            <h2 className="modal-title">{t('transferFormTitle')} — {selected.patient?.firstName} {selected.patient?.lastName}</h2>
            <form onSubmit={handleTransferSubmit}>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">{t('diagnosisLabel')} *</label>
                <input className="input-base" placeholder={t('diagnosisLabel')} value={transferForm.diagnosis} onChange={e => setTransferForm({ ...transferForm, diagnosis: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">{t('reasonForTransfer')}</label>
                <textarea className="textarea-base" placeholder={t('reasonForTransfer')} value={transferForm.reason} onChange={e => setTransferForm({ ...transferForm, reason: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">{t('destHospital')}</label>
                <input className="input-base" placeholder={t('destHospital')} value={transferForm.destinationHospital} onChange={e => setTransferForm({ ...transferForm, destinationHospital: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label className="form-label">{t('treatmentProvided')}</label>
                <textarea className="textarea-base" placeholder={t('treatmentProvided')} value={transferForm.treatmentProvided} onChange={e => setTransferForm({ ...transferForm, treatmentProvided: e.target.value })} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTransferModal(false)}>{t('cancelBtn')}</button>
                <button type="submit" className="btn btn-success" disabled={saving}>{saving ? t('sending') : t('sendTransferReq')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="detail-panel">
          <div className="section-title">{t('completedConsultations')}</div>
          <div className="alert alert-info">{t('showingCompleted')}</div>
          <CompletedVisits doctorId={myId} />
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
            <button className="btn btn-secondary" onClick={() => setShowPhotoMenu(true)}>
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

function CompletedVisits({ doctorId }: { doctorId: string }) {
  const { t } = useTranslation();
  const [visits, setVisits] = useState<any[]>([]);
  useEffect(() => {
    if (!doctorId) return;
    fetch(`/api/visit?doctorId=${doctorId}&status=COMPLETED`).then(r => r.json()).then(setVisits);
  }, [doctorId]);
  if (!visits.length) return <div className="empty-state"><div className="empty-icon">📭</div><p>{t('noCompletedVisits')}</p></div>;
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>{t('patient')}</th><th>{t('tin')}</th><th>{t('insurance')}</th><th>{t('coveragePercent')}</th><th>{t('date')}</th><th>{t('status')}</th></tr></thead>
        <tbody>{visits.map((v: any) => (<tr key={v.id}><td>{v.patient?.firstName} {v.patient?.lastName}</td><td>{v.patient?.tin}</td><td>{v.patient?.insurance || "None"}</td><td>{v.patient?.insuranceCoverage || 0}%</td><td>{new Date(v.createdAt).toLocaleDateString()}</td><td><span className="badge badge-completed">COMPLETED</span></td></tr>))}</tbody>
      </table>
    </div>
  );
}
