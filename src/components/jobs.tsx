"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp, api, useLoad, State, Empty, Field, Notice } from "./context";
import { createDocument } from "./documents";
import { JobPreferences } from "./job-preferences";
import { careerLinks, industryTerms } from "@/lib/job-industries";
import { statuses } from "@/lib/model";
export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  country: string;
  arrangement: string;
  employmentType: string;
  seniority: string;
  salary: string;
  description: string;
  url: string;
  source: string;
  postedAt: string | null;
  syncedAt: string;
  active: boolean;
  expiresAt: string | null;
  relatedSources?: {
    id: string;
    source: string;
    url: string;
    active: boolean;
  }[];
  category: string;
  requirements: string;
  remoteScope: string;
  timezoneRequirements: string;
  match?: {
    score: number;
    matchingSkills: string[];
    missingSkills: string[];
    relevantExperience: string[];
    locationCompatibility: string;
    explanation: string;
  };
};
export function Jobs({ id, saved = false }: { id?: string; saved?: boolean }) {
  const { t, user, lang } = useApp();
  const router = useRouter();
  const [returnUrl, setReturnUrl] = useState("/jobs");
  useEffect(() => {
    if (!id) return;
    try {
      const previous = JSON.parse(
        sessionStorage.getItem("jobs-scroll") || "null",
      );
      const url = new URL(previous?.url || "/jobs", window.location.origin);
      if (url.origin === window.location.origin && url.pathname === "/jobs")
        setReturnUrl(url.pathname + url.search);
    } catch {}
  }, [id]);
  const initial = (_key: string, fallback = "") => fallback;
  const [urlReady, setUrlReady] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [extra, setExtra] = useState({
    country: initial("country"),
    city: initial("city"),
    company: initial("company"),
    title: initial("title"),
    jobFunction: initial("jobFunction"),
  });
  const [query, setQuery] = useState(initial("q")),
    [location, setLocation] = useState(initial("location")),
    [arrangement, setArrangement] = useState(initial("arrangement")),
    [source, setSource] = useState(initial("source")),
    [scope, setScope] = useState(initial("scope")),
    [category, setCategory] = useState(initial("category")),
    [employmentType, setEmploymentType] = useState(initial("employmentType")),
    [seniority, setSeniority] = useState(initial("seniority")),
    [salaryMin, setSalaryMin] = useState(initial("salaryMin")),
    [currency, setCurrency] = useState(initial("currency")),
    [sort, setSort] = useState("newest"),
    [recommended, setRecommended] = useState(false),
    [days, setDays] = useState(initial("days")),
    [page, setPage] = useState(Math.max(1, Number(initial("page", "1")) || 1)),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    if (id || saved) return;
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q") || "");
    setLocation(params.get("location") || "");
    setArrangement(params.get("arrangement") || "");
    setSource(params.get("source") || "");
    setScope(params.get("scope") || "");
    setCategory(params.get("category") || "");
    setEmploymentType(params.get("employmentType") || "");
    setSeniority(params.get("seniority") || "");
    setSalaryMin(params.get("salaryMin") || "");
    setCurrency(params.get("currency") || "");
    setDays(params.get("days") || "");
    setSort(params.get("sort") || "newest");
    setPage(Math.max(1, Math.floor(Number(params.get("page")) || 1)));
    setExtra({
      country: params.get("country") || "",
      city: params.get("city") || "",
      company: params.get("company") || "",
      title: params.get("title") || "",
      jobFunction: params.get("jobFunction") || "",
    });
    setUrlReady(true);
  }, [id, saved]);
  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      document
        .querySelector<HTMLButtonElement>(".job-search button[aria-expanded]")
        ?.focus();
    };
  }, [filtersOpen]);
  const filterParams = new URLSearchParams({
    q: query,
    location,
    arrangement,
    source,
    scope,
    category,
    employmentType,
    seniority,
    salaryMin,
    currency,
    sort,
    days,
    page: String(page),
    ...extra,
  });
  const filterKey = filterParams.toString();
  const [earlierJobs, setEarlierJobs] = useState<Job[]>([]);
  const criteria = new URLSearchParams(filterParams);
  criteria.delete("page");
  const criteriaKey = criteria.toString();
  useEffect(() => {
    setEarlierJobs([]);
  }, [criteriaKey, recommended]);
  useEffect(() => {
    if (id || saved || !urlReady) return;
    window.history.replaceState(null, "", `/jobs?${filterKey}`);
  }, [filterKey, id, saved, urlReady]);
  const reset = () => {
    setQuery("");
    setLocation("");
    setArrangement("");
    setSource("");
    setScope("");
    setCategory("");
    setEmploymentType("");
    setSeniority("");
    setSalaryMin("");
    setCurrency("");
    setDays("");
    setPage(1);
    setExtra({
      country: "",
      city: "",
      company: "",
      title: "",
      jobFunction: "",
    });
  };
  const activeCount = [...filterParams].filter(
    ([k, v]) => !["q", "page", "sort"].includes(k) && v,
  ).length;
  const list = useLoad<{ items: Job[]; total: number }>(
    `${recommended ? "recommendations" : "jobs"}?${filterKey}`,
  );
  useEffect(() => {
    if (id || saved || list.loading) return;
    try {
      const previous = JSON.parse(
        sessionStorage.getItem("jobs-scroll") || "null",
      );
      if (previous?.url === window.location.href) {
        if (Array.isArray(previous.jobs)) setEarlierJobs(previous.jobs);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => window.scrollTo(0, previous.y)),
        );
        sessionStorage.removeItem("jobs-scroll");
      }
    } catch {}
  }, [id, saved, list.loading]);
  const savedList = useLoad<
    { id: string; notes: string; tags: string[]; status: string; job: Job }[]
  >(saved ? "saved-jobs" : "jobs?__unused=1");
  const detail = useLoad<Job>(id ? `jobs/${id}` : "jobs?__unused=1");
  const save = async (job: Job) => {
    if (!user) {
      router.push("/login");
      return;
    }
    try {
      await api("saved-jobs", "POST", { jobId: job.id });
      setMessage(t("Lowongan disimpan.", "Job saved."));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (id)
    return (
      <>
        <Link href={returnUrl}>{t("Kembali ke lowongan", "Back to jobs")}</Link>
        <State loading={detail.loading} error={detail.error}>
          {detail.data && (
            <>
              <div className="job-detail-heading">
                <p className="kicker">{detail.data.company}</p>
                <h1>{detail.data.title}</h1>
                <p>
                  {[
                    detail.data.location,
                    detail.data.arrangement,
                    detail.data.employmentType,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p>
                  Remote eligibility: {detail.data.remoteScope} ·{" "}
                  {detail.data.location ||
                    "Location not supplied; confirm with source"}
                </p>
                {detail.data.timezoneRequirements && (
                  <p>{detail.data.timezoneRequirements}</p>
                )}
                {detail.data.salary && <p>{detail.data.salary}</p>}
                <small>
                  {t("Sumber", "Source")}: {detail.data.source} ·{" "}
                  {t("Diperbarui", "Synced")}{" "}
                  {new Date(detail.data.syncedAt).toLocaleDateString()}
                </small>
              </div>
              <div className="row job-actions">
                <a
                  className="button primary"
                  href={detail.data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("Buka situs lamaran", "Open application site")}
                </a>
                <button onClick={() => save(detail.data!)}>
                  {t("Simpan lowongan", "Save job")}
                </button>
                {(["CV", "LETTER"] as const).map((kind) => (
                  <button
                    key={kind}
                    onClick={async () => {
                      if (!user) {
                        router.push("/login");
                        return;
                      }
                      try {
                        const doc = await createDocument(
                          kind,
                          lang,
                          detail.data!,
                        );
                        router.push(
                          `/${kind === "CV" ? "cvs" : "letters"}/${doc.id}`,
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    {kind === "CV"
                      ? t("Buat CV untuk posisi ini", "Create CV for this role")
                      : t("Buat surat lamaran", "Create cover letter")}
                  </button>
                ))}
                <button
                  onClick={async () => {
                    if (!user) {
                      router.push("/login");
                      return;
                    }
                    try {
                      await api("applications", "POST", {
                        company: detail.data!.company,
                        title: detail.data!.title,
                        url: detail.data!.url,
                        location: detail.data!.location,
                        source: detail.data!.source,
                        status: "Interested",
                      });
                      setMessage(
                        t(
                          "Ditambahkan ke tracker sebagai Interested.",
                          "Added to tracker as Interested.",
                        ),
                      );
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  {t("Catat di tracker", "Add to tracker")}
                </button>
              </div>
              <p className="muted">
                {t(
                  "Membuka situs sumber tidak berarti lamaran sudah terkirim.",
                  "Opening the source does not submit an application.",
                )}
              </p>
              <Notice text={message} />
              <Notice text={error} error />
              {!!detail.data.relatedSources?.length && (
                <aside>
                  <h2>Other source references</h2>
                  {detail.data.relatedSources.map((s) => (
                    <p key={s.id}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.source}
                      </a>{" "}
                      · {s.active ? "Active" : "Inactive"}
                    </p>
                  ))}
                </aside>
              )}
              {detail.data.category && <p>Industry: {detail.data.category}</p>}
              {detail.data.requirements && (
                <section>
                  <h2>Requirements</h2>
                  <p>{detail.data.requirements}</p>
                </section>
              )}
              <article className="job-description">
                {detail.data.description}
              </article>
            </>
          )}
        </State>
      </>
    );
  const items = saved
    ? savedList.data?.map((s) => s.job)
    : [...earlierJobs, ...(list.data?.items ?? [])].filter(
        (j, i, all) => all.findIndex((x) => x.id === j.id) === i,
      );
  const rememberList = () => {
    try {
      sessionStorage.setItem(
        "jobs-scroll",
        JSON.stringify({
          url: window.location.href,
          y: window.scrollY,
          jobs: recommended
            ? undefined
            : items?.map((j) => ({ ...j, description: "", requirements: "" })),
        }),
      );
    } catch {}
  };
  return (
    <div className="jobs-discovery">
      <div className="page-heading">
        <div>
          <h1>
            {saved
              ? t("Lowongan tersimpan", "Saved jobs")
              : t("Lowongan kerja", "Job opportunities")}
          </h1>
          <p>
            {t(
              "Periksa detail dan kirim lamaran melalui situs sumber.",
              "Review the details and apply through the source website.",
            )}
          </p>
        </div>
      </div>
      {user && (
        <details className="job-preferences">
          <summary>CV, cover letter & job preferences</summary>
          <JobPreferences />
        </details>
      )}
      {!saved && user && (
        <label className="check">
          <input
            type="checkbox"
            checked={recommended}
            onChange={(e) => {
              setRecommended(e.target.checked);
              setPage(1);
            }}
          />
          Recommended for your saved profile
        </label>
      )}
      {!saved && !recommended && (
        <>
          <form
            className="job-search"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              list.reload();
            }}
          >
            <input
              aria-label="Search jobs"
              type="search"
              placeholder="Title, company or keyword"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
            <button className="primary">Search</button>
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(true)}
            >
              Filters{activeCount ? ` (${activeCount})` : ""}
            </button>
          </form>
          <nav className="industry-chips" aria-label="Quick industry filters">
            {[
              "All Jobs",
              "Oil & Gas",
              "Oilfield Services",
              "Mining",
              "Production",
              "Engineering",
              "Maintenance",
              "Remote Jobs",
            ].map((x) => (
              <button
                key={x}
                aria-pressed={
                  x === "Remote Jobs"
                    ? arrangement === "Remote"
                    : (category || "All Jobs") === x
                }
                onClick={() => {
                  setCategory(x === "All Jobs" || x === "Remote Jobs" ? "" : x);
                  setArrangement(x === "Remote Jobs" ? "Remote" : "");
                  setPage(1);
                }}
              >
                {x}
              </button>
            ))}
          </nav>
        </>
      )}
      {!saved && !recommended && filtersOpen && (
        <div
          className="job-filter-overlay"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setFiltersOpen(false);
              document
                .querySelector<HTMLButtonElement>(
                  ".job-search button[aria-expanded]",
                )
                ?.focus();
            }
            if (e.key === "Tab") {
              const controls = e.currentTarget.querySelectorAll<HTMLElement>(
                "button,input,select,textarea,a[href]",
              );
              const first = controls[0],
                last = controls[controls.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last?.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Advanced job filters"
            className="job-filter-dialog"
          >
            <div className="row">
              <h2>Advanced filters</h2>
              <button
                autoFocus
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
              >
                Close
              </button>
            </div>
            <div className="job-filters">
              {Object.entries(extra).map(([key, value]) => (
                <Field
                  key={key}
                  label={
                    key === "jobFunction"
                      ? "Job function"
                      : key[0].toUpperCase() + key.slice(1)
                  }
                >
                  <input
                    value={value}
                    onChange={(e) => {
                      setExtra({ ...extra, [key]: e.target.value });
                      setPage(1);
                    }}
                  />
                </Field>
              ))}
              <Field label="Discovery region">
                <select
                  value={scope}
                  onChange={(e) => {
                    setScope(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All locations</option>
                  <option value="worldwide">Worldwide remote</option>
                  <option value="remote-indonesia">
                    Remote from Indonesia
                  </option>
                  <option value="asia">
                    Asia remote (verify country eligibility)
                  </option>
                  <option value="indonesia">Indonesia</option>
                </select>
              </Field>
              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All industries</option>
                  {Object.keys(industryTerms).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Employment type">
                <input
                  value={employmentType}
                  placeholder="Full-time, contract…"
                  onChange={(e) => {
                    setEmploymentType(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <Field label="Experience (source supplied)">
                <input
                  value={seniority}
                  onChange={(e) => {
                    setSeniority(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <Field label="Minimum salary (source period)">
                <input
                  type="number"
                  min="0"
                  value={salaryMin}
                  onChange={(e) => {
                    setSalaryMin(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <Field label="Currency">
                <input
                  value={currency}
                  placeholder="USD / IDR"
                  onChange={(e) => {
                    setCurrency(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <Field label="Sort">
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="newest">Newest</option>
                  <option value="relevance">Relevance</option>
                  <option value="salary">Salary (known values first)</option>
                </select>
              </Field>
              <Field label={t("Posisi atau perusahaan", "Role or company")}>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </Field>
              <Field label={t("Lokasi", "Location")}>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </Field>
              <Field label={t("Pola kerja", "Work arrangement")}>
                <select
                  value={arrangement}
                  onChange={(e) => setArrangement(e.target.value)}
                >
                  <option value="">{t("Semua", "All")}</option>
                  <option>Remote</option>
                  <option>Hybrid</option>
                  <option>On-site</option>
                </select>
              </Field>
              <Field label={t("Sumber", "Source")}>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                >
                  <option value="">{t("Semua", "All")}</option>
                  {[
                    "greenhouse",
                    "lever",
                    "Remotive",
                    "Remote OK",
                    "adzuna",
                    "Manual",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label={t("Tanggal publikasi", "Published")}>
                <select value={days} onChange={(e) => setDays(e.target.value)}>
                  <option value="">{t("Semua tanggal", "Any time")}</option>
                  <option value="7">7 {t("hari", "days")}</option>
                  <option value="30">30 {t("hari", "days")}</option>
                </select>
              </Field>
            </div>
            <div className="row">
              <button className="primary" onClick={() => setFiltersOpen(false)}>
                Apply filters
              </button>
              <button onClick={reset}>Reset</button>
            </div>
          </section>
        </div>
      )}
      {!saved && (
        <details className="panel">
          <summary>
            External Indonesia searches (not imported vacancies)
          </summary>
          <p>
            {[
              "Jakarta",
              "Bekasi",
              "Cikarang",
              "Tangerang",
              "Bandung",
              "Surabaya",
              "Indonesia",
            ].map((city) => (
              <a
                key={city}
                style={{ marginRight: 16 }}
                target="_blank"
                rel="noopener noreferrer"
                href={`https://id.jobstreet.com/${encodeURIComponent(query || "maintenance")}-jobs/in-${encodeURIComponent(city)}`}
              >
                {city}
              </a>
            ))}
          </p>
          <p>
            <a
              href="https://glints.com/id/opportunities/jobs/explore"
              target="_blank"
              rel="noopener noreferrer"
            >
              Glints
            </a>{" "}
            ·{" "}
            <a
              href="https://www.kalibrr.com/home"
              target="_blank"
              rel="noopener noreferrer"
            >
              Kalibrr
            </a>{" "}
            — search on provider sites; no synchronization is claimed.
          </p>
        </details>
      )}
      {!saved && (
        <details className="panel employer-careers">
          <summary>
            Official energy & mining careers · external searches
          </summary>
          <p>
            Search directly with the employer. These links are not imported
            vacancies; availability and country eligibility are set by each
            employer.
          </p>
          <div className="career-links">
            {careerLinks.map(([name, url]) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {name}
              </a>
            ))}
          </div>
        </details>
      )}
      <Notice text={message} />
      <Notice text={error} error />
      {!saved && list.loading && (
        <div className="job-skeleton" role="status">
          Loading jobs…
        </div>
      )}
      <State
        loading={
          saved ? savedList.loading : list.loading && !earlierJobs.length
        }
        error={saved ? savedList.error : list.error}
      >
        {items?.length ? (
          <div className="job-list">
            {items.map((job) => (
              <article key={job.id}>
                <div>
                  <small>{job.company}</small>
                  <h2>
                    <Link onClick={rememberList} href={`/jobs/${job.id}`}>
                      {job.title}
                    </Link>
                  </h2>
                  <p>
                    {[
                      job.location,
                      job.country,
                      job.arrangement,
                      job.employmentType,
                      job.category || "Industry not supplied",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {job.match && (
                    <details>
                      <summary>
                        {job.match.score >= 70
                          ? "Strong match"
                          : job.match.score >= 35
                            ? "Potential match"
                            : "Low match"}{" "}
                        · {job.match.score}%
                      </summary>
                      <p>
                        Matching:{" "}
                        {job.match.matchingSkills.join(", ") ||
                          "No identified skills"}
                      </p>
                      <p>
                        Missing evidence:{" "}
                        {job.match.missingSkills.join(", ") ||
                          "Review full requirements"}
                      </p>
                      <p>{job.match.relevantExperience.join("; ")}</p>
                      <p>{job.match.locationCompatibility}</p>
                      <p>{job.match.explanation}</p>
                    </details>
                  )}
                  {job.salary && <p>{job.salary}</p>}
                  <Link onClick={rememberList} href={`/jobs/${job.id}`}>
                    View details
                  </Link>
                  <small>
                    Imported · {job.source}
                    {job.postedAt
                      ? ` · ${new Date(job.postedAt).toLocaleDateString()}`
                      : ""}
                    {!job.active ? ` · ${t("Tidak aktif", "Inactive")}` : ""}
                  </small>
                </div>
                {saved ? (
                  <div>
                    <details>
                      <summary>Notes, tags & status</summary>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const form = new FormData(e.currentTarget);
                          try {
                            await api(`saved-jobs/${job.id}`, "PATCH", {
                              notes: form.get("notes"),
                              tags: String(form.get("tags"))
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                              status: form.get("status"),
                            });
                            setMessage("Saved job updated.");
                            savedList.reload();
                          } catch (e) {
                            setError((e as Error).message);
                          }
                        }}
                      >
                        <Field label="Notes">
                          <textarea
                            name="notes"
                            defaultValue={
                              savedList.data?.find((s) => s.job.id === job.id)
                                ?.notes ?? ""
                            }
                          />
                        </Field>
                        <Field label="Tags (comma separated)">
                          <input
                            name="tags"
                            defaultValue={
                              savedList.data
                                ?.find((s) => s.job.id === job.id)
                                ?.tags.join(", ") ?? ""
                            }
                          />
                        </Field>
                        <Field label="Status">
                          <select
                            name="status"
                            defaultValue={
                              savedList.data?.find((s) => s.job.id === job.id)
                                ?.status ?? "Interested"
                            }
                          >
                            {statuses.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </Field>
                        <button>Update saved job</button>
                      </form>
                    </details>
                    <button
                      onClick={async () => {
                        try {
                          await api(`saved-jobs/${job.id}`, "DELETE");
                          savedList.reload();
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      {t("Hapus simpanan", "Unsave")}
                    </button>
                  </div>
                ) : (
                  <button onClick={() => save(job)}>
                    {t("Simpan", "Save")}
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title={t("Belum ada lowongan yang cocok", "No matching jobs yet")}
            description={t(
              "Coba filter lain. Lowongan akan muncul setelah sumber diaktifkan dan disinkronkan oleh admin.",
              "Try other filters. Jobs appear after an administrator enables and synchronizes a source.",
            )}
          />
        )}{" "}
        {!saved && (
          <div className="pagination">
            <button
              disabled={page === 1}
              onClick={() => {
                setEarlierJobs([]);
                setPage((n) => n - 1);
              }}
            >
              {t("Sebelumnya", "Previous")}
            </button>
            <span>{page}</span>
            <button
              disabled={list.loading || page * 30 >= (list.data?.total ?? 0)}
              onClick={() => {
                setEarlierJobs(items ?? []);
                setPage((n) => n + 1);
              }}
            >
              {list.loading ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </State>
    </div>
  );
}
type Application = {
  id?: string;
  company: string;
  title: string;
  status: (typeof statuses)[number];
  location: string;
  url: string;
  source: string;
  cvId: string | null;
  letterId: string | null;
  appliedDate: string;
  interviewDate?: string;
  history?: { status: string; at: string; notes: string }[];
  followUpDate: string;
  notes: string;
};
const blank: Application = {
  company: "",
  title: "",
  status: "Interested",
  location: "",
  url: "",
  source: "",
  cvId: null,
  letterId: null,
  appliedDate: "",
  followUpDate: "",
  notes: "",
};
export function Tracker() {
  const { t } = useApp();
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [view, setView] = useState("table"),
    [editing, setEditing] = useState<Application | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const l = useLoad<{ items: Application[]; total: number }>(
    `applications?q=${encodeURIComponent(query)}`,
  );
  const cvs = useLoad<{ items: { id: string; title: string }[] }>(
      "documents?kind=CV",
    ),
    letters = useLoad<{ items: { id: string; title: string }[] }>(
      "documents?kind=LETTER",
    );
  const rows =
    l.data?.items.filter((a) => !status || a.status === status) ?? [];
  const change = async (a: Application, next: string) => {
    try {
      await api(`applications/${a.id}`, "PUT", { ...a, status: next });
      l.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{t("Tracker lamaran", "Application tracker")}</h1>
          <p>
            {t(
              "Catat status, dokumen, dan tindak lanjut lamaran Anda.",
              "Track status, documents, and follow-ups.",
            )}
          </p>
        </div>
        <button className="primary" onClick={() => setEditing({ ...blank })}>
          {t("Tambah lamaran", "Add application")}
        </button>
      </div>
      <div className="row filters">
        <Field label={t("Cari", "Search")}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </Field>
        <Field label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t("Semua", "All")}</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <div className="row">
          <button
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {t("Tabel", "Table")}
          </button>
          <button
            aria-pressed={view === "kanban"}
            onClick={() => setView("kanban")}
          >
            Kanban
          </button>
        </div>
      </div>
      <Notice text={error} error />
      {editing && (
        <section
          className="panel"
          aria-label={t("Form lamaran", "Application form")}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api(
                  editing.id ? `applications/${editing.id}` : "applications",
                  editing.id ? "PUT" : "POST",
                  editing,
                );
                setEditing(null);
                l.reload();
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2>
              {editing.id
                ? t("Edit lamaran", "Edit application")
                : t("Lamaran baru", "New application")}
            </h2>
            <div className="form-grid">
              {(
                [
                  "company",
                  "title",
                  "location",
                  "url",
                  "source",
                  "appliedDate",
                  "followUpDate",
                ] as const
              ).map((k, i) => (
                <Field
                  key={k}
                  label={t(
                    [
                      "Perusahaan *",
                      "Posisi *",
                      "Lokasi",
                      "URL lamaran",
                      "Sumber",
                      "Tanggal melamar",
                      "Tindak lanjut",
                    ][i],
                    [
                      "Company *",
                      "Role *",
                      "Location",
                      "Application URL",
                      "Source",
                      "Applied date",
                      "Follow-up date",
                    ][i],
                  )}
                >
                  <input
                    required={k === "company" || k === "title"}
                    type={k.endsWith("Date") ? "date" : "text"}
                    value={editing[k]}
                    onChange={(e) =>
                      setEditing({ ...editing, [k]: e.target.value })
                    }
                  />
                </Field>
              ))}
              <Field label="Status">
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value as Application["status"],
                    })
                  }
                >
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="CV">
                <select
                  value={editing.cvId ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, cvId: e.target.value || null })
                  }
                >
                  <option value="">{t("Tanpa dokumen", "No document")}</option>
                  {cvs.data?.items.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Surat lamaran", "Cover letter")}>
                <select
                  value={editing.letterId ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, letterId: e.target.value || null })
                  }
                >
                  <option value="">{t("Tanpa dokumen", "No document")}</option>
                  {letters.data?.items.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Interview date">
              <input
                type="date"
                value={editing.interviewDate ?? ""}
                onChange={(e) =>
                  setEditing({ ...editing, interviewDate: e.target.value })
                }
              />
            </Field>
            {editing.history?.length ? (
              <details>
                <summary>Application history</summary>
                {editing.history.map((h, i) => (
                  <p key={i}>
                    {h.at} · {h.status} · {h.notes}
                  </p>
                ))}
              </details>
            ) : null}
            <Field label={t("Catatan", "Notes")}>
              <textarea
                value={editing.notes}
                onChange={(e) =>
                  setEditing({ ...editing, notes: e.target.value })
                }
              />
            </Field>
            <div className="row">
              <button className="primary" disabled={busy}>
                {busy
                  ? t("Menyimpan…", "Saving…")
                  : t("Simpan lamaran", "Save application")}
              </button>
              <button type="button" onClick={() => setEditing(null)}>
                {t("Batal", "Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}
      <State loading={l.loading} error={l.error}>
        {rows.length ? (
          view === "table" ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t("Perusahaan / posisi", "Company / role")}</th>
                    <th>Status</th>
                    <th>{t("Tindak lanjut", "Follow-up")}</th>
                    <th>{t("Tindakan", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.company}</strong>
                        <br />
                        {a.title}
                      </td>
                      <td>
                        <select
                          aria-label={`${a.company} status`}
                          value={a.status}
                          onChange={(e) => change(a, e.target.value)}
                        >
                          {statuses.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {a.followUpDate ||
                          t("Belum dijadwalkan", "Not scheduled")}
                      </td>
                      <td>
                        <div className="row">
                          <button onClick={() => setEditing(a)}>Edit</button>
                          <button
                            className="text-danger"
                            onClick={async () => {
                              if (
                                confirm(
                                  t(
                                    "Hapus catatan lamaran ini?",
                                    "Delete this application?",
                                  ),
                                )
                              )
                                try {
                                  await api(`applications/${a.id}`, "DELETE");
                                  l.reload();
                                } catch (e) {
                                  setError((e as Error).message);
                                }
                            }}
                          >
                            {t("Hapus", "Delete")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="kanban">
              {statuses
                .filter((s) => !status || status === s)
                .map((s) => (
                  <section key={s}>
                    <h2>
                      {s}{" "}
                      <span>{rows.filter((a) => a.status === s).length}</span>
                    </h2>
                    {rows
                      .filter((a) => a.status === s)
                      .map((a) => (
                        <article key={a.id}>
                          <strong>{a.company}</strong>
                          <p>{a.title}</p>
                          <select
                            aria-label={`${a.company} status`}
                            value={a.status}
                            onChange={(e) => change(a, e.target.value)}
                          >
                            {statuses.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                          <button onClick={() => setEditing(a)}>
                            {t("Edit detail", "Edit details")}
                          </button>
                        </article>
                      ))}
                  </section>
                ))}
            </div>
          )
        ) : (
          <Empty
            title={t("Belum ada lamaran", "No applications yet")}
            description={t(
              "Tambahkan lamaran manual atau dari detail lowongan.",
              "Add an application manually or from a job listing.",
            )}
          />
        )}
      </State>
    </>
  );
}
