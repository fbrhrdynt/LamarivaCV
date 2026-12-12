import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { Profile, profileSchema } from "./model";
export function safeJobUrl(value: string) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(u.hostname)
    );
  } catch {
    return false;
  }
}
export function canonicalUrl(value: string) {
  const u = new URL(value);
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|ref$|source$)/i.test(k)) u.searchParams.delete(k);
  u.hash = "";
  return u.toString().replace(/\/$/, "");
}
export const fingerprint = (url: string) =>
  createHash("sha256").update(canonicalUrl(url)).digest("hex");
const key = () => {
  if (!process.env.AUTH_SECRET)
    throw Error("Credential encryption unavailable");
  return createHash("sha256")
    .update(process.env.AUTH_SECRET + ":job-provider:v1")
    .digest();
};
export function encryptCredentials(value: object) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}
export function decryptCredentials(
  value: string | null,
): Record<string, string> {
  if (!value) return {};
  const [iv, tag, body] = value.split(".").map((b) => Buffer.from(b, "base64"));
  const c = createDecipheriv("aes-256-gcm", key(), iv);
  c.setAuthTag(tag);
  return JSON.parse(Buffer.concat([c.update(body), c.final()]).toString());
}
export function mergeProfile(current: unknown, incoming: unknown) {
  const old = profileSchema.parse(current ?? {}),
    source = profileSchema.parse(incoming);
  const merged = structuredClone(old),
    filled: string[] = [],
    preserved: string[] = [];
  for (const key of Object.keys(source) as (keyof Profile)[]) {
    if (key === "sections") continue;
    if (!old[key] && source[key]) {
      (merged as Record<string, unknown>)[key] = source[key];
      filled.push(key);
    } else if (old[key] && old[key] !== source[key]) preserved.push(key);
  }
  for (const section of source.sections) {
    const target = merged.sections.find(
      (s) => s.id === section.id || s.type === section.type,
    );
    if (!target) {
      merged.sections.push(section);
      filled.push(`section:${section.type}`);
      continue;
    }
    for (const entry of section.entries) {
      const existing = target.entries.find(
        (e) =>
          e.id === entry.id ||
          (e.title === entry.title &&
            e.organization === entry.organization &&
            e.start === entry.start),
      );
      if (!existing) {
        target.entries.push(entry);
        filled.push(`entry:${entry.title}`);
      } else if (JSON.stringify(existing) !== JSON.stringify(entry))
        preserved.push(`entry:${entry.title}`);
    }
  }
  return { profile: profileSchema.parse(merged), filled, preserved };
}
const vocabulary = [
  "oilfield services",
  "preventive maintenance",
  "corrective maintenance",
  "field operations",
  "equipment inspection",
  "commissioning",
  "drilling fluids",
  "baroid",
  "hse",
  "plc",
  "siemens",
  "hmi",
  "maintenance",
  "troubleshooting",
  "calibration",
  "power platform",
  "maximo",
  "solids control",
  "cementing",
  "mpd",
  "python",
  "javascript",
  "typescript",
  "react",
  "sql",
  "docker",
  "kubernetes",
  "aws",
  "excel",
  "leadership",
  "electrical",
  "mechanical",
  "safety",
  "sales",
  "accounting",
  "java",
  "golang",
  "php",
];
export const extractSkills = (value: string) =>
  vocabulary.filter((s) =>
    new RegExp(
      `(?:^|[^a-z])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z])`,
      "i",
    ).test(value),
  );
export function matchJob(
  profile: Profile,
  job: {
    title: string;
    description: string;
    location: string;
    arrangement: string;
    remoteScope: string;
    skills: string[];
  },
  preference?: { location: string; arrangement: string } | null,
) {
  const evidence = [
    profile.headline,
    profile.summary,
    ...profile.sections.flatMap((s) =>
      s.entries.map((e) => `${e.title} ${e.description}`),
    ),
  ].join(" ");
  const required = job.skills.length
    ? job.skills
    : extractSkills(job.description);
  const have = extractSkills(evidence),
    matchingSkills = required.filter((s) => have.includes(s)),
    missingSkills = required.filter((s) => !have.includes(s));
  const relevantExperience = profile.sections
    .filter((s) => s.type === "experience")
    .flatMap((s) => s.entries)
    .filter((e) =>
      extractSkills(e.title + " " + e.description).some((s) =>
        extractSkills(job.title + " " + job.description).includes(s),
      ),
    )
    .map((e) => `${e.title} — ${e.organization}`);
  const location = preference?.location || profile.location;
  const compatible =
    job.remoteScope === "Worldwide" ||
    (!!location &&
      location
        .split(",")
        .some(
          (p) =>
            p.trim() &&
            job.location.toLowerCase().includes(p.trim().toLowerCase()),
        ));
  const arrangement =
    !preference?.arrangement ||
    job.arrangement.toLowerCase() === preference.arrangement.toLowerCase();
  const score = Math.round(
    (required.length ? (matchingSkills.length / required.length) * 65 : 0) +
      (relevantExperience.length ? 20 : 0) +
      (compatible ? 10 : 0) +
      (arrangement ? 5 : 0),
  );
  return {
    score,
    matchingSkills,
    missingSkills,
    relevantExperience,
    locationCompatibility: compatible
      ? "Source location aligns; confirm eligibility"
      : "Unknown or restricted; review source",
    importantRequirements: job.description.slice(0, 1200),
    explanation:
      "Heuristic: skills 65%, experience overlap 20%, location 10%, work arrangement 5%. Education, training and certification text contributes skill evidence only. This is not a qualification decision.",
  };
}
export function similarPosting(
  a: { title: string; company: string; location: string; description: string },
  b: { title: string; company: string; location: string; description: string },
) {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  if (
    clean(a.title) !== clean(b.title) ||
    clean(a.company) !== clean(b.company) ||
    clean(a.location) !== clean(b.location)
  )
    return false;
  const tokens = (s: string) =>
    new Set(
      clean(s)
        .split(" ")
        .filter((t) => t.length > 2),
    );
  const x = tokens(a.description),
    y = tokens(b.description);
  return (
    x.size >= 20 &&
    y.size >= 20 &&
    [...x].filter((t) => y.has(t)).length / new Set([...x, ...y]).size >= 0.9
  );
}
