import { Suspense } from "react";
import { loadPortal } from "@/lib/portal";
import { Donut, Panel, PrivacyNote, Ranked, Stat } from "@/components/charts";
import { PageHeading } from "@/components/shell";

export const instant = false;

export default function PcosPage() {
  return (
    <Suspense fallback={<p className="px-8 py-10 text-sm text-muted">Loading PCOS…</p>}>
      <Pcos />
    </Suspense>
  );
}

async function Pcos() {
  const stats = await loadPortal();
  const p = stats.pcos;
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeading
        title="PCOS"
        lede="Risk bands, symptoms marked yes, and whether a doctor had confirmed PCOS. These are screening estimates, not diagnoses."
      />
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Checks in the samples" value={p.checked} />
        <Stat label="Anonymous samples" value={stats.cloud.research} />
        <Stat label="Opted in to share" value={stats.cloud.improveOn} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Risk band">
          <Donut rows={p.levels} empty="No PCOS results have been shared." />
        </Panel>
        <Panel title="Has a doctor confirmed PCOS?">
          <Donut rows={p.confirmed} empty="No confirmation answers yet." />
        </Panel>
        <Panel title="Symptoms marked yes">
          <Ranked rows={p.symptoms} empty="No symptom answers in the samples." />
        </Panel>
        <Panel title="Factors the model named" note="The reasons shown on that result, with the name removed.">
          <Ranked rows={p.factors} empty="No factor tags in the samples." />
        </Panel>
      </div>
      <div className="mt-4">
        <PrivacyNote />
      </div>
    </main>
  );
}
