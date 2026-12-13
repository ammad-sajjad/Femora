"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions";
import { Logo } from "./logo";

const GROUPS = [
  {
    label: "Monitor",
    links: [
      ["/", "Overview", "grid"],
      ["/users", "Accounts", "people"],
      ["/activity", "Activity", "pulse"],
    ],
  },
  {
    label: "Health",
    links: [
      ["/cycles", "Cycles", "cycle"],
      ["/pcos", "PCOS", "pcos"],
      ["/breast", "Breast health", "breast"],
    ],
  },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="border-b border-white/10 bg-[#141218] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center gap-3 px-5 py-5">
          <Logo />
          <div className="leading-tight">
            <p className="text-[15px] font-semibold tracking-tight">Femora</p>
            <p className="text-[11px] tracking-wide text-white/50">Admin console</p>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-6 lg:overflow-visible lg:px-3 lg:pb-4">
          {GROUPS.map((group) => (
            <div key={group.label} className="flex shrink-0 items-center gap-1 lg:block">
              <p className="hidden px-3 pb-2 text-[10px] font-semibold tracking-[0.16em] text-white/35 uppercase lg:block">
                {group.label}
              </p>
              <div className="flex gap-1 lg:flex-col">
                {group.links.map(([href, label, icon]) => {
                  const on = path === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                        on ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <NavIcon name={icon} />
                      {label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="hidden border-t border-white/10 px-3 py-4 lg:block">
          <form action={logout}>
            <button className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-white/60 transition hover:bg-white/5 hover:text-white">
              <NavIcon name="out" />
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex h-12 items-center justify-end border-b border-line bg-surface/80 px-4 backdrop-blur-md lg:hidden">
          <form action={logout}>
            <button className="h-8 rounded-lg px-3 text-sm font-medium text-muted">Sign out</button>
          </form>
        </header>
        {children}
      </div>
    </div>
  );
}

export function PageHeading({ title, lede }: { title: string; lede: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{lede}</p>
    </div>
  );
}

function NavIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "grid") {
    return (
      <svg {...common} aria-hidden>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === "people") {
    return (
      <svg {...common} aria-hidden>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <circle cx="17" cy="9" r="2.2" />
        <path d="M16.2 14.2a4.2 4.2 0 0 1 4.3 4.8" />
      </svg>
    );
  }
  if (name === "pulse") {
    return (
      <svg {...common} aria-hidden>
        <path d="M3 12h4l2.5-6 4 12L16 12h5" />
      </svg>
    );
  }
  if (name === "cycle") {
    return (
      <svg {...common} aria-hidden>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 2" />
      </svg>
    );
  }
  if (name === "pcos") {
    return (
      <svg {...common} aria-hidden>
        <path d="M12 4v16" />
        <path d="M7 8h10" />
        <path d="M8 16h8" />
        <circle cx="12" cy="8" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "breast") {
    return (
      <svg {...common} aria-hidden>
        <path d="M12 20.5s-7-4.4-7-9.4A3.8 3.8 0 0 1 12 8.2a3.8 3.8 0 0 1 7 2.9c0 5-7 9.4-7 9.4Z" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden>
      <path d="M9 6H5v12h4" />
      <path d="M10 12h9" />
      <path d="M15 8l4 4-4 4" />
    </svg>
  );
}
