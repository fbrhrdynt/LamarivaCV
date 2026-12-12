# Lamariva Jobs 2.1 implementation report

Project: `/opt/lamariva` · Production: https://cv.febro.id
Continuation date: 25 October 2026. This work extends the existing uncommitted implementation; it does not replace it.

## Audit and preserved implementation

Reviewed git status/diff/history, the original `/tmp/lamariva-jobs-v21.prompt`, `CV_IMPORT_REPORT.md`, the existing protected jobs integration evidence, Prisma schema/migrations, provider adapters, API routes, UI, tests, and PM2 deployment configuration.

The previous execution had completed provider normalization/synchronization, provider health and retry tracking, profile import/matching, saved-job notes/status, application history, document defaults, alerts, ownership checks, an additive migration, and production imports. Those changes remain intact. The unfinished discovery interface and industry search were completed in this continuation.

## Changes in this continuation

- Compact responsive Jobs heading, search input, Search button and filter button with an active count.
- Advanced filters hidden by default; full-screen mobile dialog, desktop modal, Apply, Reset, Escape, focus containment and body scroll locking. Editable controls use at least 16px text.
- Horizontally scrolling quick chips: All Jobs, Oil & Gas, Oilfield Services, Mining, Production, Engineering, Maintenance, Remote Jobs.
- Advanced title, company, country, city, function, industry, arrangement, employment, experience, publication age, minimum salary, currency, region, source and sorting controls. Country/city searches also inspect supplied location text. Text inputs permit countries outside the priority list.
- Filter/page state restored from URL parameters without a server/client hydration mismatch.
- Smaller job cards show source-supplied metadata, publication dates and salaries where available, industry or an explicit missing-data label, save and details actions. No salaries, qualifications or publication dates were fabricated.
- Server pagination with Load more, loading feedback and saved list/scroll restoration after job details.
- Canonical URL duplicates collapsed before pagination/counting, retaining every source record and source reference.
- Recommendations use the user's selected owned CV when configured, otherwise the saved profile. Expanded technical vocabulary, evidence explanations, Strong/Potential/Low labels, and removal of results with no matching skill evidence.
- Verified official employer career links, clearly separated from imported listings.
- Adzuna supports environment credentials in addition to the existing encrypted configuration. `.env` and existing configurations were preserved.
- Default `npm test` includes provider/matching tests. Added industry/deduplication API checks and responsive discovery browser checks; removed Chromium single-process mode after a test-runner crash.

Industry discovery: Oil & Gas, Oilfield Services, Mining, Production, Oil & Gas Production, Drilling, Well Services, Maintenance, Field Operations, Engineering, HSE, Manufacturing, Energy. These are keyword-based discovery aids over source text, not invented employer classifications.

## Providers and actual stored jobs

| Source | Stored listings | Status |
|---|---:|---|
| Remotive | 10 | Existing verified import; healthy provider |
| Remote OK | 99 | Existing verified import; healthy provider |
| Greenhouse / Xendit | 26 | Existing verified import; healthy provider |
| Greenhouse / Thiess | 6 | New live retrieval and database synchronization verified in this continuation |
| Lever / Paytm | 196 | Existing verified-source snapshot retained; live sync remains degraded after timeout |
| Adzuna / Singapore | 0 | Disabled; credentials required |
| **Total** | **337** | **331 existing rows preserved plus 6 new Thiess listings** |

Thiess's official North America careers route links to its public Greenhouse board. Its 6 imported records are the North America board, not a claim to cover all global Thiess jobs. Source: https://thiess.com/north-america and https://job-boards.greenhouse.io/thiess.

Adzuna requires `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`, or authorized encrypted admin credentials. Indonesia is not represented as a supported Adzuna country. Synchronization remains enabled with the existing `lamariva-job-sync` hourly `17 * * * *` PM2 schedule; a stopped one-shot worker between runs is expected. Existing backoff and minimum source intervals remain in place.

## Official external career links

All entries are external searches, not imported vacancy counts. No undocumented API endpoint, access-control bypass or prohibited scraping was added.

| Employer | Career source |
|---|---|
| Halliburton | https://jobs.halliburton.com/ |
| SLB | https://careers.slb.com/ |
| Baker Hughes | https://careers.bakerhughes.com/ |
| Weatherford | https://www.weatherford.com/careers/ |
| NOV | https://www.nov.com/careers |
| Expro | https://www.expro.com/careers |
| TechnipFMC | https://www.technipfmc.com/en/careers/ |
| Pertamina Group | https://recruitment.pertamina.com/ |
| MedcoEnergi | https://www.medcoenergi.com/en/career/join-us/ |
| ExxonMobil | https://corporate.exxonmobil.com/careers |
| Chevron Indonesia | https://indonesia.chevron.com/en/work-with-us/careers |
| Shell | https://www.shell.com/careers.html |
| bp | https://careers.bp.com/ |
| TotalEnergies | https://totalenergies.com/careers |
| PETRONAS | https://www.petronas.com/careers |
| Saudi Aramco | https://www.aramco.com/en/careers |
| ADNOC | https://jobs.adnoc.ae/us/en |
| Freeport Indonesia | https://ptfi.co.id/index.php/en/career?kat=1 |
| Vale Indonesia | https://www.vale.com/indonesia/career-at-pt-vale |
| Thiess | https://careers.thiess.com/jobs/search |
| BHP | https://www.bhp.com/careers |
| Rio Tinto | https://www.riotinto.com/en/careers |
| Newmont | https://jobs.newmont.com/ |
| Amman Mineral | https://careers.amman.co.id/ |

Existing JobStreet, Glints and Kalibrr external discovery links were preserved. Third-party employer sites may change their URLs, eligibility, or available jobs independently.

## Database safety and backups

Fresh pre-change database backup: `.private/jobs-integration/2026-10-25T14-49-47.847Z/production.dump`, with decoded `restore-check.sql` and all-table `snapshot.json`. Source/config backup: `.private/jobs-integration/jobs-v21-source-before.tar.gz`. Previous production build: `.private/jobs-integration/v21-next-before/`.

The source archive was listed successfully; database archive decoded successfully; SHA-256 hashes retained in `v21-backup-checksums.json`. A full restore into a uniquely named isolated PostgreSQL database succeeded, and all 25 table counts matched the backup. Only that temporary restore database was removed.

Production migration status: all 3 existing migrations are applied. No new migration was necessary in this continuation. The previous additive job migration and schema fields were preserved. No production database reset, truncation, deletion, or restoration was performed.

The initial and pre-deployment preservation audits matched every baseline row. The final audit confirms all original users, accounts, sessions, profile, preferences, provider configurations and 331 jobs remain unchanged. `.env` matches the source backup byte-for-byte. Referential integrity checks show zero orphan documents, zero duplicate provider/external IDs, and zero invalid application document references. Temporary verification session/application/save records were removed by their exact IDs.

**Concurrent document changes:** the final strict preservation audit did not match the original document snapshot. Nginx records successful independent browser/API requests at 22:05:37 and 22:05:41 Asia/Jakarta deleting `Growth Account Manager · Xendit` and `Surat lamaran baru`; at 22:05:52 a PUT advanced the Indonesian general cover letter from revision 1 to 2. These requests were not made by the implementation or verification scripts, which do not mutate production documents. Current documents: 4 rather than the original 6. One baseline version was removed by the document cascade; the edited letter gained a new version. The imported CV, English general letter and existing other CV are unchanged. Current edits/deletions were left intact to avoid undoing concurrent activity. All original documents and versions remain recoverable from the verified pre-change backup. Detailed differences: `v21-final-audit.json`; request evidence: `v21-document-access.log`. Attribution to a particular person was not independently established.


## Validation and deployment

Deployment completed using the existing PM2 configuration, restarting only `lamariva`. The existing sync schedule and unrelated processes were left intact. No rollback was needed. The previous build and verified database/source backups remain available; a code rollback can restore `v21-next-before/` as `.next` and restart only Lamariva. A database rollback is unnecessary for this continuation and would overwrite subsequent user activity.

Final validation:

- TypeScript and production build: passed.
- `npm test`: 11 model/provider tests passed.
- Isolated acceptance suite: 13 API/model tests and 2 Chromium browser tests passed. Coverage includes login, ownership, document exports, tracker, RBAC, industry filtering and canonical deduplication without record deletion.
- Live Thiess provider synchronization: 6 retrieved and stored listings; source attribution verified.
- Full isolated PostgreSQL backup restore: passed, all 25 table counts verified.
- Live HTTPS health, Jobs API/details, location filters, Mining + Thiess, authentication/session protection, CV/letter defaults, profile preview, save/remove and application tracking: passed. The final browser script created and removed only its own temporary session/application/save records.
- Production responsive checks: 375, 390, 430, 768, 1024 and 1440px across Jobs, details, saved jobs, profile, applications and admin providers. No horizontal overflow; no page errors or HTTP 5xx responses.
- WebKit with iPhone 13 device emulation on public HTTPS: passed the discovery/filter flow at all six requested widths, including 16px editable controls, URL state, Escape and filter visibility. Private browser libraries were extracted under `.private/`; shared system packages were not installed or changed. This is engine/device emulation, not testing on physical iPhone hardware.
- Live Load more: 60 cards; browser Back restored scroll exactly from 7593px to 7593px; in-page Back retained the result set and query; Reset passed.
- Database structural/ownership integrity: passed. Strict document snapshot equality: exception due to the concurrent browser changes described above; not reported as an unchanged-data pass.
- Runtime error log did not gain new entries during deployment; its last modification remains 24 October. `git diff --check` passed.

Resolved intermediate failures: Chromium's single-process test runner closed the browser unexpectedly; concurrent Playwright output cleanup removed a QA mail directory; a test variable name conflicted; and the initial return-flow test exposed inconsistent result caching between title/details links. The runner/output isolation, test variable and shared return-state handler were corrected. Initial WebKit launches lacked host dependencies; private libraries, schemas and EGL configuration resolved that without changing shared packages. No unresolved application test failures remain.

Evidence: `.private/jobs-integration/v21-build.log`, `v21-unit.log`, `v21-acceptance.log`, `v21-webkit.log`, `v21-production-verification.json`, `v21-discovery.json`, `v21-final-audit.json`, `v21-restore-result.json`, `v21-sync.log`, screenshots and deployment/runtime logs.

## Files

Continuation changes: `.env.example`, `package.json`, `playwright.config.ts`, `playwright.webkit.config.ts`, `src/app/api/[[...path]]/route.ts`, `src/app/globals.css`, `src/components/jobs.tsx`, `src/lib/job-industries.ts`, `src/lib/job-tools.ts`, `src/providers/jobs.ts`, `tests/integration.test.ts`, `tests/e2e/jobs-v21.spec.ts`, and this report. Protected backup, restore, live-import and browser verification scripts/evidence are under `.private/jobs-integration/`; optional isolated browser dependencies are under `.private/webkit-*`.

All other preexisting modified/untracked files remain preserved, including the migration, job preferences/alerts, profile/admin UI, SSO work and historical backup files. No unrelated application was edited or restarted.

## Limitations

- Most requested Oil & Gas / Oilfield Services employers are available through official external career searches. No successful vacancy import is claimed for employers without a verified authorized feed.
- Paytm retains real previously imported snapshot data, but live synchronization remains degraded. Adzuna cannot retrieve jobs without authorized credentials.
- Matching is an explainable skill/experience/location heuristic, not a qualification or hiring guarantee. It considers at most 500 recent active candidates; education/training/certifications contribute text evidence. No application is sent automatically.
- Missing source fields remain unknown; salaries cannot be compared across unknown periods or currencies. Industry discovery uses keywords and can yield false positives.
- External job sites control application availability and location eligibility. Not every priority country necessarily has a current imported listing.
