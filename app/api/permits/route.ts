import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";

async function ensurePermitLeadsTable() {
  await executeDb(`
    CREATE TABLE IF NOT EXISTS permit_leads (
      id VARCHAR(64) PRIMARY KEY,
      permitNumber VARCHAR(64) NOT NULL,
      issuedDate VARCHAR(32) NOT NULL,
      contractorName VARCHAR(255) NOT NULL,
      phone VARCHAR(64) NULL,
      email VARCHAR(255) NULL,
      jobsiteAddress VARCHAR(255) NOT NULL,
      city VARCHAR(128) NOT NULL,
      projectType VARCHAR(255) NOT NULL,
      valuation VARCHAR(64) NULL,
      recommendedEquipment VARCHAR(255) NOT NULL,
      matchScore INT NOT NULL DEFAULT 90,
      aiPitchDraft TEXT NULL,
      status VARCHAR(64) NOT NULL DEFAULT 'new',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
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
      return NextResponse.json({ success: true, source: "memory", permits: [] });
    }

    await ensurePermitLeadsTable();
    const rows = await queryDb<any>("SELECT * FROM permit_leads ORDER BY created_at DESC");
    return NextResponse.json({ success: true, source: "database", permits: rows || [] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const payload = await req.json();
    const items = Array.isArray(payload) ? payload : [payload];
    const pool = getDbPool();

    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", count: items.length });
    }

    await ensurePermitLeadsTable();

    for (const p of items) {
      if (!p || !p.id) continue;
      await executeDb(
        `INSERT INTO permit_leads (
           id, permitNumber, issuedDate, contractorName, phone, email, jobsiteAddress,
           city, projectType, valuation, recommendedEquipment, matchScore, aiPitchDraft, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status=VALUES(status),
           recommendedEquipment=VALUES(recommendedEquipment),
           matchScore=VALUES(matchScore),
           aiPitchDraft=VALUES(aiPitchDraft)`,
        [
          p.id,
          p.permitNumber || p.id,
          p.issuedDate || new Date().toISOString().slice(0, 10),
          p.contractorName || "Contractor",
          p.phone || "",
          p.email || "",
          p.jobsiteAddress || "Maricopa County, AZ",
          p.city || "Phoenix",
          p.projectType || "Site Work",
          p.valuation || "",
          p.recommendedEquipment || "CAT 259D3 Compact Track Loader",
          Number(p.matchScore || 90),
          p.aiPitchDraft || "",
          p.status || "new",
        ]
      );
    }

    return NextResponse.json({ success: true, count: items.length });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const { id, status } = await req.json();
    const pool = getDbPool();

    if (pool && id && status) {
      await ensurePermitLeadsTable();
      await executeDb("UPDATE permit_leads SET status = ? WHERE id = ?", [status, id]);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const { id } = await req.json();
    const pool = getDbPool();

    if (pool && id) {
      await ensurePermitLeadsTable();
      await executeDb("DELETE FROM permit_leads WHERE id = ?", [id]);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

