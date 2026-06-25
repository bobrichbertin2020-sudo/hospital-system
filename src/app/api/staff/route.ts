import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id           = searchParams.get('id');
  const hospitalName = searchParams.get('hospitalName'); // filter by hospital
  const role         = searchParams.get('role');         // filter by role

  if (id) {
    const s = db.users.find(u => u.id === id && u.role !== 'PATIENT');
    if (!s) return NextResponse.json({ error: 'Staff not found' }, { status: 404 });
    return NextResponse.json(s);
  }

  let staff = db.users
    .filter(u => u.role !== 'PATIENT')
    .map(({ password: _, ...u }) => u);

  // Same-hospital filter — used by receptionist/doctor to find colleagues
  if (hospitalName) {
    staff = staff.filter(u => u.hospitalName === hospitalName);
  }

  // Role filter
  if (role) {
    staff = staff.filter(u => u.role === role.toUpperCase());
  }

  return NextResponse.json(staff);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    if (!data.email || !data.password) return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    if (db.users.find(u => u.email === data.email)) return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    const newStaff = { id: uid(), createdAt: new Date().toISOString(), ...data };
    db.users.push(newStaff);
    const { password: _, ...safe } = newStaff;
    return NextResponse.json(safe, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    
    const idx = db.users.findIndex(u => u.id === id && u.role !== 'PATIENT');
    if (idx === -1) return NextResponse.json({ error: 'Staff not found' }, { status: 404 });
    
    const targetUser = db.users[idx];
    if (targetUser.firstName.toUpperCase() === 'HATEGEKIMANA' && targetUser.lastName.toUpperCase() === 'BERTIN') {
      return NextResponse.json({ error: 'This administrator account is permanent and cannot be modified.' }, { status: 403 });
    }
    
    db.users[idx] = { ...db.users[idx], ...data };
    return NextResponse.json(db.users[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const idx = db.users.findIndex(u => u.id === id && u.role !== 'PATIENT');
  if (idx === -1) return NextResponse.json({ error: 'Staff not found' }, { status: 404 });

  const targetUser = db.users[idx];
  if (targetUser.firstName.toUpperCase() === 'HATEGEKIMANA' && targetUser.lastName.toUpperCase() === 'BERTIN') {
    return NextResponse.json({ error: 'This administrator account is permanent and cannot be deleted.' }, { status: 403 });
  }

  db.users.splice(idx, 1);
  return NextResponse.json({ success: true });
}
