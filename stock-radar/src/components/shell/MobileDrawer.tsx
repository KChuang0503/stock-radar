"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useAppShell,
  useAppShellInternal,
} from "@/components/shell/AppShellContext";

const DRAWER_LINKS = [
  { href: "/", label: "研究總覽", match: (p: string) => p === "/" },
  {
    href: "/themes",
    label: "產業主題",
    match: (p: string) => p === "/themes" || p.startsWith("/themes/"),
  },
  {
    href: "/stocks",
    label: "個股索引",
    match: (p: string) => p === "/stocks" || p.startsWith("/stocks/"),
  },
  {
    href: "/methodology",
    label: "研究口徑",
    match: (p: string) => p === "/methodology" || p.startsWith("/methodology/"),
  },
];

export function MobileDrawer() {
  const pathname = usePathname() || "/";
  const { colorMode, toggleColorMode, openQuickSearch, openInfoModal } =
    useAppShell();
  const { mobileDrawerOpen, closeMobileDrawer } = useAppShellInternal();

  return (
    <>
      <div
        className={`mobile-drawer-backdrop${mobileDrawerOpen ? " is-open" : ""}`}
        onClick={closeMobileDrawer}
        aria-hidden={!mobileDrawerOpen}
      />
      <aside
        className={`mobile-drawer md-nav-drawer${mobileDrawerOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal={mobileDrawerOpen ? "true" : undefined}
        aria-label="行動端導覽選單"
        aria-hidden={!mobileDrawerOpen}
      >
        <div className="mobile-drawer-header">
          <Link
            href="/"
            className="brand-mark"
            onClick={closeMobileDrawer}
            tabIndex={mobileDrawerOpen ? 0 : -1}
          >
            <span>股市雷達</span>
            <span className="brand-mark-sub">STOCK RADAR</span>
          </Link>
          <button
            type="button"
            className="mobile-drawer-close"
            onClick={closeMobileDrawer}
            aria-label="關閉導覽選單"
            tabIndex={mobileDrawerOpen ? 0 : -1}
          >
            ×
          </button>
        </div>

        <ul className="mobile-drawer-list">
          {DRAWER_LINKS.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href} className="mobile-drawer-item">
                <Link
                  href={item.href}
                  className={`mobile-drawer-link${active ? " is-active" : ""}`}
                  onClick={closeMobileDrawer}
                  tabIndex={mobileDrawerOpen ? 0 : -1}
                >
                  <span className="bullet-sq" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mobile-drawer-footer">
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="md-btn md-btn-outlined"
              onClick={() => openInfoModal("methodology")}
              tabIndex={mobileDrawerOpen ? 0 : -1}
            >
              口徑說明
            </button>
            <button
              type="button"
              className="md-btn md-btn-tonal"
              onClick={toggleColorMode}
              tabIndex={mobileDrawerOpen ? 0 : -1}
            >
              {colorMode === "light" ? "切換深色" : "切換淺色"}
            </button>
          </div>

          <button
            type="button"
            className="underline-action"
            onClick={openQuickSearch}
            tabIndex={mobileDrawerOpen ? 0 : -1}
          >
            <span className="underline-action-label">快速檢索標的</span>
            <span className="arrow-square-btn" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
