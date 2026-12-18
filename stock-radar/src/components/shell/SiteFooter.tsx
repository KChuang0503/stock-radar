"use client";

import Link from "next/link";
import { useAppShell } from "@/components/shell/AppShellContext";

export function SiteFooter() {
  const { openInfoModal } = useAppShell();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
              股市雷達
            </strong>
            <span className="font-mono">STOCK RADAR · 2026-12</span>
            <span>台美跨市場供應鏈因果驗證研究庫</span>
          </div>

          <div className="site-footer-links">
            <Link href="/themes" className="site-footer-link">
              產業主題
            </Link>
            <Link href="/stocks" className="site-footer-link">
              個股索引
            </Link>
            <Link href="/methodology" className="site-footer-link">
              研究口徑
            </Link>
            <button
              type="button"
              className="site-footer-link"
              onClick={() => openInfoModal("methodology")}
            >
              評分方法論
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
