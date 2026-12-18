"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useAppShell,
  useAppShellInternal,
} from "@/components/shell/AppShellContext";

interface NavItem {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "研究總覽",
    isActive: (p) => p === "/",
  },
  {
    href: "/themes",
    label: "產業主題",
    isActive: (p) => p === "/themes" || p.startsWith("/themes/"),
  },
  {
    href: "/stocks",
    label: "個股索引",
    isActive: (p) => p === "/stocks" || p.startsWith("/stocks/"),
  },
  {
    href: "/methodology",
    label: "研究口徑",
    isActive: (p) => p === "/methodology" || p.startsWith("/methodology/"),
  },
];

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const { colorMode, toggleColorMode, openQuickSearch, openInfoModal } =
    useAppShell();
  const { openMobileDrawer } = useAppShellInternal();

  return (
    <header className="site-header md-top-app-bar">
      <div className="container">
        <div className="site-header-inner">
          <Link href="/" className="brand-mark" aria-label="股市雷達首頁">
            <span>股市雷達</span>
            <span className="brand-mark-sub">STOCK RADAR</span>
          </Link>

          <nav className="site-nav" aria-label="主導覽">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`site-nav-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="header-icon-btn"
              onClick={openQuickSearch}
              aria-label="開啟全站快速檢索（Ctrl+K）"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="header-desktop-only">檢索</span>
              <span className="header-kbd" aria-hidden="true">
                ⌘K
              </span>
            </button>

            <button
              type="button"
              className="header-icon-btn header-desktop-only"
              onClick={() => openInfoModal("methodology")}
              aria-label="檢視研究口徑與評分說明"
              title="研究口徑說明"
            >
              <span aria-hidden="true">i</span>
            </button>

            <button
              type="button"
              className="header-icon-btn header-desktop-only"
              onClick={toggleColorMode}
              aria-label={
                colorMode === "light" ? "切換至暖炭深色模式" : "切換至暖紙淺色模式"
              }
              title={colorMode === "light" ? "深色模式" : "淺色模式"}
            >
              {colorMode === "light" ? (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              )}
              <span>{colorMode === "light" ? "深色" : "淺色"}</span>
            </button>

            <button
              type="button"
              className="hamburger-btn"
              onClick={openMobileDrawer}
              aria-label="開啟行動端導覽選單"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
