import { coachedGameplay, lessonName } from "../../src/lesson-types";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  bookingWindow,
  formatPacificLocal,
  pacificLocalToMs,
} from "../../src/booking-window";
import { requestSchema } from "../../src/validation";
import { requestError } from "../request-error";
export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  PUBLIC_SITE_URL: string;
  RATE_LIMIT_SALT: string;
  BREVO_API_KEY: string;
  BREVO_SENDER_EMAIL: string;
  BREVO_SENDER_NAME: string;
  BREVO_REPLY_TO?: string;
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function renderEmailHtml(
  subject: string,
  message: string,
  cta?: { label: string; url: string },
  replyTo?: string,
) {
  const paragraphs = message
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((l) => escapeHtml(l.trim()))
        .filter(Boolean)
        .join("<br/>");
      const isHighlight = /^(Lesson time|Preferred time|Court|Session|Payment|Your one-time|Verification code)/i.test(
        block.trim(),
      );
      return isHighlight
        ? `<div style="margin:16px 0;padding:14px 16px;background:#f7f8f5;border-left:4px solid #14253f;border-radius:6px;color:#14253f;font-size:15px;line-height:1.55;">${lines}</div>`
        : `<p style="margin:0 0 14px;color:#344054;font-size:15px;line-height:1.6;">${lines}</p>`;
    })
    .join("");
  const button = cta
    ? `<p style="margin:22px 0 8px;"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:12px 20px;background:#14253f;color:#d4ef69;text-decoration:none;font-weight:700;font-size:14px;border-radius:8px;">${escapeHtml(cta.label)}</a></p>`
    : "";
  const replyNote = replyTo
    ? `Questions? Reply to this email (${escapeHtml(replyTo)}).`
    : "Questions? Reply directly to this email.";
  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head><body style="margin:0;padding:24px 12px;background:#f7f8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dce1e6;border-radius:12px;overflow:hidden;"><tr><td style="padding:20px 24px;background:#14253f;color:#f7f8f5;"><div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#d4ef69;font-weight:700;">HUDSON TENNIS COACHING</div><h1 style="margin:6px 0 0;font-size:21px;line-height:1.25;color:#ffffff;font-weight:700;">${escapeHtml(subject)}</h1></td></tr><tr><td style="padding:24px;">${paragraphs}${button}</td></tr><tr><td style="padding:16px 24px;background:#f7f8f5;border-top:1px solid #dce1e6;color:#596576;font-size:12px;line-height:1.5;">Bellingham, Washington · Independent tennis coaching (no school or district affiliation).<br/>${replyNote}</td></tr></table></body></html>`;
}
async function sendEmail(
  env: Env,
  email: string,
  subject: string,
  message: string,
  cta?: { label: string; url: string },
  replyToEmail?: string,
) {
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL || !email) {
    return false;
  }

  const senderName = env.BREVO_SENDER_NAME || "Hudson Tennis Coaching";
  const replyTo = replyToEmail || env.BREVO_REPLY_TO || env.BREVO_SENDER_EMAIL;

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: env.BREVO_SENDER_EMAIL,
        },
        replyTo: {
          name: senderName,
          email: replyTo,
        },
        headers: {
          "X-Entity-Ref-ID": crypto.randomUUID(),
        },
        to: [{ email }],
        subject,
        textContent: message,
        htmlContent: renderEmailHtml(subject, message, cta, replyTo),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      console.error("Brevo email failed", response.status);
    }

    return response.ok;
  } catch {
    console.error("Email delivery failed");
    return false;
  }
}
const editable: Record<string, string[]> = {
  business_settings: [
    "mode",
    "launch_checks",
    "buffer_minutes",
    "max_daily_minutes",
    "min_notice_hours",
    "max_advance_days",
    "max_pending",
    "content",
  ],
  courts: [
    "name",
    "address",
    "map_url",
    "approved",
    "enabled",
    "closed",
    "hours",
    "season_start",
    "season_end",
    "instructions",
  ],
  pricing: ["lesson_type", "duration", "cents", "approved", "enabled"],
  packages: ["lesson_type", "lessons", "cents", "enabled"],
  equipment: ["quantity"],
  availability: [
    "weekday",
    "override_date",
    "start_time",
    "end_time",
    "enabled",
  ],
  blocked_dates: ["starts_at", "ends_at", "reason"],
  customers: ["notes", "additional_verification", "deposit_required"],
  reviews: ["approved"],
  recurring_schedules: ["approved", "description"],
};
const tables = [
  "business_settings",
  "courts",
  "pricing",
  "packages",
  "equipment",
  "availability",
  "blocked_dates",
  "customers",
  "booking_requests",
  "lessons",
  "package_purchases",
  "payments",
  "package_ledger",
  "interests",
  "reviews",
  "blocked_customers",
  "recurring_schedules",
  "audit_records",
];
const id = z.string().uuid();
const actionSchemas: Record<string, z.ZodType> = {
  approve: z.object({
    id,
    court_id: id,
    local_time: z.string().max(16).optional(),
    purchase_id: z.union([id, z.literal("")]).optional(),
  }),
  decline: z.object({ id }),
  flag: z.object({ id, value: z.boolean() }),
  complete: z.object({ id }),
  cancel: z.object({ id }),
  weather: z.object({ id }),
  reschedule: z.object({
    id,
    local_time: z.string().length(16),
    court_id: id.nullable().optional(),
  }),
  purchase: z.object({
    customer_id: id,
    package_id: id,
    participants: z.number().int().min(1).max(4),
  }),
  payment: z
    .object({
      lesson_id: id.nullable().optional(),
      purchase_id: id.nullable().optional(),
      cents: z.number().int().min(-10000000).max(10000000),
      method: z.enum(["cash", "venmo"]),
      idempotency_key: id,
      note: z.string().max(500).optional(),
    })
    .refine((v) => !!v.lesson_id !== !!v.purchase_id),
  adjust_package: z.object({
    id,
    delta: z.number().int().min(-100).max(100),
    reason: z.string().min(5).max(500),
  }),
  block: z.object({
    id,
    value: z.boolean(),
    reason: z.string().max(500).optional(),
  }),
};
async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function onRequestPost({
  request,
  env,
}: {
  request: Request;
  env: Env;
}) {
  try {
    const origin = new URL(request.url).origin;
    if (request.headers.get("Origin") !== origin)
      return json({ error: "Invalid origin" }, 403);
    if (!request.headers.get("Content-Type")?.startsWith("application/json"))
      return json({ error: "JSON required" }, 415);
    if (Number(request.headers.get("Content-Length") || 0) > 20000)
      return json({ error: "Request too large" }, 413);
    const raw = await request.text();
    if (raw.length > 20000) return json({ error: "Request too large" }, 413);
    const { action, payload } = z
      .object({
        action: z.string().max(50),
        payload: z.record(z.string(), z.unknown()),
      })
      .parse(JSON.parse(raw));
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      if (action === "catalog") return json({ mode: "prelaunch" });
      return json(
        {
          error:
            "Online requests are not configured yet. Please check back soon.",
        },
        503,
      );
    }
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const get = async (table: string) => {
      const rows: Record<string, unknown>[] = [];
      const order = table === "blocked_customers" ? "customer_id" : "id";
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db
          .from(table)
          .select("*")
          .order(order)
          .range(offset, offset + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) return rows;
      }
    };
    if (action === "catalog") {
      const nowIso = new Date().toISOString();
      const [
        settings,
        pricing,
        packages,
        courts,
        reviews,
        availability,
        blocked,
        lessons,
      ] = await Promise.all([
        db
          .from("business_settings")
          .select(
            "mode,content,min_notice_hours,max_advance_days,buffer_minutes,max_daily_minutes",
          )
          .single(),
        db
          .from("pricing")
          .select("id,lesson_type,duration,cents")
          .eq("approved", true)
          .eq("enabled", true)
          .order("duration"),
        db
          .from("packages")
          .select("id,lesson_type,lessons,cents")
          .eq("enabled", true),
        db
          .from("courts")
          .select("id,name,instructions,map_url,hours,season_start,season_end")
          .eq("approved", true)
          .eq("enabled", true)
          .eq("closed", false),
        db
          .from("reviews")
          .select("display_name,body")
          .eq("approved", true)
          .eq("consent", true),
        db
          .from("availability")
          .select("weekday,override_date,start_time,end_time,enabled"),
        db
          .from("blocked_dates")
          .select("starts_at,ends_at")
          .gte("ends_at", nowIso),
        db
          .from("lessons")
          .select("starts_at,ends_at,reserved_until")
          .in("status", ["approved", "completed"])
          .gte("reserved_until", nowIso),
      ]);
      if (
        !settings.data ||
        [settings, pricing, packages, courts, reviews].some((r) => r.error)
      )
        return json({ error: "Configuration temporarily unavailable" }, 503);
      const dailyMinutes: Record<string, number> = {};
      for (const l of lessons.data || []) {
        const day = formatPacificLocal(Date.parse(String(l.starts_at))).slice(
          0,
          10,
        );
        const mins = Math.round(
          (Date.parse(String(l.ends_at)) - Date.parse(String(l.starts_at))) /
            60_000,
        );
        if (mins > 0) dailyMinutes[day] = (dailyMinutes[day] ?? 0) + mins;
      }
      return json({
        mode: settings.data?.mode || "prelaunch",
        booking_window: bookingWindow(
          settings.data.min_notice_hours,
          settings.data.max_advance_days,
        ),
        buffer_minutes: settings.data.buffer_minutes ?? 0,
        max_daily_minutes: settings.data.max_daily_minutes ?? 240,
        content: settings.data?.content || {},
        pricing: pricing.data,
        packages: packages.data,
        courts: courts.data,
        reviews: reviews.data,
        availability: availability.error ? [] : availability.data,
        blocked_ranges: blocked.error ? [] : blocked.data,
        busy_ranges: lessons.error ? [] : lessons.data,
        daily_minutes: dailyMinutes,
      });
    }
async function resolveCustomer(
  db: SupabaseClient<any>,
  email: string,
  name: string,
): Promise<{ id: string; name?: string; phone?: string }> {
  const normalized = email.trim().toLowerCase();
  const { data: existing } = await db
    .from("customers")
    .select("id,name,phone")
    .eq("email", normalized)
    .maybeSingle();
  if (existing?.id) return existing;

  const { data: created, error } = await db.auth.admin.createUser({
    email: normalized,
    email_confirm: true,
    user_metadata: { name },
  });
  if (created?.user?.id) return { id: created.user.id };

  if (db.auth.admin.listUsers) {
    for (let page = 1; page <= 10; page++) {
      const { data: listed } = await db.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      const match = listed?.users?.find(
        (u) => u.email?.toLowerCase() === normalized,
      );
      if (match) {
        if (!match.email_confirmed_at) {
          await db.auth.admin.updateUserById(match.id, {
            email_confirm: true,
          });
        }
        const { data: customer } = await db
          .from("customers")
          .select("id,name,phone")
          .eq("id", match.id)
          .maybeSingle();
        return customer ?? { id: match.id };
      }
      if (!listed?.users || listed.users.length < 1000) break;
    }
  }
  throw error || new Error("Unable to register contact details.");
}
function hasSpamLinks(text: string, maxLinks = 1) {
  return (text.match(/https?:\/\/|www\./gi) || []).length > maxLinks;
}
    if (action === "send_otp") {
      const v = z
        .object({
          email: z.string().trim().email("Enter a valid email address.").max(254),
          admin: z.boolean().optional().default(false),
        })
        .parse(payload);
      const normalized = v.email.toLowerCase();
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const salt = env.RATE_LIMIT_SALT || env.SUPABASE_SERVICE_ROLE_KEY;
      for (const [key, limit] of [
        [`otp_email:${await hash(salt + normalized)}`, 5],
        [`otp_ip:${await hash(salt + ip)}`, 10],
      ] as const) {
        const { data, error } = await db.rpc("consume_rate", {
          p_key: key,
          p_limit: limit,
        });
        if (error || !data)
          return json(
            { error: "Too many attempts. Please try again later." },
            429,
          );
      }

      let targetUserId: string | null = null;
      if (v.admin) {
        if (db.auth.admin.listUsers) {
          for (let page = 1; page <= 10; page++) {
            const { data: listed } = await db.auth.admin.listUsers({
              page,
              perPage: 1000,
            });
            const match = listed?.users?.find(
              (u) => u.email?.toLowerCase() === normalized,
            );
            if (match) {
              const { data: adminRow } = await db
                .from("administrators")
                .select("user_id")
                .eq("user_id", match.id)
                .maybeSingle();
              if (adminRow?.user_id) targetUserId = match.id;
              break;
            }
            if (!listed?.users || listed.users.length < 1000) break;
          }
        }
      } else {
        const { data: cust } = await db
          .from("customers")
          .select("id")
          .eq("email", normalized)
          .maybeSingle();
        if (cust?.id) {
          const { data: completed } = await db
            .from("lessons")
            .select("id")
            .eq("customer_id", cust.id)
            .eq("status", "completed")
            .limit(1);
          if (completed?.length) targetUserId = cust.id as string;
        }
      }

      if (targetUserId && db.auth.admin.generateLink) {
        const { data: linkData, error: linkErr } =
          await db.auth.admin.generateLink({
            type: "magiclink",
            email: normalized,
          });
        const otp = linkData?.properties?.email_otp;
        if (!linkErr && otp) {
          await sendEmail(
            env,
            normalized,
            v.admin
              ? "Your Hudson Tennis admin sign-in code"
              : "Your Hudson Tennis verification code",
            `Your one-time verification code is: ${otp}\n\nEnter this code on the sign-in screen. It expires shortly.`,
          );
        }
      }
      return json({ ok: true });
    }
    if (action === "interest" || action === "request") {
      if (payload.website)
        return json({ error: "Unable to accept this request." }, 400);
      const v =
        action === "request"
          ? requestSchema.parse(payload)
          : z
              .object({
                name: z.string().trim().min(2).max(100),
                email: z
                  .string()
                  .trim()
                  .email("Enter a valid email address.")
                  .max(254),
                phone: z.string().trim().max(30).optional().default(""),
                message: z.string().trim().max(1000),
                referral: z.string().trim().max(200),
                guardian: z.literal(true),
              })
              .parse(payload);
      if (
        hasSpamLinks(v.name, 0) ||
        hasSpamLinks("goals" in v ? v.goals : v.message, 1)
      ) {
        return json({ error: "Unable to accept this request." }, 400);
      }
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const salt = env.RATE_LIMIT_SALT || env.SUPABASE_SERVICE_ROLE_KEY;
      for (const [key, limit] of [
        [`email:${await hash(salt + v.email.toLowerCase())}`, 5],
        [`ip:${await hash(salt + ip)}`, 15],
      ] as const) {
        const { data, error } = await db.rpc("consume_rate", {
          p_key: key,
          p_limit: limit,
        });
        if (error || !data)
          return json(
            { error: "Too many attempts. Please try again later." },
            429,
          );
      }
      if (action === "request" && "preferred_local" in v) {
        const startIso = new Date(
          pacificLocalToMs(v.preferred_local),
        ).toISOString();
        if (v.court_id) {
          const { error: slotError } = await db.rpc("check_slot", {
            p_start: startIso,
            p_duration: v.duration,
            p_court: v.court_id,
            p_adult: v.adult_rackets,
            p_junior: v.junior_rackets,
          });
          if (slotError) return json({ error: requestError(slotError) }, 400);
        } else {
          const courtsRes = await db
            .from("courts")
            .select("id,approved,enabled,closed");
          const openCourts = Array.isArray(courtsRes?.data)
            ? courtsRes.data.filter(
                (c: Record<string, unknown>) =>
                  c.approved === true && c.enabled === true && !c.closed,
              )
            : [];
          if (openCourts.length > 0) {
            let slotOpen = false;
            let lastSlotErr: { code?: string; message?: string } | null = null;
            for (const c of openCourts) {
              const { error: slotError } = await db.rpc("check_slot", {
                p_start: startIso,
                p_duration: v.duration,
                p_court: c.id,
                p_adult: v.adult_rackets,
                p_junior: v.junior_rackets,
              });
              if (!slotError) {
                slotOpen = true;
                break;
              }
              lastSlotErr = slotError;
            }
            if (!slotOpen && lastSlotErr) {
              return json({ error: requestError(lastSlotErr) }, 400);
            }
          }
        }
      }
      const customer = await resolveCustomer(db, v.email, v.name);
      // A public request cannot verify ownership of an existing contact record.
      // Preserve the saved contact, and retain new details on the request for the coach.
      const savedContact = typeof customer.name === "string";
      const contactChanged = savedContact &&
        (customer.name !== v.name || (v.phone && customer.phone !== v.phone));
      const { error } = await db.rpc("submit_request", {
        p_user: customer.id,
        p_data: {
          ...v,
          name: savedContact ? customer.name : v.name,
          phone: savedContact ? (customer.phone ?? "") : v.phone,
          ...(contactChanged && action === "request"
            ? { submitted_name: v.name, submitted_phone: v.phone }
            : {}),
        },
        p_interest: action === "interest",
      });
      if (error)
        return json(
          {
            error: requestError(error),
          },
          400,
        );
      const siteUrl = env.PUBLIC_SITE_URL || origin;
      let publicEmail: string | undefined;
      try {
        const settingsRes = await db
          .from("business_settings")
          .select("content")
          .single();
        const maybeEmail = (settingsRes?.data as { content?: { email?: string } } | null)
          ?.content?.email;
        if (typeof maybeEmail === "string" && maybeEmail.includes("@")) {
          publicEmail = maybeEmail;
        }
      } catch {
        // Optional reply-to enrichment.
      }
      let emailSent = true;
      if (action === "request" && "preferred_local" in v) {
        const when = new Date(
          pacificLocalToMs(v.preferred_local),
        ).toLocaleString("en-US", {
          timeZone: "America/Los_Angeles",
          dateStyle: "full",
          timeStyle: "short",
        });
        emailSent = await sendEmail(
          env,
          v.email,
          "Tennis lesson request received",
          `Hi ${v.name},\n\nThanks for requesting a ${v.duration}-minute ${lessonName(v.lesson_type)} session with Hudson Tennis Coaching.\n\nPreferred time: ${when} (Pacific Time)\nPlayers: ${v.participants}\n\nYour request is pending Hudson's personal review—your preferred time is not reserved yet, and no payment is due now. Hudson will email you once your court and time are confirmed.${v.package_id ? "\n\nHudson will share Cash or Venmo instructions. Full payment must be confirmed before booking the first package lesson." : ""}`,
          { label: "View Lessons & FAQ", url: `${siteUrl}/faq/` },
          publicEmail,
        );
      }

      await sendEmail(
        env,
        env.BREVO_SENDER_EMAIL,
        action === "interest"
          ? `New interest registration: ${v.name}`
          : `New tennis lesson request: ${v.name}`,
        `New ${action === "interest" ? "interest registration" : "lesson request"} from ${v.name} (${v.email}).`,
        { label: "Open Coach Dashboard", url: `${siteUrl}/admin/` },
        v.email,
      );

      return json({
        ok: true,
        status: action === "interest" ? "interest" : "pending",
        email_sent: emailSent,
      });
    }
    const bearer = request.headers
      .get("Authorization")
      ?.match(/^Bearer (.+)$/)?.[1];
    if (!bearer) return json({ error: "Please verify your email first." }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(bearer);
    if (authError || !auth.user?.email_confirmed_at)
      return json({ error: "Please verify your email again." }, 401);
    const user = auth.user;
    if (action === "review") {
      if (payload.website)
        return json({ error: "Unable to accept this request." }, 400);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const salt = env.RATE_LIMIT_SALT || env.SUPABASE_SERVICE_ROLE_KEY;
      for (const [key, limit] of [
        [`user:${user.id}`, 8],
        [`ip:${await hash(salt + ip)}`, 25],
      ] as const) {
        const { data, error } = await db.rpc("consume_rate", {
          p_key: key,
          p_limit: limit,
        });
        if (error || !data)
          return json(
            { error: "Too many attempts. Please try again later." },
            429,
          );
      }
      const v = z
        .object({
          display_name: z.string().trim().min(1).max(60),
          body: z.string().trim().min(10).max(1500),
          consent: z.literal(true),
        })
        .parse(payload);
      const { data: lessons } = await db
        .from("lessons")
        .select("id")
        .eq("customer_id", user.id)
        .eq("status", "completed")
        .limit(1);
      if (!lessons?.length)
        return json(
          { error: "Reviews are available after a completed lesson." },
          403,
        );
      const { error } = await db
        .from("reviews")
        .upsert(
          { ...v, customer_id: user.id, approved: false },
          { onConflict: "customer_id" },
        );
      if (error) throw error;
      return json({ ok: true });
    }
    const { data: admin } = await db
      .from("administrators")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!admin) return json({ error: "Administrator access required." }, 403);
    if (action === "dashboard") {
      const results = await Promise.all(
        tables.map(async (t) => [t, await get(t)]),
      );
      return json(Object.fromEntries(results));
    }
    if (action === "manual") {
      const v = z
        .object({
          customer_id: id,
          court_id: id,
          purchase_id: id.nullable(),
          request: requestSchema,
        })
        .parse(payload);
      const { data, error } = await db.rpc("manual_booking", {
        p_actor: user.id,
        p_customer: v.customer_id,
        p_request: v.request,
        p_court: v.court_id,
        p_purchase: v.purchase_id,
      });
      if (error) return json({ error: error.message }, 400);

      try {
        const { data: customer } = await db
          .from("customers")
          .select("email")
          .eq("id", v.customer_id)
          .single();

        if (customer?.email) {
          await sendEmail(
            env,
            customer.email,
            "Your tennis lesson is confirmed!",
            `Hudson has scheduled your ${v.request.duration}-minute ${lessonName(v.request.lesson_type)} session. Please contact Hudson Tennis Coaching with any questions.`,
          );
        }
      } catch {
        console.error("Manual booking notification failed");
      }

      return json(data);
    }
    if (action === "save") {
      const v = z
        .object({
          table: z.enum(Object.keys(editable) as [string, ...string[]]),
          row: z.record(z.string(), z.unknown()),
        })
        .parse(payload);
      const row: Record<string, unknown> = {};
      for (const key of editable[v.table])
        if (key in v.row) row[key] = v.row[key];
      if (v.table === "business_settings") row.id = true;
      else if (v.row.id !== undefined)
        row.id =
          v.table === "equipment"
            ? z.enum(["adult", "junior"]).parse(v.row.id)
            : id.parse(v.row.id);
      if (v.table === "customers" && !row.id)
        throw new Error("Customer id required");
      if (v.table === "business_settings" && row.mode === "live") {
        const checks = row.launch_checks as Record<string, boolean> | undefined;
        if (
          !checks ||
          ![
            "court_permission",
            "licensing",
            "insurance_waiver",
            "age_requirements",
            "contact",
            "prices_records",
          ].every((k) => checks[k] === true)
        )
          return json(
            {
              error:
                "Confirm every launch requirement before enabling live mode.",
            },
            400,
          );
      }
      if (
        v.table === "courts" &&
        row.map_url &&
        !String(row.map_url).startsWith("https://")
      )
        return json({ error: "Map links must use HTTPS." }, 400);
      const { error } = await db.rpc("admin_save", {
        p_actor: user.id,
        p_table: v.table,
        p_row: row,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (action === "remove_block") {
      const blockId = id.parse(payload.id);
      const { error } = await db
        .from("blocked_dates")
        .delete()
        .eq("id", blockId);
      if (error) throw error;
      await db
        .from("audit_records")
        .insert({ actor: user.id, event: "remove_block", record_id: blockId });
      return json({ ok: true });
    }
    if (!actionSchemas[action]) return json({ error: "Unknown action" }, 400);
    const { data, error } = await db.rpc("admin_action", {
      p_actor: user.id,
      p_action: action,
      p_data: actionSchemas[action].parse(payload),
    });
    if (error) return json({ error: error.message }, 400);

    try {
      const subjects: Record<string, string> = {
        approve: "Your tennis lesson is confirmed",
        decline: "Tennis lesson request update",
        cancel: "Your tennis lesson has been canceled",
        weather: "Weather cancellation notice",
        reschedule: "Your tennis lesson has been rescheduled",
      };

      if (subjects[action]) {
        const recordId = action === "approve" ? data?.id : payload.id;

        const { data: record } = await db
          .from(action === "decline" ? "booking_requests" : "lessons")
          .select("*")
          .eq("id", recordId)
          .single();

        if (record) {
          const { data: customer } = await db
            .from("customers")
            .select("email,name")
            .eq("id", record.customer_id)
            .single();

          if (customer?.email) {
            const siteUrl = env.PUBLIC_SITE_URL || origin;
            let publicEmail: string | undefined;
            try {
              const settingsRes = await db
                .from("business_settings")
                .select("content")
                .single();
              const maybeEmail = (
                settingsRes?.data as { content?: { email?: string } } | null
              )?.content?.email;
              if (typeof maybeEmail === "string" && maybeEmail.includes("@")) {
                publicEmail = maybeEmail;
              }
            } catch {
              // Optional reply-to enrichment.
            }
            const when = record.starts_at
              ? new Date(record.starts_at).toLocaleString("en-US", {
                  timeZone: "America/Los_Angeles",
                  dateStyle: "full",
                  timeStyle: "short",
                }) + " Pacific Time"
              : "";
            let courtLine = "";
            let mapUrl: string | undefined;
            if (record.court_id) {
              const { data: court } = await db
                .from("courts")
                .select("name,map_url")
                .eq("id", record.court_id)
                .maybeSingle();
              if (court?.name) courtLine = `\nCourt: ${court.name}`;
              if (court?.map_url) mapUrl = String(court.map_url);
            }
            const greeting = customer.name ? `Hi ${customer.name},\n\n` : "";
            const duration = record.ends_at
              ? (Date.parse(record.ends_at) - Date.parse(record.starts_at)) /
                60_000
              : record.duration;
            const sessionLine = `Session: ${lessonName(record.lesson_type)} · ${duration} minutes`;
            const formatLine =
              duration === 90 && record.lesson_type !== "play"
                ? `\n${coachedGameplay}`
                : "";
            const paymentLine = record.package_purchase_id
              ? "\nPayment: Covered by your prepaid coaching package."
              : "\nPayment: Cash or Venmo on the day of the lesson.";
            const messages: Record<string, string> = {
              approve: `${greeting}Your tennis lesson with Hudson Tennis Coaching is confirmed.\n\nLesson time: ${when}${courtLine}\n${sessionLine}${formatLine}${paymentLine}\n\nWhat to bring: athletic court shoes, water, and your racket (or borrowed racket if requested). Tennis balls are always provided.\n\nNeed to reschedule? Please give 24 hours' notice. Weather cancellations are rescheduled at no charge.`,
              reschedule: `${greeting}Your tennis lesson has been rescheduled.\n\nLesson time: ${when}${courtLine}\n${sessionLine}\n\nPlease reply to this email if you need any adjustments.`,
              decline: `${greeting}Hudson wasn't able to fit your requested time into the current court schedule.\n\nYou're welcome to submit another preferred day or time. If you already paid for a package, reply to discuss your next session.`,
              weather: `${greeting}Your upcoming lesson${when ? ` (${when})` : ""} has been canceled due to weather.\n\nNo package lesson was deducted, and you can reschedule at no extra charge.`,
              cancel: `${greeting}Your tennis lesson${when ? ` (${when})` : ""} has been canceled.\n\nReply to this email anytime if you'd like to schedule a future session.`,
            };
            const cta =
              action === "approve" || action === "reschedule"
                ? mapUrl
                  ? { label: "Open Court Directions", url: mapUrl }
                  : undefined
                : { label: "Request Another Time", url: `${siteUrl}/book/` };

            await sendEmail(
              env,
              customer.email,
              subjects[action],
              messages[action],
              cta,
              publicEmail,
            );
          }
        }
      }
    } catch {
      console.error("Booking notification failed");
    }

    return json(data);
  } catch (error) {
    if (error instanceof z.ZodError)
      return json({ error: error.issues.map((i) => i.message).join(" ") }, 400);
    return json(
      {
        error: "The service could not complete this request. Please try again.",
      },
      500,
    );
  }
}
export const onRequestGet = () => json({ error: "Method not allowed" }, 405);
