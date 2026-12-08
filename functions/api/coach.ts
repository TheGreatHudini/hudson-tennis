import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requestSchema } from "../../src/validation";
export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  PUBLIC_SITE_URL: string;
  RATE_LIMIT_SALT: string;
  BREVO_API_KEY: string;
  BREVO_SENDER_EMAIL: string;
  BREVO_SENDER_NAME: string;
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

async function sendEmail(
  env: Env,
  email: string,
  subject: string,
  message: string
) {
  try {
    if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) {
      console.error("Brevo configuration missing");
      return false;
    }

    const response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "api-key": env.BREVO_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          sender: {
            name: env.BREVO_SENDER_NAME || "Hudson Tennis Coaching",
            email: env.BREVO_SENDER_EMAIL
          },
          to: [{ email }],
          subject,
          textContent: message
        }),
        signal: AbortSignal.timeout(8000)
      }
    );

    if (!response.ok) {
      console.error("Brevo email failed", response.status);
    }

    return response.ok;
  } catch {
    console.error("Email delivery request failed");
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
