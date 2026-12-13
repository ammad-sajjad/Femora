import { Suspense } from "react";
import { loadPortal } from "@/lib/portal";
import { AreaTrend, Donut, Panel, Ranked, Stat } from "@/components/charts";
import { PageHeading } from "@/components/shell";

export const instant = false;

export default function ActivityPage() {
  return (
    <Suspense fallback={<p className="px-8 py-10 text-sm text-muted">Loading activity…</p>}>
      <Activity />
    </Suspense>
  );
}

async function Activity() {
  const stats = await loadPortal();
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeading
        title="Activity"
        lede="When accounts were created and when they last opened the app. This comes from Firebase sign-in, not from health logs."
      />
      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Active accounts" value={stats.accounts.active} />
        <Stat label="Deactivated" value={stats.accounts.disabled} />
        <Stat label="Guests" value={stats.accounts.guests} />
        <Stat label="Cloud backup on" value={stats.cloud.backupOn} hint="Chose to keep an encrypted copy" />
      </section>
      <div className="grid gap-4">
        <Panel title="New accounts by week">
          <AreaTrend rows={stats.accounts.signups} empty="No join dates yet." />
        </Panel>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Last opened the app">
            <Donut rows={stats.accounts.recency} empty="No sign-in times yet." />
          </Panel>
          <Panel title="Sign-in method">
            <Donut rows={stats.accounts.providers} empty="No accounts yet." />
          </Panel>
        </div>
        <Panel title="Cloud choices" note="Counts of settings. Audit rows do not name the person.">
          <Ranked
            rows={[
              { label: "Backup on", value: stats.cloud.backupOn },
              { label: "Help improve Femora", value: stats.cloud.improveOn },
              ...stats.cloud.audit,
            ]}
            empty="The database has no cloud settings yet."
          />
        </Panel>
      </div>
    </main>
  );
}
