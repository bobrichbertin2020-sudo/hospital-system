import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const visitId = searchParams.get('visitId');
  const patientId = searchParams.get('patientId');

  if (patientId) {
    const patientVisits = db.visits.filter(v => v.patientId === patientId).map(v => v.id);
    const prescriptions = db.prescriptions.filter(p => patientVisits.includes(p.visitId));
    return NextResponse.json(prescriptions);
  }

  const prescriptions = visitId ? db.prescriptions.filter(p => p.visitId === visitId) : db.prescriptions;
  return NextResponse.json(prescriptions);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    if (data.items && Array.isArray(data.items)) {
       const created = data.items.map((it: any) => {
          const newRx = { 
            id: uid(), 
            visitId: data.visitId, 
            patientId: data.patientId, 
            doctorId: data.doctorId,
            medication: it.medication,
            dosage: it.dosage,
            duration: it.duration,
            status: 'PENDING' as const, 
            createdAt: new Date().toISOString() 
          };
          db.prescriptions.push(newRx);
          return newRx;
       });
       return NextResponse.json(created, { status: 201 });
    }
    const newRx = { id: uid(), status: 'PENDING' as const, createdAt: new Date().toISOString(), ...data };
    db.prescriptions.push(newRx);
    return NextResponse.json(newRx, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    const idx = db.prescriptions.findIndex(p => p.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Prescription not found' }, { status: 404 });
    db.prescriptions[idx] = { ...db.prescriptions[idx], ...data };
    return NextResponse.json(db.prescriptions[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
