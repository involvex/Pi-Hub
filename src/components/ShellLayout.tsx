import React, { useState } from "react";
import {
  Download,
  FolderOpen,
  Globe,
  HardDrive,
  Home,
  Menu,
  Puzzle,
  Radio,
  Settings,
  Smartphone,
  X,
  Youtube,
} from "lucide-react";
import type { AppRoute } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";

const ALL_NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Home", icon: Home },
  { id: "youtube", label: "YouTube", icon: Youtube },
  { id: "ard", label: "ARD", icon: Radio },
  { id: "browser", label: "Browser", icon: Globe },
  { id: "library", label: "Library", icon: HardDrive },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "torrents", label: "Torrents", icon: Download },
  { id: "remote", label: "Remote", icon: Smartphone },
  { id: "plugins", label: "Plugins", icon: Puzzle },
  { id: "settings", label: "Settings", icon: Settings },
];

const TOP_BAR_LINKS: Array<{ id: AppRoute; label: string }> = [
  { id: "home", label: "Home" },
  { id: "youtube", label: "YouTube" },
  { id: "ard", label: "ARD" },
  { id: "browser", label: "Browser" },
  { id: "library", label: "Library" },
];

const MOBILE_PRIMARY: Array<{
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Home", icon: Home },
  { id: "youtube", label: "YouTube", icon: Youtube },
  { id: "ard", label: "ARD", icon: Radio },
  { id: "files", label: "Files", icon: FolderOpen },
];

export function ShellLayout({ children }: { children: React.ReactNode }) {
  const { activeRoute, setActiveRoute, playback } = usePiHub();
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const hasMiniPlayer = Boolean(playback.activeMedia);

  const handleNav = (id: AppRoute) => {
    setActiveRoute(id);
    setMoreSheetOpen(false);
  };

  return (
    <div className="pihub-shell min-h-screen bg-[var(--bg)] text-[var(--fg)] transition-colors duration-200">
      {/* Desktop Left Navigation Rail */}
      <aside className="pihub-sidebar fixed bottom-0 left-0 top-0 z-20 hidden w-52 flex-col border-r border-[var(--border)] bg-[var(--surface)] md:flex">
        <div className="flex h-16 items-center px-6">
          <button
            type="button"
            onClick={() => handleNav("home")}
            className="font-display text-xl font-bold tracking-tight text-[var(--fg)] whitespace-nowrap shrink-0 focus-ring rounded"
          >
            Pi-Hub
          </button>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5"
          aria-label="Primary navigation"
        >
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`pihub-nav-item flex min-h-[48px] w-full touch-manipulation items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-4">
          <p className="text-xs text-[var(--fg-muted)] tabular-nums">
            {playback.connectedRemotes > 0
              ? `${playback.connectedRemotes} remote paired`
              : "No remote paired"}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="pihub-main flex min-h-screen flex-col md:pl-52">
        {/* Clean 3-Zone Top Bar */}
        <header className="pihub-header sticky top-0 z-20 flex h-12 items-center justify-between gap-8 border-b border-[var(--border)] bg-[var(--bg)] px-4 md:h-16 md:px-8">
          {/* Zone 1: Brand Title (single line) */}
          <button
            type="button"
            onClick={() => handleNav("home")}
            className="font-display text-lg font-bold tracking-tight text-[var(--fg)] whitespace-nowrap shrink-0 md:hidden focus-ring rounded"
          >
            Pi-Hub
          </button>
          <span className="hidden font-display text-base font-semibold tracking-tight text-[var(--fg)] whitespace-nowrap shrink-0 md:inline">
            {ALL_NAV_ITEMS.find((i) => i.id === activeRoute)?.label ?? "Home"}
          </span>

          {/* Zone 2: 5 Concise Single-Line Nav Links */}
          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="Quick views"
          >
            {TOP_BAR_LINKS.map((link) => {
              const active = activeRoute === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-ring rounded ${
                    active
                      ? "text-[var(--fg)]"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute -bottom-[19px] left-0 right-0 h-[2px] bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleNav("remote")}
              className="flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 md:h-10 md:text-sm focus-ring"
            >
              <Smartphone className="h-4 w-4" />
              <span>Remote</span>
            </button>
          </div>
        </header>

        {/* Scrollable View Surface */}
        <main
          className={`pihub-content flex-1 px-4 py-5 md:px-8 md:py-8 ${
            hasMiniPlayer ? "pb-36 md:pb-28" : "pb-20 md:pb-12"
          }`}
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (56px, paired with 48px header < 15% of viewport) */}
      <nav
        className="pihub-mobile-nav fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 items-center border-t border-[var(--border)] bg-[var(--surface)] md:hidden"
        aria-label="Mobile navigation"
      >
        {MOBILE_PRIMARY.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex h-full touch-manipulation flex-col items-center justify-center gap-0.5 text-[10px] font-medium focus-ring ${
                active ? "text-[var(--accent)]" : "text-[var(--fg-muted)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreSheetOpen(true)}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium focus-ring ${
            moreSheetOpen ||
            [
              "browser",
              "library",
              "torrents",
              "remote",
              "plugins",
              "settings",
            ].includes(activeRoute)
              ? "text-[var(--accent)]"
              : "text-[var(--fg-muted)]"
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Slide-Up Navigation Sheet */}
      {moreSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/60 md:hidden"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[var(--border)] bg-[var(--surface)] p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[var(--border)]" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">All Apps</h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:text-[var(--fg)]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ALL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex min-h-[72px] flex-col items-center justify-center gap-2 rounded-2xl border text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
