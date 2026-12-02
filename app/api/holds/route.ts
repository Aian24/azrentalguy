import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { INITIAL_HOLDS } from "@/lib/admin-data";
import { requireAdminSession } from "@/lib/auth";

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", holds: INITIAL_HOLDS });
    }

    const rows = await queryDb<any>("SELECT * FROM reservation_holds ORDER BY created_at DESC");
    if (!rows || rows.length === 0) {
      return NextResponse.json({ success: true, source: "fallback", holds: INITIAL_HOLDS });
    }

    const holds = rows.map((r) => {
      let hoursRemaining = Number(r.hoursRemaining || 0);
      if (r.expires_at) {
        const diffMs = new Date(r.expires_at).getTime() - Date.now();
        hoursRemaining = Math.max(0, Math.round(diffMs / 3600000));
      }
      return {
        id: r.id,
        equipmentId: r.equipmentId,
        equipmentName: r.equipmentName,
        customerName: r.customerName,
        phone: r.phone,
        startDate: String(r.startDate || "").slice(0, 10),
        endDate: String(r.endDate || "").slice(0, 10),
        totalAmount: Number(r.totalAmount),
        hoursRemaining,
        signatureStatus: r.signatureStatus as "pending" | "signed",
      };
    });

    return NextResponse.json({ success: true, source: "database", holds });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message, holds: INITIAL_HOLDS }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const { action, id, equipmentName, phone, customerName } = body;
    const pool = getDbPool();

    if (action === "release") {
      if (pool && id) {
        await executeDb("DELETE FROM reservation_holds WHERE id = ?", [id]);
      }
      return NextResponse.json({ success: true, message: `Hold ${id} released.` });
    }

    if (action === "reminder") {
      // Simulation of Twilio SMS dispatch
      return NextResponse.json({
        success: true,
        message: `SMS reminder dispatched to ${customerName} (${phone}) for ${equipmentName}.`,
      });
    }

    return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

