import { NextResponse } from 'next/server';
import { db } from '@/lib/mockDb';

// GET all TRASHED visits
export async function GET() {
  const trashed = db.visits.filter(v => v.status === 'TRASHED');
  const enriched = trashed.map(v => ({
    ...v,
    patient: db.users.find(u => u.id === v.patientId),
    doctor: db.users.find(u => u.id === v.doctorId),
  }));
  return NextResponse.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

// POST: Soft delete active visits to TRASHED
export async function POST() {
  try {
    let trashingCount = 0;
    db.visits.forEach(v => {
      if (v.status !== 'COMPLETED' && v.status !== 'TRASHED') {
        v.status = 'TRASHED';
        v.updatedAt = new Date().toISOString();
        trashingCount++;
      }
    });
    return NextResponse.json({ message: `${trashingCount} records moved to recycle bin` }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// PATCH: Restore a specific TRASHED visit back to CHECKED_IN
export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const idx = db.visits.findIndex(v => v.id === id && v.status === 'TRASHED');
    if (idx === -1) return NextResponse.json({ error: 'Trashed visit not found' }, { status: 404 });
    
    // We arbitrarily restore it to CHECKED_IN to ensure it appears safely in the queue
    db.visits[idx].status = 'CHECKED_IN';
    db.visits[idx].updatedAt = new Date().toISOString();
    return NextResponse.json(db.visits[idx], { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// DELETE: Empty the Recycle Bin completely
export async function DELETE() {
  try {
    const originalCount = db.visits.length;
    // Keep only visits that are NOT trashed
    db.visits = db.visits.filter(v => v.status !== 'TRASHED');
    const deletedCount = originalCount - db.visits.length;
    
    return NextResponse.json({ message: `Permanently deleted ${deletedCount} records` }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
