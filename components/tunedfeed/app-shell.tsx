import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type AppShellProps = {
  active: "train" | "for-you";
  children: ReactNode;
};

const navItems: Array<{ href: string; key: AppShellProps["active"]; label: string; eyebrow: string }> = [
  { href: "/train", key: "train", label: "Train", eyebrow: "teach" },
  { href: "/for-you", key: "for-you", label: "For You", eyebrow: "predict" },
];

const featureSteps = [
  { label: "Swipe", copy: "fast intent signals" },
  { label: "Weight", copy: "tags, creators, categories" },
  { label: "Discover", copy: "fresh ranked videos" },
];

export function AppShell({ active, children }: AppShellProps) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_14%_8%,color-mix(in_oklch,var(--primary)_28%,transparent),transparent_28rem),radial-gradient(circle_at_86%_14%,color-mix(in_oklch,var(--accent)_10%,transparent),transparent_26rem),linear-gradient(120deg,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(210deg,rgba(255,255,255,0.026)_1px,transparent_1px)] bg-[size:auto,auto,86px_86px,118px_118px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--primary),transparent)] opacity-80" />
        <div className="absolute -left-44 top-48 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-52 bottom-12 h-[32rem] w-[32rem] rounded-full bg-red-950/30 blur-3xl" />
      </div>

      <div className="relative mx-auto flex w-full max-w-[1480px] flex-col gap-8 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <header className="relative overflow-hidden rounded-[2.25rem] border border-white/10 bg-black/35 p-4 shadow-[0_30px_100px_-60px_rgba(255,0,0,0.65)] backdrop-blur-2xl sm:p-6 lg:p-7">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.12),transparent_20rem),linear-gradient(135deg,rgba(255,38,38,0.16),transparent_38%,rgba(255,255,255,0.035))]" />
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <Link href="/train" className="group inline-flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl border border-primary/35 bg-primary/15 shadow-[0_0_38px_-12px_var(--primary)] transition-transform group-hover:scale-105">
                <span className="size-4 rounded-full bg-primary shadow-[0_0_18px_var(--primary)]" />
              </span>
              <span>
                <span className="block text-lg font-black tracking-[-0.04em]">TunedFeed</span>
                <span className="block text-xs font-semibold uppercase tracking-[0.26em] text-primary/90">
                  Signal engine
                </span>
              </span>
            </Link>

            <nav
              className="grid grid-cols-2 gap-2 rounded-full border border-white/10 bg-black/30 p-1.5 shadow-inner shadow-black/50 sm:w-auto"
              aria-label="Primary navigation"
            >
              {navItems.map((item) => (
                <NavLink key={item.key} href={item.href} active={active === item.key} eyebrow={item.eyebrow}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)] lg:items-end">
            <div>
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.24em] text-primary">
                  Dark recommendation lab
                </span>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-muted-foreground">
                  YouTube taste training • local profile
                </span>
              </div>
              <h1 className="max-w-5xl text-5xl font-black tracking-[-0.065em] text-white sm:text-6xl lg:text-7xl">
                Build a feed that feels dangerous to ignore.
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">
                Swipe through videos, manually tune what matters, hide what ruins the vibe, and let TunedFeed rank a fresh For You page from the signals you create.
              </p>
            </div>

            <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl shadow-black/30">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.24em] text-muted-foreground">
                    Flow map
                  </p>
                  <p className="mt-1 font-semibold text-white">Taste input becomes ranked discovery.</p>
                </div>
                <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-black text-primary">
                  LIVE
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {featureSteps.map((step, index) => (
                  <div
                    key={step.label}
                    className="rounded-[1.25rem] border border-white/10 bg-black/25 p-4"
                  >
                    <span className="font-mono text-xs text-primary">0{index + 1}</span>
                    <p className="mt-3 text-lg font-black tracking-[-0.03em] text-white">{step.label}</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">{step.copy}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        {children}

        <footer className="flex flex-col gap-3 border-t border-white/10 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>TunedFeed learns from your browser profile and keeps the feed under your control.</p>
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-primary/80">
            Train → Rank → Refine
          </p>
        </footer>
      </div>
    </main>
  );
}

function NavLink({
  active,
  children,
  eyebrow,
  href,
}: {
  active: boolean;
  children: ReactNode;
  eyebrow: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full px-5 py-2.5 text-center transition duration-200 sm:min-w-36",
        active
          ? "bg-primary text-primary-foreground shadow-[0_12px_34px_-18px_var(--primary)]"
          : "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground",
      )}
    >
      <span className="block text-[10px] font-black uppercase tracking-[0.26em] opacity-70">
        {eyebrow}
      </span>
      <span className="block text-sm font-black">{children}</span>
    </Link>
  );
}
