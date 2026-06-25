"use client";
import { useState } from "react";
import { useTranslation } from "./LanguageContext";

interface PatientReportProblemProps {
  user: any;
  flash: (msg: string) => void;
  sidebarMode?: boolean;
}

export default function PatientReportProblem({ user, flash, sidebarMode }: PatientReportProblemProps) {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState({ category: "Technical Issue", description: "" });

  const handleReportProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user.id || user.tin,
        userName: `${user.firstName} ${user.lastName}`,
        userRole: 'PATIENT',
        ...reportData
      })
    });
    if (res.ok) {
      flash(t('reportSubmitted'));
      setShowModal(false);
      setReportData({ category: "Technical Issue", description: "" });
    }
    setLoading(false);
  };

  const formContent = (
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
        <button type="submit" className="btn btn-danger" style={{ width: sidebarMode ? '100%' : 'auto' }} disabled={loading}>{loading ? t('submitting') : t('submitReport')}</button>
      </div>
    </form>
  );

  if (sidebarMode) return formContent;

  return (
    <>
      <button className="btn btn-danger btn-sm" style={{ marginBottom: '1rem' }} onClick={() => setShowModal(true)}>
        🗨️ {t('reportProblem')}
      </button>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">{t('reportProblem')}</h3>
            {formContent}
            <div className="form-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>{t('cancelBtn')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
