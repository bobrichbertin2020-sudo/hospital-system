import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET() {
  return NextResponse.json(db.problemReports);
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const newReport = {
      id: uid(),
      createdAt: new Date().toISOString(),
      status: 'PENDING' as const,
      ...data
    };
    db.problemReports.push(newReport);
    return NextResponse.json(newReport, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const data = await request.json();
    
    const idx = db.problemReports.findIndex(r => r.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    
    db.problemReports[idx] = { ...db.problemReports[idx], ...data };
    return NextResponse.json(db.problemReports[idx]);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
