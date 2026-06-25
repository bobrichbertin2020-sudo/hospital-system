"use client";
import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import StaffSettings from "@/components/StaffSettings";
import FingerprintScanner from "@/components/FingerprintScanner";

export default function PharmacistDashboard() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"queue" | "settings">("queue");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [medicalRecords, setMedicalRecords] = useState<any[]>([]);
  const [selectedAdmission, setSelectedAdmission] = useState<any>(null);
  
  // Biometric scanner state
  const [showScanner, setShowScanner] = useState(false);
  const [bills, setBills] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [billForm, setBillForm] = useState({ amount: "", description: "" });
  const [showBillModal, setShowBillModal] = useState(false);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  const [searchTIN, setSearchTIN] = useState("");
  const [searchResult, setSearchResult] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [showRxModal, setShowRxModal] = useState(false);
  const [rxForm, setRxForm] = useState({ medication: "", dosage: "", duration: "" });


  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 5000); };

  const loadQueue = useCallback(async () => {
    const [phRes, admRes] = await Promise.all([
      fetch("/api/visit?status=PHARMACY"),
      fetch("/api/visit?status=ADMITTED")
    ]);
    const phData = await phRes.json();
    const admData = await admRes.json();
    
    const phFiltered = phData.filter((v: any) => v.patient);
    const admFiltered = admData.filter((v: any) => v.patient);

    const admWithRx = await Promise.all(admFiltered.map(async (v: any) => {
       const rxRes = await fetch(`/api/prescription?visitId=${v.id}`);
       const rxs = await rxRes.json();
       return { ...v, hasPendingRx: rxs.some((r: any) => r.status === "PENDING") };
    }));

    setQueue([...phFiltered, ...admWithRx.filter((v: any) => v.hasPendingRx)]);
  }, []);

  useEffect(() => {
    loadQueue();
    const stored = localStorage.getItem("hms_user");
    if (stored) setCurrentUser(JSON.parse(stored));
    const interval = setInterval(loadQueue, 60000);
    return () => clearInterval(interval);
  }, [loadQueue]);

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
    setSelected(visit); setBillForm({ amount: "", description: "" });
    const [rxRes, billRes, recordRes, admRes] = await Promise.all([
      fetch(`/api/prescription?visitId=${visit.id}`), 
      fetch(`/api/bill?visitId=${visit.id}`),
      fetch(`/api/medical-record?visitId=${visit.id}`),
      fetch(`/api/admission?patientId=${visit.patientId}&status=ACTIVE`)
    ]);
    
    // Flatten prescriptions if they were stored using the old 'items' array structure
    const rawRx = await rxRes.json();
    const flattenedRx: any[] = [];
    rawRx.forEach((r: any) => {
      if (r.items && Array.isArray(r.items)) {
        r.items.forEach((it: any) => flattenedRx.push({ ...r, medication: it.medication, dosage: it.dosage, duration: it.duration, items: undefined }));
      } else {
        flattenedRx.push(r);
      }
    });

    setPrescriptions(flattenedRx);
    setBills(await billRes.json());
    setMedicalRecords(await recordRes.json());
    const adms = await admRes.json();
    setSelectedAdmission(adms[0] || null);
  };

  const updateRxStatus = async (rxId: string, status: string) => {
    const res = await fetch(`/api/prescription?id=${rxId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    if (res.ok) {
       flash(`✅ Status updated to ${status}`);
       const updated = prescriptions.map(p => p.id === rxId ? { ...p, status } : p);
       setPrescriptions(updated);
    }
  };

  const dispenseAll = async () => {
    for (const rx of prescriptions.filter(p => p.status === "PENDING")) await updateRxStatus(rx.id, "DISPENSED");
  };

  const generateBill = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const res = await fetch("/api/bill", { 
      method: "POST", 
      headers: { "Content-Type": "application/json" }, 
      body: JSON.stringify({ 
        visitId: selected.id, 
        amount: parseFloat(billForm.amount), 
        description: billForm.description,
        hospitalName: currentUser?.hospitalName,
        hospitalType: currentUser?.hospitalType,
        billSource: 'PHARMACY'
      }) 
    });
    if (res.ok) { flash(t('billGenerated')); setShowBillModal(false); setBillForm({ amount: "", description: "" }); const br = await fetch(`/api/bill?visitId=${selected.id}`); setBills(await br.json()); }
    else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const markBillPaid = async (billId: string) => {
    await fetch(`/api/bill?id=${billId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "PAID" }) });
    const br = await fetch(`/api/bill?visitId=${selected.id}`); setBills(await br.json());
    flash(t('billPaidSuccess'));
  };



  const handleCompleteVisitClick = () => {
    if (!selected) return;
    if (bills.some(b => b.status === "UNPAID")) { flash(t('settleBillsFirst')); return; }
    if (prescriptions.some(p => p.status === 'PENDING')) {
       flash("❌ Dispense or Mark as External all items.");
       return;
    }
    setShowScanner(true);
  };

  const handleScannerComplete = async (hash: string, success: boolean) => {
    setShowScanner(false);
    if (success) {
      if (selected.status === "ADMITTED") {
         flash("✅ Hospital prescriptions processed. Patient remains admitted.");
         setSelected(null);
         loadQueue();
         return;
      }
      await fetch(`/api/visit?id=${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "COMPLETED" }) });
      flash(t('visitCompleted')); setSelected(null); loadQueue();
    } else {
      flash("❌ Biometric verification failed. Cannot complete visit.");
    }
  };

  const handleSearchPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true); setSearchResult(null);
    const res = await fetch(`/api/patient?tin=${searchTIN}`);
    if (res.ok) { setSearchResult(await res.json()); }
    else { flash("❌ Patient not found"); }
    setSearching(false);
  };

  const startDirectVisit = async () => {
    if (!searchResult) return;
    setSaving(true);
    const res = await fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patientId: searchResult.id, status: "PHARMACY", notes: "Pharmacy Walk-in Session" })
    });
    if (res.ok) {
      const v = await res.json();
      setShowSearchModal(false);
      setSearchTIN("");
      setSearchResult(null);
      await loadQueue();
      selectVisit(v);
      flash("✅ Walk-in session started");
    } else {
      flash("❌ Failed to start session");
    }
    setSaving(false);
  };

  const addManualRx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    const res = await fetch("/api/prescription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitId: selected.id, ...rxForm })
    });
    if (res.ok) {
      flash("✅ Prescription added");
      const rxRes = await fetch(`/api/prescription?visitId=${selected.id}`);
      setPrescriptions(await rxRes.json());
      setShowRxModal(false);
      setRxForm({ medication: "", dosage: "", duration: "" });
    } else {
      flash("❌ Failed to add prescription");
    }
    setSaving(false);
  };


  const allProcessed = prescriptions.every(p => p.status !== "PENDING");
  const allPaid = bills.length > 0 && bills.every(b => b.status === "PAID");

  const navItems = [
    { label: t('pharmacyQueue'), icon: "💊", active: tab === "queue", badge: queue.length, onClick: () => setTab("queue") },
    { label: "Search Patient", icon: "🔍", onClick: () => setShowSearchModal(true) },
    { label: t('settings'), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];


  return (
    <DashboardLayout requiredRole="PHARMACIST" title={t('rolePharmacist')} navItems={navItems}>
      {msg && <div className={`alert ${msg.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "queue" && (
        <div className="split-panel">
          <div className="panel-list">
            <div className="panel-list-header">
              <span>{t('pending')} ({queue.length})</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={loadQueue}>↻</button>
              </div>
            </div>


            {queue.length === 0 && <div className="empty-state"><div className="empty-icon">✅</div><p>{t('noPendingRx')}</p></div>}
            {queue.map((v: any) => (
              <div key={v.id} className={`panel-list-item${selected?.id === v.id ? " selected" : ""}`} onClick={() => selectVisit(v)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                   <div style={{ fontWeight: 600 }}>{v.patient?.firstName} {v.patient?.lastName}</div>
                   {v.status === "ADMITTED" && <span className="badge badge-error" style={{ fontSize: "0.6rem" }}>{t('inpatient')}</span>}
                </div>
                <div style={{ fontSize: "0.78rem", opacity: 0.55 }}>Dr. {v.doctor?.lastName} · {new Date(v.createdAt).toLocaleDateString()}</div>
              </div>
            ))}
          </div>

          <div>
            {!selected ? (
              <div className="detail-panel"><div className="empty-state"><div className="empty-icon">👈</div><p>{t('selectToDispense')}</p></div></div>
            ) : (
              <div className="detail-panel">
                <div className="section-title">
                  <span>💊 {selected.patient?.firstName} {selected.patient?.lastName}</span>
                  <span className={`badge badge-${selected.status.toLowerCase()}`}>{selected.status}</span>
                </div>
                <div className="info-grid" style={{ marginBottom: '1.5rem' }}>
                  {[
                    ["TIN", selected.patient?.tin], 
                    [t('doctor'), `Dr. ${selected.doctor?.firstName} ${selected.doctor?.lastName}`], 
                    [t('insurance'), selected.patient?.insurance || "None"], 
                    [t('coveragePercent'), (selected.patient?.insuranceCoverage || "0") + "%"],
                    [t('phoneLabel'), selected.patient?.phone || "—"]
                  ].map(([l, v]) => (
                    <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
                  ))}
                  {selectedAdmission && (
                    <div className="info-item"><label>{t('ward')} / {t('bedNumber')}</label><span>{selectedAdmission.ward} — {selectedAdmission.bed}</span></div>
                  )}
                </div>

                <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '1.5rem', border: '1px solid var(--border)', background: 'var(--surface)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', color: 'var(--primary)', fontWeight: 700 }}>
                      📋 {t('clinicalNotes')}
                  </div>
                  
                  {/* Diagnosis from Medical Records */}
                  {medicalRecords.length > 0 ? (
                    medicalRecords.map((r: any) => (
                      <div key={r.id} style={{ marginBottom: '0.75rem' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--foreground)' }}>Diagnosis: {r.diagnosis}</div>
                        {r.notes && <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.25rem' }}>{r.notes}</div>}
                      </div>
                    ))
                  ) : selected.notes ? (
                    <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>{selected.notes}</div>
                  ) : (
                    <div style={{ fontSize: '0.9rem', opacity: 0.5, fontStyle: 'italic' }}>No detailed clinical notes provided.</div>
                  )}
                </div>

                <hr className="divider" />
                <div className="section-title" style={{ marginBottom: "1rem" }}>
                   <span>{t('prescriptionsShared')} ({prescriptions.length})</span>
                   <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                      <div style={{ fontSize: '0.8rem', padding: '0.2rem 0.6rem', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px' }}>
                         🛡️ {selected.patient?.insurance || "None"} ({selected.patient?.insuranceCoverage || "0"}%)
                      </div>
                      <button className="btn btn-secondary btn-sm" onClick={() => setShowRxModal(true)}>+ Add Medicine</button>
                      {prescriptions.some(p => p.status === "PENDING") && (
                        <button className="btn btn-primary btn-sm" onClick={dispenseAll}>{t('dispenseAll')}</button>
                      )}
                   </div>
                </div>
                {prescriptions.length === 0 && <div className="alert alert-warning">{t('noRxFound')}</div>}
                {prescriptions.map((rx: any) => (
                  <div key={rx.id} className="rx-item" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{rx.medication || "-"}</div>
                      <div style={{ fontSize: "0.78rem", opacity: 0.6 }}>{rx.dosage || "-"} · {rx.duration || "-"}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-end' }}>
                       {rx.status === "PENDING" ? (
                          <>
                             <button className="btn btn-primary btn-sm" onClick={() => updateRxStatus(rx.id, "DISPENSED")}>{t('dispense')}</button>
                             <button className="btn btn-secondary btn-sm" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => updateRxStatus(rx.id, "EXTERNAL_PENDING")}>
                                ⚠️ {t('outOfStockLabel')}
                             </button>
                          </>
                       ) : (
                          <span className={`badge badge-${rx.status.toLowerCase()}`}>
                             {rx.status.replace("_", " ")}
                          </span>
                       )}
                    </div>
                  </div>
                ))}

                <hr className="divider" />
                <div className="section-title" style={{ marginBottom: "1rem" }}>
                   <span>{t('billing')}</span>
                   <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {allProcessed && <button className="btn btn-secondary btn-sm" onClick={() => setShowBillModal(true)}>+ {t('generateBill')}</button>}
                   </div>
                </div>
                {bills.length === 0 && <div className="alert alert-info">{t('noBillsYet')}</div>}
                {bills.map((b: any) => (
                  <div key={b.id} className="rx-item">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{b.description}</div>
                      <div style={{ fontSize: "0.85rem", opacity: 0.7 }}>{b.amount.toLocaleString()} RWF</div>
                    </div>
                    {b.status === "UNPAID"
                      ? <button className="btn btn-success btn-sm" onClick={() => markBillPaid(b.id)}>{t('markPaid')}</button>
                      : <span className="badge badge-paid">{t('paid')}</span>}
                  </div>
                ))}

                {allProcessed && (
                   <button className="btn btn-success" style={{ width: "100%", marginTop: "1.5rem", height: '48px', fontSize: '1rem' }} onClick={handleCompleteVisitClick} disabled={bills.some(b => b.status === "UNPAID")}>
                      {selected.status === "ADMITTED" ? "Save & Return to Ward" : "Complete & Close Visit"}
                   </button>
                )}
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

      {showBillModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowBillModal(false)}>
          <div className="modal">
            <h2 className="modal-title">{t('generateBill')}</h2>
            <form onSubmit={generateBill}>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">{t('description')}</label>
                <input className="input-base" placeholder="e.g. Medications Fee" value={billForm.description} onChange={e => setBillForm({ ...billForm, description: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">{t('amountRwf')}</label>
                <input type="number" className="input-base" placeholder="e.g. 5000" value={billForm.amount} onChange={e => setBillForm({ ...billForm, amount: e.target.value })} required min="0" />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBillModal(false)}>{t('cancelBtn')}</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? t('submitting') : t('generateBill')}</button>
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

      {showSearchModal && (
        <div className="modal-overlay" onClick={() => setShowSearchModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">Search Walk-in Patient</h2>
            <form onSubmit={handleSearchPatient}>
              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label className="form-label">Patient TIN</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input className="input-base" placeholder="Enter TIN..." value={searchTIN} onChange={e => setSearchTIN(e.target.value)} required />
                  <button type="submit" className="btn btn-primary" disabled={searching}>{searching ? "..." : "Search"}</button>
                </div>
              </div>
            </form>
            
            {searchResult && (
              <div className="glass-panel" style={{ padding: '1rem', border: '1px solid var(--primary)' }}>
                <div style={{ fontWeight: 700 }}>{searchResult.firstName} {searchResult.lastName}</div>
                <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>Phone: {searchResult.phone || "N/A"}</div>
                <button className="btn btn-success" style={{ width: '100%', marginTop: '1rem' }} onClick={startDirectVisit} disabled={saving}>
                  {saving ? "Starting..." : "Start Pharmacy Session"}
                </button>
              </div>
            )}
            <div className="form-actions" style={{ marginTop: '1.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setShowSearchModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showRxModal && (
        <div className="modal-overlay" onClick={() => setShowRxModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">Add Medication</h2>
            <form onSubmit={addManualRx}>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">Medication Name</label>
                <input className="input-base" placeholder="e.g. Paracetamol" value={rxForm.medication} onChange={e => setRxForm({ ...rxForm, medication: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label className="form-label">Dosage</label>
                <input className="input-base" placeholder="e.g. 500mg, 1x3" value={rxForm.dosage} onChange={e => setRxForm({ ...rxForm, dosage: e.target.value })} required />
              </div>
              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label className="form-label">Duration</label>
                <input className="input-base" placeholder="e.g. 5 days" value={rxForm.duration} onChange={e => setRxForm({ ...rxForm, duration: e.target.value })} required />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowRxModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Add to Session</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showScanner && (
        <FingerprintScanner
          mode="verify"
          targetHash={selected?.patient?.fingerprintHash}
          onComplete={handleScannerComplete}
          onCancel={() => setShowScanner(false)}
          onSkip={() => handleScannerComplete('SKIPPED', true)}
          title="Verify Patient Identity"
          subtitle="Patient must scan their fingerprint to receive medication."
        />
      )}
    </DashboardLayout>
  );
}
