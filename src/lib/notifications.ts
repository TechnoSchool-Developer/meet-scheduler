import nodemailer from "nodemailer";
import { prisma } from "@/lib/db";
import { formatDateTimeRange } from "@/lib/timezones";

export function isGmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function getTransporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
}

export function parseEmailList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
    )
  );
}

export async function createInAppNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: "SCHEDULED" | "RESCHEDULED" | "CANCELLED" | "EMAIL" | "INFO";
  link?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? "/meetings",
    },
  });
}

export async function sendMeetingEmailNotification(params: {
  recipients: string[];
  action: "SCHEDULED" | "RESCHEDULED" | "CANCELLED";
  title: string;
  description?: string | null;
  startTime: Date;
  endTime: Date;
  timezone: string;
  meetLink?: string | null;
}): Promise<{ sent: boolean; simulated: boolean; error?: string }> {
  if (params.recipients.length === 0) {
    return { sent: false, simulated: false };
  }

  const when = formatDateTimeRange(
    params.startTime,
    params.endTime,
    params.timezone
  );

  const subjectPrefix =
    params.action === "SCHEDULED"
      ? "Meeting Scheduled"
      : params.action === "RESCHEDULED"
      ? "Meeting Rescheduled"
      : "Meeting Cancelled";

  const subject = `${subjectPrefix}: ${params.title}`;

  if (!isGmailConfigured()) {
    console.log(
      `[Gmail Demo Mode] Would send "${subject}" to ${params.recipients.join(", ")} (${when})`
    );
    return { sent: false, simulated: true };
  }

  const meetSection =
    params.action !== "CANCELLED" && params.meetLink
      ? `<p style="margin:20px 0;">
           <a href="${params.meetLink}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;">
             Join Google Meet
           </a>
         </p>
         <p style="font-size:12px;color:#64748b;">Link: <a href="${params.meetLink}">${params.meetLink}</a></p>`
      : "";

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 8px;color:#0f172a;font-size:18px;">${subjectPrefix}</h2>
      <p style="margin:0 0 16px;color:#475569;font-size:14px;"><strong>${params.title}</strong></p>
      <p style="margin:0 0 8px;color:#334155;font-size:14px;">
        <strong>When:</strong> ${when} (${params.timezone})
      </p>
      ${
        params.description
          ? `<p style="margin:12px 0;color:#475569;font-size:13px;white-space:pre-wrap;">${params.description}</p>`
          : ""
      }
      ${meetSection}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
      <p style="margin:0;color:#94a3b8;font-size:11px;">Sent by MeetFlow Google Meet Scheduler</p>
    </div>
  `;

  try {
    const transporter = getTransporter();
    await transporter.sendMail({
      from: `MeetFlow <${process.env.GMAIL_USER}>`,
      to: params.recipients.join(", "),
      subject,
      html,
    });
    return { sent: true, simulated: false };
  } catch (err) {
    console.error("Failed to send Gmail notification:", err);
    return {
      sent: false,
      simulated: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}
