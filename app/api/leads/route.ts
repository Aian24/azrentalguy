import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { INITIAL_LEADS, PipelineLead } from "@/lib/admin-data";
import { requireAdminSession } from "@/lib/auth";

let leadSchemaChecked = false;
async function ensureLeadColumns() {
  if (leadSchemaChecked) return;
  try {
    await executeDb("ALTER TABLE pipeline_leads ADD COLUMN IF NOT EXISTS equipmentId VARCHAR(64) NULL DEFAULT 'cat-259d3'");
  } catch {}
  try {
    await executeDb("ALTER TABLE pipeline_leads ADD COLUMN IF NOT EXISTS notes TEXT NULL");
  } catch {}
  leadSchemaChecked = true;
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", leads: INITIAL_LEADS });
    }

    await ensureLeadColumns();
    const rows = await queryDb<any>("SELECT * FROM pipeline_leads ORDER BY created_at DESC");

    const leads: PipelineLead[] = (rows || []).map((r) => ({
      id: r.id,
      customerName: r.customerName,
      companyName: r.companyName || "",
      phone: r.phone || "",
      email: r.email || "",
      equipmentId: r.equipmentId || "cat-259d3",
      equipmentName: r.equipmentName || "Equipment Inquiry",
      jobsiteAddress: r.jobsiteAddress || "",
      quotedAmount: Number(r.quotedAmount || 0),
      stage: (r.stage || "inquired") as PipelineLead["stage"],
      priority: (r.priority || "normal") as PipelineLead["priority"],
      startDate: String(r.startDate || "").slice(0, 10),
      endDate: String(r.endDate || "").slice(0, 10),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      notes: r.notes || "",
    }));

    return NextResponse.json({ success: true, source: "database", leads });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message, leads: INITIAL_LEADS },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const lead: PipelineLead = await req.json();
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json(
        { success: false, error: "Database connection unavailable." },
        { status: 503 }
      );
    }

    await ensureLeadColumns();

    await executeDb(
      `INSERT INTO pipeline_leads (id, customerName, companyName, phone, email, equipmentId, equipmentName, jobsiteAddress, quotedAmount, stage, priority, startDate, endDate, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         stage=VALUES(stage),
         priority=VALUES(priority),
         quotedAmount=VALUES(quotedAmount),
         equipmentId=VALUES(equipmentId),
         equipmentName=VALUES(equipmentName),
         notes=COALESCE(NULLIF(VALUES(notes), ''), notes)`,
      [
        lead.id,
        lead.customerName,
        lead.companyName || "",
        lead.phone,
        lead.email || "",
        lead.equipmentId || "cat-259d3",
        lead.equipmentName,
        lead.jobsiteAddress,
        Number(lead.quotedAmount || 0),
        lead.stage || "inquired",
        lead.priority || "normal",
        lead.startDate || "",
        lead.endDate || "",
        lead.notes || "",
      ]
    );

    return NextResponse.json({ success: true, lead });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const { id, stage, priority, notes } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: "Lead ID is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json(
        { success: false, error: "Database connection unavailable." },
        { status: 503 }
      );
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (stage) {
      updates.push("stage = ?");
      values.push(stage);
    }
    if (priority) {
      updates.push("priority = ?");
      values.push(priority);
    }
    if (notes !== undefined) {
      await ensureLeadColumns();
      updates.push("notes = ?");
      values.push(notes);
    }

    if (updates.length > 0) {
      values.push(id);
      await executeDb(`UPDATE pipeline_leads SET ${updates.join(", ")} WHERE id = ?`, values);
    }

    return NextResponse.json({ success: true, id, stage, priority, notes });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "Lead ID is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json(
        { success: false, error: "Database connection unavailable." },
        { status: 503 }
      );
    }

    await executeDb("DELETE FROM pipeline_leads WHERE id = ?", [id]);
    return NextResponse.json({ success: true, id });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
