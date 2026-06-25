import { NextResponse } from 'next/server';
import { db } from '@/lib/mockDb';

export async function POST(request: Request) {
  try {
    const { identifier, code, newPassword } = await request.json();

    if (!identifier || !code || !newPassword) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Find the latest valid reset code for this identifier
    const resetRecord = db.passwordResets
      .filter(r => r.identifier === identifier && r.code === code)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    if (!resetRecord) {
      return NextResponse.json({ error: 'invalidCode' }, { status: 400 });
    }

    // Check expiry
    if (new Date() > new Date(resetRecord.expiresAt)) {
      return NextResponse.json({ error: 'invalidCode' }, { status: 400 });
    }

    // Update user password
    const userIndex = db.users.findIndex(u => u.email === identifier || u.phone === identifier || u.tin === identifier);
    if (userIndex === -1) {
      return NextResponse.json({ error: 'userNotFound' }, { status: 404 });
    }

    db.users[userIndex].password = newPassword;

    // Clear reset records for this user (optional but good practice)
    // We'll keep them in mock for history but in real system we'd delete them.

    return NextResponse.json({ message: 'resetSuccess' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
