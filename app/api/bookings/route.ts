import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { sendExecutiveNotification, sendCustomerConfirmationEmail } from "@/lib/email";
import { getPhoenixDateStr } from "@/lib/admin-data";
import { requireAdminSession } from "@/lib/auth";
import crypto from "crypto";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const equipmentId = url.searchParams.get("equipmentId");
    const agreementId = url.searchParams.get("agreementId");
    const trackRef = url.searchParams.get("ref");
    const phoneLast4 = (url.searchParams.get("phoneLast4") || "").replace(/\D/g, "").slice(-4);
    const pool = getDbPool();

    // Public contract hydration for /agreement/[id]
    if (agreementId) {
      if (!pool) {
        return NextResponse.json({ success: true, source: "memory", agreement: null });
      }
      const rows = await queryDb<any>(
        `SELECT id, equipmentId, equipmentName, customerName, companyName, phone, email,
                jobsiteAddress, startDate, endDate, status, quotedAmount, totalAmount,
                signatureData, auditHash, created_at
         FROM bookings WHERE id = ? LIMIT 1`,
        [agreementId]
      );
      return NextResponse.json({
        success: true,
        agreement: rows && rows.length > 0 ? rows[0] : null,
      });
    }

    // Self-service customer reservation tracker (/track?ref=...&phoneLast4=...)
    if (trackRef) {
      if (!pool) {
        return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 503 });
      }
      if (phoneLast4.length !== 4) {
        return NextResponse.json(
          { success: false, error: "Please enter the last 4 digits of the reservation phone number." },
          { status: 400 }
        );
      }
      const rows = await queryDb<any>(
        `SELECT id, equipmentId, equipmentName, customerName, companyName, phone,
                jobsiteAddress, startDate, endDate, status, totalAmount,
                (signatureData IS NOT NULL AND signatureData != '') AS hasSignature,
                auditHash, created_at
         FROM bookings WHERE UPPER(id) = UPPER(?) LIMIT 1`,
        [trackRef.trim()]
      );
      if (!rows || rows.length === 0) {
        return NextResponse.json({ success: false, error: "No reservation found with that reference ID." }, { status: 404 });
      }
      const b = rows[0];
      const storedDigits = String(b.phone || "").replace(/\D/g, "");
      if (!storedDigits.endsWith(phoneLast4)) {
        return NextResponse.json(
          { success: false, error: "Phone digits do not match our record for that reference ID." },
          { status: 403 }
        );
      }
      const dispatchRows = await queryDb<any>(
        `SELECT status, scheduledDate, scheduledTime, returnDate, driver, type FROM dispatches WHERE id = ? LIMIT 1`,
        [b.id]
      );
      const holdRows = await queryDb<any>(
        `SELECT hoursRemaining, signatureStatus, expires_at FROM reservation_holds WHERE bookingId = ? LIMIT 1`,
        [b.id]
      );
      const billingRows = await queryDb<any>(
        `SELECT paymentStatus, depositAmount, depositStatus, amountPaid FROM billing_records WHERE bookingId = ? LIMIT 1`,
        [b.id]
      );

      return NextResponse.json({
        success: true,
        reservation: {
          id: b.id,
          equipmentId: b.equipmentId,
          equipmentName: b.equipmentName,
          customerName: b.customerName,
          companyName: b.companyName || "",
          jobsiteAddress: b.jobsiteAddress,
          startDate: String(b.startDate || "").slice(0, 10),
          endDate: String(b.endDate || "").slice(0, 10),
          bookingStatus: b.status,
          totalAmount: Number(b.totalAmount || 0),
          isSigned: Boolean(b.hasSignature || b.status === "signed"),
          auditHash: b.auditHash || null,
          dispatch: dispatchRows?.[0] || null,
          hold: holdRows?.[0] || null,
          billing: billingRows?.[0] || null,
        },
      });
    }

    // Public non-PII availability lookup for checkout date picker
    if (equipmentId) {
      if (!pool) {
        return NextResponse.json({ success: true, source: "memory", bookedRanges: [] });
      }
      const ranges = await queryDb<any>(
        `SELECT startDate, endDate FROM bookings
         WHERE equipmentId = ? AND status NOT IN ('completed', 'cancelled')
         ORDER BY startDate ASC`,
        [equipmentId]
      );
      return NextResponse.json({
        success: true,
        bookedRanges: (ranges || []).map((r) => ({
          startDate: String(r.startDate || "").slice(0, 10),
          endDate: String(r.endDate || "").slice(0, 10),
        })),
      });
    }

    // Full booking list contains PII -> requires authenticated operator session
    const authError = await requireAdminSession();
    if (authError) return authError;

    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", bookings: [] });
    }

    const rows = await queryDb<any>("SELECT * FROM bookings ORDER BY created_at DESC");
    return NextResponse.json({ success: true, bookings: rows });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pool = getDbPool();

    const bookingId = body.id || `BK-${Date.now().toString().slice(-4)}`;
    const equipmentId = body.equipmentId || "cat-259d3";
    const equipmentName = body.equipmentName || "CAT 259D3 Compact Track Loader";
    const customerName = body.customerName || "Customer";
    const companyName = body.companyName || "";
    const phone = body.phone || "";
    const email = body.email || "";
    const jobsiteAddress = body.jobsiteAddress || "Phoenix, AZ";
    const startDate = body.startDate || getPhoenixDateStr(0);
    const endDate = body.endDate || getPhoenixDateStr(3);
    const status = body.status || "reserved";
    const quotedAmount = Number(body.quotedAmount || body.totalAmount || 0);
    const totalAmount = Number(body.totalAmount || quotedAmount || 0);
    const notes = body.notes || "";
    const signatureData = body.signatureData || null;

    // Generate cryptographic SHA-256 audit hash
    const rawData = `${customerName}|${bookingId}|${equipmentId}|${startDate}|${endDate}|${totalAmount}|${Date.now()}`;
    const auditHash = crypto.createHash("sha256").update(rawData).digest("hex");

    if (pool) {
      // Double-booking overlap protection for newly created bookings
      if (!body.skipOverlapCheck && !signatureData) {
        const existingSame = await queryDb<any>("SELECT id FROM bookings WHERE id = ?", [bookingId]);
        if (!existingSame || existingSame.length === 0) {
          const overlaps = await queryDb<any>(
            `SELECT id, startDate, endDate FROM bookings
             WHERE equipmentId = ?
               AND id != ?
               AND status NOT IN ('completed', 'cancelled')
               AND startDate <= ?
               AND endDate >= ?`,
            [equipmentId, bookingId, endDate, startDate]
          );
          if (overlaps && overlaps.length > 0) {
            return NextResponse.json(
              {
                success: false,
                error: `${equipmentName} is already reserved from ${overlaps[0].startDate} to ${overlaps[0].endDate}. Please choose different dates or call (707) 326-5592.`,
                conflict: overlaps[0],
              },
              { status: 409 }
            );
          }
        }
      }

      await executeDb(
        `INSERT INTO bookings (id, equipmentId, equipmentName, customerName, companyName, phone, email, jobsiteAddress, startDate, endDate, status, quotedAmount, totalAmount, notes, signatureData, auditHash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status=VALUES(status), totalAmount=VALUES(totalAmount), signatureData=VALUES(signatureData), auditHash=VALUES(auditHash)`,
        [
          bookingId,
          equipmentId,
          equipmentName,
          customerName,
          companyName,
          phone,
          email,
          jobsiteAddress,
          startDate,
          endDate,
          status,
          quotedAmount,
          totalAmount,
          notes,
          signatureData,
          auditHash,
        ]
      );

      // Create or update corresponding 48-Hour Reservation Hold
      const holdId = `HLD-${bookingId.slice(-4)}`;
      const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);

      await executeDb(
        `INSERT INTO reservation_holds (id, bookingId, equipmentId, equipmentName, customerName, phone, startDate, endDate, totalAmount, hoursRemaining, signatureStatus, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE signatureStatus=VALUES(signatureStatus)`,
        [
          holdId,
          bookingId,
          equipmentId,
          equipmentName,
          customerName,
          phone,
          startDate,
          endDate,
          totalAmount,
          48,
          signatureData ? "signed" : "pending",
          expiresAt,
        ]
      );

      // Automatically sync booking into dispatches table so Dispatch Management and Plesk DB stay populated
      await executeDb(
        `INSERT INTO dispatches (id, customerName, companyName, phone, equipmentName, equipmentId, jobsiteAddress, scheduledDate, scheduledTime, returnDate, driver, amount, status, type, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           customerName=VALUES(customerName),
           companyName=VALUES(companyName),
           phone=VALUES(phone),
           equipmentName=VALUES(equipmentName),
           equipmentId=VALUES(equipmentId),
           jobsiteAddress=VALUES(jobsiteAddress),
           scheduledDate=VALUES(scheduledDate),
           returnDate=VALUES(returnDate),
           amount=VALUES(amount),
           notes=COALESCE(NULLIF(VALUES(notes), ''), notes)`,
        [
          bookingId,
          customerName,
          companyName,
          phone,
          equipmentName,
          equipmentId,
          jobsiteAddress,
          startDate,
          "07:00 AM",
          endDate,
          "J-Bone Fleet Transport",
          totalAmount,
          "scheduled",
          "delivery",
          notes || "",
        ]
      );
    }

    // Send executive email notification to jbone@azrentalguy.com
    try {
      if (signatureData) {
        await sendExecutiveNotification({
          subject: `Signed Rental Agreement #${bookingId} [${equipmentName}]`,
          type: "signed_agreement",
          customerName,
          customerPhone: phone,
          customerEmail: email,
          detailsHtml: `
            <div style="background: #F1F5F9; border-radius: 8px; padding: 16px;">
              <p style="margin: 6px 0;"><strong>Equipment:</strong> ${equipmentName}</p>
              <p style="margin: 6px 0;"><strong>Rental Period:</strong> ${startDate} to ${endDate}</p>
              <p style="margin: 6px 0;"><strong>Jobsite:</strong> ${jobsiteAddress}</p>
              <p style="margin: 6px 0;"><strong>Total Locked:</strong> $${totalAmount.toLocaleString()}</p>
              <p style="margin: 6px 0;"><strong>SHA-256 Audit Seal:</strong> <code style="font-size: 11px; word-break: break-all; color: #CA021E;">${auditHash}</code></p>
            </div>
          `,
        });
      } else {
        await sendExecutiveNotification({
          subject: `New Equipment Quote & Hold #${bookingId} [${equipmentName}]`,
          type: "quote",
          customerName,
          customerPhone: phone,
          customerEmail: email,
          detailsHtml: `
            <div style="background: #F1F5F9; border-radius: 8px; padding: 16px;">
              <p style="margin: 6px 0;"><strong>Equipment:</strong> ${equipmentName}</p>
              <p style="margin: 6px 0;"><strong>Rental Period:</strong> ${startDate} to ${endDate}</p>
              <p style="margin: 6px 0;"><strong>Jobsite:</strong> ${jobsiteAddress}</p>
              <p style="margin: 6px 0;"><strong>Quoted Total:</strong> $${totalAmount.toLocaleString()}</p>
            </div>
          `,
        });
      }

      if (email && email.includes("@")) {
        await sendCustomerConfirmationEmail({
          bookingId,
          customerName,
          customerEmail: email,
          equipmentName,
          startDate,
          endDate,
          jobsiteAddress,
          totalAmount,
          isSigned: Boolean(signatureData),
          auditHash: signatureData ? auditHash : undefined,
        });
      }
    } catch (emailErr) {
      console.error("Executive notification dispatch error:", emailErr);
    }

    return NextResponse.json({
      success: true,
      booking: {
        id: bookingId,
        equipmentId,
        equipmentName,
        customerName,
        totalAmount,
        auditHash,
        status,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
