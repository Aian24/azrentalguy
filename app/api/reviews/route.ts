import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";

async function ensureReviewFollowupsTable() {
  await executeDb(`
    CREATE TABLE IF NOT EXISTS review_followups (
      id VARCHAR(64) PRIMARY KEY,
      dispatchId VARCHAR(64) NULL,
      queueStatus VARCHAR(32) NOT NULL DEFAULT 'queued',
      sentAt VARCHAR(64) NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", statuses: {} });
    }

    await ensureReviewFollowupsTable();
    const rows = await queryDb<any>("SELECT * FROM review_followups");
    const statusMap: Record<string, { queueStatus: string; sentAt?: string }> = {};

    for (const r of rows || []) {
      const payload = { queueStatus: r.queueStatus || "queued", sentAt: r.sentAt || undefined };
      statusMap[r.id] = payload;
      if (r.dispatchId) {
        statusMap[r.dispatchId] = payload;
      }
    }

    return NextResponse.json({ success: true, source: "database", statuses: statusMap });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const { id, dispatchId, queueStatus, sentAt } = await req.json();
    if (!id) {
      return NextResponse.json({ success: false, error: "Review id is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (pool) {
      await ensureReviewFollowupsTable();
      await executeDb(
        `INSERT INTO review_followups (id, dispatchId, queueStatus, sentAt)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           dispatchId=VALUES(dispatchId),
           queueStatus=VALUES(queueStatus),
           sentAt=VALUES(sentAt)`,
        [id, dispatchId || null, queueStatus || "sent", sentAt || null]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

