"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import { RWANDA_LOCATION_DATA } from "@/lib/locationData";
import StaffSettings from "@/components/StaffSettings";
import { TrashIcon } from "@/components/Icons";
import FingerprintScanner from "@/components/FingerprintScanner";

export default function ReceptionistDashboard() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"queue" | "search" | "register" | "billing" | "inpatients" | "files" | "recycle_bin" | "settings">("queue");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [trashQueue, setTrashQueue] = useState<any[]>([]);
  const [billingQueue, setBillingQueue] = useState<any[]>([]);
  const [selectedBillVisit, setSelectedBillVisit] = useState<any>(null);
  const [selectedArchive, setSelectedArchive] = useState<any>(null);
  const [archives, setArchives] = useState<any[]>([]);
  const [billForm, setBillForm] = useState({ amount: "", description: "Consultation & Services" });
  const [visitBills, setVisitBills] = useState<any[]>([]);
  const [activeTransfer, setActiveTransfer] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [invoiceSent, setInvoiceSent] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [searchTin, setSearchTin] = useState("");
  const [searchResult, setSearchResult] = useState<any>(null);
  const [searchError, setSearchError] = useState("");
  const [msg, setMsg] = useState("");
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [visitForm, setVisitForm] = useState({ doctorId: "", notes: "" });
  const [regForm, setRegForm] = useState<{
    firstName: string; lastName: string; tin: string; dateOfBirth: string;
    gender: string; phone: string; insurance: string; insuranceCoverage: string; idNumber: string;
    province: string; district: string; sector: string; cell: string;
    profilePicture: string; password: string; fingerprintHash: string;
  }>({ 
    firstName: "", lastName: "", tin: "", dateOfBirth: "", 
    gender: "Female", phone: "", insurance: "", insuranceCoverage: "", idNumber: "", 
    province: "", district: "", sector: "", cell: "",
    profilePicture: "", password: "", fingerprintHash: ""
  });
  const [editInsurance, setEditInsurance] = useState({ insurance: "", insuranceCoverage: "" });
  const [isEditingInsurance, setIsEditingInsurance] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfile, setEditProfile] = useState<any>(null);
  const [regStep, setRegStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  
  // Fingerprint states
  const [showRegScanner, setShowRegScanner] = useState(false);
  const [showBillScanner, setShowBillScanner] = useState(false);
  const [pendingBillId, setPendingBillId] = useState<string | null>(null);
  
  // Locations
  const districts = useMemo(() => {
    const province = RWANDA_LOCATION_DATA.find(p => p.name === regForm.province);
    return province ? province.districts : [];
  }, [regForm.province]);

  const sectors = useMemo(() => {
    const district = districts.find(d => d.name === regForm.district);
    return district ? district.sectors : [];
  }, [districts, regForm.district]);

  useEffect(() => {
    if (regForm.province === "") {
      setRegForm(prev => ({ ...prev, district: "", sector: "" }));
    }
  }, [regForm.province]);

  useEffect(() => {
    if (regForm.district === "") {
      setRegForm(prev => ({ ...prev, sector: "" }));
    }
  }, [regForm.district]);

  const [inpatients, setInpatients] = useState<any[]>([]);
  const [allAdmissions, setAllAdmissions] = useState<any[]>([]);
  const [selectedInpatient, setSelectedInpatient] = useState<any>(null);
  const [stayForm, setStayForm] = useState({ from: "", to: "", rate: 0 });

  const suggestNextTin = useCallback(() => {
    if (!patients.length) return "000000001";
    // Find all numeric TINs that start with 0000
    const nums = patients
      .map(p => p.tin)
      .filter(t => /^\d+$/.test(t))
      .map(t => parseInt(t, 10));
    const max = nums.length > 0 ? Math.max(...nums) : 0;
    const nextValue = max + 1;
    // Format back to string with leading zeros, ensure it at least starts with 0000
    // If max was already high, we just increment. If none, start 000000001
    return nextValue.toString().padStart(9, '0');
  }, [patients]);

  const calculateAge = (dob: string) => {
    if (!dob) return 0;
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    return age;
  };

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };

  const loadInpatients = useCallback(async () => {
    const res = await fetch("/api/admission?status=ACTIVE");
    if (res.ok) setInpatients(await res.json());
  }, []);

  const loadData = useCallback(async () => {
    // Read the current user's hospital BEFORE fetching so we can filter staff
    const stored = localStorage.getItem("hms_user");
    const cu = stored ? JSON.parse(stored) : null;
    const myHospital = cu?.hospitalName || "";

    // Fetch same-hospital staff only (doctors/pharmacists colleagues)
    const staffUrl = myHospital
      ? `/api/staff?hospitalName=${encodeURIComponent(myHospital)}`
      : "/api/staff";

    const [vRes, pRes, sRes, tRes, aRes, trRes, admRes] = await Promise.all([
      fetch("/api/visit"),
      fetch("/api/patient"),
      fetch(staffUrl),          // ← same-hospital only
      fetch("/api/transfer"),
      fetch("/api/daily-report"),
      fetch("/api/visit/trash"),
      fetch("/api/admission")
    ]);
    const [vis, pats, staff, transfers, logs, trashed, adms] = await Promise.all([
      vRes.json(), pRes.json(), sRes.json(), tRes.json(), aRes.json(), trRes.json(), admRes.json()
    ]);

    setQueue(vis.filter((v: any) => v.status !== "COMPLETED" && v.status !== "TRASHED" && v.patient));
    setBillingQueue(vis.filter((v: any) => v.status === "RECEPTION" && v.patient));
    setPatients(pats);
    // Only show doctors from THIS hospital in the assign-doctor dropdown
    setDoctors(staff.filter((s: any) => s.role === "DOCTOR" && s.isApproved));
    setNotifications(transfers.filter((t: any) => t.status === "PENDING"));
    setArchives(logs);
    setTrashQueue(trashed || []);
    setAllAdmissions(adms);
    setInpatients(adms.filter((a: any) => a.status === "ACTIVE"));
  }, []);

  useEffect(() => { 
    loadData(); 
    const interval = setInterval(loadData, 30000); // Auto-refresh every 30s
    const stored = localStorage.getItem("hms_user");
    if (stored) setCurrentUser(JSON.parse(stored));
    return () => clearInterval(interval);
  }, [loadData]);

  useEffect(() => {
    if (tab === "register" && regStep === 1 && !regForm.tin) {
      setRegForm(prev => ({ ...prev, tin: suggestNextTin() }));
    }
  }, [tab, regStep, regForm.tin, suggestNextTin]);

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

  const handlePatientPhotoUpdate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !searchResult) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      setSaving(true);
      const res = await fetch(`/api/patient?id=${searchResult.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePicture: base64 }),
      });
      if (res.ok) {
        setSearchResult({ ...searchResult, profilePicture: base64 });
        flash(`✅ ${t('profileUpdated')}`);
      } else { flash("❌ Failed to update photo."); }
      setSaving(false);
    };
    reader.readAsDataURL(file);
  };

  const openVisitModal = (patient: any) => { setSelectedPatient(patient); setShowVisitModal(true); };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const res = await fetch("/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ patientId: selectedPatient.id, doctorId: visitForm.doctorId || undefined, notes: visitForm.notes, status: visitForm.doctorId ? "CONSULTING" : "CHECKED_IN" }) });
    if (res.ok) { flash(`✅ ${t('visitOnDate').replace('Visit —', 'Visit')} ${t('regSuccess').split('!')[0]}!`); setShowVisitModal(false); setVisitForm({ doctorId: "", notes: "" }); loadData(); }
    else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const handleRegister = async (e: React.FormEvent, fingerprintOverride?: string) => {
    e.preventDefault(); 
    if (regStep === 1) {
      if (!regForm.firstName || !regForm.lastName || !regForm.tin || !regForm.dateOfBirth) { flash(`❌ Required fields missing`); return; }
      setRegStep(2);
      return;
    }
    
    // If we haven't scanned yet, show the scanner
    if (!fingerprintOverride && !(regForm as any).fingerprintHash) {
      setShowRegScanner(true);
      return;
    }

    setSaving(true);
    const payload = { ...regForm };
    if (fingerprintOverride) {
      (payload as any).fingerprintHash = fingerprintOverride;
    }

    const res = await fetch("/api/patient", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (res.ok) {
      const p = await res.json();
      flash(`✅ ${t('patient')} ${t('regSuccess')}`);
      const nextTin = suggestNextTin();
      setRegForm({ 
        firstName: "", lastName: "", tin: nextTin, dateOfBirth: "", 
        gender: "Female", phone: "", insurance: "", insuranceCoverage: "", 
        idNumber: "", 
        province: "", district: "", sector: "", cell: "",
        profilePicture: "", password: "", fingerprintHash: ""
      });
      setRegStep(1);
      setTab("queue"); loadData();
      openVisitModal(p);
    } else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const handleRegScannerComplete = (hash: string, success: boolean) => {
    setShowRegScanner(false);
    if (success) {
      setRegForm(prev => ({ ...prev, fingerprintHash: hash }));
      // We manually construct a fake event to pass to handleRegister
      handleRegister({ preventDefault: () => {} } as React.FormEvent, hash);
    } else {
      flash("❌ Fingerprint registration failed.");
    }
  };

  const handleRegPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => { setRegForm({ ...regForm, profilePicture: reader.result as string }); };
    reader.readAsDataURL(file);
  };

  const handleCancelReg = () => {
    setRegForm({ 
      firstName: "", lastName: "", tin: suggestNextTin(), dateOfBirth: "", 
      gender: "Female", phone: "", insurance: "", insuranceCoverage: "", 
      idNumber: "", 
      province: "", district: "", sector: "", cell: "",
      profilePicture: "", password: "", fingerprintHash: ""
    });
    setRegStep(1);
    setTab("queue");
  };

  const statusBadge = (s: string) => <span className={`badge badge-${s?.toLowerCase()}`}>{t(s?.toLowerCase() as any) || s?.replace("_", " ")}</span>;
  const fmt = (d: string) => new Date(d).toLocaleString("en-RW", { dateStyle: "short", timeStyle: "short" });
 
  const selectBillVisit = async (visit: any) => {
    setSelectedBillVisit(visit);
    setInvoiceSent(false);

    const match = allAdmissions.find(a => a.visitId === visit.id);
    if (match) {
       setStayForm({
          from: match.admittedAt.split('T')[0],
          to: new Date().toISOString().split('T')[0],
          rate: match.dailyRate || 5000
       });
    }

    const [bRes, tRes] = await Promise.all([
      fetch(`/api/bill?visitId=${visit.id}`),
      fetch(`/api/transfer?visitId=${visit.id}`)
    ]);
    const [bills, transfers] = await Promise.all([bRes.json(), tRes.json()]);
    setVisitBills(bills);
    setActiveTransfer(transfers[0] || null);
  };

  const handleSearch = async () => {
    if (!searchTin) return;
    setSaving(true);
    setSearchError("");
    const res = await fetch(`/api/patient?tin=${searchTin}`);
    if (res.ok) {
       const p = await res.json();
       setSearchResult(p);
       setEditInsurance({ insurance: p.insurance || "", insuranceCoverage: p.insuranceCoverage || "" });
    } else {
       setSearchResult(null);
       setSearchError("Patient not found.");
    }
    setSaving(false);
  };

  const handleUpdateInsurance = async () => {
    if (!searchResult) return;
    setSaving(true);
    const res = await fetch(`/api/patient?id=${searchResult.id}`, {
       method: "PATCH",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify(editInsurance)
    });
    if (res.ok) {
       const updated = await res.json();
       setSearchResult(updated);
       setIsEditingInsurance(false);
       flash("✅ Insurance information updated successfully.");
    } else {
       flash("❌ Failed to update insurance.");
    }
    setSaving(false);
  };

  const handleUpdateProfile = async () => {
    if (!searchResult || !editProfile) return;
    setSaving(true);
    const res = await fetch(`/api/patient?id=${searchResult.id}`, {
       method: "PATCH",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify(editProfile)
    });
    if (res.ok) {
       const updated = await res.json();
       setSearchResult(updated);
       setIsEditingProfile(false);
       flash("✅ Patient profile updated successfully.");
    } else {
       flash("❌ Failed to update profile.");
    }
    setSaving(false);
  };

  const handleDeletePatient = async () => {
    if (!searchResult) return;
    if (!confirm("⚠️ PERMANENT DELETE: This will remove the patient and ALL their records (visits, bills, prescriptions) from the system forever. This action cannot be undone. Proceed?")) return;
    
    setSaving(true);
    const res = await fetch(`/api/patient?id=${searchResult.id}`, { method: "DELETE" });
    if (res.ok) {
       flash("✅ Patient and all related records deleted permanently.");
       setSearchResult(null);
       setSearchTin("");
       loadData();
    } else {
       const d = await res.json();
       flash(`❌ ${d.error}`);
    }
    setSaving(false);
  };

  const generateBill = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const res = await fetch("/api/bill", { 
      method: "POST", 
      headers: { "Content-Type": "application/json" }, 
      body: JSON.stringify({ 
        visitId: selectedBillVisit.id, 
        amount: parseFloat(billForm.amount), 
        description: billForm.description,
        hospitalName: currentUser?.hospitalName,
        hospitalType: currentUser?.hospitalType,
        billSource: 'HOSPITAL'
      }) 
    });
    if (res.ok) { flash(`✅ ${t('billGenerated')}`); const br = await fetch(`/api/bill?visitId=${selectedBillVisit.id}`); setVisitBills(await br.json()); }
    else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const handleBillPayClick = (billId: string) => {
    setPendingBillId(billId);
    setShowBillScanner(true);
  };

  const handleBillScannerComplete = async (hash: string, success: boolean) => {
    setShowBillScanner(false);
    if (success && pendingBillId) {
      await markBillPaid(pendingBillId);
      setPendingBillId(null);
    } else if (!success) {
      flash("❌ Biometric verification failed.");
      setPendingBillId(null);
    }
  };

  const markBillPaid = async (billId: string) => {
    await fetch(`/api/bill?id=${billId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "PAID" }) });
    const idToFetch = selectedBillVisit?.id || selectedInpatient?.visitId;
    if (idToFetch) {
       const br = await fetch(`/api/bill?visitId=${idToFetch}`);
       setVisitBills(await br.json());
    }
    flash(t('billPaidSuccess'));
  };

  const sendToPharmacy = async (vId?: string) => {
    const id = vId || selectedBillVisit?.id;
    if (!id) return;
    if (visitBills.some(b => b.status === "UNPAID") || visitBills.length === 0) { flash(t('settleServiceFirst')); return; }
    const res = await fetch(`/api/visit?id=${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "PHARMACY" }) });
    if (res.ok) { flash(t('patientSentPharmacy')); setSelectedBillVisit(null); setSelectedInpatient(null); loadData(); }
  };

  // Inpatient specific
  const selectInpatient = async (adm: any) => {
     setSelectedInpatient(adm);
     setStayForm({
        from: adm.admittedAt.split('T')[0],
        to: new Date().toISOString().split('T')[0],
        rate: adm.dailyRate || 5000
     });
     const bRes = await fetch(`/api/bill?visitId=${adm.visitId}`);
     setVisitBills(await bRes.json());
  };



  const calculateStayBill = (adm: any) => {
     const start = new Date(adm.admittedAt);
     const end = new Date();
     const diffTime = Math.max(0, end.getTime() - start.getTime());
     const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
     return { days: diffDays, total: diffDays * adm.dailyRate };
  };

  const generateStayBill = async () => {
      const visitId = selectedBillVisit?.id || selectedInpatient?.visitId;
      if (!visitId) return;
      const start = new Date(stayForm.from);
      const end = new Date(stayForm.to);
      const diffTime = Math.max(0, end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
      const total = diffDays * (stayForm.rate || 5000);

      setSaving(true);
      const res = await fetch("/api/bill", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
            visitId,
            amount: total,
            description: `Hospital Stay: ${diffDays} days (${stayForm.from} to ${stayForm.to}) at ${stayForm.rate} RWF/day`
         })
      });
      if (res.ok) {
         flash("✅ Stay bill generated & Invoice created.");
         const br = await fetch(`/api/bill?visitId=${visitId}`);
         setVisitBills(await br.json());
      }
      setSaving(false);
   };

   const generateServiceBill = async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!selectedBillVisit?.id) return;
      if (!billForm.amount || !billForm.description) { flash("❌ Please fill in amount and description."); return; }
      
      setSaving(true);
      const res = await fetch("/api/bill", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
            visitId: selectedBillVisit.id,
            amount: parseFloat(billForm.amount),
            description: billForm.description
         })
      });
      if (res.ok) {
         flash("✅ Service bill generated.");
         const br = await fetch(`/api/bill?visitId=${selectedBillVisit.id}`);
         setVisitBills(await br.json());
         setBillForm({ amount: "", description: "Consultation & Services" });
      }
      setSaving(false);
   };

  const approveDischarge = async (visitId?: string, admissionId?: string) => {
     const vId = visitId || selectedInpatient?.visitId;
     const aId = admissionId || selectedInpatient?.id;
     if (!vId || !aId) return;

     if (visitBills.some(b => b.status === "UNPAID")) { flash("❌ Pay bills before discharge."); return; }
     setSaving(true);
     // 1. Mark Admission as DISCHARGED (Final archived state in history)
     const admRes = await fetch(`/api/admission?id=${aId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED" })
     });
     if (admRes.ok) {
        flash("✅ Discharge Approved. Sending to Pharmacy...");
        // 2. Transition Visit to Pharmacy
        await sendToPharmacy(vId);
     }
     setSaving(false);
  };

  const handleClearQueue = async () => {
    if (!confirm(t('clearQueueWarn'))) return;
    setSaving(true);
    const res = await fetch("/api/visit/trash", { method: "POST" });
    if (res.ok) { flash(t('queueCleared')); loadData(); }
    setSaving(false);
  };

  const handleSaveReport = async () => {
    if (!currentUser) return;
    setSaving(true);
    const res = await fetch("/api/daily-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receptionistId: currentUser.id, receptionistName: `${currentUser.firstName} ${currentUser.lastName}` })
    });
    if (res.ok) {
      flash(t('reportSaved'));
      loadData();
      if (confirm(t('confirmClear'))) handleClearQueue();
    } else { flash("❌ Failed to save report."); }
    setSaving(false);
  };

  const handleDeleteVisit = async (visitId: string) => {
    if (!confirm(t('deleteVisitWarn') || "Delete this visit?")) return;
    setSaving(true);
    const res = await fetch(`/api/visit?id=${visitId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "TRASHED" }) });
    if (res.ok) { flash("✅ Visit moved to recycle bin."); loadData(); }
    setSaving(false);
  };

  const handlePermanentDelete = async (visitId: string) => {
    if (!confirm("Permanently delete this record? This cannot be undone.")) return;
    setSaving(true);
    const res = await fetch(`/api/visit?id=${visitId}`, { method: "DELETE" });
    if (res.ok) { flash("✅ Visit permanently deleted."); loadData(); }
    setSaving(false);
  };

  const handleEmptyTrash = async () => {
    if (!confirm("Empty the entire recycle bin? All records will be lost forever.")) return;
    setSaving(true);
    const res = await fetch("/api/visit/trash", { method: "DELETE" });
    if (res.ok) { flash("✅ Recycle bin emptied."); loadData(); }
    setSaving(false);
  };

  const navItems = [
    { label: t('todaysQueueLabel'), icon: "📋", active: tab === "queue", badge: queue.length, onClick: () => setTab("queue") },
    { label: t('billingPayments'), icon: "💳", active: tab === "billing", onClick: () => setTab("billing"), badge: billingQueue.length + notifications.length },
    { label: t('admissions'), icon: "🛌", active: tab === "inpatients", onClick: () => { setTab("inpatients"); setSelectedInpatient(null); }, badge: inpatients.length },
    { label: t('files'), icon: "📂", active: tab === "files", onClick: () => setTab("files") },
    { label: t('searchPatient'), icon: "🔍", active: tab === "search", onClick: () => setTab("search") },
    { label: t('registerPatientItem'), icon: "➕", active: tab === "register", onClick: () => { setTab("register"); setRegStep(1); } },
    { label: t('recycleBin'), icon: <TrashIcon size={18} />, active: tab === "recycle_bin", badge: trashQueue.length, onClick: () => setTab("recycle_bin") },
    { label: t('settings'), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];

  const actions = (
    <div style={{ position: 'relative' }}>
      <button className="btn btn-secondary btn-sm" style={{ position: 'relative' }} onClick={() => setShowNotifications(!showNotifications)}>
        🔔 {notifications.length > 0 && <span style={{ position: 'absolute', top: '-5px', right: '-5px', background: 'red', color: 'white', borderRadius: '50%', padding: '0 5px' }}>{notifications.length}</span>}
      </button>
    </div>
  );

  return (
    <DashboardLayout requiredRole="RECEPTIONIST" title={t('roleReceptionist')} navItems={navItems} actions={actions}>
      {msg && <div className={`alert ${msg.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "queue" && (
        <>
          <div className="stats-grid">
            {[{ icon: "🔄", v: queue.length, l: t('activeVisits') }, { icon: "⏳", v: queue.filter(v => v.status === "CHECKED_IN").length, l: t('waiting') }, { icon: "🩺", v: queue.filter(v => v.status === "CONSULTING").length, l: t('consulting') }, { icon: "🛌", v: inpatients.length, l: t('admitted') }].map(s => (
              <div key={s.l as string} className="stat-card"><div className="stat-icon">{s.icon}</div><div className="stat-value">{s.v}</div><div className="stat-label">{s.l}</div></div>
            ))}
          </div>
          <div className="table-wrap">
            <div className="table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <span style={{ fontWeight: 800, color: 'var(--primary)', letterSpacing: '0.05rem', textTransform: 'uppercase' }}>{t('activeVisits')}</span>
               <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setTab("recycle_bin")}><TrashIcon size={14} /> {t('recycleBin')}</button>
                  <button className="btn btn-secondary btn-sm" onClick={handleSaveReport} disabled={saving}>{t('saveReport')}</button>
                  <button className="btn btn-primary btn-sm" onClick={() => setTab("search")}>+ {t('newVisit')}</button>
               </div>
            </div>
            <table className="data-table">
               <thead><tr><th>{t('patient')}</th><th>{t('status')}</th><th>{t('actions')}</th></tr></thead>
               <tbody>
                  {queue.filter((v: any) => v.patient).map((v: any) => (
                    <tr key={v.id}>
                       <td>
                         <div style={{ fontWeight: 700 }}>{v.patient?.firstName} {v.patient?.lastName}</div>
                         <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>TIN: {v.patient?.tin} | {v.patient?.phone}</div>
                       </td>
                       <td>{statusBadge(v.status)}</td>
                       <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => openVisitModal(v.patient)}>{t('newVisit')}</button>
                            <button className="btn btn-error btn-sm" onClick={() => handleDeleteVisit(v.id)} title="Delete Visit" style={{ padding: '0 8px', background: '#fee2e2', color: '#dc2626', border: 'none' }}><TrashIcon size={14} /></button>
                          </div>
                       </td>
                    </tr>
                  ))}
                  {queue.filter((v: any) => v.patient).length === 0 && (
                    <tr>
                       <td colSpan={3} style={{ textAlign: 'center', padding: '3rem', opacity: 0.5 }}>
                          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>📋</div>
                          <p>No active visits in the queue.</p>
                       </td>
                    </tr>
                  )}
               </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "billing" && (
        <div className="split-panel">
          <div className="panel-list">
             <div className="panel-list-header"><span>Billing Queue</span></div>
             {billingQueue.map((v: any) => (
                <div key={v.id} className={`panel-list-item${selectedBillVisit?.id === v.id ? " selected" : ""}`} onClick={() => selectBillVisit(v)}>
                   {v.patient?.firstName} {v.patient?.lastName}
                </div>
             ))}
             {billingQueue.length === 0 && <p style={{ padding: '1rem', opacity: 0.5 }}>No pending bills.</p>}
          </div>
          <div className="detail-panel">
             {selectedBillVisit ? (
                <>
                    {selectedBillVisit && allAdmissions.find(a => a.visitId === selectedBillVisit.id) && (
                       <div style={{ background: 'var(--surface)', padding: '1.25rem', borderRadius: '15px', border: '1px solid var(--border)', marginBottom: '1.5rem' }}>
                          <div style={{ fontWeight: 700, marginBottom: '1rem', fontSize: '0.9rem', textTransform: 'uppercase', opacity: 0.6 }}>🏨 Hospital Stay Settlement</div>
                          <div className="info-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                             <div className="form-group">
                                <label className="form-label">{t('fromDate')}</label>
                                <input type="date" className="input-base" value={stayForm.from} onChange={e => setStayForm({ ...stayForm, from: e.target.value })} />
                             </div>
                             <div className="form-group">
                                <label className="form-label">{t('toDate')}</label>
                                <input type="date" className="input-base" value={stayForm.to} onChange={e => setStayForm({ ...stayForm, to: e.target.value })} />
                             </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
                             <div className="form-group" style={{ flex: 1 }}>
                                <label className="form-label">{t('dailyBedRate')}</label>
                                <input type="number" className="input-base" value={stayForm.rate} onChange={e => setStayForm({ ...stayForm, rate: parseInt(e.target.value) || 0 })} />
                             </div>

                             <button className="btn btn-primary" style={{ height: '42px' }} onClick={generateStayBill} disabled={saving}>💰 {t('generateInvoice')}</button>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px dashed var(--border)' }}>
                             <span style={{ fontSize: '0.85rem', opacity: 0.7 }}>{t('calculatedTotal')}</span>
                             <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                               {(Math.ceil(Math.max(0, new Date(stayForm.to).getTime() - new Date(stayForm.from).getTime()) / (1000 * 60 * 60 * 24)) || 1) * (stayForm.rate || 0)} RWF
                             </span>
                          </div>
                       </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', padding: '1rem', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                       <div>
                          <div style={{ fontSize: '0.8rem', opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('insurance')}</div>
                          <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--primary)' }}>{selectedBillVisit.patient?.insurance || "None"}</div>
                       </div>
                       <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.8rem', opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t('coveragePercent')}</div>
                          <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--secondary)' }}>{selectedBillVisit.patient?.insuranceCoverage || "0"}%</div>
                       </div>
                    </div>

                    <div style={{ background: 'var(--surface)', padding: '1.25rem', borderRadius: '15px', border: '1px solid var(--border)', marginBottom: '1.5rem' }}>
                        <div style={{ fontWeight: 700, marginBottom: '1rem', fontSize: '0.9rem', textTransform: 'uppercase', opacity: 0.6 }}>💸 Service & Consultation Billing</div>
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                           <button className="btn btn-secondary btn-sm" onClick={() => setBillForm({ amount: "5000", description: "Standard Consultation Fee" })}>+ Consultation</button>
                           <button className="btn btn-secondary btn-sm" onClick={() => setBillForm({ amount: "2000", description: "Medical File Opening" })}>+ File Fee</button>
                        </div>
                        <form onSubmit={generateServiceBill} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.75rem', alignItems: 'flex-end' }}>
                           <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label">{t('description')}</label>
                              <input className="input-base" placeholder="e.g. Consultation" value={billForm.description} onChange={e => setBillForm({ ...billForm, description: e.target.value })} required />
                           </div>
                           <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label">{t('amountRwf')}</label>
                              <input type="number" className="input-base" placeholder="Amount" value={billForm.amount} onChange={e => setBillForm({ ...billForm, amount: e.target.value })} required />
                           </div>
                           <button type="submit" className="btn btn-primary" style={{ height: '42px' }} disabled={saving}>Add Bill</button>
                        </form>
                     </div>

                    <div className="section-title">⌛ {t('billingRecords') || "Billing Records"}</div>
                    {visitBills.map((b: any) => (
                      <div key={b.id} className="rx-item">
                         <span>{b.description} ({b.amount} RWF)</span>
                         {b.status === "UNPAID" ? <button className="btn btn-success btn-sm" onClick={() => handleBillPayClick(b.id)}>Pay</button> : <span className="badge badge-paid">PAID</span>}
                      </div>
                   ))}
                   {visitBills.length === 0 && <p style={{ opacity: 0.5 }}>No bills generated yet.</p>}
                   <hr className="divider" />
                   {allAdmissions.find(a => a.visitId === selectedBillVisit.id && a.status === "DISCHARGED") ? (
                      <button 
                        className="btn btn-primary" 
                        style={{ width: "100%", height: "50px", fontSize: "1.1rem" }} 
                        onClick={() => approveDischarge(selectedBillVisit.id, allAdmissions.find(a => a.visitId === selectedBillVisit.id)?.id)}
                        disabled={saving || visitBills.some(b => b.status === "UNPAID")}
                      >
                         ✅ Approve Discharge & Send to Pharmacy
                      </button>
                   ) : (
                      <button className="btn btn-success" style={{ width: "100%" }} onClick={() => sendToPharmacy()}>Send to Pharmacy</button>
                   )}
                </>
             ) : (
                <div className="empty-state"><div className="empty-icon">👈</div><p>Select a patient to process payments.</p></div>
             )}
          </div>
        </div>
      )}

      {tab === "inpatients" && (
        <div className="split-panel">
          <div className="panel-list">
             <div className="panel-list-header"><span>{t('activeAdmissions')}</span></div>
             {inpatients.map((adm: any) => (
                <div key={adm.id} className={`panel-list-item${selectedInpatient?.id === adm.id ? " selected" : ""}`} onClick={() => selectInpatient(adm)}>
                   <div style={{ fontWeight: 600 }}>{adm.patient?.firstName} {adm.patient?.lastName}</div>
                   <div style={{ fontSize: "0.75rem", opacity: 0.6 }}>{adm.ward} - {adm.bed}</div>
                </div>
             ))}
             {inpatients.length === 0 && <p style={{ padding: '1rem', opacity: 0.5 }}>No active admissions.</p>}
          </div>
          <div className="detail-panel">
             {selectedInpatient ? (
                <>
                   <div className="section-title">🏨 {selectedInpatient.patient?.firstName} {selectedInpatient.patient?.lastName}</div>
                    <div className="info-grid" style={{ marginBottom: '1.5rem' }}>
                       <div className="info-item"><label>{t('ward')}</label><span>{selectedInpatient.ward}</span></div>
                       <div className="info-item"><label>{t('bedNumber')}</label><span>{selectedInpatient.bed}</span></div>
                       <div className="info-item"><label>{t('admissionDate')}</label><span>{fmt(selectedInpatient.admittedAt)}</span></div>
                       <div className="info-item"><label>{t('dailyRate')}</label><span>{selectedInpatient.dailyRate} RWF/day</span></div>
                    </div>

                    <div className="section-title" style={{ marginBottom: "1rem" }}>
                       <span>📜 Stay Billing History</span>
                    </div>
                    {visitBills.filter(b => b.description.includes("Stay")).map(b => (
                       <div key={b.id} className="rx-item">
                          <span>{b.description} ({b.amount} RWF)</span>
                          <span className={`badge badge-${b.status.toLowerCase()}`}>{b.status}</span>
                       </div>
                    ))}
                    {visitBills.filter(b => b.description.includes("Stay")).length === 0 && <p style={{ opacity: 0.5 }}>No invoices generated for this stay yet.</p>}
                    {visitBills.some(b => b.status === "UNPAID") && <p style={{ color: "red", fontSize: "0.8rem", marginTop: "0.5rem" }}>Settlement required before discharge approval.</p>}
                </>
             ) : (
                <div className="empty-state"><div className="empty-icon">🛌</div><p>Select an inpatient to manage discharge and billing.</p></div>
             )}
          </div>
        </div>
      )}

      {tab === "search" && (
        <div className="detail-panel">
           <div className="search-bar" style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
              <input className="input-base" placeholder="Search TIN or National ID..." value={searchTin} onChange={e => { setSearchTin(e.target.value); setSearchResult(null); setSearchError(""); }} />
              <button className="btn btn-primary" onClick={handleSearch}>Search</button>
           </div>
           {searchResult && (
              <div className="glass-panel" style={{ padding: '2rem' }}>
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', gap: '2rem' }}>
                    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                       <div style={{ position: 'relative', width: '100px', height: '100px', borderRadius: '20px', overflow: 'hidden', border: '3px solid var(--border)', background: 'var(--surface-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {searchResult.profilePicture ? (
                            <img src={searchResult.profilePicture} alt="Patient" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <span style={{ fontSize: '2.5rem', opacity: 0.3 }}>👤</span>
                          )}
                          <label style={{ position: 'absolute', inset: 0, cursor: 'pointer', background: 'rgba(0,0,0,0)', transition: 'background 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="photo-hover-overlay">
                             <input type="file" hidden accept="image/*" onChange={handlePatientPhotoUpdate} />
                             <span className="photo-edit-label" style={{ color: 'white', fontWeight: 700, fontSize: '0.7rem', opacity: 0, textTransform: 'uppercase' }}>Edit</span>
                          </label>
                       </div>
                       <div>
                          {!isEditingProfile ? (
                            <>
                              <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800 }}>{searchResult.firstName} {searchResult.lastName}</h2>
                              <p style={{ opacity: 0.6, fontSize: '1.1rem', margin: '0.2rem 0' }}>TIN: {searchResult.tin} · {searchResult.phone}</p>
                              <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>Registered {new Date(searchResult.createdAt).toLocaleDateString()}</div>
                            </>
                          ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                               <input className="input-base" placeholder="First Name" value={editProfile.firstName} onChange={e => setEditProfile({...editProfile, firstName: e.target.value})} />
                               <input className="input-base" placeholder="Last Name" value={editProfile.lastName} onChange={e => setEditProfile({...editProfile, lastName: e.target.value})} />
                               <input className="input-base" placeholder="Phone" value={editProfile.phone} onChange={e => setEditProfile({...editProfile, phone: e.target.value})} />
                               <div style={{ fontSize: '0.8rem', opacity: 0.5, display: 'flex', alignItems: 'center' }}>TIN: {searchResult.tin}</div>
                            </div>
                          )}
                       </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        {!isEditingProfile ? (
                           <button className="btn btn-secondary" onClick={() => { setIsEditingProfile(true); setEditProfile({...searchResult}); }}>✏️ Edit Profile</button>
                        ) : (
                           <>
                              <button className="btn btn-primary" onClick={handleUpdateProfile} disabled={saving}>Save Changes</button>
                              <button className="btn btn-secondary" onClick={() => setIsEditingProfile(false)}>Cancel</button>
                           </>
                        )}
                        <button className="btn btn-primary" onClick={() => openVisitModal(searchResult)}>➕ New Visit</button>
                        {!isEditingProfile && (
                           <button className="btn btn-error" onClick={handleDeletePatient} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><TrashIcon size={16} /> Delete Patient</button>
                        )}
                    </div>
                 </div>

                 {!isEditingProfile ? (
                    <div className="info-grid" style={{ marginBottom: '2.5rem' }}>
                       <div className="info-item"><label>{t('gender')}</label><span>{searchResult.gender}</span></div>
                       <div className="info-item"><label>{t('dob')}</label><span>{searchResult.dateOfBirth}</span></div>
                       <div className="info-item"><label>{t('nationalId')}</label><span>{searchResult.idNumber || "N/A"}</span></div>
                       <div className="info-item"><label>{t('province')}</label><span>{searchResult.province || "N/A"}</span></div>
                       <div className="info-item"><label>{t('district')}</label><span>{searchResult.district || "N/A"}</span></div>
                       <div className="info-item"><label>{t('sector')}</label><span>{searchResult.sector || "N/A"}</span></div>
                       <div className="info-item"><label>{t('cell')}</label><span>{searchResult.cell || "N/A"}</span></div>
                    </div>
                 ) : (
                    <div className="form-grid" style={{ marginBottom: '2.5rem', background: 'var(--surface)', padding: '1.5rem', borderRadius: '15px' }}>
                       <div className="form-group"><label className="form-label">{t('gender')}</label>
                          <select className="select-base" value={editProfile.gender} onChange={e => setEditProfile({...editProfile, gender: e.target.value})}>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                          </select>
                       </div>
                       <div className="form-group"><label className="form-label">{t('dob')}</label><input type="date" className="input-base" value={editProfile.dateOfBirth} onChange={e => setEditProfile({...editProfile, dateOfBirth: e.target.value})} /></div>
                       <div className="form-group"><label className="form-label">{t('nationalId')}</label><input className="input-base" value={editProfile.idNumber} onChange={e => setEditProfile({...editProfile, idNumber: e.target.value})} /></div>
                       <div className="form-group"><label className="form-label">{t('province')}</label>
                          <select className="select-base" value={editProfile.province} onChange={e => setEditProfile({...editProfile, province: e.target.value, district: "", sector: "" })}>
                             <option value="">Select Province</option>
                             {RWANDA_LOCATION_DATA.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                          </select>
                       </div>
                       <div className="form-group"><label className="form-label">{t('district')}</label>
                          <select className="select-base" value={editProfile.district} onChange={e => setEditProfile({...editProfile, district: e.target.value, sector: "" })} disabled={!editProfile.province}>
                             <option value="">Select District</option>
                             {RWANDA_LOCATION_DATA.find(p => p.name === editProfile.province)?.districts.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                          </select>
                       </div>
                       <div className="form-group"><label className="form-label">{t('sector')}</label>
                          <select className="select-base" value={editProfile.sector} onChange={e => setEditProfile({...editProfile, sector: e.target.value})} disabled={!editProfile.district}>
                             <option value="">Select Sector</option>
                             {RWANDA_LOCATION_DATA.find(p => p.name === editProfile.province)?.districts.find(d => d.name === editProfile.district)?.sectors.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                          </select>
                       </div>
                       <div className="form-group"><label className="form-label">{t('cell')}</label>
                          <input className="input-base" placeholder="Cell" value={editProfile.cell} onChange={e => setEditProfile({...editProfile, cell: e.target.value})} />
                       </div>
                    </div>
                 ) }

                 <div style={{ background: 'var(--surface)', padding: '1.5rem', borderRadius: '15px', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                       <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>🛡️ Insurance Management</h3>
                       {!isEditingInsurance && (
                          <button className="btn btn-secondary btn-sm" onClick={() => setIsEditingInsurance(true)}>✏️ Edit</button>
                       )}
                    </div>

                    {!isEditingInsurance ? (
                       <div style={{ display: 'flex', gap: '2rem' }}>
                          <div className="info-item"><label>{t('insuranceName') || "Insurance Name"}</label><span>{searchResult.insurance || "None"}</span></div>
                          <div className="info-item"><label>{t('coveragePercent')}</label><span>{searchResult.insuranceCoverage || "0"}%</span></div>
                       </div>
                    ) : (
                       <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto auto', gap: '1rem', alignItems: 'flex-end' }}>
                          <div className="form-group">
                             <label className="form-label">{t('insuranceName') || "Insurance Name"}</label>
                             <input className="input-base" value={editInsurance.insurance} onChange={e => setEditInsurance({...editInsurance, insurance: e.target.value})} placeholder="e.g. RSSB" />
                          </div>
                          <div className="form-group">
                             <label className="form-label">{t('coveragePercent')}</label>
                             <input className="input-base" type="number" value={editInsurance.insuranceCoverage} onChange={e => setEditInsurance({...editInsurance, insuranceCoverage: e.target.value})} placeholder="85" />
                          </div>
                          <button className="btn btn-primary" style={{ height: '42px' }} onClick={handleUpdateInsurance} disabled={saving}>Save</button>
                          <button className="btn btn-secondary" style={{ height: '42px' }} onClick={() => setIsEditingInsurance(false)}>Cancel</button>
                       </div>
                    )}
                    <p style={{ marginTop: '1rem', fontSize: '0.8rem', opacity: 0.5 }}>Changing insurance here will update the patient's personal profile but will not affect bills already generated for previous visits.</p>
                 </div>
              </div>
           )}
           {searchError && <div className="alert alert-error">{searchError}</div>}
        </div>
      )}

      {tab === "register" && (
         <div className="detail-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 className="section-title" style={{ margin: 0 }}>📝 {t('registerPatientItem')}</h2>
              <div className="badge" style={{ background: 'var(--primary)', color: 'white' }}>Step {regStep} of 2</div>
            </div>

            <form onSubmit={handleRegister}>
               {regStep === 1 ? (
                 <>
                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                      <div className="form-group">
                        <label className="form-label">{t('firstName')}</label>
                        <input className="input-base" placeholder="First Name" value={regForm.firstName} onChange={e => setRegForm({...regForm, firstName: e.target.value})} required />
                      </div>
                      <div className="form-group">
                        <label className="form-label">{t('lastName')}</label>
                        <input className="input-base" placeholder="Last Name" value={regForm.lastName} onChange={e => setRegForm({...regForm, lastName: e.target.value})} required />
                      </div>
                   </div>

                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                     <div className="form-group">
                       <label className="form-label">{t('tin')} (Auto-generated)</label>
                       <input className="input-base" placeholder="TIN" value={regForm.tin} readOnly style={{ background: 'var(--surface)', cursor: 'not-allowed', opacity: 0.8 }} />
                     </div>
                     <div className="form-group">
                       <label className="form-label">{t('dob')}</label>
                       <input type="date" className="input-base" value={regForm.dateOfBirth} onChange={e => setRegForm({...regForm, dateOfBirth: e.target.value})} required />
                     </div>
                   </div>

                   {calculateAge(regForm.dateOfBirth) >= 18 && (
                     <div className="form-group" style={{ marginBottom: '1rem' }}>
                        <label className="form-label">{t('nationalIdAdult')}</label>
                        <input className="input-base" placeholder="1 19XX 8 XXXX XXX X XX" value={regForm.idNumber} onChange={e => setRegForm({...regForm, idNumber: e.target.value})} required />
                     </div>
                   )}

                   <div style={{ display: 'grid', gridTemplateColumns: regForm.insurance ? '1fr 1fr' : '1fr', gap: '1rem', marginBottom: '1rem', transition: 'all 0.3s ease' }}>
                      <div className="form-group">
                        <label className="form-label">{t('insurance')}</label>
                        <input className="input-base" placeholder="e.g. RSSB, MMI, Britam..." value={regForm.insurance} onChange={e => setRegForm({...regForm, insurance: e.target.value})} />
                      </div>
                      {regForm.insurance && (
                        <div className="form-group" style={{ animation: 'slideIn 0.3s ease-out' }}>
                          <label className="form-label">{t('coveragePercent')}</label>
                          <input className="input-base" placeholder="e.g. Patient pays 15%" value={regForm.insuranceCoverage} onChange={e => setRegForm({...regForm, insuranceCoverage: e.target.value})} />
                        </div>
                      )}
                   </div>

                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                     <div className="form-group">
                        <label className="form-label">{t('gender')}</label>
                        <select className="input-base" value={regForm.gender} onChange={e => setRegForm({...regForm, gender: e.target.value})}>
                           <option value="Male">Male</option>
                           <option value="Female">Female</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">{t('phone')}</label>
                        <input className="input-base" placeholder="+250 7XX XXX XXX" value={regForm.phone} onChange={e => setRegForm({...regForm, phone: e.target.value})} />
                      </div>
                   </div>

                    <div style={{ padding: '1rem', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.5rem' }}>
                       <label className="form-label" style={{ marginBottom: '1rem', display: 'block', fontWeight: 700 }}>📍 {t('homeAddress')}</label>
                       <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                         <div className="form-group">
                            <select className="input-base" value={regForm.province} onChange={e => setRegForm({...regForm, province: e.target.value})}>
                               <option value="">-- {t('province')} --</option>
                               {RWANDA_LOCATION_DATA.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                            </select>
                         </div>
                         <div className="form-group">
                            <select className="input-base" value={regForm.district} onChange={e => setRegForm({...regForm, district: e.target.value})} disabled={!regForm.province}>
                               <option value="">-- {t('district')} --</option>
                               {districts.map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                            </select>
                         </div>
                       </div>
                       <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                         <div className="form-group">
                            <select className="input-base" value={regForm.sector} onChange={e => setRegForm({...regForm, sector: e.target.value})} disabled={!regForm.district}>
                               <option value="">-- {t('sector')} --</option>
                               {sectors.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                            </select>
                         </div>
                         <div className="form-group">
                            <input className="input-base" placeholder={t('cell')} value={regForm.cell} onChange={e => setRegForm({...regForm, cell: e.target.value})} />
                         </div>
                       </div>
                    </div>
                    <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                       <label className="form-label">{t('passwordLabel')}</label>
                       <input type="password" className="input-base" placeholder="Initial Password" value={regForm.password} onChange={e => setRegForm({...regForm, password: e.target.value})} required />
                    </div>

                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                      <button type="button" className="btn btn-secondary" style={{ height: '50px', fontSize: '1.1rem' }} onClick={handleCancelReg}>
                        {t('cancelBtn')}
                      </button>
                      <button type="submit" className="btn btn-primary" style={{ height: '50px', fontSize: '1.1rem' }}>
                        {t('nextStep')}
                      </button>
                   </div>
                 </>
               ) : (
                 <div style={{ textAlign: 'center' }}>
                    <div className="section-title" style={{ justifyContent: 'center', marginBottom: '2rem' }}>{t('regStep2')}</div>
                    
                    <div style={{ 
                      width: '200px', height: '200px', 
                      margin: '0 auto 2rem', 
                      borderRadius: '20px', 
                      border: '3px dashed var(--border)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      overflow: 'hidden',
                      background: 'var(--surface)'
                    }}>
                      {regForm.profilePicture ? (
                        <img src={regForm.profilePicture} alt="Patient" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{ fontSize: '3rem', opacity: 0.2 }}>👤</span>
                      )}
                    </div>

                    <label className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '2rem' }}>
                       {t('browsePatientPhoto')}
                       <input type="file" hidden accept="image/*" onChange={handleRegPhotoChange} />
                    </label>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                       <button type="button" className="btn btn-secondary" onClick={() => setRegStep(1)}>{t('cancelBtn')}</button>
                       <button type="submit" className="btn btn-success" disabled={saving}>
                         {saving ? t('submitting') : t('registerPatientBtn')}
                       </button>
                    </div>
                 </div>
               )}
            </form>
         </div>
      )}

      {tab === "recycle_bin" && (
        <div className="detail-panel">
          <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><TrashIcon size={20} /> {t('recycleBin')}</span>
            {trashQueue.length > 0 && <button className="btn btn-error btn-sm" onClick={handleEmptyTrash}>{t('emptyBin') || "Empty Bin"}</button>}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{t('patient')}</th><th>{t('deletedAt')}</th><th>{t('actions')}</th></tr></thead>
              <tbody>
                {trashQueue.map((v: any) => (
                  <tr key={v.id}>
                    <td><strong>{v.patient?.firstName} {v.patient?.lastName}</strong></td>
                    <td>{fmt(v.updatedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-success btn-sm" onClick={async () => {
                          await fetch(`/api/visit?id=${v.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'CHECKED_IN' }) });
                          loadData();
                          flash("✅ Visit restored to queue.");
                        }}>Restore</button>
                        <button className="btn btn-error btn-sm" onClick={() => handlePermanentDelete(v.id)} style={{ padding: '0 8px', background: '#fee2e2', color: '#dc2626', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><TrashIcon size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {trashQueue.length === 0 && <tr><td colSpan={3} style={{ textAlign: 'center', opacity: 0.5 }}>Recycle bin is empty.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "files" && (
        <div className="detail-panel">
          <div className="section-title">📂 {t('dailyArchive')}</div>
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
            {archives.map((log: any) => (
              <div key={log.id} className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setSelectedArchive(log)}>
                <div className="stat-icon">📄</div>
                <div className="stat-value">{log.visitsCount} {t('visits')}</div>
                <div className="stat-label">{new Date(log.date).toLocaleDateString()}</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '0.5rem' }}>{t('revenue')}: {log.totalRevenue} RWF</div>
              </div>
            ))}
          </div>
          {archives.length === 0 && <p style={{ opacity: 0.5 }}>No daily reports archived yet.</p>}
        </div>
      )}

      {showVisitModal && selectedPatient && (
         <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowVisitModal(false)}>
            <div className="modal" style={{ maxWidth: '450px' }}>
               <h3 className="modal-title">Start Visit: {selectedPatient.firstName}</h3>
               <div className="form-group" style={{ marginBottom: "1rem" }}>
                  <label className="form-label">Assign Doctor</label>
                  <select className="input-base" value={visitForm.doctorId} onChange={e => setVisitForm({...visitForm, doctorId: e.target.value})}>
                     <option value="">No Doctor (Triage only)</option>
                     {doctors.map(d => (
                       <option key={d.id} value={d.id} style={{ color: d.isOnline ? '#22c55e' : 'inherit' }}>
                         Dr. {d.lastName} ({d.hospitalName}) — {d.isOnline ? '🟢 Online' : '⚪ Offline'}
                       </option>
                     ))}
                  </select>
               </div>
               <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                  <label className="form-label">Visit Notes</label>
                  <textarea className="textarea-base" placeholder="Reason for visit..." value={visitForm.notes} onChange={e => setVisitForm({...visitForm, notes: e.target.value})} />
               </div>
               <div className="form-actions">
                  <button className="btn btn-secondary" onClick={() => setShowVisitModal(false)}>Cancel</button>
                  <button className="btn btn-success" onClick={handleCreateVisit} disabled={saving}>Confirm Visit</button>
               </div>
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
      {showRegScanner && (
        <FingerprintScanner
          mode="register"
          onComplete={handleRegScannerComplete}
          onCancel={() => setShowRegScanner(false)}
          onSkip={() => handleRegScannerComplete('SKIPPED', true)}
          title="Register Patient Fingerprint"
          subtitle="Please ask the patient to place their finger on the scanner to finalize registration."
        />
      )}

      {showBillScanner && (
        <FingerprintScanner
          mode="verify"
          targetHash={selectedBillVisit?.patient?.fingerprintHash || selectedInpatient?.patient?.fingerprintHash}
          onComplete={handleBillScannerComplete}
          onCancel={() => { setShowBillScanner(false); setPendingBillId(null); }}
          onSkip={() => handleBillScannerComplete('SKIPPED', true)}
          title="Verify Patient Identity"
          subtitle="Patient must scan their fingerprint to approve this payment."
        />
      )}
    </DashboardLayout>
  );
}
