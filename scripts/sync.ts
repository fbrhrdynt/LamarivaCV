import "dotenv/config";
import { db } from "../src/lib/db";
import { syncProvider } from "../src/providers/jobs";
import { generateJobAlerts } from "../src/lib/job-alerts";
async function main() {
  if (process.env.JOB_SYNC_ENABLED !== "true") return;
  const providers = await db.jobProvider.findMany({ where: { active: true } });
  for (const p of providers)
    if (
      (!p.nextAttemptAt || p.nextAttemptAt <= new Date()) &&
      (!p.lastSyncAt ||
        Date.now() - p.lastSyncAt.getTime() >= p.intervalHours * 3600000)
    ) {
      try {
        await syncProvider(p.id);
      } catch {
        console.error(`Sync failed: ${p.id}. See admin events.`);
      }
    }
  await db.job.updateMany({
    where: { expiresAt: { lt: new Date() } },
    data: { active: false },
  });
  await db.job.updateMany({
    where: {
      providerId: { not: null },
      syncedAt: { lt: new Date(Date.now() - 30 * 86400000) },
    },
    data: { active: false },
  });
  await generateJobAlerts();
  await db.recoveryToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
main().finally(() => db.$disconnect());
