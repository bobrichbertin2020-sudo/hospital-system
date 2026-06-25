import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const admissionId = searchParams.get('admissionId');
  let logs = [...db.inpatientLogs];

  if (admissionId) logs = logs.filter(l => l.admissionId === admissionId);

  return NextResponse.json(logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { admissionId, vitals, notes, staffName } = data;

    const newLog = {
      id: uid(),
      admissionId,
      vitals: vitals || { temp: '', bp: '', pulse: '' },
      notes: notes || '',
      staffName: staffName || 'Staff',
      createdAt: new Date().toISOString(),
    };

    db.inpatientLogs.push(newLog);
    return NextResponse.json(newLog, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
