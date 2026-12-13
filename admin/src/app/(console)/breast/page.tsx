import { Suspense } from "react";
import { loadPortal } from "@/lib/portal";
import { Columns, Donut, Panel, PrivacyNote, Stat } from "@/components/charts";
import { PageHeading } from "@/components/shell";

export const instant = false;

export default function BreastPage() {
  return (
    <Suspense fallback={<p className="px-8 py-10 text-sm text-muted">Loading breast health…</p>}>
      <Breast />
    </Suspense>
  );
}

async function Breast() {
  const stats = await loadPortal();
  const b = stats.breast;
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeading
        title="Breast health"
        lede="Questionnaire risk bands and ultrasound scan results from anonymous samples. Images themselves are not stored."
      />
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Risk questionnaires" value={b.riskChecked} />
        <Stat label="Scans" value={b.scanChecked} />
        <Stat label="Anonymous samples" value={stats.cloud.research} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Scan result" note="Normal, benign or malignant, as the model labelled the image.">
          <Donut rows={b.scans} empty="No scan results have been shared." />
        </Panel>
        <Panel title="Questionnaire risk band">
          <Donut rows={b.riskLevels} empty="No breast-risk questionnaires have been shared." />
        </Panel>
        <Panel title="Age group on the questionnaire" className="lg:col-span-2">
          <Columns rows={b.ageGroups} semantic={false} empty="No age groups in the samples." />
        </Panel>
      </div>
      <div className="mt-4">
        <PrivacyNote />
      </div>
    </main>
  );
}
