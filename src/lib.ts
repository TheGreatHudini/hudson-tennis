import { createClient } from "@supabase/supabase-js";
export { requestSchema } from "./validation";
export const supabase =
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      )
    : null;

export async function api(
  action: string,
  payload: unknown = {},
  token?: string,
) {
  const access =
    token ?? (await supabase?.auth.getSession())?.data.session?.access_token;
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
    },
    body: JSON.stringify({ action, payload }),
  });
  const data = await response
    .json()
    .catch(() => ({
      error: "Service is unavailable. Please try again later.",
    }));
  if (!response.ok)
    throw new Error(data.error || "The request could not be completed.");
  return data;
}
// Database rows are validated by the API; flexible admin editors use JSON records.
export type Row = Record<string, any>;
export const localDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    dateStyle: "medium",
    timeStyle: "short",
  });
