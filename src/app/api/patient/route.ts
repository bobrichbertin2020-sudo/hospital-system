import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tin = searchParams.get('tin');
  const id = searchParams.get('id');

  const hName = searchParams.get('hospitalName');

  if (id) {
    const p = db.users.find(u => u.id === id && u.role === 'PATIENT');
    if (!p) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
    return NextResponse.json({ ...p, password: p.password || "password123" });
  }

  if (tin) {
    const patient = db.users.find(u => (u.tin === tin || u.idNumber === tin) && u.role === 'PATIENT');
    if (!patient) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
    return NextResponse.json({ ...patient, password: patient.password || "password123" });
  }

  let results = db.users.filter(u => u.role === 'PATIENT');
  if (hName) {
    results = results.filter(p => p.hospitalName === hName);
  }
  return NextResponse.json(results);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    if (!data.tin) return NextResponse.json({ error: 'TIN is required' }, { status: 400 });
    if (db.users.find(u => u.tin === data.tin)) return NextResponse.json({ error: 'A patient with this TIN already exists' }, { status: 409 });
    const newPatient = { id: uid(), role: 'PATIENT' as const, createdAt: new Date().toISOString(), ...data };
    db.users.push(newPatient);
    return NextResponse.json(newPatient, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    const idx = db.users.findIndex(u => u.id === id && u.role === 'PATIENT');
    if (idx === -1) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
    db.users[idx] = { ...db.users[idx], ...data };
    return NextResponse.json(db.users[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (id) {
      const idx = db.users.findIndex(u => u.id === id && u.role === 'PATIENT');
      if (idx === -1) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
      
      // Cascade delete: Remove all records related to this patient
      const visitIds = db.visits.filter(v => v.patientId === id).map(v => v.id);
      
      // Remove records, prescriptions, and bills linked to those visits
      db.records = db.records.filter(r => !visitIds.includes(r.visitId));
      db.prescriptions = db.prescriptions.filter(p => !visitIds.includes(p.visitId));
      db.bills = db.bills.filter(b => !visitIds.includes(b.visitId));
      
      // Remove visits
      db.visits = db.visits.filter(v => v.patientId !== id);
      
      // Remove admissions
      db.admissions = db.admissions.filter(a => a.patientId !== id);
      
      // Remove the patient
      db.users.splice(idx, 1);
      
      return NextResponse.json({ success: true });
    } else {
      // Global reset disabled for data safety
      return NextResponse.json({ error: 'Global reset is disabled. Please delete records individually or contact system maintainer.' }, { status: 403 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
