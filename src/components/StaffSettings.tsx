"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "./LanguageContext";

interface StaffSettingsProps {
  user: any;
  onUpdate: (updatedUser: any) => void;
  flash: (msg: string) => void;
}

export default function StaffSettings({ user, onUpdate, flash }: StaffSettingsProps) {
  const { t } = useTranslation();
  const [editingField, setEditingField] = useState<string | null>(null);
  const [fieldValue, setFieldValue] = useState("");
  const [fieldValue2, setFieldValue2] = useState(""); // For names (first/last)
  const [loading, setLoading] = useState(false);
  const [showActualPassword, setShowActualPassword] = useState(false);

  useEffect(() => {
    const refreshUser = async () => {
      if (!user?.id) return;
      const res = await fetch(`/api/staff?id=${user.id}`);
      if (res.ok) {
        const fresh = await res.json();
        onUpdate(fresh);
      }
    };
    refreshUser();
  }, [user?.id]); // Only runs if id changes or on mount if id is stable
  
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportData, setReportData] = useState({ category: "Technical Issue", description: "" });

  const handleUpdateField = async (field: string, isSensitive: boolean) => {
    setLoading(true);
    if (isSensitive) {
      // Create a request for admin
      const changes: any = {};
      if (field === 'name') {
        changes.firstName = fieldValue;
        changes.lastName = fieldValue2;
      } else if (field === 'role') {
        changes.role = fieldValue;
      } else if (field === 'hospitalName') {
        changes.hospitalName = fieldValue;
      }

      const res = await fetch("/api/profile-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          userName: `${user.firstName} ${user.lastName}`,
          currentRole: user.role,
          type: field.toUpperCase(),
          requestedChanges: changes
        })
      });
      if (res.ok) {
        flash(t('requestSent'));
        setEditingField(null);
      }
    } else {
      // Direct update
      const res = await fetch(`/api/staff?id=${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: fieldValue })
      });
      if (res.ok) {
        const updated = await res.json();
        onUpdate(updated);
        flash(t('directUpdate'));
        setEditingField(null);
      }
    }
    setLoading(false);
  };

  const handleReportProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user.id,
        userName: `${user.firstName} ${user.lastName}`,
        userRole: user.role,
        ...reportData
      })
    });
    if (res.ok) {
      flash(t('reportSubmitted'));
      setShowReportModal(false);
      setReportData({ category: "Technical Issue", description: "" });
    }
    setLoading(false);
  };

  const renderEditUI = () => {
    if (!editingField) return null;

    let title = "";
    let inputs = null;

    if (editingField === 'email') {
      title = t('changeEmail');
      inputs = <input className="input-base" type="email" value={fieldValue} onChange={e => setFieldValue(e.target.value)} placeholder={t('newEmail')} />;
    } else if (editingField === 'phone') {
      title = t('changePhone');
      inputs = <input className="input-base" type="text" value={fieldValue} onChange={e => setFieldValue(e.target.value)} placeholder={t('newPhone')} />;
    } else if (editingField === 'password') {
      title = t('passwordLabel');
      inputs = <input className="input-base" type="password" value={fieldValue} onChange={e => setFieldValue(e.target.value)} placeholder={t('passwordLabel')} />;
    } else if (editingField === 'name') {
      title = t('changeName');
      inputs = (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input className="input-base" type="text" value={fieldValue} onChange={e => setFieldValue(e.target.value)} placeholder={t('newFirstName')} />
          <input className="input-base" type="text" value={fieldValue2} onChange={e => setFieldValue2(e.target.value)} placeholder={t('newLastName')} />
        </div>
      );
    } else if (editingField === 'role') {
      title = t('changeRole');
      inputs = (
        <select className="select-base" value={fieldValue} onChange={e => setFieldValue(e.target.value)}>
          {["DOCTOR", "RECEPTIONIST", "PHARMACIST", "NURSE"].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      );
    } else if (editingField === 'hospitalName') {
      title = t('changeHospital');
      inputs = <input className="input-base" type="text" value={fieldValue} onChange={e => setFieldValue(e.target.value)} placeholder={t('newHospital')} />;
    }

    return (
      <div className="modal-overlay" onClick={() => setEditingField(null)}>
        <div className="modal" onClick={e => e.stopPropagation()}>
          <h3 className="modal-title">{title}</h3>
          <div style={{ marginBottom: '1.5rem' }}>{inputs}</div>
          <div className="form-actions">
            <button className="btn btn-secondary" onClick={() => setEditingField(null)}>{t('cancelBtn')}</button>
            <button className="btn btn-primary" onClick={() => handleUpdateField(editingField === 'name' ? 'name' : (editingField === 'role' || editingField === 'hospitalName') ? editingField : editingField, ['name', 'role', 'hospitalName'].includes(editingField))} disabled={loading}>
              {loading ? t('saving') : ['name', 'role', 'hospitalName'].includes(editingField) ? t('sendRequest') : t('approve')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="glass-panel" style={{ padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h3 style={{ margin: 0 }}>{t('personalInfo')}</h3>
        <button className="btn btn-danger btn-sm" onClick={() => setShowReportModal(true)}>🗨️ {t('reportProblem')}</button>
      </div>

      <div className="info-grid" style={{ textAlign: 'left' }}>
        {[
          { label: t('fullName'), value: `${user.firstName} ${user.lastName}`, field: 'name', sensitive: true },
          { label: t('role'), value: t(`role${user.role.charAt(0) + user.role.slice(1).toLowerCase()}` as any) || user.role, field: 'role', sensitive: true },
          { label: t('hospital'), value: user.hospitalName || "Ministry of Health", field: 'hospitalName', sensitive: true },
          { label: t('email'), value: user.email, field: 'email', sensitive: false },
          { label: t('phoneLabel'), value: user.phone || "—", field: 'phone', sensitive: false },
          { label: t('passwordLabel'), value: "••••••••", field: 'password', sensitive: false },
        ].map(item => (
          <div key={item.label} className="info-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', opacity: 0.6, marginBottom: '0.2rem' }}>{item.label}</label>
              <span style={{ fontWeight: 600 }}>
                {item.field === 'password' && showActualPassword ? user.password : item.value}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {item.field === 'password' && (
                <button 
                  className="btn btn-secondary btn-sm" 
                  onClick={() => setShowActualPassword(!showActualPassword)}
                  title={showActualPassword ? "Hide Password" : "Show Password"}
                  style={{ padding: '0 8px' }}
                >
                  {showActualPassword ? "👁️‍🗨️" : "👁️"}
                </button>
              )}
              <button 
                className="btn btn-secondary btn-sm" 
                onClick={() => {
                  setEditingField(item.field);
                  if (item.field === 'name') { setFieldValue(user.firstName); setFieldValue2(user.lastName); }
                  else if (item.field === 'role') { setFieldValue(user.role); }
                  else if (item.field === 'hospitalName') { setFieldValue(user.hospitalName); }
                  else { setFieldValue(item.field === 'password' ? "" : item.value); }
                }}
              >
                {t('editBtn')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {renderEditUI()}

      {showReportModal && (
        <div className="modal-overlay" onClick={() => setShowReportModal(false)}>
          <div className="modal" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">{t('reportProblem')}</h3>
            <form onSubmit={handleReportProblem}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">{t('problemCategory')}</label>
                <select className="select-base" value={reportData.category} onChange={e => setReportData({...reportData, category: e.target.value})}>
                  <option value="Technical Issue">{t('technicalIssue')}</option>
                  <option value="Data Error">{t('dataError')}</option>
                  <option value="Other">{t('otherProblem')}</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label className="form-label">{t('problemDescription')}</label>
                <textarea className="textarea-base" style={{ height: '120px' }} value={reportData.description} onChange={e => setReportData({...reportData, description: e.target.value})} required placeholder="..." />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowReportModal(false)}>{t('cancelBtn')}</button>
                <button type="submit" className="btn btn-danger" disabled={loading}>{loading ? t('submitting') : t('submitReport')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
