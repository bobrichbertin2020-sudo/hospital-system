import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const visitId = searchParams.get('visitId');
  const patientId = searchParams.get('patientId');

  if (patientId) {
    const patientVisits = db.visits.filter(v => v.patientId === patientId).map(v => v.id);
    const records = db.records.filter(r => patientVisits.includes(r.visitId));
    const enriched = records.map(r => ({
      ...r,
      visit: db.visits.find(v => v.id === r.visitId)
    }));
    return NextResponse.json(enriched);
  }

  const records = visitId ? db.records.filter(r => r.visitId === visitId) : db.records;
  return NextResponse.json(records);
}

export async function POST(request: Request) {
  try {
    const { visitId, diagnosis, symptoms, notes, prescriptions } = await request.json();
    if (!visitId || !diagnosis) return NextResponse.json({ error: 'visitId and diagnosis are required' }, { status: 400 });

    // Create medical record
    const record = { id: uid(), visitId, diagnosis, symptoms: symptoms || '', notes: notes || '', createdAt: new Date().toISOString() };
    db.records.push(record);

    // Create prescriptions
    const createdRx = (prescriptions || []).map((rx: any) => {
      const newRx = { id: uid(), visitId, medication: rx.medication, dosage: rx.dosage, duration: rx.duration, status: 'PENDING' as const, createdAt: new Date().toISOString() };
      db.prescriptions.push(newRx);
      return newRx;
    });

    // Update visit status to RECEPTION
    const visitIdx = db.visits.findIndex(v => v.id === visitId);
    if (visitIdx !== -1) db.visits[visitIdx] = { ...db.visits[visitIdx], status: 'RECEPTION', updatedAt: new Date().toISOString() };

    return NextResponse.json({ record, prescriptions: createdRx }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
