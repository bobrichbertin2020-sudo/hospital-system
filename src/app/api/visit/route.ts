import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get('patientId');
  const doctorId = searchParams.get('doctorId');
  const status = searchParams.get('status');
  let visits = [...db.visits];
  if (patientId) visits = visits.filter(v => v.patientId === patientId);
  if (doctorId) visits = visits.filter(v => v.doctorId === doctorId);
  if (status) visits = visits.filter(v => v.status === status);
  // Enrich with patient, doctor names, and total amount paid
  const enriched = visits.map(v => {
    const visitBills = db.bills.filter(b => b.visitId === v.id && b.status === 'PAID');
    const totalPaid = visitBills.reduce((acc, b) => acc + b.amount, 0);
    
    const hospitalBills = visitBills.filter(b => b.billSource === 'HOSPITAL' || (!b.billSource && b.description !== 'Medication'));
    const pharmacyBills = visitBills.filter(b => b.billSource === 'PHARMACY' || (!b.billSource && b.description === 'Medication'));
    
    const hospitalRevenue = hospitalBills.reduce((acc, b) => acc + b.amount, 0);
    const pharmacyRevenue = pharmacyBills.reduce((acc, b) => acc + b.amount, 0);
    
    const doc = db.users.find(u => u.id === v.doctorId);
    const hospitalInfo = hospitalBills.length > 0 
      ? { name: hospitalBills[0].hospitalName || doc?.hospitalName, type: hospitalBills[0].hospitalType || doc?.hospitalType } 
      : (doc ? { name: doc.hospitalName, type: doc.hospitalType } : null);
    
    let pharmacyInfo = pharmacyBills.length > 0 ? { name: pharmacyBills[0].hospitalName, type: pharmacyBills[0].hospitalType } : null;

    // Fallback: If it's a hospital pharmacy, use the hospital name
    if (!pharmacyInfo && hospitalInfo) {
      pharmacyInfo = { ...hospitalInfo };
    }

    return {
      ...v,
      patient: db.users.find(u => u.id === v.patientId),
      doctor: doc,
      amountPaid: totalPaid,
      hospitalRevenue,
      pharmacyRevenue,
      hospitalInfo,
      pharmacyInfo,
    };
  });
  return NextResponse.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const newVisit = {
      id: uid(), patientId: data.patientId, doctorId: data.doctorId || undefined,
      status: data.status || 'CHECKED_IN', notes: data.notes || '',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    db.visits.push(newVisit);
    return NextResponse.json(newVisit, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    const idx = db.visits.findIndex(v => v.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Visit not found' }, { status: 404 });
    db.visits[idx] = { ...db.visits[idx], ...data, updatedAt: new Date().toISOString() };
    return NextResponse.json(db.visits[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (id) {
      // Targeted delete
      db.visits = db.visits.filter(v => v.id !== id);
      db.bills = db.bills.filter(b => b.visitId !== id);
      return NextResponse.json({ message: 'Visit permanently deleted' });
    }

    // Default: Clear operational data
    db.visits = [];
    db.bills = [];
    db.records = [];
    db.prescriptions = [];
    db.transfers = [];
    return NextResponse.json({ message: 'Operational data cleared successfully' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
