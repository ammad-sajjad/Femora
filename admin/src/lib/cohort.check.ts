import assert from "node:assert/strict";
import { buildPortal, type ResearchSample } from "./cohort";

const sample: ResearchSample = {
  ageBand: "25-29",
  bmi: 25,
  interests: ["pcos", "breast health"],
  cycleLengths: [33, 36],
  periodLengths: [5, 5],
  daysLogged: 2,
  symptomCounts: { acne: 2, cramps: 1 },
  moodCounts: { calm: 1 },
  flowCounts: { medium: 1 },
  pcos: { percent: 68, level: "high", factors: ["Irregular cycle"], doctorConfirmed: "notChecked", answers: { irregular_cycle: true, fast_food: false } },
  breastRisk: { level: "medium", ageGroup: "40-49" },
  scan: { prediction: "benign", confidence: 0.8 },
  restingHeartRates: [64],
};

const stats = buildPortal(
  [
    { provider: "guest", disabled: false, createdAt: "2026-12-10T00:00:00.000Z", lastSignIn: "2026-12-13T08:00:00.000Z", lastActive: null },
    { provider: "google", disabled: true, createdAt: "2026-11-01T00:00:00.000Z", lastSignIn: null, lastActive: null },
  ],
  [sample],
  { configured: true, error: null, backups: 3, backupBytes: 2048, research: 1, improveOn: 1, backupOn: 2, audit: [] },
  Date.parse("2026-12-13T12:00:00.000Z"),
);

assert.equal(stats.accounts.total, 2);
assert.equal(stats.accounts.active, 1);
assert.equal(stats.accounts.disabled, 1);
assert.equal(stats.accounts.guests, 1);
assert.equal(stats.cycles.withCycles, 1);
assert.equal(stats.cycles.medianCycle, 35);
assert.equal(stats.cycles.lengths.find((b) => b.label === "31–35")?.value, 1);
assert.equal(stats.cycles.lengths.find((b) => b.label === "Over 35 days")?.value, 1);
assert.equal(stats.pcos.checked, 1);
assert.equal(stats.pcos.levels.find((b) => b.label === "High")?.value, 1);
assert.equal(stats.pcos.confirmed[0]?.label, "Not checked");
assert.equal(stats.breast.scanChecked, 1);
assert.equal(stats.breast.scans[0]?.label, "Benign");
assert.equal(stats.heart.readings, 1);
assert.equal(stats.cloud.backups, 3);
console.log("cohort checks passed");
