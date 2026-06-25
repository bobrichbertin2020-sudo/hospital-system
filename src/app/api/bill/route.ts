import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const visitId = searchParams.get('visitId');
  const patientId = searchParams.get('patientId');
  let bills = [...db.bills];
  if (visitId) bills = bills.filter(b => b.visitId === visitId);
  if (patientId) {
    const visitIds = db.visits.filter(v => v.patientId === patientId).map(v => v.id);
    bills = bills.filter(b => visitIds.includes(b.visitId));
  }
  return NextResponse.json(bills);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const newBill = { id: uid(), status: 'UNPAID' as const, createdAt: new Date().toISOString(), ...data };
    db.bills.push(newBill);
    return NextResponse.json(newBill, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    const idx = db.bills.findIndex(b => b.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    db.bills[idx] = { ...db.bills[idx], ...data };
    return NextResponse.json(db.bills[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
