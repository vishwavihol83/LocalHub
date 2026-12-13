import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { appendAuditLog, getDb, saveDb } from '@/lib/store';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();
    const report = db.reports.find((r) => r.id === id);
    if (!report) {
      return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
    }

    const status = body.status as 'open' | 'reviewing' | 'resolved' | 'dismissed';
    if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(status)) {
      return NextResponse.json({ error: 'Invalid report status.' }, { status: 400 });
    }

    report.status = status;
    report.resolution_note = body.resolution_note
      ? String(body.resolution_note).trim()
      : report.resolution_note;
    report.resolved_by = auth.user.id;
    report.updated_at = new Date().toISOString();

    appendAuditLog(db, auth.user, 'REPORT_UPDATED', 'report', report.id, {
      status,
    });
    saveDb(db);
    return NextResponse.json({ report });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
