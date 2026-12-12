"use client";
import { useState } from "react";
import { useLoad, api, Field, Notice } from "./context";
type Pref = {
  defaultCvId: string | null;
  defaultLetterId: string | null;
  categories: string[];
  location: string;
  arrangement: string;
  alertFrequency: string;
  searches: { q: string; location: string; scope: string }[];
};
export function JobPreferences() {
  const p = useLoad<Pref>("job-preferences"),
    cvs = useLoad<{ items: { id: string; title: string }[] }>(
      "documents?kind=CV",
    ),
    letters = useLoad<{ items: { id: string; title: string }[] }>(
      "documents?kind=LETTER",
    );
  const [draft, setDraft] = useState<Pref | null>(null),
    [message, setMessage] = useState("");
  const value = draft ?? p.data;
  const alerts =
    useLoad<{ id: string; jobId: string; read: boolean; createdAt: string }[]>(
      "job-alerts",
    );
  if (!value) return null;
  return (
    <details className="panel">
      <summary>Job preferences, default documents & alerts</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("job-preferences", "PUT", value);
            setMessage(
              "Preferences saved. Alerts appear here after the scheduled digest.",
            );
            p.reload();
          } catch (e) {
            setMessage((e as Error).message);
          }
        }}
      >
        <div className="form-grid">
          {(["defaultCvId", "defaultLetterId"] as const).map((k, i) => (
            <Field key={k} label={i ? "Default cover letter" : "Default CV"}>
              <select
                value={value[k] ?? ""}
                onChange={(e) =>
                  setDraft({ ...value, [k]: e.target.value || null })
                }
              >
                <option value="">None</option>
                {(i ? letters : cvs).data?.items.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          <Field label="Preferred location">
            <input
              value={value.location}
              onChange={(e) => setDraft({ ...value, location: e.target.value })}
            />
          </Field>
          <Field label="Preferred arrangement">
            <select
              value={value.arrangement}
              onChange={(e) =>
                setDraft({ ...value, arrangement: e.target.value })
              }
            >
              {["", "Remote", "Hybrid", "On-site"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Preferred categories (comma separated)">
            <input
              value={value.categories.join(", ")}
              onChange={(e) =>
                setDraft({
                  ...value,
                  categories: e.target.value
                    .split(",")
                    .map((v) => v.trim())
                    .filter(Boolean),
                })
              }
            />
          </Field>
          <Field label="Private in-app digest">
            <select
              value={value.alertFrequency}
              onChange={(e) =>
                setDraft({ ...value, alertFrequency: e.target.value })
              }
            >
              {["off", "daily", "weekly"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        <p>
          Saved searches (up to 20). Without searches, alerts use profile
          matches of at least 40%.
        </p>
        {value.searches.map((s, i) => (
          <div className="row" key={i}>
            <input
              aria-label="Saved keyword"
              placeholder="Keyword"
              value={s.q}
              onChange={(e) =>
                setDraft({
                  ...value,
                  searches: value.searches.map((v, n) =>
                    n === i ? { ...v, q: e.target.value } : v,
                  ),
                })
              }
            />
            <input
              aria-label="Saved location"
              placeholder="Location"
              value={s.location}
              onChange={(e) =>
                setDraft({
                  ...value,
                  searches: value.searches.map((v, n) =>
                    n === i ? { ...v, location: e.target.value } : v,
                  ),
                })
              }
            />
            <select
              aria-label="Saved scope"
              value={s.scope}
              onChange={(e) =>
                setDraft({
                  ...value,
                  searches: value.searches.map((v, n) =>
                    n === i ? { ...v, scope: e.target.value } : v,
                  ),
                })
              }
            >
              {["", "worldwide", "indonesia", "remote-indonesia", "asia"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...value,
                  searches: value.searches.filter((_, n) => n !== i),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <div className="row">
          <button
            type="button"
            disabled={value.searches.length >= 20}
            onClick={() =>
              setDraft({
                ...value,
                searches: [
                  ...value.searches,
                  { q: "", location: "", scope: "" },
                ],
              })
            }
          >
            Add saved search
          </button>
          <button>Save preferences</button>
        </div>
      </form>
      <Notice text={message} />
      <p>{alerts.data?.filter((a) => !a.read).length ?? 0} unread alerts</p>
      {alerts.data?.slice(0, 30).map((a) => (
        <p key={a.id}>
          <a href={`/jobs/${a.jobId}`}>View matching job</a> ·{" "}
          {new Date(a.createdAt).toLocaleDateString()}
        </p>
      ))}
      <button
        onClick={async () => {
          await api("job-alerts", "PATCH");
          alerts.reload();
        }}
      >
        Mark alerts read
      </button>
    </details>
  );
}
