"use client";
import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import * as XLSX from "xlsx";
import { TrashIcon } from "@/components/Icons";

type Tab = "overview" | "staff" | "patients" | "visits" | "approvals" | "requests" | "reports" | "settings";

interface Stats { patients: number; newToday: number; staff: number; todayVisits: number; activeVisits: number; pendingApprovals: number; pendingRequests: number; openReports: number; }

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("overview");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [stats, setStats] = useState<Stats>({ patients: 0, newToday: 0, staff: 0, todayVisits: 0, activeVisits: 0, pendingApprovals: 0, pendingRequests: 0, openReports: 0 });
  const [staffList, setStaffList] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [profileRequests, setProfileRequests] = useState<any[]>([]);
  const [problemReports, setProblemReports] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ 
    firstName: "", 
    lastName: "", 
    email: "", 
    password: "", 
    role: "DOCTOR", 
    phone: "", 
    gender: "Male", 
    hospitalName: "Kibagabaga Hospital",
    hospitalType: "PUBLIC" as "PUBLIC" | "PRIVATE"
  });

  // Revenue tracker
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [weekRevenue, setWeekRevenue] = useState(0);
  const [monthRevenue, setMonthRevenue] = useState(0);
  const [revenueSegments, setRevenueSegments] = useState({
    today: { hospital: 0, pharmacy: 0 },
    week: { hospital: 0, pharmacy: 0 },
    month: { hospital: 0, pharmacy: 0 }
  });
  const [revenueArchive, setRevenueArchive] = useState<{month: string; total: number}[]>([]);
  const [archiveNotif, setArchiveNotif] = useState<{text: string, month: string, data: any[], summary: any} | null>(null);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };

  const loadAll = useCallback(async () => {
    try {
      const [sRes, pRes, vRes, reqRes, repRes, bRes] = await Promise.all([
        fetch("/api/staff"),
        fetch("/api/patient"),
        fetch("/api/visit"),
        fetch("/api/profile-request"),
        fetch("/api/report"),
        fetch("/api/bill")
      ]);

      const staff = sRes.ok ? await sRes.json() : [];
      const pats = pRes.ok ? await pRes.json() : [];
      const vis = vRes.ok ? await vRes.json() : [];
      const requests = reqRes.ok ? await reqRes.json() : [];
      const reports = repRes.ok ? await repRes.json() : [];
      const bills: any[] = bRes.ok ? await bRes.json() : [];

      const approvedStaff = staff.filter((s: any) => s.isApproved && (s.role === "ADMIN" || s.role === "DIRECTOR"));
      const unapprovedStaff = staff.filter((s: any) => !s.isApproved && s.role === "DIRECTOR");
      const today = new Date().toDateString();

      setStaffList(approvedStaff);
      setPendingUsers(unapprovedStaff);
      setVisits(vis);
      setProfileRequests(requests || []);
      setProblemReports(reports || []);

      setStats({
        patients: pats.length,
        newToday: pats.filter((p: any) => new Date(p.createdAt).toDateString() === today).length,
        staff: approvedStaff.length,
        todayVisits: vis.filter((v: any) => new Date(v.createdAt).toDateString() === today && v.patient).length,
        activeVisits: vis.filter((v: any) => v.status !== "COMPLETED" && v.patient).length,
        pendingApprovals: unapprovedStaff.length,
        pendingRequests: (requests || []).filter((r: any) => r.status === 'PENDING').length,
        openReports: (reports || []).filter((r: any) => r.status === 'PENDING').length
      });

      // ── Revenue calculations from PAID bills ──
      const now = new Date();
      const paidBills = bills.filter((b: any) => b.status === 'PAID');

      // Today
      const dayTotal = paidBills
        .filter((b: any) => new Date(b.createdAt).toDateString() === now.toDateString())
        .reduce((s: number, b: any) => s + (b.amount || 0), 0);

      // This week (Mon–Sun)
      const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
      const weekStart = new Date(now); weekStart.setDate(now.getDate() - dayOfWeek); weekStart.setHours(0,0,0,0);
      const weekTotal = paidBills
        .filter((b: any) => new Date(b.createdAt) >= weekStart)
        .reduce((s: number, b: any) => s + (b.amount || 0), 0);

      // This month
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthTotal = paidBills
        .filter((b: any) => new Date(b.createdAt) >= monthStart)
        .reduce((s: number, b: any) => s + (b.amount || 0), 0);

      setTodayRevenue(dayTotal);
      setWeekRevenue(weekTotal);
      setMonthRevenue(monthTotal);

      // Segments
      const getSeg = (list: any[]) => ({
        hospital: list.filter(b => b.billSource === 'HOSPITAL' || (!b.billSource && b.description !== 'Medication')).reduce((s, b) => s + (b.amount || 0), 0),
        pharmacy: list.filter(b => b.billSource === 'PHARMACY' || (!b.billSource && b.description === 'Medication')).reduce((s, b) => s + (b.amount || 0), 0),
      });

      setRevenueSegments({
        today: getSeg(paidBills.filter((b: any) => new Date(b.createdAt).toDateString() === now.toDateString())),
        week: getSeg(paidBills.filter((b: any) => new Date(b.createdAt) >= weekStart)),
        month: getSeg(paidBills.filter((b: any) => new Date(b.createdAt) >= monthStart)),
      });
    } catch (error) {
      console.error("Failed to load admin data:", error);
      flash("❌ Error loading dashboard data. Please refresh.");
    }
  }, []);

  useEffect(() => {
    loadAll();
    const stored = localStorage.getItem("hms_user");
    if (stored) setCurrentUser(JSON.parse(stored));

    // Refresh every 30s to update online status / stats
    const int = setInterval(loadAll, 30000);

    // Load revenue archive from localStorage
    try {
      const arc = localStorage.getItem("hms_revenue_archive");
      if (arc) setRevenueArchive(JSON.parse(arc));
    } catch {}

    return () => clearInterval(int);
  }, [loadAll]);

  // Month-rollover: when a new month starts, archive last month's total
  useEffect(() => {
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    try {
      const lastKey = localStorage.getItem("hms_revenue_last_month");
      if (lastKey && lastKey !== currentMonthKey && monthRevenue > 0) {
        // Find visits from the LAST month (lastKey)
        const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        const lastMonthVisits = visits.filter(v => {
          const d = new Date(v.createdAt);
          return d >= lastMonthDate && d <= lastMonthEnd;
        });

        const newEntry = { month: lastKey, total: monthRevenue, segments: revenueSegments.month };
        const existing: any[] = JSON.parse(localStorage.getItem("hms_revenue_archive") || "[]");
        const merged = [...existing.filter((e: any) => e.month !== lastKey), newEntry];
        localStorage.setItem("hms_revenue_archive", JSON.stringify(merged));
        setRevenueArchive(merged);
        
        const msg = `📦 Month ${lastKey} closed — Total: ${monthRevenue.toLocaleString()} RWF.`;
        setArchiveNotif({ 
          text: msg, 
          month: lastKey, 
          data: lastMonthVisits,
          summary: revenueSegments.month 
        });

        // Trigger automatic download
        handleDownloadMonthlyReport(lastKey, lastMonthVisits, revenueSegments.month);
      }
      localStorage.setItem("hms_revenue_last_month", currentMonthKey);
    } catch (err) {
      console.error("Rollover failed", err);
    }
  }, [monthRevenue, visits, revenueSegments.month]);

  const handleDownloadMonthlyReport = (monthKey: string, monthVisits: any[], summary: any) => {
    const reportData = {
      month: monthKey,
      generatedAt: new Date().toISOString(),
      summary: {
        total: summary.hospital + summary.pharmacy,
        hospital: summary.hospital,
        pharmacy: summary.pharmacy
      },
      visits: monthVisits.map(v => ({
        date: new Date(v.createdAt).toLocaleDateString(),
        patient: `${v.patient?.firstName} ${v.patient?.lastName}`,
        hospital: v.hospitalInfo?.name || "N/A",
        pharmacy: v.pharmacyInfo?.name || "N/A",
        hospitalRev: v.hospitalRevenue || 0,
        pharmacyRev: v.pharmacyRevenue || 0,
        total: v.amountPaid || 0
      }))
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Revenue_Report_${monthKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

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

  const handleApprove = async (id: string) => {
    const res = await fetch(`/api/staff?id=${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isApproved: true }) });
    if (res.ok) { flash(t('userApproved')); loadAll(); }
    else flash(t('approvalFailed'));
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const res = await fetch("/api/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, isApproved: true }) });
    if (res.ok) { flash(t('staffAdded')); setShowModal(false); setForm({ firstName: "", lastName: "", email: "", password: "", role: "DOCTOR", phone: "", gender: "Male", hospitalName: "Kibagabaga Hospital", hospitalType: "PUBLIC" }); loadAll(); }
    else { const d = await res.json(); flash(`❌ ${d.error}`); }
    setSaving(false);
  };

  const deleteStaff = async (id: string) => {
    if (!confirm(t('confirmRemove'))) return;
    await fetch(`/api/staff?id=${id}`, { method: "DELETE" }); loadAll();
  };

  const handleProcessRequest = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setSaving(true);
    const res = await fetch(`/api/profile-request?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: status === 'APPROVED' ? 'APPROVE' : 'REJECT' })
    });
    if (res.ok) {
      flash(status === 'APPROVED' ? "✅ Request approved and user profile updated." : "❌ Request rejected.");
      loadAll();
    } else {
      flash("❌ Failed to process request.");
    }
    setSaving(false);
  };

  const handleResolveReport = async (id: string) => {
    setSaving(true);
    const res = await fetch(`/api/report?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: 'RESOLVED' })
    });
    if (res.ok) {
      flash("✅ Problem report marked as resolved.");
      loadAll();
    } else {
      flash("❌ Failed to update report.");
    }
    setSaving(false);
  };

  const navItems = [
    { label: t('overview'), icon: "📊", active: tab === "overview", onClick: () => setTab("overview") },
    { label: t('staff'), icon: "👥", active: tab === "staff", onClick: () => setTab("staff") },
    { label: t('approvals'), icon: "💎", active: tab === "approvals", badge: stats.pendingApprovals, onClick: () => setTab("approvals") },
    { label: "Requests", icon: "📝", active: tab === "requests", badge: stats.pendingRequests, onClick: () => setTab("requests") },
    { 
      label: "Reports", 
      icon: "🗨️", 
      active: tab === "reports", 
      badge: stats.openReports, 
      color: stats.openReports > 0 ? "var(--danger)" : undefined,
      onClick: () => setTab("reports") 
    },
    { label: t('visits'), icon: "📋", active: tab === "visits", onClick: () => setTab("visits") },
    { label: t('settings'), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];

  const roleLabels: any = { ADMIN: t('roleAdmin'), DOCTOR: t('roleDoctor'), RECEPTIONIST: t('roleReceptionist'), PHARMACIST: t('rolePharmacist'), DIRECTOR: 'Director' };
  const roleBadge = (role: string) => <span className={`badge badge-${role.toLowerCase()}`}>{roleLabels[role] || role}</span>;
  const statusBadge = (s: string) => <span className={`badge badge-${s.toLowerCase()}`}>{t(s.toLowerCase() as any) || s}</span>;
  const fmt = (d: string) => new Date(d).toLocaleString("en-RW", { dateStyle: "medium", timeStyle: "short" });

  const handleDownloadAndReset = async () => {
    if (visits.length === 0) { flash(t('noRecords')); return; }
    const data = visits.map(v => ({
      "Patient Name": `${v.patient?.firstName} ${v.patient?.lastName}`,
      "National TIN": v.patient?.tin || "—",
      "Doctor": v.doctor ? `Dr. ${v.doctor.firstName} ${v.doctor.lastName}` : "Unassigned",
      "Visit Status": v.status,
      "Date": fmt(v.createdAt),
      "Amount Paid (RWF)": v.amountPaid || 0
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daily Patient Report");
    ws["!cols"] = [{ wch: 25 }, { wch: 15 }, { wch: 20 }, { wch: 15 }, { wch: 22 }, { wch: 18 }];
    const fileName = `Daily_Hospital_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
    try {
      XLSX.writeFile(wb, fileName);
      // "Blank" the page locally for the admin without deleting from the database
      setVisits([]);
      flash(`✅ ${t('clearSuccess')} (Local View)`);
    } catch (err: any) {
      flash("❌ Error saving file: " + err.message);
    }
  };

  const handleStaffDownload = async () => {
    if (staffList.length === 0) { flash(t('noRecords')); return; }
    const data = staffList.map((s: any) => ({
      "Full Name": `${s.firstName} ${s.lastName}`,
      "Role": s.role,
      "Hospital": s.hospitalName || "MoH",
      "Email": s.email || "—",
      "Phone": s.phone || "—",
      "Gender": s.gender || "—",
      "Province": s.province || "—",
      "District": s.district || "—",
      "Joined": new Date(s.createdAt).toLocaleDateString()
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Staff Directory");
    ws["!cols"] = [{ wch: 25 }, { wch: 15 }, { wch: 25 }, { wch: 28 }, { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 16 }, { wch: 14 }];
    const fileName = `Staff_Directory_${new Date().toISOString().split('T')[0]}.xlsx`;
    try {
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      if ('showSaveFilePicker' in window) {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: 'Excel Spreadsheet', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = fileName;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 100);
      }
      flash(`✅ Staff directory exported successfully.`);
    } catch (err: any) {
      if (err.name !== 'AbortError') flash("❌ Error saving file: " + err.message);
    }
  };

  return (
    <DashboardLayout requiredRole="ADMIN" title={t('roleAdmin')} navItems={navItems}>
      {msg && <div className={`alert ${msg.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "overview" && (
        <>
          <div className="stats-grid">
            {/* ── New Registrations Today (special card) ── */}
            <div className="stat-card" style={{ border: '1px solid var(--primary)', background: 'var(--surface-hover)' }}>
              <div className="stat-icon">🧑‍🤝‍🧑</div>
              <div className="stat-value" style={{ color: 'var(--primary)' }}>{stats.patients.toLocaleString()}</div>
              <div className="stat-label">National Patient Database</div>
              <div style={{ fontSize: '0.7rem', opacity: 0.8, marginTop: '4px', color: '#10b981', fontWeight: 700 }}>
                Synced: {new Date().toLocaleTimeString()}
              </div>
            </div>
            {[{ icon: "👥", value: stats.staff, label: t('approvedStaff') }, { icon: "💎", value: stats.pendingApprovals, label: t('pendingApprovals') }, { icon: "📅", value: stats.todayVisits, label: t('visitsToday') }].map(s => (
              <div key={s.label as string} className="stat-card" style={s.label.includes(t('pendingApprovals')) && s.value > 0 ? { border: '1px solid var(--primary)', background: 'var(--surface-hover)' } : {}}>
                <div className="stat-icon">{s.icon}</div>
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
          {/* ── Revenue Tracker Widget ── */}
          {archiveNotif && (
            <div style={{ background: 'linear-gradient(135deg,#7c3aed,#2563eb)', color: '#fff', borderRadius: '14px', padding: '1rem 1.5rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 600, boxShadow: '0 8px 24px rgba(124,58,237,0.3)', animation: 'slideIn 0.4s ease' }}>
              <span style={{ fontSize: '1.5rem' }}>🔔</span>
              <div style={{ flex: 1 }}>
                <div>{archiveNotif.text}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.8, marginTop: '2px' }}>Monthly revenue report is ready for download.</div>
              </div>
              <button 
                onClick={() => handleDownloadMonthlyReport(archiveNotif.month, archiveNotif.data, archiveNotif.summary)} 
                style={{ background: '#fff', border: 'none', color: '#7c3aed', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 700, fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                📥 Download Report
              </button>
              <button onClick={() => setArchiveNotif(null)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', borderRadius: '8px', padding: '4px 10px', cursor: 'pointer' }}>✕</button>
            </div>
          )}

          <div style={{ background: 'linear-gradient(145deg, var(--surface), var(--bg))', border: '1px solid var(--border)', borderRadius: '20px', padding: '1.75rem', marginBottom: '0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '0.05rem', textTransform: 'uppercase', color: 'var(--primary)' }}>💰 Revenue Tracker</div>
                <div style={{ fontSize: '0.78rem', opacity: 0.5, marginTop: '2px' }}>Live rolling totals from paid bills</div>
              </div>
              <span style={{ fontSize: '0.72rem', background: 'var(--surface-hover)', padding: '4px 10px', borderRadius: '20px', opacity: 0.6 }}>{new Date().toLocaleDateString('en-RW', { month: 'long', year: 'numeric' })}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
              {/* TODAY */}
              <div style={{ background: 'linear-gradient(135deg,rgba(99,102,241,0.12),rgba(99,102,241,0.04))', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '16px', padding: '1.25rem', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: '-10px', right: '-10px', width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(99,102,241,0.08)' }} />
                <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08rem', color: '#6366f1', marginBottom: '0.5rem' }}>📅 Today</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#6366f1', lineHeight: 1 }}>{todayRevenue.toLocaleString()}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.5, marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>RWF today</span>
                  <span style={{ fontSize: '0.65rem' }}>H: {revenueSegments.today.hospital.toLocaleString()} | P: {revenueSegments.today.pharmacy.toLocaleString()}</span>
                </div>
                <div style={{ marginTop: '0.75rem', height: '4px', background: 'rgba(99,102,241,0.15)', borderRadius: '4px' }}>
                  <div style={{ height: '100%', width: weekRevenue > 0 ? `${Math.min(100, (todayRevenue/weekRevenue)*100)}%` : '0%', background: 'linear-gradient(90deg,#6366f1,#818cf8)', borderRadius: '4px', transition: 'width 0.8s ease' }} />
                </div>
                <div style={{ fontSize: '0.68rem', opacity: 0.4, marginTop: '4px' }}>{weekRevenue > 0 ? `${Math.round((todayRevenue/weekRevenue)*100)}% of week` : 'of week'}</div>
              </div>

              {/* THIS WEEK */}
              <div style={{ background: 'linear-gradient(135deg,rgba(16,185,129,0.12),rgba(16,185,129,0.04))', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '16px', padding: '1.25rem', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: '-10px', right: '-10px', width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(16,185,129,0.08)' }} />
                <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08rem', color: '#10b981', marginBottom: '0.5rem' }}>📆 This Week</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{weekRevenue.toLocaleString()}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.5, marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>RWF this week</span>
                  <span style={{ fontSize: '0.65rem' }}>H: {revenueSegments.week.hospital.toLocaleString()} | P: {revenueSegments.week.pharmacy.toLocaleString()}</span>
                </div>
                <div style={{ marginTop: '0.75rem', height: '4px', background: 'rgba(16,185,129,0.15)', borderRadius: '4px' }}>
                  <div style={{ height: '100%', width: monthRevenue > 0 ? `${Math.min(100, (weekRevenue/monthRevenue)*100)}%` : '0%', background: 'linear-gradient(90deg,#10b981,#34d399)', borderRadius: '4px', transition: 'width 0.8s ease' }} />
                </div>
                <div style={{ fontSize: '0.68rem', opacity: 0.4, marginTop: '4px' }}>{monthRevenue > 0 ? `${Math.round((weekRevenue/monthRevenue)*100)}% of month` : 'of month'}</div>
              </div>

              {/* THIS MONTH */}
              <div style={{ background: 'linear-gradient(135deg,rgba(245,158,11,0.12),rgba(245,158,11,0.04))', border: '1px solid rgba(245,158,11,0.2)', borderRadius: '16px', padding: '1.25rem', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: '-10px', right: '-10px', width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(245,158,11,0.08)' }} />
                <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08rem', color: '#f59e0b', marginBottom: '0.5rem' }}>🗓️ This Month</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f59e0b', lineHeight: 1 }}>{monthRevenue.toLocaleString()}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.5, marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>RWF this month</span>
                  <span style={{ fontSize: '0.65rem' }}>H: {revenueSegments.month.hospital.toLocaleString()} | P: {revenueSegments.month.pharmacy.toLocaleString()}</span>
                </div>
                <div style={{ marginTop: '0.75rem', height: '4px', background: 'rgba(245,158,11,0.15)', borderRadius: '4px' }}>
                  <div style={{ height: '100%', width: (() => { const now = new Date(); const daysInMonth = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate(); return `${Math.round((now.getDate()/daysInMonth)*100)}%`; })(), background: 'linear-gradient(90deg,#f59e0b,#fcd34d)', borderRadius: '4px', transition: 'width 0.8s ease' }} />
                </div>
                <div style={{ fontSize: '0.68rem', opacity: 0.4, marginTop: '4px' }}>{(() => { const now = new Date(); const daysInMonth = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate(); return `Day ${now.getDate()} of ${daysInMonth}`; })()}</div>
              </div>
            </div>

            {/* Archived months */}
            {revenueArchive.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07rem', opacity: 0.45, marginBottom: '0.75rem' }}>📦 Monthly Archive</div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {revenueArchive.slice().reverse().map((arc) => (
                    <div key={arc.month} style={{ background: 'var(--surface-hover)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.5rem 0.9rem', fontSize: '0.78rem' }}>
                      <span style={{ opacity: 0.6 }}>{arc.month}</span>
                      <span style={{ fontWeight: 700, marginLeft: '0.5rem', color: 'var(--primary)' }}>{arc.total.toLocaleString()} RWF</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "staff" && (
        <div className="table-wrap">
          <div className="table-header">
            <span className="table-title">HOSPITAL DIRECTOR DIRECTORY</span>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <button
                className="btn btn-primary"
                onClick={handleStaffDownload}
                title="Download Staff Directory as Excel"
                style={{ padding: '0 1.5rem', height: '42px', borderRadius: '28px', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, boxShadow: '0 4px 12px rgba(var(--primary-rgb), 0.3)' }}
              >
                📥 Download
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>{t('addStaff')}</button>
            </div>
          </div>
          <table className="data-table"><thead><tr><th>{t('name')}</th><th>{t('role')}</th><th>{t('hospital')}</th><th>{t('email')}</th><th>{t('phoneLabel')}</th><th>{t('actions')}</th></tr></thead>
            <tbody>{staffList.map((s: any) => (<tr key={s.id}><td>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ position: 'relative', width: '32px', height: '32px', borderRadius: '50%', background: 'var(--surface-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, border: '1px solid var(--border)', overflow: 'visible' }}>
                  {s.profilePicture 
                    ? <img src={s.profilePicture} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                    : `${s.firstName[0]}${s.lastName[0]}`
                  }
                  <div style={{ 
                    position: 'absolute', 
                    bottom: '0', 
                    right: '0', 
                    width: '10px', 
                    height: '10px', 
                    borderRadius: '50%', 
                    background: s.isOnline ? '#22c55e' : '#94a3b8', 
                    border: '2px solid var(--surface)',
                    boxShadow: s.isOnline ? '0 0 8px rgba(34,197,94,0.5)' : 'none'
                  }} title={s.isOnline ? 'Online' : 'Offline'} />
                </div>
                <strong>{s.firstName} {s.lastName}</strong>
              </div>
            </td><td>{roleBadge(s.role)}</td><td style={{ fontSize: '0.82rem' }}>{s.hospitalName || "MoH"}</td><td style={{ opacity: 0.7 }}>{s.email}</td><td style={{ opacity: 0.7 }}>{s.phone || "—"}</td><td><button className="btn btn-danger btn-sm" onClick={() => deleteStaff(s.id)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}><TrashIcon size={14} /></button></td></tr>))}
            </tbody>
          </table>
          {staffList.length === 0 && <div className="empty-state"><div className="empty-icon">👥</div><p>{t('noStaffMembers')}</p></div>}
        </div>
      )}

      {tab === "approvals" && (
        <div className="table-wrap">
          <div className="table-header"><span className="table-title">HOSPITAL DIRECTOR APPROVALS ({pendingUsers.length})</span></div>
          <table className="data-table"><thead><tr><th>{t('name')}</th><th>{t('role')}</th><th>{t('hospitalDetails')}</th><th>{t('location')}</th><th>{t('email')}</th><th>{t('phoneLabel')}</th><th>{t('actions')}</th></tr></thead>
            <tbody>{pendingUsers.map((s: any) => (<tr key={s.id}>
              <td><strong>{s.firstName} {s.lastName}</strong></td>
              <td>{roleBadge(s.role)}</td>
              <td>
                <div style={{ fontWeight: 600 }}>{s.hospitalName}</div>
                <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>{s.hospitalType}</div>
              </td>
              <td>
                <div style={{ fontSize: '0.82rem' }}>{s.district}, {s.province}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.6 }}>{t('sector')}: {s.sector}</div>
                {s.cell && <div style={{ fontSize: '0.72rem', opacity: 0.5 }}>{t('cell')}: {s.cell}</div>}
              </td>
              <td style={{ opacity: 0.7 }}>{s.email}</td>
              <td style={{ opacity: 0.7 }}>{s.phone || "—"}</td>
              <td style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-success btn-sm" onClick={() => handleApprove(s.id)}>{t('approve')}</button>
                <button className="btn btn-danger btn-sm" onClick={() => deleteStaff(s.id)}>{t('reject')}</button>
              </td>
            </tr>))}
            </tbody>
          </table>
          {pendingUsers.length === 0 && <div className="empty-state"><div className="empty-icon">💎</div><p>{t('noPendingApprovals')}</p></div>}
        </div>
      )}

      {tab === "requests" && (
        <div className="table-wrap">
          <div className="table-header"><span className="table-title">Profile Change Requests ({stats.pendingRequests})</span></div>
          <table className="data-table"><thead><tr><th>Staff Member</th><th>Field</th><th>Requested Value</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{profileRequests.map((r: any) => (<tr key={r.id}>
              <td>{r.userName}<br/><span style={{ fontSize: '0.7rem', opacity: 0.5 }}>{r.userRole}</span></td>
              <td><span className="badge badge-secondary">{r.type}</span></td>
              <td style={{ fontWeight: 600 }}>
                {r.requestedChanges && Object.entries(r.requestedChanges).map(([k, v]) => (
                  <div key={k}>{k}: {v as string}</div>
                ))}
              </td>
              <td style={{ opacity: 0.6 }}>{fmt(r.createdAt)}</td>
              <td>{statusBadge(r.status)}</td>
              <td style={{ display: 'flex', gap: '0.5rem' }}>
                {r.status === 'PENDING' ? (
                  <>
                    <button className="btn btn-success btn-sm" onClick={() => handleProcessRequest(r.id, 'APPROVED')} disabled={saving}>Approve</button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleProcessRequest(r.id, 'REJECTED')} disabled={saving}>Reject</button>
                  </>
                ) : <span style={{ opacity: 0.4 }}>Processed</span>}
              </td>
            </tr>))}
            </tbody>
          </table>
          {profileRequests.length === 0 && <div className="empty-state"><div className="empty-icon">📝</div><p>No profile change requests found.</p></div>}
        </div>
      )}

      {tab === "reports" && (
        <div className="table-wrap">
          <div className="table-header"><span className="table-title">Reported Problems ({stats.openReports})</span></div>
          <table className="data-table"><thead><tr><th>Reporter</th><th>Category</th><th>Description</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{problemReports.map((r: any) => (<tr key={r.id}>
              <td>{r.userName}<br/><span style={{ fontSize: '0.7rem', opacity: 0.5 }}>{r.userRole}</span></td>
              <td><span className="badge badge-error">{r.category}</span></td>
              <td style={{ maxWidth: '300px', fontSize: '0.85rem' }}>{r.description}</td>
              <td style={{ opacity: 0.6 }}>{fmt(r.createdAt)}</td>
              <td>{statusBadge(r.status)}</td>
              <td>
                {r.status === 'PENDING' ? (
                  <button className="btn btn-primary btn-sm" onClick={() => handleResolveReport(r.id)} disabled={saving}>Mark Resolved</button>
                ) : <span style={{ opacity: 0.4 }}>Resolved</span>}
              </td>
            </tr>))}
            </tbody>
          </table>
          {problemReports.length === 0 && <div className="empty-state"><div className="empty-icon">🗨️</div><p>No reported problems found.</p></div>}
        </div>
      )}

      {tab === "visits" && (
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <button 
              className="btn btn-primary" 
              onClick={handleDownloadAndReset} 
              disabled={saving}
              title={t('saveReport')}
              style={{ width: "48px", height: "48px", borderRadius: "50%", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem", boxShadow: "0 6px 16px rgba(var(--primary-rgb), 0.35)", border: 'none', minWidth: '48px' }}
            >
              📥
            </button>
          </div>
          <div className="table-wrap">
            <div className="table-header">
              <span className="table-title">{t('fullDailyLogs')} ({visits.length})</span>
            </div>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '14%' }}>{t('patient')}</th>
                <th style={{ width: '10%' }}>{t('doctor')}</th>
                <th style={{ width: '11%' }}>{t('hospital')}</th>
                <th style={{ width: '11%' }}>{t('pharmacyName')}</th>
                <th style={{ width: '7%' }}>{t('status')}</th>
                <th style={{ width: '7%' }}>{t('insuranceName')}</th>
                <th style={{ width: '5%', textAlign: "center" }}>Pay (%)</th>
                <th style={{ width: '13%' }}>{t('created')}</th>
                <th style={{ width: '7%', textAlign: "right" }}>Hospital Rev</th>
                <th style={{ width: '7%', textAlign: "right" }}>Pharmacy Rev</th>
                <th style={{ width: '8%', textAlign: "right" }}>{t('total')}</th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v: any) => (
                <tr key={v.id}>
                  <td><strong>{v.patient?.firstName} {v.patient?.lastName}</strong><br/><span style={{ fontSize: '0.7rem', opacity: 0.5 }}>TIN: {v.patient?.tin}</span></td>
                  <td>{v.doctor ? `Dr. ${v.doctor.lastName}` : <span style={{ opacity: 0.4 }}>{t('unassigned')}</span>}</td>
                  <td style={{ fontSize: '0.8rem' }}>
                    {v.hospitalInfo ? (
                      <>
                        <div style={{ fontWeight: 600 }}>{v.hospitalInfo.name}</div>
                        <div style={{ fontSize: '0.7rem', opacity: 0.6 }}>{v.hospitalInfo.type}</div>
                      </>
                    ) : <span style={{ opacity: 0.3 }}>—</span>}
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>
                    {v.pharmacyInfo ? (
                      <>
                        <div style={{ fontWeight: 600 }}>{v.pharmacyInfo.name}</div>
                        <div style={{ fontSize: '0.7rem', opacity: 0.6 }}>{v.pharmacyInfo.type}</div>
                      </>
                    ) : <span style={{ opacity: 0.3 }}>—</span>}
                  </td>
                  <td>{statusBadge(v.status)}</td>
                  <td>{v.patient?.insurance || "—"}</td>
                  <td style={{ textAlign: "center", fontWeight: 600 }}>
                    {v.patient?.insuranceCoverage ? `${100 - parseInt(v.patient.insuranceCoverage)}%` : "100%"}
                  </td>
                  <td style={{ opacity: 0.6 }}>{fmt(v.createdAt)}</td>
                  <td style={{ textAlign: "right", fontWeight: 600, color: "var(--primary)" }}>{v.hospitalRevenue?.toLocaleString() || 0}</td>
                  <td style={{ textAlign: "right", fontWeight: 600, color: "var(--accent)" }}>{v.pharmacyRevenue?.toLocaleString() || 0}</td>
                  <td style={{ textAlign: "right", fontWeight: 800, color: "var(--primary)" }}>{v.amountPaid?.toLocaleString() || 0} RWF</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visits.length === 0 && <div className="empty-state"><div className="empty-icon">📂</div><p>{t('noActiveLogs')}</p></div>}
        </div>
      </div>
      )}

      {tab === "settings" && (
        <div className="detail-panel">
          <div className="section-title">{t('settingsBoard')}</div>
          <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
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
            <hr className="divider" style={{ margin: '2rem 0' }} />
            <div className="info-grid" style={{ textAlign: 'left', maxWidth: '400px', margin: '0 auto' }}>
              {[["Full Name", `${currentUser?.firstName} ${currentUser?.lastName}`], [t('role'), t('roleAdmin')], [t('email'), currentUser?.email], [t('phoneLabel'), currentUser?.phone || "—"]].map(([l, v]) => (
                <div key={l as string} className="info-item"><label>{l}</label><span>{v}</span></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal" style={{ maxWidth: '700px' }}>
            <h2 className="modal-title">{t('addStaffMember')}</h2>
            <form onSubmit={handleAddStaff}>
              <div className="form-grid">
                {[{ label: t('firstName'), key: "firstName", type: "text" }, { label: t('lastName'), key: "lastName", type: "text" }, { label: t('email'), key: "email", type: "email" }, { label: t('password'), key: "password", type: "password" }, { label: t('phoneLabel'), key: "phone", type: "text" }].map(f => (
                  <div key={f.key} className="form-group"><label className="form-label">{f.label}</label><input type={f.type} className="input-base" value={(form as any)[f.key]} onChange={e => setForm({ ...form, [f.key]: e.target.value })} required={["firstName", "lastName", "email", "password"].includes(f.key)} /></div>
                ))}
                
                <div className="form-group">
                  <label className="form-label">{t('hospital')}</label>
                  <select className="select-base" value={form.hospitalName} onChange={e => {
                    const hName = e.target.value;
                    let hType: "PUBLIC" | "PRIVATE" = "PUBLIC";
                    // Attempt to find the type from RWANDA_LOCATION_DATA
                    for (const p of (require("@/lib/locationData").RWANDA_LOCATION_DATA)) {
                      for (const d of p.districts) {
                        const match = (d.hospitals as any[])?.find((h: any) => h.name === hName);
                        if (match) { hType = match.type; break; }
                      }
                    }
                    setForm({ ...form, hospitalName: hName, hospitalType: hType });
                  }}>
                    <optgroup label="Public Hospitals">
                      <option value="Kibagabaga Hospital">Kibagabaga Hospital</option>
                      <option value="Masaka Hospital">Masaka Hospital</option>
                      <option value="Nyarugenge Hospital">Nyarugenge Hospital</option>
                      <option value="Muhima Hospital">Muhima Hospital</option>
                      <option value="CHUK">CHUK</option>
                      <option value="King Faisal Hospital">King Faisal Hospital</option>
                      <option value="Rwanda Military Hospital">Rwanda Military Hospital</option>
                      <option value="Byumba Hospital">Byumba Hospital</option>
                      <option value="Ruhengeri Hospital">Ruhengeri Hospital</option>
                      <option value="Butaro Hospital">Butaro Hospital</option>
                    </optgroup>
                    <optgroup label="Other Center">
                      <option value="Ministry of Health">Ministry of Health</option>
                      <option value="Remera Health Center">Remera Health Center</option>
                    </optgroup>
                  </select>
                </div>

                <div className="form-group"><label className="form-label">{t('role')}</label>
                  <select className="select-base" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                    {["ADMIN", "DOCTOR", "RECEPTIONIST", "PHARMACIST"].map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">{t('gender')}</label>
                  <select className="select-base" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                    <option>Male</option><option>Female</option>
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>{t('cancelBtn')}</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? t('saving') : t('addStaff')}</button>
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
