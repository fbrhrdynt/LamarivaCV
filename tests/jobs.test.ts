import test from "node:test";
import assert from "node:assert/strict";
import { normalize, endpoint } from "../src/providers/jobs";
import {
  canonicalUrl,
  fingerprint,
  mergeProfile,
  matchJob,
  encryptCredentials,
  decryptCredentials,
  safeJobUrl,
} from "../src/lib/job-tools";
import { emptyProfile } from "../src/lib/model";
test("eligibility is explicit and missing data is never invented", () => {
  const rows = normalize("remotive", "remotive", {
    jobs: [
      {
        id: 1,
        title: "Maintenance",
        company_name: "Fixture",
        url: "https://remotive.com/jobs/1",
        description: "PLC maintenance",
        candidate_required_location: "USA",
      },
      {
        id: 2,
        title: "Maintenance",
        company_name: "Fixture",
        url: "https://remotive.com/jobs/2",
        description: "PLC",
        candidate_required_location: "Worldwide",
      },
    ],
  });
  assert.equal(rows[0].remoteScope, "Restricted");
  assert.equal(rows[1].remoteScope, "Worldwide");
  assert.equal(rows[0].salaryMin, null);
  assert.equal(rows[0].country, "");
  assert.equal(
    normalize("lever", "example", [
      {
        id: 1,
        text: "No description",
        hostedUrl: "https://jobs.lever.co/example/1",
      },
    ]).length,
    0,
  );
  assert.throws(() => normalize("remotive", "remotive", { error: "bad" }));
  assert.equal(
    normalize("remoteok", "remoteok", [
      { legal: "terms" },
      {
        id: 1,
        position: "Developer",
        company: "Fixture",
        url: "https://remoteok.com/1",
        description: "Remote work",
        location: "",
      },
    ])[0].remoteScope,
    "Unknown",
  );
});
test("official ATS mapping, timestamps, Indonesian location and unsafe URLs", () => {
  const r = normalize("lever", "example", [
    {
      id: "a",
      text: "Technician",
      categories: { location: "Jakarta, Indonesia", commitment: "Full-time" },
      descriptionPlain: "Electrical maintenance",
      hostedUrl: "https://jobs.lever.co/example/a",
      createdAt: 1700000000000,
      workplaceType: "hybrid",
    },
  ])[0];
  assert.equal(r.country, "Indonesia");
  assert.equal(r.arrangement, "Hybrid");
  assert.equal(r.postedAt?.getTime(), 1700000000000);
  assert.equal(safeJobUrl("javascript:alert(1)"), false);
  assert.equal(safeJobUrl("https://127.0.0.1/job"), false);
  assert.equal(safeJobUrl("https://user:secret@example.com/job"), false);
  assert.throws(() => endpoint("adzuna", "id"));
  assert.throws(() => endpoint("greenhouse", "../private"));
});
test("conservative canonical deduplication preserves distinct postings", () => {
  assert.equal(
    fingerprint("https://example.com/job/1?utm_source=x"),
    fingerprint("https://example.com/job/1"),
  );
  assert.notEqual(
    fingerprint("https://example.com/job/1"),
    fingerprint("https://example.com/job/2"),
  );
  assert.equal(
    canonicalUrl("https://example.com/job/1#apply"),
    "https://example.com/job/1",
  );
});
test("profile merge preserves edited values and is idempotent", () => {
  const existing = emptyProfile("User edited name");
  const source = emptyProfile("PDF name");
  source.headline = "Verified headline";
  source.sections[0].entries.push({
    id: "work",
    title: "Technician",
    organization: "Employer",
    location: "",
    start: "2020",
    end: "",
    current: true,
    description: "PLC",
  });
  const first = mergeProfile(existing, source);
  assert.equal(first.profile.name, "User edited name");
  assert.equal(first.profile.headline, "Verified headline");
  assert.ok(first.preserved.includes("name"));
  assert.deepEqual(mergeProfile(first.profile, source).profile, first.profile);
});
test("matching reports missing evidence and never guarantees qualification", () => {
  const p = emptyProfile("User");
  p.summary = "PLC maintenance";
  const m = matchJob(p, {
    title: "Maintenance",
    description: "PLC maintenance and Python",
    location: "USA",
    arrangement: "Remote",
    remoteScope: "Restricted",
    skills: ["plc", "maintenance", "python"],
  });
  assert.deepEqual(m.matchingSkills, ["plc", "maintenance"]);
  assert.deepEqual(m.missingSkills, ["python"]);
  assert.match(m.locationCompatibility, /Unknown/);
  assert.ok(m.score < 100);
});
test("credentials encrypt with authentication and reject tampering", () => {
  process.env.AUTH_SECRET = "unit-test-only-secret";
  const encrypted = encryptCredentials({
    app_key: "test-value",
    app_id: "123",
  });
  assert.ok(!encrypted.includes("test-value"));
  assert.equal(decryptCredentials(encrypted).app_id, "123");
  assert.throws(() => decryptCredentials(encrypted.slice(0, -4) + "AAAA"));
});
