import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function POST(request: Request) {
  try {
    const { identifier } = await request.json();

    if (!identifier) {
      return NextResponse.json({ error: 'Identifier is required' }, { status: 400 });
    }

    // Find user by email, phone, or TIN
    const user = db.users.find(u => u.email === identifier || u.phone === identifier || u.tin === identifier);

    if (!user) {
      return NextResponse.json({ error: 'userNotFound' }, { status: 404 });
    }

    // Generate a simple 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 mins expiry

    // Save to mock database
    db.passwordResets.push({
      id: uid(),
      identifier,
      code,
      expiresAt,
      createdAt: new Date().toISOString()
    });

    // In a real system, you would send an SMS or Email here.
    // We will just return success and log to console for debugging.
    console.log(`[PASS_RESET_MOCK] Code for ${identifier}: ${code}`);

    return NextResponse.json({ message: 'verificationSent' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
