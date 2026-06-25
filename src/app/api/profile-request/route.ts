import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';
import type { User } from '@/lib/mockDb';

export async function GET() {
  return NextResponse.json(db.profileRequests);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const newRequest = {
      id: uid(),
      createdAt: new Date().toISOString(),
      status: 'PENDING' as const,
      ...data
    };
    db.profileRequests.push(newRequest);
    return NextResponse.json(newRequest, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const { action } = await request.json(); // 'APPROVE' or 'REJECT'
    
    const idx = db.profileRequests.findIndex(r => r.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    const req = db.profileRequests[idx];

    if (action === 'APPROVE') {
      const userIdx = db.users.findIndex(u => u.id === req.userId);
      if (userIdx !== -1) {
        const targetUser = db.users[userIdx];
        if (targetUser.firstName.toUpperCase() === 'HATEGEKIMANA' && targetUser.lastName.toUpperCase() === 'BERTIN') {
          return NextResponse.json({ error: 'This administrator account is permanent and cannot be modified via profile requests.' }, { status: 403 });
        }
        db.users[userIdx] = { ...db.users[userIdx], ...req.requestedChanges } as User;
      }
      db.profileRequests[idx].status = 'APPROVED';
    } else {
      db.profileRequests[idx].status = 'REJECTED';
    }

    return NextResponse.json(db.profileRequests[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
