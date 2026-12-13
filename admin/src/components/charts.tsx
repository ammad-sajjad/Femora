"use client";

import { useId, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Bar as Row } from "@/lib/cohort";

const PALETTE = ["#9e1b46", "#e06a86", "#c9842a", "#2f7d57", "#3d6b99", "#6c4c9a", "#d45d3a", "#5c6b7a"];

const NAMED: Record<string, string> = {
  Low: "#2f7d57",
  Medium: "#c9842a",
  High: "#c23b56",
  Normal: "#2f7d57",
  Benign: "#3d6b99",
  Malignant: "#c23b56",
  Google: "#1a56c4",
  "Email & password": "#9e1b46",
  "Email code": "#6c2d7e",
  Guest: "#7a7886",
  Phone: "#c9842a",
  Today: "#9e1b46",
  "This week": "#e06a86",
  "This month": "#c9842a",
  Earlier: "#5c6b7a",
  Never: "#b7b3c2",
  "Doctor confirmed": "#2f7d57",
  "Doctor said no": "#3d6b99",
  "Not checked": "#c9842a",
  "Not answered": "#8d8998",
  Great: "#2f7d57",
  Good: "#3d8f78",
  Okay: "#c9842a",
  LowMood: "#c23b56",
};

function colorAt(label: string, index: number, semantic = true) {
  if (semantic && NAMED[label]) return NAMED[label];
  return PALETTE[index % PALETTE.length];
}

function shown(rows: Row[]) {
  return rows.filter((r) => r.value > 0);
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  const text = typeof value === "number" ? value.toLocaleString() : value;
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-card">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">{label}</p>
      <p className="mt-2 text-[28px] leading-none font-semibold tracking-tight tabular-nums">{text}</p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 shadow-card ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          {note && <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function AreaTrend({ rows, empty }: { rows: Row[]; empty: string }) {
  const data = rows.some((row) => row.value > 0) ? rows : [];
  const gid = useId().replace(/:/g, "");
  if (!data.length) return <EmptyChart text={empty} />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9e1b46" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#9e1b46" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ stroke: "#9e1b46", strokeOpacity: 0.25 }} />
          <Area type="monotone" dataKey="value" stroke="#9e1b46" strokeWidth={2.25} fill={`url(#${gid})`} dot={false} activeDot={{ r: 4, fill: "#9e1b46" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Columns({ rows, empty, semantic = true }: { rows: Row[]; empty: string; semantic?: boolean }) {
  const data = shown(rows);
  if (!data.length) return <EmptyChart text={empty} />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: "rgba(158,27,70,0.06)" }} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
            {data.map((r, i) => (
              <Cell key={r.label} fill={colorAt(r.label, i, semantic)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Ranked({ rows, empty }: { rows: Row[]; empty: string }) {
  const data = shown(rows);
  if (!data.length) return <EmptyChart text={empty} />;
  const height = Math.max(180, data.length * 34);
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 4, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={132}
            tick={{ fontSize: 12, fill: "var(--text)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<Tip />} cursor={{ fill: "rgba(158,27,70,0.05)" }} />
          <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={12} fill="#9e1b46" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ rows, empty, semantic = true }: { rows: Row[]; empty: string; semantic?: boolean }) {
  const data = shown(rows);
  const total = data.reduce((sum, row) => sum + row.value, 0);
  if (!data.length) return <EmptyChart text={empty} />;
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[168px_1fr]">
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="64%" outerRadius="90%" paddingAngle={2} stroke="none">
              {data.map((r, i) => (
                <Cell key={r.label} fill={colorAt(r.label, i, semantic)} />
              ))}
            </Pie>
            <Tooltip content={<Tip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="text-xl font-semibold tabular-nums">{total.toLocaleString()}</p>
            <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">Total</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2.5">
        {data.map((r, i) => (
          <li key={r.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorAt(r.label, i, semantic) }} />
              <span className="truncate">{r.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-muted">
              {r.value.toLocaleString()}
              <span className="text-faint"> · {Math.round((r.value / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PrivacyNote() {
  return (
    <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted">
      Charts use anonymous samples from people who turned on Help improve Femora. A sample has no name, no notes, no
      photos and no exact dates. Encrypted backups are counted and never opened.
    </p>
  );
}

export function Notice({ tone, children }: { tone: "bad" | "warn"; children: ReactNode }) {
  const cls = tone === "bad" ? "border-bad/30 bg-bad-soft text-bad" : "border-warn/30 bg-warn-soft text-warn";
  return <p className={`mb-6 rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</p>;
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="grid h-44 place-items-center rounded-xl border border-dashed border-line bg-surface-2 px-6 text-center text-sm text-muted">
      {text}
    </div>
  );
}

function Tip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value?: number; name?: string }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0];
  const name = label || row?.name;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{name}</p>
      <p className="mt-0.5 tabular-nums text-muted">{Number(row?.value ?? 0).toLocaleString()}</p>
    </div>
  );
}
