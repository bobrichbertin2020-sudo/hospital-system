import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get('patientId');
  const status = searchParams.get('status'); // ACTIVE or DISCHARGED
  let admissions = [...db.admissions];

  if (patientId) admissions = admissions.filter(a => a.patientId === patientId);
  if (status) admissions = admissions.filter(a => a.status === status);

  const enriched = admissions.map(a => ({
    ...a,
    patient: db.users.find(u => u.id === a.patientId),
    visit: db.visits.find(v => v.id === a.visitId),
  }));

  return NextResponse.json(enriched.sort((a, b) => new Date(b.admittedAt).getTime() - new Date(a.admittedAt).getTime()));
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { visitId, patientId, ward, bed, dailyRate } = data;

    // Create admission
    const newAdmission = {
      id: uid(),
      visitId,
      patientId,
      ward,
      bed,
      dailyRate: dailyRate || 10000,
      admittedAt: new Date().toISOString(),
      status: 'ACTIVE' as const,
    };

    db.admissions.push(newAdmission);

    // Update visit status
    const visitIdx = db.visits.findIndex(v => v.id === visitId);
    if (visitIdx !== -1) {
      db.visits[visitIdx].status = 'ADMITTED';
      db.visits[visitIdx].updatedAt = new Date().toISOString();
    }

    return NextResponse.json(newAdmission, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();

    const idx = db.admissions.findIndex(a => a.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Admission not found' }, { status: 404 });

    db.admissions[idx] = { ...db.admissions[idx], ...data };

    // If discharging, update visit status back to RECEPTION or COMPLETED?
    // Usually RECEPTION for final billing.
    if (data.status === 'DISCHARGED') {
      db.admissions[idx].dischargedAt = new Date().toISOString();
      const visitIdx = db.visits.findIndex(v => v.id === db.admissions[idx].visitId);
      if (visitIdx !== -1) {
        db.visits[visitIdx].status = 'RECEPTION';
        db.visits[visitIdx].updatedAt = new Date().toISOString();
      }
    }

    return NextResponse.json(db.admissions[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
