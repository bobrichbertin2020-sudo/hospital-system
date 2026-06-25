"use client";
import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useTranslation } from "@/components/LanguageContext";
import { TrashIcon } from "@/components/Icons";
import * as XLSX from "xlsx";
import StaffLocationMap from "@/components/StaffLocationMap";

type Tab = "overview" | "staff" | "attendance" | "revenue" | "patients" | "departments" | "settings";

export default function DirectorDashboard() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("overview");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [revenue, setRevenue] = useState({ today: 0, week: 0, month: 0 });
  const [msg, setMsg] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState({ 
    firstName: "", 
    lastName: "", 
    email: "", 
    password: "", 
    role: "DOCTOR", 
    phone: "", 
    gender: "Male"
  });

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    try {
      const hName = encodeURIComponent(currentUser.hospitalName);
      const [sRes, bRes, pRes] = await Promise.all([
        fetch(`/api/staff?hospitalName=${hName}`),
        fetch(`/api/bill?hospitalName=${hName}`),
        fetch(`/api/patient?hospitalName=${hName}`)
      ]);

      const staffList = await sRes.json();
      const bills = await bRes.json();
      const pats = await pRes.json();

      setStaff(staffList);
      setPatients(pats);

      // Revenue Calculation
      const today = new Date().toDateString();
      const paidBills = bills.filter((b: any) => b.status === "PAID");
      
      const dayRev = paidBills.filter((b: any) => new Date(b.createdAt).toDateString() === today).reduce((acc: number, b: any) => acc + (b.amount || 0), 0);
      
      const monStart = new Date(); monStart.setDate(1);
      const monRev = paidBills.filter((b: any) => new Date(b.createdAt) >= monStart).reduce((acc: number, b: any) => acc + (b.amount || 0), 0);

      setRevenue({ today: dayRev, week: 0, month: monRev });
    } catch (err) {
      console.error(err);
    }
  }, [currentUser]);

  useEffect(() => {
    const stored = localStorage.getItem("hms_user");
    if (stored) {
      const user = JSON.parse(stored);
      setCurrentUser(user);
    }
  }, []);

  useEffect(() => {
    if (currentUser) loadData();
    const int = setInterval(loadData, 30000);
    return () => clearInterval(int);
  }, [currentUser, loadData]);

  const handlePatientsDownloadAndReset = async () => {
    const filtered = patients.filter(p => {
      const d = new Date(p.createdAt);
      return d.toISOString().split('T')[0] === selectedDate;
    });
    if (filtered.length === 0) { flash('⚠️ No new patients registered on ' + selectedDate); return; }

    const data = filtered.map((p: any) => ({
      "Patient Name":    `${p.firstName} ${p.lastName}`,
      "TIN":             p.tin || "—",
      "ID Number":       p.idNumber || "—",
      "Gender":          p.gender || "—",
      "Phone":           p.phone || "—",
      "Province":        p.province || "—",
      "District":        p.district || "—",
      "Sector":          p.sector || "—",
      "Insurance":       p.insurance || "—",
      "Coverage (%)":    p.insuranceCoverage ? `${p.insuranceCoverage}%` : "—",
      "Registered Date": new Date(p.createdAt).toLocaleDateString("en-RW"),
      "Registered Time": new Date(p.createdAt).toLocaleTimeString("en-RW"),
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `New Patients ${selectedDate}`);
    const fileName = `New_Patients_${selectedDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
    flash(`✅ Report saved successfully.`);
  };

  const deletePatient = async (id: string) => {
    if (!confirm("⚠️ PERMANENT DELETE: This will remove the patient. Proceed?")) return;
    setSaving(true);
    const res = await fetch(`/api/patient?id=${id}`, { method: "DELETE" });
    if (res.ok) {
       flash("✅ Patient deleted.");
       loadData();
    } else {
       const d = await res.json();
       flash(`❌ ${d.error}`);
    }
    setSaving(false);
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        ...form, 
        hospitalName: currentUser.hospitalName, 
        isApproved: true 
      })
    });
    if (res.ok) {
      flash("✅ Staff registered successfully.");
      setShowModal(false);
      setForm({ firstName: "", lastName: "", email: "", password: "", role: "DOCTOR", phone: "", gender: "Male" });
      loadData();
    } else {
      const d = await res.json();
      flash(`❌ ${d.error}`);
    }
    setSaving(false);
  };

  const toggleStaffStatus = async (id: string, currentStatus: boolean) => {
    const res = await fetch(`/api/staff?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isApproved: !currentStatus })
    });
    if (res.ok) {
      flash(`✅ Staff ${!currentStatus ? 'activated' : 'deactivated'}.`);
      loadData();
    }
  };

  const deleteStaff = async (id: string) => {
    if (!confirm("Are you sure you want to remove this staff member?")) return;
    const res = await fetch(`/api/staff?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("✅ Staff member removed.");
      loadData();
    }
  };

  const exportStaff = () => {
    const data = staff.map(s => ({
      Name: `${s.firstName} ${s.lastName}`,
      Role: s.role,
      Email: s.email,
      Phone: s.phone,
      Status: s.isApproved ? "Active" : "Inactive",
      Online: s.isOnline ? "Online" : "Offline"
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Staff List");
    XLSX.writeFile(wb, `${currentUser.hospitalName}_Staff.xlsx`);
  };

  const navItems = [
    { label: t('overview' as any), icon: "📊", active: tab === "overview", onClick: () => setTab("overview") },
    { label: t('staffManagement' as any), icon: "👥", active: tab === "staff", onClick: () => setTab("staff") },
    { label: "New Patients", icon: "🆕", active: tab === "patients", onClick: () => setTab("patients") },
    { label: t('onlineActivity' as any), icon: "🟢", active: tab === "attendance", onClick: () => setTab("attendance") },
    { label: t('revenue' as any), icon: "💰", active: tab === "revenue", onClick: () => setTab("revenue") },
    { label: t('settings' as any), icon: "⚙️", active: tab === "settings", onClick: () => setTab("settings") },
  ];

  return (
    <DashboardLayout requiredRole="DIRECTOR" title={`${currentUser?.hospitalName} - Director`} navItems={navItems}>
      {msg && <div className={`alert ${msg.startsWith("✅") ? "alert-success" : "alert-error"}`} style={{ marginBottom: "1.5rem" }}>{msg}</div>}

      {tab === "overview" && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">👥</div>
              <div className="stat-value">{staff.length}</div>
              <div className="stat-label">{t('totalStaff' as any)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🟢</div>
              <div className="stat-value">{staff.filter(s => s.isOnline).length}</div>
              <div className="stat-label">{t('onlineNow' as any)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">💰</div>
              <div className="stat-value">{revenue.today.toLocaleString()} RWF</div>
              <div className="stat-label">{t('revenue' as any)} {t('today')}</div>
            </div>
          </div>


          <div style={{ background: 'var(--surface)', padding: '1.5rem', borderRadius: '15px', border: '1px solid var(--border)', marginTop: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>📍 {t('liveActivityTracking' as any)}</span>
              <span className="badge badge-success" style={{ fontSize: '0.6rem', padding: '2px 8px' }}>LIVE</span>
            </h3>
            <StaffLocationMap staff={staff} />
          </div>
        </>
      )}

      {tab === "staff" && (
        <div className="table-wrap">
          <div className="table-header">
            <span className="table-title">{t('staffManagement' as any)}</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary btn-sm" onClick={exportStaff}>Export Excel</button>
              <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>+ Register Staff</button>
            </div>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.firstName} {s.lastName}</strong></td>
                  <td><span className={`badge badge-${s.role.toLowerCase()}`}>{s.role}</span></td>
                  <td>{s.email}<br/><span style={{ fontSize: '0.8rem', opacity: 0.6 }}>{s.phone}</span></td>
                  <td>
                    <span className={`badge ${s.isApproved ? 'badge-completed' : 'badge-pending'}`}>
                      {s.isApproved ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleStaffStatus(s.id, s.isApproved)}>
                        {s.isApproved ? 'Deactivate' : 'Activate'}
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteStaff(s.id)}><TrashIcon size={14}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "patients" && (() => {
        const filteredByDate = patients.filter((p: any) => {
          return new Date(p.createdAt).toISOString().split('T')[0] === selectedDate;
        });
        const isToday = selectedDate === new Date().toISOString().split('T')[0];
        return (
          <div className="table-wrap">
            <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <span className="table-title">
                  {isToday ? '🆕 New Patient Registrations — Today' : `📋 New Patients — ${selectedDate}`}
                </span>
                <div style={{ fontSize: '0.75rem', opacity: 0.5, marginTop: '2px' }}>
                  {filteredByDate.length} registered on this date &nbsp;·&nbsp; {patients.length} total in system
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <input
                  type="date"
                  value={selectedDate}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={e => setSelectedDate(e.target.value)}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    fontSize: '0.85rem',
                    background: 'var(--surface)',
                    color: 'var(--foreground)',
                    cursor: 'pointer',
                  }}
                />
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handlePatientsDownloadAndReset}
                  disabled={saving || filteredByDate.length === 0}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0 1rem', height: '36px', borderRadius: '999px' }}
                >
                  📥 Save Report
                </button>
              </div>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>TIN</th>
                  <th>ID Number</th>
                  <th>Gender</th>
                  <th>Address</th>
                  <th>Phone</th>
                  <th>Insurance</th>
                  <th>Registered At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredByDate.map((p: any) => (
                  <tr key={p.id}>
                    <td><strong>{p.firstName} {p.lastName}</strong></td>
                    <td style={{ fontFamily: 'monospace' }}>{p.tin}</td>
                    <td style={{ fontSize: '0.82rem' }}>{p.idNumber || '—'}</td>
                    <td>{p.gender || '—'}</td>
                    <td style={{ fontSize: '0.78rem', maxWidth: '180px' }}>
                      {p.province ? `${p.province}, ${p.district}, ${p.sector}` : (p.address || '—')}
                    </td>
                    <td style={{ opacity: 0.7 }}>{p.phone || '—'}</td>
                    <td>{p.insurance ? <span className="badge badge-completed">{p.insurance} ({p.insuranceCoverage}%)</span> : '—'}</td>
                    <td style={{ opacity: 0.6, fontSize: '0.8rem' }}>
                      {new Date(p.createdAt).toLocaleTimeString('en-RW', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => deletePatient(p.id)} style={{ padding: '6px' }}>
                        <TrashIcon size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredByDate.length === 0 && (
              <div className="empty-state">
                <div className="empty-icon">🆕</div>
                <p>{isToday ? 'No new patients registered today yet.' : `No patients registered on ${selectedDate}.`}</p>
              </div>
            )}
          </div>
        );
      })()}

      {tab === "attendance" && (
        <div className="table-wrap">
          <div className="table-header">
            <span className="table-title">{t('liveActivityTracking' as any)}</span>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('name')}</th>
                <th>{t('role')}</th>
                <th>{t('lastActivity' as any)}</th>
                <th>{t('onlineStatus' as any)}</th>
                <th>{t('location' as any)}</th>
              </tr>
            </thead>
            <tbody>
              {staff.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.firstName} {s.lastName}</strong></td>
                  <td>{s.role}</td>
                  <td style={{ opacity: 0.7 }}>{s.lastSeen ? new Date(s.lastSeen).toLocaleString() : 'Never'}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: s.isOnline ? '#22c55e' : '#94a3b8' }} />
                      {s.isOnline ? 'Online' : 'Offline'}
                    </div>
                  </td>
                  <td>
                    {s.latitude && currentUser?.latitude ? (() => {
                      const lat1 = currentUser.latitude;
                      const lon1 = currentUser.longitude;
                      const lat2 = s.latitude;
                      const lon2 = s.longitude;
                      
                      // Multiplied by 111 to convert lat/degree difference to kilometers approx
                      const dist = Math.sqrt(Math.pow(lat1 - lat2, 2) + Math.pow(lon1 - lon2, 2)) * 111;
                      const isWithinRange = dist < 4.0; // Adjusted to 4KM range
                      
                      return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '1rem', filter: isWithinRange ? 'none' : 'grayscale(1)' }}>📍</span>
                          <span className={`badge ${isWithinRange ? 'badge-completed' : 'badge-pending'}`} style={{ fontSize: '0.7rem' }}>
                            {isWithinRange ? 'Within Range' : 'Far Away'}
                          </span>
                          <span style={{ fontSize: '0.65rem', opacity: 0.5 }}>({dist.toFixed(1)} km)</span>
                        </div>
                      );
                    })() : (
                      <span style={{ opacity: 0.4 }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h2 className="modal-title">Register New Staff</h2>
            <form onSubmit={handleAddStaff}>
              <div className="form-grid">
                <div className="form-group"><label>First Name</label><input className="input-base" required value={form.firstName} onChange={e => setForm({...form, firstName: e.target.value})}/></div>
                <div className="form-group"><label>Last Name</label><input className="input-base" required value={form.lastName} onChange={e => setForm({...form, lastName: e.target.value})}/></div>
                <div className="form-group"><label>Email</label><input className="input-base" type="email" required value={form.email} onChange={e => setForm({...form, email: e.target.value})}/></div>
                <div className="form-group"><label>Password</label><input className="input-base" type="password" required value={form.password} onChange={e => setForm({...form, password: e.target.value})}/></div>
                <div className="form-group"><label>Phone</label><input className="input-base" required value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}/></div>
                <div className="form-group"><label>Role</label>
                  <select className="select-base" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
                    <option value="DOCTOR">Doctor</option>
                    <option value="NURSE">Nurse</option>
                    <option value="PHARMACIST">Pharmacist</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                  </select>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Register Staff'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
