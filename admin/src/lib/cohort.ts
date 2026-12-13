/** Anonymous research samples, shaped like backend/user_data.py anonymise(). No names or dates. */
export type ResearchSample = {
  ageBand?: string | null;
  bmi?: number | null;
  interests?: string[];
  cycleLengths?: number[];
  periodLengths?: number[];
  daysLogged?: number;
  symptomCounts?: Record<string, number>;
  moodCounts?: Record<string, number>;
  flowCounts?: Record<string, number>;
  pcos?: {
    percent?: number;
    level?: string;
    factors?: string[];
    doctorConfirmed?: string | null;
    answers?: Record<string, boolean | number>;
  } | null;
  breastRisk?: { probability?: number; relativeRisk?: number; level?: string; ageGroup?: string } | null;
  scan?: { prediction?: string; confidence?: number } | null;
  restingHeartRates?: number[];
};

export type AccountLite = {
  provider: string;
  disabled: boolean;
  createdAt: string | null;
  lastSignIn: string | null;
  lastActive: string | null;
};

export type CloudTotals = {
  configured: boolean;
  error: string | null;
  backups: number;
  backupBytes: number;
  research: number;
  improveOn: number;
  backupOn: number;
  audit: { label: string; value: number }[];
};

export type Bar = { label: string; value: number };

export type PortalStats = {
  generatedAt: string;
  accounts: {
    total: number;
    active: number;
    disabled: number;
    guests: number;
    newThisWeek: number;
    providers: Bar[];
    signups: Bar[];
    recency: Bar[];
  };
  cloud: CloudTotals;
  cycles: {
    women: number;
    withCycles: number;
    loggedDays: number;
    medianCycle: number | null;
    lengths: Bar[];
    periods: Bar[];
    symptoms: Bar[];
    moods: Bar[];
    flows: Bar[];
  };
  pcos: {
    checked: number;
    levels: Bar[];
    confirmed: Bar[];
    factors: Bar[];
    symptoms: Bar[];
  };
  breast: {
    riskChecked: number;
    scanChecked: number;
    riskLevels: Bar[];
    scans: Bar[];
    ageGroups: Bar[];
  };
  heart: { readings: number; women: number; bands: Bar[] };
  interests: Bar[];
  ages: Bar[];
};

const WEEK = 7 * 24 * 60 * 60 * 1000;
const PROVIDER_ORDER = ["Google", "Email & password", "Email code", "Phone", "Guest"];
const LEVELS = ["low", "medium", "high"];
const SCANS = ["normal", "benign", "malignant"];
const CONFIRMED = [
  ["yes", "Doctor confirmed"],
  ["no", "Doctor said no"],
  ["notChecked", "Not checked"],
] as const;

const PROVIDER_LABEL: Record<string, string> = {
  google: "Google",
  password: "Email & password",
  "email-code": "Email code",
  phone: "Phone",
  guest: "Guest",
};

function tally(pairs: Iterable<[string, number]>, order?: string[]): Bar[] {
  const map = new Map<string, number>();
  for (const [label, n] of pairs) map.set(label, (map.get(label) ?? 0) + n);
  const keys = order ? [...order, ...[...map.keys()].filter((k) => !order.includes(k))] : [...map.keys()];
  return keys.filter((k) => (map.get(k) ?? 0) > 0).map((label) => ({ label, value: map.get(label) ?? 0 }));
}

function title(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function median(nums: number[]) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

function weekStart(time: number) {
  const d = new Date(time);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

function weekLabel(time: number) {
  return new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function cycleBucket(days: number) {
  if (days < 21) return "Under 21 days";
  if (days <= 25) return "21–25";
  if (days <= 30) return "26–30";
  if (days <= 35) return "31–35";
  return "Over 35 days";
}

function periodBucket(days: number) {
  if (days <= 2) return "1–2 days";
  if (days <= 5) return "3–5 days";
  if (days <= 7) return "6–7 days";
  return "8 or more";
}

function heartBand(bpm: number) {
  if (bpm < 60) return "Under 60";
  if (bpm < 70) return "60–69";
  if (bpm < 80) return "70–79";
  if (bpm < 90) return "80–89";
  return "90 or more";
}

export function buildPortal(accounts: AccountLite[], samples: ResearchSample[], cloud: CloudTotals, now = Date.now()): PortalStats {
  const providers = tally(
    accounts.map((a) => [PROVIDER_LABEL[a.provider] ?? title(a.provider), 1] as [string, number]),
    PROVIDER_ORDER,
  );

  const start = weekStart(now);
  const weeks: Bar[] = [];
  for (let i = 7; i >= 0; i--) weeks.push({ label: weekLabel(start - i * WEEK), value: 0 });
  for (const a of accounts) {
    const created = a.createdAt;
    if (!created) continue;
    const row = weeks.find((w) => w.label === weekLabel(weekStart(new Date(created).getTime())));
    if (row) row.value += 1;
  }

  const seen = { day: 0, week: 0, month: 0, older: 0, never: 0 };
  for (const a of accounts) {
    const iso = a.lastActive ?? a.lastSignIn;
    if (!iso) {
      seen.never += 1;
      continue;
    }
    const age = now - new Date(iso).getTime();
    if (age < 24 * 60 * 60 * 1000) seen.day += 1;
    else if (age < WEEK) seen.week += 1;
    else if (age < 30 * 24 * 60 * 60 * 1000) seen.month += 1;
    else seen.older += 1;
  }

  const lengths: number[] = [];
  const lengthBars = new Map<string, number>();
  const periodBars = new Map<string, number>();
  const symptoms = new Map<string, number>();
  const moods = new Map<string, number>();
  const flows = new Map<string, number>();
  const interests = new Map<string, number>();
  const ages = new Map<string, number>();
  const pcosLevels = new Map<string, number>();
  const confirmed = new Map<string, number>();
  const factors = new Map<string, number>();
  const pcosAnswers = new Map<string, number>();
  const riskLevels = new Map<string, number>();
  const scans = new Map<string, number>();
  const ageGroups = new Map<string, number>();
  const hearts: number[] = [];
  const heartBands = new Map<string, number>();
  let withCycles = 0;
  let loggedDays = 0;
  let heartWomen = 0;
  let pcosChecked = 0;
  let riskChecked = 0;
  let scanChecked = 0;

  for (const s of samples) {
    if (s.ageBand) ages.set(s.ageBand, (ages.get(s.ageBand) ?? 0) + 1);
    for (const interest of s.interests ?? []) interests.set(title(interest), (interests.get(title(interest)) ?? 0) + 1);
    const cycles = (s.cycleLengths ?? []).filter((n) => typeof n === "number");
    if (cycles.length) withCycles += 1;
    for (const n of cycles) {
      lengths.push(n);
      const b = cycleBucket(n);
      lengthBars.set(b, (lengthBars.get(b) ?? 0) + 1);
    }
    for (const n of s.periodLengths ?? []) {
      if (typeof n !== "number") continue;
      const b = periodBucket(n);
      periodBars.set(b, (periodBars.get(b) ?? 0) + 1);
    }
    loggedDays += s.daysLogged ?? 0;
    for (const [k, n] of Object.entries(s.symptomCounts ?? {})) symptoms.set(title(k), (symptoms.get(title(k)) ?? 0) + n);
    for (const [k, n] of Object.entries(s.moodCounts ?? {})) moods.set(title(k), (moods.get(title(k)) ?? 0) + n);
    for (const [k, n] of Object.entries(s.flowCounts ?? {})) flows.set(title(k), (flows.get(title(k)) ?? 0) + n);
    if (s.pcos) {
      pcosChecked += 1;
      if (s.pcos.level) pcosLevels.set(title(s.pcos.level), (pcosLevels.get(title(s.pcos.level)) ?? 0) + 1);
      const conf = CONFIRMED.find((c) => c[0] === s.pcos?.doctorConfirmed);
      const confLabel = conf ? conf[1] : "Not answered";
      confirmed.set(confLabel, (confirmed.get(confLabel) ?? 0) + 1);
      for (const f of s.pcos.factors ?? []) factors.set(f, (factors.get(f) ?? 0) + 1);
      for (const [k, v] of Object.entries(s.pcos.answers ?? {})) {
        if (v === true) pcosAnswers.set(title(k), (pcosAnswers.get(title(k)) ?? 0) + 1);
      }
    }
    if (s.breastRisk) {
      riskChecked += 1;
      if (s.breastRisk.level) riskLevels.set(title(s.breastRisk.level), (riskLevels.get(title(s.breastRisk.level)) ?? 0) + 1);
      if (s.breastRisk.ageGroup) ageGroups.set(s.breastRisk.ageGroup, (ageGroups.get(s.breastRisk.ageGroup) ?? 0) + 1);
    }
    if (s.scan?.prediction) {
      scanChecked += 1;
      scans.set(title(s.scan.prediction), (scans.get(title(s.scan.prediction)) ?? 0) + 1);
    }
    const rates = (s.restingHeartRates ?? []).filter((n) => typeof n === "number");
    if (rates.length) heartWomen += 1;
    for (const n of rates) {
      hearts.push(n);
      const b = heartBand(n);
      heartBands.set(b, (heartBands.get(b) ?? 0) + 1);
    }
  }

  const cycleOrder = ["Under 21 days", "21–25", "26–30", "31–35", "Over 35 days"];
  const periodOrder = ["1–2 days", "3–5 days", "6–7 days", "8 or more"];
  const heartOrder = ["Under 60", "60–69", "70–79", "80–89", "90 or more"];
  const levelOrder = LEVELS.map(title);
  const scanOrder = SCANS.map(title);

  return {
    generatedAt: new Date(now).toISOString(),
    accounts: {
      total: accounts.length,
      active: accounts.filter((a) => !a.disabled).length,
      disabled: accounts.filter((a) => a.disabled).length,
      guests: accounts.filter((a) => a.provider === "guest").length,
      newThisWeek: accounts.filter((a) => a.createdAt && now - new Date(a.createdAt).getTime() < WEEK).length,
      providers,
      signups: weeks,
      recency: [
        { label: "Today", value: seen.day },
        { label: "This week", value: seen.week },
        { label: "This month", value: seen.month },
        { label: "Earlier", value: seen.older },
        { label: "Never signed in", value: seen.never },
      ].filter((r) => r.value > 0),
    },
    cloud,
    cycles: {
      women: samples.length,
      withCycles,
      loggedDays,
      medianCycle: median(lengths),
      lengths: tally([...lengthBars].map(([label, value]) => [label, value] as [string, number]), cycleOrder),
      periods: tally([...periodBars].map(([label, value]) => [label, value] as [string, number]), periodOrder),
      symptoms: tally([...symptoms].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => b.value - a.value).slice(0, 8),
      moods: tally([...moods].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => b.value - a.value),
      flows: tally([...flows].map(([label, value]) => [label, value] as [string, number])),
    },
    pcos: {
      checked: pcosChecked,
      levels: tally([...pcosLevels].map(([label, value]) => [label, value] as [string, number]), levelOrder),
      confirmed: tally([...confirmed].map(([label, value]) => [label, value] as [string, number])),
      factors: tally([...factors].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => b.value - a.value).slice(0, 8),
      symptoms: tally([...pcosAnswers].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => b.value - a.value),
    },
    breast: {
      riskChecked,
      scanChecked,
      riskLevels: tally([...riskLevels].map(([label, value]) => [label, value] as [string, number]), levelOrder),
      scans: tally([...scans].map(([label, value]) => [label, value] as [string, number]), scanOrder),
      ageGroups: tally([...ageGroups].map(([label, value]) => [label, value] as [string, number])),
    },
    heart: {
      readings: hearts.length,
      women: heartWomen,
      bands: tally([...heartBands].map(([label, value]) => [label, value] as [string, number]), heartOrder),
    },
    interests: tally([...interests].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => b.value - a.value),
    ages: tally([...ages].map(([label, value]) => [label, value] as [string, number])).sort((a, b) => a.label.localeCompare(b.label)),
  };
}
