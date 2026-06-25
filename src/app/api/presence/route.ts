import { NextResponse } from 'next/server';
import { db } from '@/lib/mockDb';

export async function POST(request: Request) {
  try {
    const { userId, isOnline } = await request.json();
    if (!userId) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    const idx = db.users.findIndex(u => u.id === userId);
    if (idx === -1) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    db.users[idx].isOnline = isOnline;
    db.users[idx].lastSeen = new Date().toISOString();

    return NextResponse.json({ success: true, isOnline, lastSeen: db.users[idx].lastSeen });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
