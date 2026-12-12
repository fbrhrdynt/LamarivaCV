// Account activity log sent to ORVA Connected Apps (server to server).
// Env: ORVA_APP_KEY (orvaapp_…), optional ORVA_INGEST_URL. Without a key nothing
// is sent. Fire-and-forget: a slow or unreachable ORVA never blocks sign-in.
type Kind = "signup" | "login" | "logout" | "login_failed" | "active";
type Event = { kind: Kind; userId?: string; email?: string; name?: string; method?: string; ip?: string | null; userAgent?: string | null; path?: string; detail?: string };

const url = () => process.env.ORVA_INGEST_URL || "https://orva.febro.id/api/connected/ingest";
const lastActive = new Map<string, number>();

export function orvaEvent(e: Event) {
  const key = process.env.ORVA_APP_KEY;
  if (!key) return;
  const body = {
    kind: e.kind, visitor_uid: e.userId?.replace(/[^A-Za-z0-9_-]/g, "") || undefined, account_ref: e.userId || undefined,
    email: e.email || undefined, name: e.name || undefined, method: e.method || undefined, ip: e.ip || "", user_agent: e.userAgent || "",
    path: e.path || "", detail: e.detail || "",
  };
  fetch(url(), { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) })
    .then(async (r) => { if (!r.ok && r.status !== 202) console.error(`ORVA event ${e.kind} ${r.status}: ${(await r.text()).slice(0, 160)}`); })
    .catch((err) => console.error(`ORVA event ${e.kind} failed: ${err.message}`));
}

/** "Active" at most once per 30 minutes per user. */
export function orvaActive(e: Omit<Event, "kind">) {
  if (!e.userId) return;
  const now = Date.now();
  if (now - (lastActive.get(e.userId) || 0) < 30 * 60000) return;
  lastActive.set(e.userId, now);
  if (lastActive.size > 20000) lastActive.clear();
  orvaEvent({ ...e, kind: "active" });
}

/** Sign-in method from the Better Auth endpoint that created the session or user. */
export function methodOf(path?: string | null) {
  if (!path) return "sso";
  if (path.startsWith("/callback/")) return path.slice("/callback/".length) || "social";
  if (path.includes("email")) return "email";
  return path.replace(/^\//, "").slice(0, 40);
}
export const headerIp = (h?: Headers | null) => h?.get("x-real-ip") || h?.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
