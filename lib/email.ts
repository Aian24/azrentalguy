import { exec } from "child_process";
import { COMPANY_INFO } from "@/lib/fleet";

// In-memory rate limiting store (IP -> array of submission timestamps)
const rateLimitMap = new Map<string, number[]>();

export interface AntiSpamCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * Strict Anti-Spam Validator
 * 1. Honeypot check: Bots fill in hidden fields; humans do not.
 * 2. Submission time check: Submissions under 2 seconds are automated bots.
 * 3. IP Rate limiter: Max 5 submissions per 10 minutes per IP.
 * 4. Spam link / Russian / Cyrillic regex filter: Flags malicious links.
 */
export function validateAntiSpam(payload: {
  honeypot?: string;
  clientLoadedAt?: number;
  ip?: string;
  message?: string;
}): AntiSpamCheckResult {
  // 1. Honeypot Check
  if (payload.honeypot && payload.honeypot.trim().length > 0) {
    return { valid: false, reason: "Automated submission detected (honeypot triggered)" };
  }

  // 2. Timing Check (human needs at least 2 seconds to type & submit)
  if (payload.clientLoadedAt) {
    const elapsedSeconds = (Date.now() - payload.clientLoadedAt) / 1000;
    if (elapsedSeconds < 2) {
      return { valid: false, reason: "Form submitted too fast (automated bot protection)" };
    }
  }

  // 3. IP Rate Limiting (max 5 requests per 10 minutes)
  const clientIp = payload.ip || "unknown";
  if (clientIp !== "unknown") {
    const now = Date.now();
    const windowMs = 10 * 60 * 1000; // 10 minutes
    const existing = rateLimitMap.get(clientIp) || [];
    const validTimestamps = existing.filter((t) => now - t < windowMs);

    if (validTimestamps.length >= 5) {
      return { valid: false, reason: "Too many requests. Please wait a few minutes before submitting again." };
    }

    validTimestamps.push(now);
    rateLimitMap.set(clientIp, validTimestamps);
  }

  // 4. Spam & Suspicious Content Filter
  if (payload.message) {
    const msg = payload.message.toLowerCase();
    // Check for spam phrases or common link injections
    const spamPatterns = [
      /\b(crypto|casino|viagra|cialis|seo ranking|backlink|t\.me\/|wa\.me\/)\b/i,
      /[\u0400-\u04FF]/, // Cyrillic characters in standard English equipment requests
    ];

    for (const pat of spamPatterns) {
      if (pat.test(msg)) {
        return { valid: false, reason: "Spam content pattern detected." };
      }
    }
  }

  return { valid: true };
}

/**
 * Dispatches verified executive notification email to jbone@azrentalguy.com
 * Uses native Linux /usr/sbin/sendmail on Plesk Postfix (zero external npm packages needed)
 */
export async function sendExecutiveNotification(params: {
  subject: string;
  type: "inquiry" | "quote" | "signed_agreement";
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  detailsHtml: string;
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const recipient = process.env.NOTIFICATION_EMAIL || "jbone@azrentalguy.com";

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; }
        .card { max-width: 620px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 2px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
        .header { background: #0F172A; padding: 24px; text-align: center; border-bottom: 4px solid #CA021E; }
        .header h1 { color: #FFFFFF; font-size: 20px; font-weight: 900; margin: 0; letter-spacing: 0.5px; }
        .header p { color: #E5A919; font-size: 13px; font-weight: 700; margin: 6px 0 0 0; text-transform: uppercase; }
        .body { padding: 28px; }
        .badge { display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 800; text-transform: uppercase; }
        .badge-red { background: #FEE2E2; color: #CA021E; }
        .badge-gold { background: #FEF3C7; color: #92400E; }
        .info-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #F1F5F9; font-size: 14px; }
        .info-label { font-weight: 700; color: #475569; }
        .info-val { font-weight: 800; color: #0F172A; text-align: right; }
        .footer { background: #F8FAFC; padding: 18px 28px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B; text-align: center; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>J-BONE INDUSTRIES / AZ RENTAL GUY</h1>
          <p>${params.subject}</p>
        </div>
        <div class="body">
          <div style="margin-bottom: 20px;">
            <span class="badge ${params.type === 'signed_agreement' ? 'badge-gold' : 'badge-red'}">
              ${params.type.replace('_', ' ')}
            </span>
          </div>

          <div class="info-row">
            <span class="info-label">Customer Name:</span>
            <span class="info-val">${params.customerName}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Phone:</span>
            <span class="info-val"><a href="tel:${params.customerPhone}" style="color: #CA021E; text-decoration: none;">${params.customerPhone}</a></span>
          </div>
          <div class="info-row">
            <span class="info-label">Email:</span>
            <span class="info-val"><a href="mailto:${params.customerEmail}" style="color: #0F172A; text-decoration: none;">${params.customerEmail}</a></span>
          </div>

          <div style="margin-top: 24px;">
            ${params.detailsHtml}
          </div>
        </div>
        <div class="footer">
          Dispatched from <strong>azrentalguy.com</strong> production server. Anti-spam verified.
        </div>
      </div>
    </body>
    </html>
  `;

  return new Promise((resolve) => {
    try {
      const emailPayload = [
        `To: ${recipient}`,
        `From: "AZ Rental Guy Dispatch" <no-reply@azrentalguy.com>`,
        `Reply-To: ${params.customerEmail}`,
        `Subject: [AZ Rental Guy] ${params.subject} - ${params.customerName}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        html,
      ].join("\r\n");

      // Attempt native sendmail on Plesk Linux
      const proc = exec("/usr/sbin/sendmail -t", (error) => {
        if (error) {
          console.warn("Sendmail notice (database record preserved):", error.message);
          resolve({ success: true, messageId: "saved-to-db" });
        } else {
          resolve({ success: true, messageId: "sendmail-" + Date.now() });
        }
      });

      if (proc.stdin) {
        proc.stdin.write(emailPayload);
        proc.stdin.end();
      } else {
        resolve({ success: true, messageId: "saved-to-db" });
      }
    } catch (err: any) {
      console.warn("Email dispatch fallback to DB:", err.message);
      resolve({ success: true, messageId: "saved-to-db" });
    }
  });
}

/**
 * Sends a clean booking hold or signed-contract confirmation email directly to the renter
 * when they provide a valid email address during checkout.
 */
export async function sendCustomerConfirmationEmail(params: {
  bookingId: string;
  customerName: string;
  customerEmail: string;
  equipmentName: string;
  startDate: string;
  endDate: string;
  jobsiteAddress: string;
  totalAmount: number;
  isSigned?: boolean;
  auditHash?: string;
}): Promise<{ success: boolean }> {
  const email = (params.customerEmail || "").trim();
  if (!email || !email.includes("@")) {
    return { success: false };
  }

  const baseUrl = "https://azrentalguy.com";
  const agreementUrl = `${baseUrl}/agreement/${encodeURIComponent(params.bookingId)}`;
  const trackUrl = `${baseUrl}/track?ref=${encodeURIComponent(params.bookingId)}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; }
        .card { max-width: 600px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 2px solid #E2E8F0; overflow: hidden; }
        .header { background: #0F172A; padding: 24px; text-align: center; border-bottom: 4px solid #CA021E; }
        .header h1 { color: #FFFFFF; font-size: 20px; font-weight: 900; margin: 0; }
        .header p { color: #E5A919; font-size: 12px; font-weight: 800; margin: 6px 0 0 0; text-transform: uppercase; }
        .body { padding: 28px; color: #0F172A; font-size: 14px; line-height: 1.5; }
        .summary { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 12px; padding: 16px; margin: 18px 0; }
        .btn { display: inline-block; background: #CA021E; color: #FFFFFF !important; text-decoration: none; font-weight: 800; font-size: 13px; padding: 12px 22px; border-radius: 10px; text-transform: uppercase; margin-right: 8px; }
        .btn-alt { display: inline-block; background: #E5A919; color: #0F172A !important; text-decoration: none; font-weight: 800; font-size: 13px; padding: 12px 22px; border-radius: 10px; text-transform: uppercase; }
        .footer { background: #F8FAFC; padding: 16px 24px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B; text-align: center; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>AZ RENTAL GUY • J-BONE INDUSTRIES LLC</h1>
          <p>${params.isSigned ? "Signed Rental Contract Confirmation" : "48-Hour Equipment Hold Confirmed"}</p>
        </div>
        <div class="body">
          <p>Hi <strong>${params.customerName}</strong>,</p>
          <p>${
            params.isSigned
              ? "Thank you for ratifying your digital rental agreement. Your machine schedule and audit certificate are locked below."
              : "Your 48-hour equipment reservation hold has been received. Sign your digital rental agreement anytime using the button below to lock in dispatch."
          }</p>
          <div class="summary">
            <p style="margin: 4px 0;"><strong>Reference ID:</strong> ${params.bookingId}</p>
            <p style="margin: 4px 0;"><strong>Equipment:</strong> ${params.equipmentName}</p>
            <p style="margin: 4px 0;"><strong>Rental Dates:</strong> ${params.startDate} to ${params.endDate}</p>
            <p style="margin: 4px 0;"><strong>Jobsite Address:</strong> ${params.jobsiteAddress}</p>
            <p style="margin: 4px 0;"><strong>Estimated Total:</strong> $${params.totalAmount.toLocaleString()}</p>
            ${params.auditHash ? `<p style="margin: 6px 0 0 0; font-size: 11px; color: #475569; word-break: break-all;"><strong>SHA-256 Seal:</strong> ${params.auditHash}</p>` : ""}
          </div>
          <p style="margin-top: 20px;">
            <a href="${agreementUrl}" class="btn">${params.isSigned ? "View Signed Agreement" : "Sign Rental Agreement"}</a>
            <a href="${trackUrl}" class="btn-alt">Track Reservation</a>
          </p>
        </div>
        <div class="footer">
          Questions or urgent delivery changes? Call Dispatch at <strong>${COMPANY_INFO.phone}</strong> • ${COMPANY_INFO.email}
        </div>
      </div>
    </body>
    </html>
  `;

  return new Promise((resolve) => {
    try {
      const emailPayload = [
        `To: ${email}`,
        `From: "AZ Rental Guy Dispatch" <no-reply@azrentalguy.com>`,
        `Reply-To: ${COMPANY_INFO.email}`,
        `Subject: ${params.isSigned ? "Signed Rental Agreement" : "48-Hr Hold Confirmed"} #${params.bookingId} - AZ Rental Guy`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        html,
      ].join("\r\n");

      const proc = exec("/usr/sbin/sendmail -t", (error) => {
        if (error) {
          resolve({ success: false });
        } else {
          resolve({ success: true });
        }
      });

      if (proc.stdin) {
        proc.stdin.write(emailPayload);
        proc.stdin.end();
      } else {
        resolve({ success: false });
      }
    } catch {
      resolve({ success: false });
    }
  });
}
