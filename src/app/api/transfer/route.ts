import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get('patientId');
  const visitId = searchParams.get('visitId');
  const id = searchParams.get('id');

  let transfers = [...db.transfers];
  if (id) transfers = transfers.filter(t => t.id === id);
  if (patientId) transfers = transfers.filter(t => t.patientId === patientId);
  if (visitId) transfers = transfers.filter(t => t.visitId === visitId);

  // Enrich with patient and doctor names if needed
  const enriched = transfers.map(t => ({
    ...t,
    patient: db.users.find(u => u.id === t.patientId),
    doctor: db.users.find(u => u.id === t.doctorId),
  }));

  return NextResponse.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    if (!data.visitId || !data.patientId || !data.doctorId) {
      return NextResponse.json({ error: 'visitId, patientId, and doctorId are required' }, { status: 400 });
    }

    const newTransfer = {
      id: uid(),
      visitId: data.visitId,
      patientId: data.patientId,
      doctorId: data.doctorId,
      diagnosis: data.diagnosis,
      reason: data.reason,
      destinationHospital: data.destinationHospital,
      treatmentProvided: data.treatmentProvided,
      status: 'PENDING' as const,
      createdAt: new Date().toISOString(),
    };

    db.transfers.push(newTransfer);

    // Update associated visit status
    const visitIdx = db.visits.findIndex(v => v.id === data.visitId);
    if (visitIdx !== -1) {
      db.visits[visitIdx] = { 
        ...db.visits[visitIdx], 
        status: 'RECEPTION', 
        updatedAt: new Date().toISOString() 
      };
    }

    return NextResponse.json(newTransfer, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();

    const idx = db.transfers.findIndex(t => t.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Transfer not found' }, { status: 404 });

    db.transfers[idx] = { ...db.transfers[idx], ...data };
    
    // If status is APPROVED, we might want to update the visit as well
    if (data.status === 'APPROVED') {
       const visitIdx = db.visits.findIndex(v => v.id === db.transfers[idx].visitId);
       if (visitIdx !== -1) {
         db.visits[visitIdx] = { 
           ...db.visits[visitIdx], 
           status: 'COMPLETED', 
           updatedAt: new Date().toISOString() 
         };
       }
    }

    return NextResponse.json(db.transfers[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
