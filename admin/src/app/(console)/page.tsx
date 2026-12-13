import { Suspense } from "react";
import { loadPortal } from "@/lib/portal";
import { AreaTrend, Columns, Donut, Notice, Panel, PrivacyNote, Ranked, Stat } from "@/components/charts";
import { PageHeading } from "@/components/shell";

export const instant = false;

export default function OverviewPage() {
  return (
    <Suspense fallback={<p className="px-8 py-10 text-sm text-muted">Loading the overview…</p>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const stats = await loadPortal();
  const cloud = stats.cloud;
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeading
        title="Overview"
        lede="Account activity from Firebase, and health totals from anonymous samples. Names stay on Accounts. These charts never include them."
      />
      {cloud.error && (
        <Notice tone="bad">
          The health database did not answer, so the charts below are empty. Accounts still come from Firebase. {cloud.error}
        </Notice>
      )}
      {!cloud.configured && (
        <Notice tone="warn">
          MONGODB_URI is not set on this admin, so only Firebase accounts are shown. Add the same database address the API uses.
        </Notice>
      )}
      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Accounts" value={stats.accounts.total} hint={`${stats.accounts.active} active · ${stats.accounts.disabled} deactivated`} />
        <Stat label="New this week" value={stats.accounts.newThisWeek} hint={`${stats.accounts.guests} guest accounts`} />
        <Stat label="Encrypted backups" value={cloud.backups} hint={cloud.backupBytes ? `${formatKb(cloud.backupBytes)} stored, not opened` : "Counted, never opened"} />
        <Stat label="Anonymous samples" value={cloud.research} hint={`${cloud.improveOn} opted in to share`} />
      </section>
      <div className="grid gap-4">
        <Panel title="New accounts" note="Each point is a week, oldest on the left.">
          <AreaTrend rows={stats.accounts.signups} empty="No accounts have a join date yet." />
        </Panel>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="How they sign in">
            <Donut rows={stats.accounts.providers} empty="No accounts yet." />
          </Panel>
          <Panel title="Age bands" note="Five-year bands. Exact ages are not stored.">
            <Columns rows={stats.ages} empty="No age bands in the anonymous samples." />
          </Panel>
          <Panel title="What they came for" note="Chosen at onboarding, from anonymous samples only.">
            <Ranked rows={stats.interests} empty="No one has shared an anonymous sample yet." />
          </Panel>
          <Panel title="PCOS risk" note={`${stats.pcos.checked} samples include a PCOS result.`}>
            <Donut rows={stats.pcos.levels} empty="No PCOS results in the anonymous samples." />
          </Panel>
        </div>
        <Panel title="Breast scans" note={`${stats.breast.scanChecked} samples include a scan result. Images are not stored.`}>
          <Donut rows={stats.breast.scans} empty="No scan results in the anonymous samples." />
        </Panel>
      </div>
      <div className="mt-4">
        <PrivacyNote />
      </div>
    </main>
  );
}

function formatKb(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
