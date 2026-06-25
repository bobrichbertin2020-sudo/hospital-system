import { NextResponse } from 'next/server';
import { db, uid } from '@/lib/mockDb';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const receptionistId = searchParams.get('receptionistId');

  let logs = [...db.dailyLogs];
  if (date) logs = logs.filter(l => l.date === date);
  if (receptionistId) logs = logs.filter(l => l.receptionistId === receptionistId);

  return NextResponse.json(logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
}

export async function POST(request: Request) {
  try {
    const { receptionistId, receptionistName } = await request.json();
    const today = new Date().toISOString().split('T')[0];

    // Snapshot existing visits for today
    const activeVisits = db.visits.map(v => {
      const p = db.users.find(u => u.id === v.patientId);
      const bills = db.bills.filter(b => b.visitId === v.id && b.status === "PAID");
      const totalPaid = bills.reduce((acc, b) => acc + b.amount, 0);
      return {
        ...v,
        patientName: p ? `${p.firstName} ${p.lastName}` : "Unknown",
        patientTin: p?.tin || "—",
        amountPaid: totalPaid
      };
    });

    const totalRevenue = activeVisits.reduce((acc, v) => acc + v.amountPaid, 0);

    const newLog = {
      id: uid(),
      date: today,
      receptionistId,
      receptionistName,
      visitsCount: activeVisits.length,
      totalRevenue,
      snapshot: activeVisits,
      createdAt: new Date().toISOString(),
    };

    db.dailyLogs.push(newLog);
    return NextResponse.json(newLog, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { action, logId, visitId } = await request.json();
    const logIdx = db.dailyLogs.findIndex(l => l.id === logId);
    if (logIdx === -1) return NextResponse.json({ error: 'Daily report not found' }, { status: 404 });
    const log = db.dailyLogs[logIdx];

    if (action === 'RESTORE_VISIT') {
      const snapIdx = log.snapshot.findIndex((v: any) => v.id === visitId);
      if (snapIdx === -1) return NextResponse.json({ error: 'Visit not found in snapshot' }, { status: 404 });
      const dbIdx = db.visits.findIndex((v: any) => v.id === visitId);
      if (dbIdx > -1) {
        db.visits[dbIdx].status = 'CHECKED_IN';
        db.visits[dbIdx].updatedAt = new Date().toISOString();
      }
      log.snapshot.splice(snapIdx, 1);
    } 

    if (action === 'DELETE_VISIT') {
      const snapIdx = log.snapshot.findIndex((v: any) => v.id === visitId);
      if (snapIdx === -1) return NextResponse.json({ error: 'Visit not found in snapshot' }, { status: 404 });
      const dbIdx = db.visits.findIndex((v: any) => v.id === visitId);
      if (dbIdx > -1) {
        db.visits[dbIdx].status = 'TRASHED';
        db.visits[dbIdx].updatedAt = new Date().toISOString();
      }
      log.snapshot.splice(snapIdx, 1);
    }

    if (action === 'RESTORE_ALL_ACTIVE') {
      const remaining = [];
      for (const snap of log.snapshot) {
        if (snap.status !== 'COMPLETED') {
          const dbIdx = db.visits.findIndex((v: any) => v.id === snap.id);
          if (dbIdx > -1) {
            db.visits[dbIdx].status = 'CHECKED_IN';
            db.visits[dbIdx].updatedAt = new Date().toISOString();
          }
        } else {
          remaining.push(snap);
        }
      }
      log.snapshot = remaining;
    }

    if (action === 'CLEAR_ALL') {
      for (const snap of log.snapshot) {
        const dbIdx = db.visits.findIndex((v: any) => v.id === snap.id);
        if (dbIdx > -1) {
          db.visits[dbIdx].status = 'TRASHED';
          db.visits[dbIdx].updatedAt = new Date().toISOString();
        }
      }
      log.snapshot = [];
    }

    // Update totals
    log.visitsCount = log.snapshot.length;
    log.totalRevenue = log.snapshot.reduce((acc: number, v: any) => acc + (v.amountPaid || 0), 0);

    return NextResponse.json(log);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
