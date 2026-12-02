import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";

async function ensureBillingTable() {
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
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", invoices: [] });
    }

    await ensureBillingTable();

    const [bookingsRows, billingRows, returnsRows] = await Promise.all([
      queryDb<any>("SELECT * FROM bookings ORDER BY created_at DESC"),
      queryDb<any>("SELECT * FROM billing_records"),
      queryDb<any>(
        "SELECT bookingId, SUM(overtimeFee) AS totalOvertime, SUM(extraCharges) AS totalExtra FROM inspection_returns WHERE bookingId IS NOT NULL GROUP BY bookingId"
      ).catch(() => []),
    ]);

    const billingMap = new Map<string, any>();
    for (const r of billingRows || []) {
      billingMap.set(r.bookingId, r);
    }

    const returnsMap = new Map<string, { overtime: number; extra: number }>();
    for (const ret of returnsRows || []) {
      returnsMap.set(ret.bookingId, {
        overtime: Number(ret.totalOvertime || 0),
        extra: Number(ret.totalExtra || 0),
      });
    }

    const invoices = (bookingsRows || []).map((b) => {
      const bill = billingMap.get(b.id);
      const retFees = returnsMap.get(b.id);
      const rentalAmount = Number(b.totalAmount || b.quotedAmount || 0);
      const overtimeCharges = bill
        ? Number(bill.overtimeCharges || 0)
        : Number(retFees?.overtime || 0);
      const extraCharges = bill
        ? Number(bill.extraCharges || 0)
        : Number(retFees?.extra || 0);
      const grandTotal = Number((rentalAmount + overtimeCharges + extraCharges).toFixed(2));
      const isSignedOrActive =
        Boolean(b.signatureData) ||
        b.status === "signed" ||
        b.status === "active" ||
        b.status === "completed";

      const paymentStatus =
        bill?.paymentStatus || (isSignedOrActive ? "paid" : "deposit_held");
      const amountPaid =
        bill?.amountPaid !== undefined
          ? Number(bill.amountPaid)
          : paymentStatus === "paid"
            ? grandTotal
            : 0;

      return {
        bookingId: b.id,
        receiptNumber: bill?.receiptNumber || `INV-${String(b.id).replace(/^AZR-/, "")}`,
        customerName: b.customerName,
        companyName: b.companyName || "",
        phone: b.phone || "",
        email: b.email || "",
        equipmentId: b.equipmentId,
        equipmentName: b.equipmentName,
        jobsiteAddress: b.jobsiteAddress || "Phoenix, AZ",
        startDate: String(b.startDate || "").slice(0, 10),
        endDate: String(b.endDate || "").slice(0, 10),
        createdAt: b.created_at ? new Date(b.created_at).toISOString().slice(0, 10) : String(b.startDate || "").slice(0, 10),
        rentalAmount,
        overtimeCharges,
        extraCharges,
        grandTotal,
        amountPaid,
        balanceDue: Math.max(0, Number((grandTotal - amountPaid).toFixed(2))),
        paymentStatus,
        paymentMethod: bill?.paymentMethod || (isSignedOrActive ? "Credit Card" : "Pre-Auth Hold"),
        depositAmount: bill?.depositAmount !== undefined ? Number(bill.depositAmount) : 500,
        depositStatus:
          bill?.depositStatus || (b.status === "completed" ? "released" : "held"),
        notes: bill?.notes || "",
        signatureCaptured: Boolean(b.signatureData),
      };
    });

    return NextResponse.json({ success: true, source: "database", invoices });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message, invoices: [] }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const {
      bookingId,
      paymentStatus,
      paymentMethod,
      depositAmount,
      depositStatus,
      overtimeCharges,
      extraCharges,
      amountPaid,
      receiptNumber,
      notes,
    } = body;

    if (!bookingId) {
      return NextResponse.json({ success: false, error: "bookingId is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 503 });
    }

    await ensureBillingTable();

    await executeDb(
      `INSERT INTO billing_records
       (bookingId, paymentStatus, paymentMethod, depositAmount, depositStatus, overtimeCharges, extraCharges, amountPaid, receiptNumber, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         paymentStatus=VALUES(paymentStatus),
         paymentMethod=VALUES(paymentMethod),
         depositAmount=VALUES(depositAmount),
         depositStatus=VALUES(depositStatus),
         overtimeCharges=VALUES(overtimeCharges),
         extraCharges=VALUES(extraCharges),
         amountPaid=VALUES(amountPaid),
         receiptNumber=VALUES(receiptNumber),
         notes=VALUES(notes)`,
      [
        bookingId,
        paymentStatus || "deposit_held",
        paymentMethod || "Pre-Auth Hold",
        Number(depositAmount ?? 500),
        depositStatus || "held",
        Number(overtimeCharges ?? 0),
        Number(extraCharges ?? 0),
        Number(amountPaid ?? 0),
        receiptNumber || `INV-${String(bookingId).replace(/^AZR-/, "")}`,
        notes || "",
      ]
    );

    return NextResponse.json({ success: true, bookingId });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
