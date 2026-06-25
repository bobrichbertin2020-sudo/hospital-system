import { NextResponse } from 'next/server';
import { db } from '@/lib/mockDb';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const { loginType, tin, email, password } = await request.json();

    if (loginType === 'patient') {
      if (!tin || !password) return NextResponse.json({ error: 'tinPassRequired' }, { status: 400 });
      const patient = db.users.find(u => u.tin === tin && u.role === 'PATIENT');
      if (!patient) return NextResponse.json({ error: 'patientNotFound' }, { status: 404 });
      
      // If password field doesn't exist (legacy), check against 'password123' as default
      const validPass = patient.password || "password123";
      
      if (password !== validPass) {
        return NextResponse.json({ error: 'incorrectPassword' }, { status: 401 });
      }
      
      // Returning the full patient object so the portal can handle settings/view password
      return NextResponse.json({ ...patient, password: validPass });
    }

    // User can use email or phone number for staff login
    // Except Admin who must use email (requirement: "except admin only")
    const staff = db.users.find(u => 
      u.role !== 'PATIENT' && (u.email === email || u.phone === email)
    );
    
    if (!staff) {
      return NextResponse.json({ error: 'invalidCredentials' }, { status: 401 });
    }

    // Admin restriction: if found via phone but is an ADMIN, block it
    if (staff.role === 'ADMIN' && staff.email !== email) {
      return NextResponse.json({ error: 'invalidCredentials' }, { status: 401 });
    }

    if (staff.password !== password) {
      return NextResponse.json({ error: 'incorrectPassword' }, { status: 401 });
    }
    
    if (!staff.isApproved) {
      return NextResponse.json({ error: 'Your account is pending approval by the hospital administrator.' }, { status: 403 });
    }

    // Safe response (but including password for 'View Password' feature in this mock environment)
    return NextResponse.json(staff);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
