"use client";
import { useState } from "react";
import { useTranslation } from "@/components/LanguageContext";
import { useRouter } from "next/navigation";

export default function ExternalPharmacyPortal() {
  const { t } = useTranslation();
  const router = useRouter();
  const [tin, setTin] = useState("");
  const [patient, setPatient] = useState<any>(null);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedRx, setSelectedRx] = useState<any>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tin.trim()) return;
    setLoading(true);
    setError("");
    setPatient(null);
    setPrescriptions([]);

    try {
      const pRes = await fetch(`/api/patient?tin=${tin.trim()}`);
      if (!pRes.ok) throw new Error("Patient not found with this TIN");
      const pData = await pRes.json();
      setPatient(pData);

      // Fetch ALL prescriptions for this patient and filter for EXTERNAL_PENDING
      // Note: In a real app we'd have a specific external-rx endpoint
      const vRes = await fetch(`/api/visit?patientId=${pData.id}`);
      const visits = await vRes.json();
      
      let allExternal: any[] = [];
      for (const v of visits) {
         const rxRes = await fetch(`/api/prescription?visitId=${v.id}`);
         const rxs = await rxRes.json();
         allExternal = [...allExternal, ...rxs.filter((r: any) => r.status === 'EXTERNAL_PENDING')];
      }
      setPrescriptions(allExternal);
      if (allExternal.length === 0) setError("No pending external prescriptions found.");

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fulfillRx = async (rxId: string) => {
    const res = await fetch(`/api/prescription?id=${rxId}`, {
       method: "PATCH",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({ status: "EXTERNAL_DISPENSED" })
    });
    if (res.ok) {
       setMsg("✅ Prescription fulfilled and invoice generated.");
       setPrescriptions(prescriptions.map(p => p.id === rxId ? { ...p, status: 'EXTERNAL_DISPENSED' } : p));
       setTimeout(() => setMsg(""), 5000);
    }
  };

  return (
    <div className="app-container" style={{ padding: "2rem", minHeight: "100vh", background: "var(--background)" }}>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: "3rem" }}>
          <h1 style={{ fontSize: "2.5rem", fontWeight: 900, background: "linear-gradient(to right, var(--primary), var(--secondary))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
             E-Pharmacy Network
          </h1>
          <p style={{ opacity: 0.6 }}>External Pharmacy Portal — Rwanda HMS</p>
        </div>

        <div className="glass-panel" style={{ padding: "2.5rem", marginBottom: "2rem" }}>
           <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1.5rem" }}>Lookup Prescription</h2>
           <form onSubmit={handleSearch} style={{ display: "flex", gap: "1rem" }}>
              <input 
                className="input-base" 
                placeholder="Enter Patient TIN..." 
                value={tin} 
                onChange={e => setTin(e.target.value)}
                style={{ height: "50px", fontSize: "1.1rem" }}
              />
              <button className="btn btn-primary" type="submit" disabled={loading} style={{ padding: "0 2rem" }}>
                {loading ? "Searching..." : "Access Records"}
              </button>
           </form>
           {error && <div className="alert alert-error" style={{ marginTop: "1.5rem" }}>{error}</div>}
           {msg && <div className="alert alert-success" style={{ marginTop: "1.5rem" }}>{msg}</div>}
        </div>

        {patient && prescriptions.length > 0 && (
           <div className="glass-panel" style={{ padding: "2rem" }}>
              <div style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                 <div>
                    <div style={{ fontWeight: 800, fontSize: "1.2rem" }}>{patient.firstName} {patient.lastName}</div>
                    <div style={{ opacity: 0.6 }}>TIN: {patient.tin}</div>
                 </div>
                 <div className="badge badge-pharmacy">ACTIVE E-PRESCRIPTION</div>
              </div>

              <div style={{ display: "grid", gap: "1rem" }}>
                 {prescriptions.map(rx => (
                    <div key={rx.id} className="rx-item" style={{ padding: "1.5rem", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "16px" }}>
                       <div style={{ flex: 1 }}>
                          <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--primary)" }}>{rx.medication}</div>
                          <div style={{ opacity: 0.7, marginTop: "0.25rem" }}>{rx.dosage} · {rx.duration}</div>
                          <div style={{ fontSize: "0.75rem", opacity: 0.5, marginTop: "0.5rem" }}>Prescribed on: {new Date(rx.createdAt).toLocaleDateString()}</div>
                       </div>
                       <div>
                          {rx.status === "EXTERNAL_PENDING" ? (
                             <button className="btn btn-success" onClick={() => fulfillRx(rx.id)}>
                                💰 Fulfill & Generate Invoice
                             </button>
                          ) : (
                             <span className="badge badge-dispensed">FULFILLED BY EXTERNAL</span>
                          )}
                       </div>
                    </div>
                 ))}
              </div>
           </div>
        )}

        <div style={{ textAlign: "center", marginTop: "3rem", opacity: 0.4, fontSize: "0.85rem" }}>
           &copy; 2026 Ministry of Health — Rwanda E-Prescription Network. All rights reserved.
        </div>
      </div>
    </div>
  );
}
