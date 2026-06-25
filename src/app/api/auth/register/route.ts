import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { firstName, lastName, email, password, role, hospitalName, hospitalType, province, district, sector, cell, phone, isPrivatePharmacy, pharmacyName, specialization } = data;

    // Adjust validation for private pharmacies
    const workplaceName = isPrivatePharmacy ? pharmacyName : hospitalName;
    const workplaceType = isPrivatePharmacy ? 'PRIVATE' : hospitalType;

    if (!firstName || !lastName || !email || !password || !role || !workplaceName || !province || !district || !sector) {
      return NextResponse.json({ error: 'All location and professional fields are required' }, { status: 400 });
    }

    if (db.users.find(u => u.email === email)) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    const newUser = {
      id: uid(),
      firstName,
      lastName,
      email,
      password, // In a real app, hash this!
      role,
      specialization: role === 'DOCTOR' ? specialization : undefined,
      hospitalName: workplaceName,
      hospitalType: workplaceType,
      isPrivatePharmacy: isPrivatePharmacy || false,
      province,
      district,
      sector,
      cell: cell || '',
      phone: phone || '',
      isApproved: false,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);

    const { password: _, ...safe } = newUser;
    return NextResponse.json({ message: 'Registration successful! Your account is pending admin approval.', user: safe }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
