import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { getPhoenixDateStr } from "@/lib/admin-data";

async function ensureReturnsTable() {
  await executeDb(`
    CREATE TABLE IF NOT EXISTS inspection_returns (
      id VARCHAR(64) PRIMARY KEY,
      bookingId VARCHAR(64) NULL,
      equipmentId VARCHAR(64) NOT NULL,
      equipmentName VARCHAR(255) NOT NULL,
      customerName VARCHAR(255) NULL,
      recordType VARCHAR(32) NOT NULL DEFAULT 'return',
      returnDate VARCHAR(32) NOT NULL,
      hoursOut DECIMAL(8,1) NOT NULL DEFAULT 0.0,
      hoursIn DECIMAL(8,1) NOT NULL DEFAULT 0.0,
      includedHoursAllowed DECIMAL(8,1) NOT NULL DEFAULT 8.0,
      overtimeHours DECIMAL(8,1) NOT NULL DEFAULT 0.0,
      overtimeFee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      fuelFull BOOLEAN NOT NULL DEFAULT TRUE,
      cleanedOk BOOLEAN NOT NULL DEFAULT TRUE,
      extraCharges DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      depositRefunded BOOLEAN NOT NULL DEFAULT TRUE,
      notes TEXT NULL,
      inspectorName VARCHAR(128) NULL DEFAULT 'Yard Staff',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", returns: [] });
    }

    await ensureReturnsTable();
    const rows = await queryDb<any>(
      "SELECT * FROM inspection_returns ORDER BY returnDate DESC, created_at DESC"
    );

    const returns = (rows || []).map((r) => ({
      id: r.id,
      bookingId: r.bookingId || "",
      equipmentId: r.equipmentId,
      equipmentName: r.equipmentName,
      customerName: r.customerName || "",
      recordType: (r.recordType || "return") as "return" | "maintenance",
      returnDate: String(r.returnDate || "").slice(0, 10),
      hoursOut: Number(r.hoursOut || 0),
      hoursIn: Number(r.hoursIn || 0),
      includedHoursAllowed: Number(r.includedHoursAllowed || 0),
      overtimeHours: Number(r.overtimeHours || 0),
      overtimeFee: Number(r.overtimeFee || 0),
      fuelFull: Boolean(r.fuelFull),
      cleanedOk: Boolean(r.cleanedOk),
      extraCharges: Number(r.extraCharges || 0),
      depositRefunded: Boolean(r.depositRefunded),
      notes: r.notes || "",
      inspectorName: r.inspectorName || "Yard Staff",
    }));

    return NextResponse.json({ success: true, source: "database", returns });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message, returns: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 503 });
    }

    await ensureReturnsTable();

    const id = body.id || `RET-${Date.now().toString().slice(-6)}`;
    const recordType = body.recordType === "maintenance" ? "maintenance" : "return";
    const bookingId = body.bookingId || null;
    const equipmentId = body.equipmentId || "cat-259d3";
    const equipmentName = body.equipmentName || "Equipment Unit";
    const customerName = body.customerName || (recordType === "maintenance" ? "In-House Service" : "Customer");
    const returnDate = String(body.returnDate || getPhoenixDateStr(0)).slice(0, 10);
    const hoursOut = Number(body.hoursOut || 0);
    const hoursIn = Number(body.hoursIn || 0);
    const includedHoursAllowed = Number(body.includedHoursAllowed ?? 8);

    const hoursUsed = Math.max(0, hoursIn - hoursOut);
    const overtimeHours =
      recordType === "return" && body.overtimeHours !== undefined
        ? Number(body.overtimeHours)
        : recordType === "return" && includedHoursAllowed > 0
          ? Math.max(0, Number((hoursUsed - includedHoursAllowed).toFixed(1)))
          : 0;
    const overtimeFee =
      body.overtimeFee !== undefined ? Number(body.overtimeFee) : Number((overtimeHours * 75).toFixed(2));
    const fuelFull = body.fuelFull !== undefined ? Boolean(body.fuelFull) : true;
    const cleanedOk = body.cleanedOk !== undefined ? Boolean(body.cleanedOk) : true;
    const extraCharges = Number(body.extraCharges || 0);
    const depositRefunded = body.depositRefunded !== undefined ? Boolean(body.depositRefunded) : true;
    const notes = body.notes || "";
    const inspectorName = body.inspectorName || "Yard Staff";

    await executeDb(
      `INSERT INTO inspection_returns
       (id, bookingId, equipmentId, equipmentName, customerName, recordType, returnDate, hoursOut, hoursIn, includedHoursAllowed, overtimeHours, overtimeFee, fuelFull, cleanedOk, extraCharges, depositRefunded, notes, inspectorName)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         hoursOut=VALUES(hoursOut), hoursIn=VALUES(hoursIn), overtimeHours=VALUES(overtimeHours),
         overtimeFee=VALUES(overtimeFee), fuelFull=VALUES(fuelFull), cleanedOk=VALUES(cleanedOk),
         extraCharges=VALUES(extraCharges), depositRefunded=VALUES(depositRefunded), notes=VALUES(notes)`,
      [
        id,
        bookingId,
        equipmentId,
        equipmentName,
        customerName,
        recordType,
        returnDate,
        hoursOut,
        hoursIn,
        includedHoursAllowed,
        overtimeHours,
        overtimeFee,
        fuelFull ? 1 : 0,
        cleanedOk ? 1 : 0,
        extraCharges,
        depositRefunded ? 1 : 0,
        notes,
        inspectorName,
      ]
    );

    // Update machine engine hours & yard status in equipments table
    if (hoursIn > 0) {
      await executeDb(
        "UPDATE equipments SET engineHours = GREATEST(engineHours, ?), yardStatus = ? WHERE id = ?",
        [hoursIn, recordType === "maintenance" ? "available" : "available", equipmentId]
      );
    }

    // If tied to a booking return, mark dispatch & booking completed and sync overtime/extra fees to billing_records
    if (recordType === "return" && bookingId) {
      await executeDb("UPDATE dispatches SET status = 'completed' WHERE id = ?", [bookingId]);
      await executeDb("UPDATE bookings SET status = 'completed' WHERE id = ?", [bookingId]);

      try {
        await executeDb(`
          CREATE TABLE IF NOT EXISTS billing_records (
            bookingId VARCHAR(64) PRIMARY KEY,
            paymentStatus VARCHAR(64) NOT NULL DEFAULT 'deposit_held',
            paymentMethod VARCHAR(64) NOT NULL DEFAULT 'Pre-Auth Hold',
            depositAmount DECIMAL(10,2) NOT NULL DEFAULT 500.00,
            depositStatus VARCHAR(64) NOT NULL DEFAULT 'held',
            overtimeCharges DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            extraCharges DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            amountPaid DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            receiptNumber VARCHAR(64) NULL,
            notes TEXT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);

        const depositStatus = overtimeFee > 0 || extraCharges > 0
          ? depositRefunded
            ? "partial_deduction"
            : "applied"
          : depositRefunded
            ? "released"
            : "held";

        await executeDb(
          `INSERT INTO billing_records (bookingId, overtimeCharges, extraCharges, depositStatus)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             overtimeCharges = VALUES(overtimeCharges),
             extraCharges = VALUES(extraCharges),
             depositStatus = VALUES(depositStatus)`,
          [bookingId, overtimeFee, extraCharges, depositStatus]
        );
      } catch (billErr) {
        console.error("Billing overtime sync warning:", billErr);
      }
    }

    return NextResponse.json({
      success: true,
      record: {
        id,
        bookingId: bookingId || "",
        equipmentId,
        equipmentName,
        customerName,
        recordType,
        returnDate,
        hoursOut,
        hoursIn,
        includedHoursAllowed,
        overtimeHours,
        overtimeFee,
        fuelFull,
        cleanedOk,
        extraCharges,
        depositRefunded,
        notes,
        inspectorName,
      },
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
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "Record ID is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 503 });
    }

    await ensureReturnsTable();
    await executeDb("DELETE FROM inspection_returns WHERE id = ?", [id]);
    return NextResponse.json({ success: true, id });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
