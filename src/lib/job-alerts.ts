import { db } from "./db";
import { profileSchema } from "./model";
import { matchJob } from "./job-tools";
// Digests are private in-app notifications. No profile or document is sent to providers.
export async function generateJobAlerts() {
  const preferences = await db.jobPreference.findMany({
    where: { alertFrequency: { in: ["daily", "weekly"] } },
  });
  for (const pref of preferences) {
    const now = new Date(),
      interval = pref.alertFrequency === "weekly" ? 7 * 86400000 : 86400000;
    if (pref.lastDigestAt && +now - +pref.lastDigestAt < interval) continue;
    await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${pref.userId}))::text`;
        const fresh = await tx.jobPreference.findUnique({
          where: { userId: pref.userId },
        });
        if (
          !fresh ||
          fresh.alertFrequency === "off" ||
          (fresh.lastDigestAt && +now - +fresh.lastDigestAt < interval)
        )
          return;
        const profile = profileSchema.parse(
          (await tx.profile.findUnique({ where: { userId: pref.userId } }))
            ?.data ?? {},
        );
        const jobs = await tx.job.findMany({
          where: {
            active: true,
            syncedAt: { gte: new Date(+now - interval) },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: { postedAt: { sort: "desc", nulls: "last" } },
          take: 1000,
        });
        const searches = Array.isArray(fresh.searches)
          ? (fresh.searches as { q: string; location: string; scope: string }[])
          : [];
        for (const job of jobs) {
          const searchMatch = searches.some(
            (s) =>
              (!s.q ||
                `${job.title} ${job.company} ${job.description}`
                  .toLowerCase()
                  .includes(s.q.toLowerCase())) &&
              (!s.location ||
                job.location
                  .toLowerCase()
                  .includes(s.location.toLowerCase())) &&
              (!s.scope ||
                (s.scope === "indonesia" && job.country === "Indonesia") ||
                (s.scope === "worldwide" && job.remoteScope === "Worldwide") ||
                (s.scope === "remote-indonesia" &&
                  job.arrangement === "Remote" &&
                  ["Worldwide", "Indonesia"].includes(job.remoteScope)) ||
                (s.scope === "asia" &&
                  job.arrangement === "Remote" &&
                  ["Worldwide", "Asia"].includes(job.remoteScope))),
          );
          if (
            searchMatch ||
            (!searches.length && matchJob(profile, job, fresh).score >= 40)
          )
            await tx.jobAlert.upsert({
              where: { userId_jobId: { userId: pref.userId, jobId: job.id } },
              create: { userId: pref.userId, jobId: job.id },
              update: {},
            });
        }
        await tx.jobPreference.update({
          where: { userId: pref.userId },
          data: { lastDigestAt: now },
        });
      },
      { timeout: 60000 },
    );
  }
}
