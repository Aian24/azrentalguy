import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { INITIAL_DISPATCH, DispatchItem, getPhoenixDateStr } from "@/lib/admin-data";
import { requireAdminSession } from "@/lib/auth";

const VALID_DISPATCH_STATUSES: DispatchItem["status"][] = [
  "scheduled",
  "dispatched",
  "on-site",
  "completed",
  "delayed",
];

function normalizeDispatchStatus(rawStatus: unknown): DispatchItem["status"] {
  const s = String(rawStatus || "").toLowerCase();
  if (VALID_DISPATCH_STATUSES.includes(s as DispatchItem["status"])) {
    return s as DispatchItem["status"];
  }
  if (s === "active") return "on-site";
  if (s === "returned" || s === "closed") return "completed";
  return "scheduled";
}

/**
 * Backfills any bookings missing from the dispatches table (idempotent).
 */
async function syncMissingBookingsToDispatches(targetId?: string) {
  const todayFallback = getPhoenixDateStr(0);
  const whereClause = targetId ? "WHERE d.id IS NULL AND b.id = ?" : "WHERE d.id IS NULL";
  const params = targetId ? [todayFallback, todayFallback, targetId] : [todayFallback, todayFallback];

  await executeDb(
    `INSERT IGNORE INTO dispatches
      (id, customerName, companyName, phone, equipmentName, equipmentId, jobsiteAddress, scheduledDate, scheduledTime, returnDate, driver, amount, status, type, notes)
     SELECT
       b.id,
       b.customerName,
       COALESCE(b.companyName, ''),
       COALESCE(b.phone, ''),
       b.equipmentName,
       b.equipmentId,
       COALESCE(NULLIF(b.jobsiteAddress, ''), 'Phoenix, AZ'),
       LEFT(COALESCE(NULLIF(b.startDate, ''), DATE_FORMAT(b.created_at, '%Y-%m-%d'), ?), 10),
       '07:00 AM',
       LEFT(COALESCE(NULLIF(b.endDate, ''), NULLIF(b.startDate, ''), DATE_FORMAT(b.created_at, '%Y-%m-%d'), ?), 10),
       'J-Bone Fleet Transport',
       COALESCE(b.totalAmount, b.quotedAmount, 0),
       CASE
         WHEN LOWER(b.status) IN ('completed', 'returned', 'closed') THEN 'completed'
         WHEN LOWER(b.status) = 'active' THEN 'on-site'
         WHEN LOWER(b.status) IN ('scheduled', 'dispatched', 'on-site', 'delayed') THEN LOWER(b.status)
         ELSE 'scheduled'
       END,
       'delivery',
       COALESCE(b.notes, '')
     FROM bookings b
     LEFT JOIN dispatches d ON d.id = b.id
     ${whereClause}`,
    params
  );
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", dispatches: INITIAL_DISPATCH });
    }

    // Backfill any bookings that are not yet in dispatches
    await syncMissingBookingsToDispatches();

    const rows = await queryDb<any>(
      `SELECT d.*, b.email AS bookingEmail
       FROM dispatches d
       LEFT JOIN bookings b ON b.id = d.id
       ORDER BY d.scheduledDate DESC, d.created_at DESC`
    );

    const dispatches: DispatchItem[] = (rows || []).map((r) => ({
      id: r.id,
      customerName: r.customerName,
      companyName: r.companyName || "",
      phone: r.phone || "",
      email: r.bookingEmail || r.email || "",
      zipCode: r.zipCode || "85331",
      equipmentName: r.equipmentName,
      equipmentId: r.equipmentId,
      jobsiteAddress: r.jobsiteAddress || "Phoenix, AZ",
      scheduledDate: String(r.scheduledDate || "").slice(0, 10),
      scheduledTime: r.scheduledTime || "07:00 AM",
      returnDate: String(r.returnDate || r.scheduledDate || "").slice(0, 10),
      driver: r.driver || "J-Bone Fleet Transport",
      amount: Number(r.amount || 0),
      status: normalizeDispatchStatus(r.status),
      type: (r.type === "return" || r.type === "hold" ? r.type : "delivery") as DispatchItem["type"],
      notes: r.notes || "",
    }));

    return NextResponse.json({ success: true, source: "database", dispatches });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message, dispatches: INITIAL_DISPATCH },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const {
      id,
      status,
      driver,
      scheduledDate,
      scheduledTime,
      returnDate,
      jobsiteAddress,
      notes,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Dispatch ID is required." }, { status: 400 });
    }

    if (status && !VALID_DISPATCH_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: `Invalid status: ${status}` }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json(
        { success: false, error: "Database connection unavailable." },
        { status: 503 }
      );
    }

    // Ensure the dispatch row exists (backfill from bookings if needed)
    await syncMissingBookingsToDispatches(id);

    const updates: string[] = [];
    const values: any[] = [];

    if (status !== undefined) {
      updates.push("status = ?");
      values.push(status);
    }
    if (driver !== undefined) {
      updates.push("driver = ?");
      values.push(driver);
    }
    if (scheduledDate !== undefined) {
      updates.push("scheduledDate = ?");
      values.push(String(scheduledDate).slice(0, 10));
    }
    if (scheduledTime !== undefined) {
      updates.push("scheduledTime = ?");
      values.push(scheduledTime);
    }
    if (returnDate !== undefined) {
      updates.push("returnDate = ?");
      values.push(String(returnDate).slice(0, 10));
    }
    if (jobsiteAddress !== undefined) {
      updates.push("jobsiteAddress = ?");
      values.push(jobsiteAddress);
    }
    if (notes !== undefined) {
      updates.push("notes = ?");
      values.push(notes);
    }

    if (updates.length > 0) {
      values.push(id);
      const updateResult = await executeDb(
        `UPDATE dispatches SET ${updates.join(", ")} WHERE id = ?`,
        values
      );
      if (updateResult?.affectedRows === 0) {
        return NextResponse.json(
          { success: false, error: `Dispatch ${id} not found in database.` },
          { status: 404 }
        );
      }
    }

    // Keep bookings table fields synchronized for Calendar & Dashboard
    if (status) {
      if (status === "dispatched" || status === "on-site") {
        await executeDb("UPDATE bookings SET status = 'active' WHERE id = ?", [id]);
      } else if (status === "completed") {
        await executeDb("UPDATE bookings SET status = 'completed' WHERE id = ?", [id]);
      } else if (status === "scheduled") {
        await executeDb(
          "UPDATE bookings SET status = IF(signatureData IS NOT NULL AND signatureData != '', 'signed', 'reserved') WHERE id = ?",
          [id]
        );
      }
    }

    if (scheduledDate || returnDate || jobsiteAddress !== undefined || notes !== undefined) {
      const bookingUpdates: string[] = [];
      const bookingValues: any[] = [];
      if (scheduledDate) {
        bookingUpdates.push("startDate = ?");
        bookingValues.push(String(scheduledDate).slice(0, 10));
      }
      if (returnDate) {
        bookingUpdates.push("endDate = ?");
        bookingValues.push(String(returnDate).slice(0, 10));
      }
      if (jobsiteAddress !== undefined) {
        bookingUpdates.push("jobsiteAddress = ?");
        bookingValues.push(jobsiteAddress);
      }
      if (notes !== undefined) {
        bookingUpdates.push("notes = ?");
        bookingValues.push(notes);
      }
      if (bookingUpdates.length > 0) {
        bookingValues.push(id);
        await executeDb(
          `UPDATE bookings SET ${bookingUpdates.join(", ")} WHERE id = ?`,
          bookingValues
        );
      }
    }

    return NextResponse.json({
      success: true,
      id,
      status,
      driver,
      scheduledDate,
      scheduledTime,
      returnDate,
      jobsiteAddress,
      notes,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const url = new URL(req.url);
    let id = url.searchParams.get("id");
    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ success: false, error: "Dispatch ID is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json(
        { success: false, error: "Database connection unavailable." },
        { status: 503 }
      );
    }

    await executeDb("DELETE FROM dispatches WHERE id = ?", [id]);
    await executeDb("DELETE FROM reservation_holds WHERE bookingId = ? OR id = ?", [id, `HLD-${id.slice(-4)}`]);
    await executeDb("DELETE FROM bookings WHERE id = ?", [id]);

    return NextResponse.json({ success: true, id, message: `Booking & dispatch ${id} deleted.` });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
