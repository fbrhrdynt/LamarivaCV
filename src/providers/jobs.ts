import sanitize from "sanitize-html";
import { db } from "@/lib/db";
import {
  decryptCredentials,
  extractSkills,
  fingerprint,
  safeJobUrl,
} from "@/lib/job-tools";
const plain = (v: unknown) =>
  sanitize(String(v ?? ""), { allowedTags: [], allowedAttributes: {} }).slice(
    0,
    30000,
  );
const date = (v: unknown) => {
  if (!v) return null;
  const d = new Date(typeof v === "number" ? v : String(v));
  return Number.isNaN(d.valueOf()) ? null : d;
};
const record = (v: unknown): Record<string, any> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, any>)
    : {};
export function endpoint(kind: string, source: string) {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(source))
    throw Error("Invalid provider source");
  switch (kind) {
    case "greenhouse":
      return `https://boards-api.greenhouse.io/v1/boards/${source}/jobs?content=true`;
    case "lever":
      return `https://api.lever.co/v0/postings/${source}?mode=json`;
    case "remotive":
      return "https://remotive.com/api/remote-jobs";
    case "remoteok":
      return "https://remoteok.com/api";
    case "adzuna":
      if (
        ![
          "au",
          "at",
          "be",
          "br",
          "ca",
          "fr",
          "de",
          "in",
          "it",
          "nl",
          "nz",
          "pl",
          "sg",
          "za",
          "es",
          "ch",
          "gb",
          "us",
        ].includes(source)
      )
        throw Error("Unsupported Adzuna country; Indonesia is not documented");
      return `https://api.adzuna.com/v1/api/jobs/${source}/search/1`;
    default:
      throw Error("Unsupported provider");
  }
}
export function normalize(kind: string, source: string, payload: unknown) {
  const root = record(payload);
  const input = ["lever", "remoteok"].includes(kind)
    ? payload
    : kind === "adzuna"
      ? root.results
      : root.jobs;
  if (!Array.isArray(input))
    throw Error("Invalid provider response: expected listings array");
  return input.flatMap((raw) => {
    const r = record(raw),
      cat = record(r.categories),
      loc = record(r.location);
    const link = String(
      r.absolute_url ?? r.hostedUrl ?? r.url ?? r.redirect_url ?? "",
    );
    if (!r.id || !safeJobUrl(link)) return [];
    const title = plain(r.title ?? r.text ?? r.position),
      description = plain(r.content ?? r.descriptionPlain ?? r.description);
    const company = plain(
      r.company_name ??
        record(r.company).display_name ??
        r.company ??
        (source === "thiess" ? "Thiess" : source),
    );
    if (!title || !description || !company) return [];
    const location = plain(
      loc.name ??
        loc.display_name ??
        cat.location ??
        r.candidate_required_location ??
        (typeof r.location === "string" ? r.location : ""),
    );
    const arrangement = ["remotive", "remoteok"].includes(kind)
      ? "Remote"
      : /remote/i.test(String(r.workplaceType))
        ? "Remote"
        : /hybrid/i.test(String(r.workplaceType))
          ? "Hybrid"
          : /onsite|on-site/i.test(String(r.workplaceType))
            ? "On-site"
            : "";
    // Eligibility comes from the explicit location field, never from generic remote wording.
    const remoteScope =
      arrangement === "Remote" &&
      /^(worldwide|anywhere|global)$/i.test(location.trim())
        ? "Worldwide"
        : arrangement === "Remote" && /indonesia/i.test(location)
          ? "Indonesia"
          : arrangement === "Remote" && /\basia\b|apac/i.test(location)
            ? "Asia"
            : arrangement === "Remote" && location
              ? "Restricted"
              : "Unknown";
    const area = Array.isArray(loc.area) ? loc.area : [];
    const country =
      /\bindonesia\b|\bjakarta\b|\bbekasi\b|\bcikarang\b|\bbandung\b|\bsurabaya\b|\btangerang\b/i.test(
        location,
      )
        ? "Indonesia"
        : kind === "adzuna"
          ? plain(area[0])
          : "";
    const salaryMin =
      kind === "adzuna" &&
      r.salary_is_predicted !== "1" &&
      Number(r.salary_min) > 0
        ? Number(r.salary_min)
        : null;
    const salaryMax =
      kind === "adzuna" &&
      r.salary_is_predicted !== "1" &&
      Number(r.salary_max) > 0
        ? Number(r.salary_max)
        : null;
    return [
      {
        externalId: String(r.id),
        title,
        company,
        location,
        country,
        city: plain(loc.city),
        arrangement,
        employmentType: plain(cat.commitment ?? r.job_type ?? r.contract_time),
        seniority: plain(r.experience_level ?? r.seniority),
        salary: plain(r.salary),
        description,
        url: link,
        source:
          kind === "remotive"
            ? "Remotive"
            : kind === "remoteok"
              ? "Remote OK"
              : `${kind}: ${source}`,
        postedAt: date(
          r.publication_date ?? r.createdAt ?? r.date ?? r.created,
        ),
        expiresAt: date(r.validThrough),
        category: plain(record(r.category).label ?? r.category),
        skills: Array.from(
          new Set([
            ...extractSkills(title + " " + description),
            ...(Array.isArray(r.tags) ? r.tags.map(plain) : []),
          ]),
        ),
        requirements: plain(r.requirements),
        countryRestrictions: location,
        timezoneRequirements: (
          description.match(
            /[^.\n]*(?:UTC[+-]\d+|GMT[+-]\d+|time\s?zones?)[^.\n]*/gi,
          ) ?? []
        )
          .slice(0, 3)
          .join(". ")
          .slice(0, 1000),
        remoteScope,
        salaryMin,
        salaryMax,
        currency: "",
        salaryPeriod: "",
        canonicalKey: fingerprint(link),
        sourceUrl: link,
      },
    ];
  });
}
export type NormalJob = ReturnType<typeof normalize>[number];
export async function fetchProvider(
  kind: string,
  source: string,
  encrypted: string | null = null,
) {
  const url = new URL(endpoint(kind, source));
  if (kind === "adzuna") {
    const c = {
      app_id: process.env.ADZUNA_APP_ID,
      app_key: process.env.ADZUNA_APP_KEY,
      ...decryptCredentials(encrypted),
    };
    if (!c.app_id || !c.app_key)
      throw Error("Configuration required: Adzuna app_id and app_key");
    url.searchParams.set("app_id", c.app_id);
    url.searchParams.set("app_key", c.app_key);
    url.searchParams.set("results_per_page", "50");
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        signal: AbortSignal.timeout(45000),
        redirect: "error",
        headers: {
          Accept: "application/json",
          "User-Agent": "Lamariva/1.0 (+https://cv.febro.id)",
        },
        cache: "no-store",
      });
    } catch {
      if (attempt === 2) throw Error("Provider network request failed");
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      continue;
    }
    if (res.ok) {
      let data: unknown;
      try {
        data = await res.json();
      } catch {
        if (attempt === 2)
          throw Error("Provider response timed out or contained invalid JSON");
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        continue;
      }
      return normalize(kind, source, data);
    }
    if (res.status === 429)
      throw Error("Provider rate limit HTTP 429; retry deferred");
    if (res.status < 500 || attempt === 2)
      throw Error(`Provider returned HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  throw Error("Provider unavailable");
}
export async function syncProvider(id: string) {
  const p = await db.jobProvider.findUniqueOrThrow({ where: { id } });
  if (!p.active) throw Error("Provider disabled");
  const now = new Date(),
    minimum = p.kind === "remotive" ? 6 : 1;
  if (p.nextAttemptAt && p.nextAttemptAt > now)
    throw Error("Provider retry deferred");
  if (p.lastSyncAt && +now - +p.lastSyncAt < minimum * 3600000)
    throw Error(`Wait at least ${minimum} hours between requests.`);
  const claim = await db.jobProvider.updateMany({
    where: { id, OR: [{ syncingUntil: null }, { syncingUntil: { lt: now } }] },
    data: { syncingUntil: new Date(+now + 300000) },
  });
  if (!claim.count) throw Error("Sync already running");
  const run = await db.jobSyncRun.create({
    data: { providerId: id, status: "RUNNING" },
  });
  try {
    const rows = await fetchProvider(p.kind, p.source, p.credentials);
    await db.$transaction(
      async (tx) => {
        for (const row of rows)
          await tx.job.upsert({
            where: {
              providerId_externalId: {
                providerId: id,
                externalId: row.externalId,
              },
            },
            create: { ...row, providerId: id, syncedAt: now },
            update: { ...row, active: true, syncedAt: now },
          });
        // Adzuna is a paginated search, not a complete board snapshot.
        if (p.kind !== "adzuna")
          await tx.job.updateMany({
            where: { providerId: id, syncedAt: { lt: now } },
            data: { active: false },
          });
        await tx.jobProvider.update({
          where: { id },
          data: {
            lastSyncAt: now,
            lastError: null,
            syncingUntil: null,
            failures: 0,
            nextAttemptAt: null,
            health: "Healthy",
            importedCount: rows.length,
          },
        });
        await tx.jobSyncRun.update({
          where: { id: run.id },
          data: { status: "OK", finishedAt: new Date(), count: rows.length },
        });
        await tx.systemEvent.create({
          data: {
            kind: "JOB_SYNC",
            status: "OK",
            message: `${p.kind}/${p.source}: ${rows.length} listings`,
          },
        });
      },
      { timeout: 120000 },
    );
    return rows.length;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sync failed";
    await db.jobProvider.update({
      where: { id },
      data: {
        lastError: message,
        lastFailedAt: new Date(),
        syncingUntil: null,
        failures: { increment: 1 },
        nextAttemptAt: new Date(
          Date.now() + Math.min(24, 2 ** Math.min(p.failures + 1, 5)) * 3600000,
        ),
        health: message.includes("Configuration")
          ? "Configuration required"
          : message.includes("429")
            ? "Rate limited"
            : "Error",
      },
    });
    await db.jobSyncRun.update({
      where: { id: run.id },
      data: { status: "ERROR", finishedAt: new Date(), error: message },
    });
    await db.systemEvent.create({
      data: {
        kind: "JOB_SYNC",
        status: "ERROR",
        message: `${p.kind}/${p.source}: ${message}`,
      },
    });
    throw e;
  }
}
