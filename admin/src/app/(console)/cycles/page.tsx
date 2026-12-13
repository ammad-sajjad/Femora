import { Suspense } from "react";
import { loadPortal } from "@/lib/portal";
import { Columns, Donut, Panel, PrivacyNote, Ranked, Stat } from "@/components/charts";
import { PageHeading } from "@/components/shell";

export const instant = false;

export default function CyclesPage() {
  return (
    <Suspense fallback={<p className="px-8 py-10 text-sm text-muted">Loading cycles…</p>}>
      <Cycles />
    </Suspense>
  );
}

async function Cycles() {
  const stats = await loadPortal();
  const c = stats.cycles;
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeading
        title="Cycles"
        lede="Cycle length, bleeding length, symptoms, mood and flow, counted across anonymous samples."
      />
      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Samples" value={c.women} />
        <Stat label="With a measured cycle" value={c.withCycles} />
        <Stat label="Median cycle" value={c.medianCycle == null ? "—" : `${c.medianCycle} days`} />
        <Stat label="Days logged" value={c.loggedDays} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Cycle length" note="Under 21 and over 35 days sit outside the usual range.">
          <Columns rows={c.lengths} empty="No cycle lengths have been shared." />
        </Panel>
        <Panel title="Bleeding length">
          <Columns rows={c.periods} empty="No period lengths have been shared." />
        </Panel>
        <Panel title="Symptoms">
          <Ranked rows={c.symptoms} empty="No symptoms have been logged in the samples." />
        </Panel>
        <Panel title="Mood">
          <Donut rows={c.moods} semantic={false} empty="No moods have been logged in the samples." />
        </Panel>
        <Panel title="Flow">
          <Columns rows={c.flows} semantic={false} empty="No flow has been logged in the samples." />
        </Panel>
        <Panel title="Resting heart rate" note={`${stats.heart.readings.toLocaleString()} readings from ${stats.heart.women.toLocaleString()} samples.`}>
          <Columns rows={stats.heart.bands} semantic={false} empty="No resting heart-rate readings in the samples." />
        </Panel>
      </div>
      <div className="mt-4">
        <PrivacyNote />
      </div>
    </main>
  );
}
