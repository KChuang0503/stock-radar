"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { RiskAlert, RiskSeverity, Theme } from "@/lib/types";

type RadarScope = "theme" | "all";

interface ThemeRadarTabProps {
  theme: Theme;
  themeRiskAlerts: RiskAlert[];
  allRiskAlerts: RiskAlert[];
}

function severityBadgeClass(severity: RiskSeverity): string {
  if (severity === "critical") return "status-badge--marginalized";
  if (severity === "high") return "status-badge--spillover";
  return "status-badge--core";
}

export function ThemeRadarTab({
  theme,
  themeRiskAlerts,
  allRiskAlerts,
}: ThemeRadarTabProps) {
  const [scope, setScope] = useState<RadarScope>("theme");

  const activeList = scope === "all" ? allRiskAlerts : themeRiskAlerts;

  const severityCounts = useMemo(() => {
    const counts = { critical: 0, high: 0, watch: 0 };
    for (const item of activeList) {
      counts[item.severity] += 1;
    }
    return counts;
  }, [activeList]);

  return (
    <section aria-label="風險與私募雷達">
      <div className="section-header-row">
        <div className="section-header-left">
          <h2 className="section-heading">{theme.radarTitle}</h2>
          <span className="caption-meta font-mono tabular-nums">
            極高警戒 {severityCounts.critical} · 高風險 {severityCounts.high} · 私募追蹤{" "}
            {severityCounts.watch}
          </span>
        </div>

        <div className="md-segmented pill-switch" role="group" aria-label="雷達檢視範圍">
          <button
            type="button"
            className={`md-segmented-btn pill-switch-btn${scope === "theme" ? " is-active" : ""}`}
            aria-pressed={scope === "theme"}
            onClick={() => setScope("theme")}
          >
            {scope === "theme" && (
              <span className="md-check-mark" aria-hidden="true">
                ✓
              </span>
            )}
            <span>本主題雷達（{themeRiskAlerts.length}）</span>
          </button>
          <button
            type="button"
            className={`md-segmented-btn pill-switch-btn${scope === "all" ? " is-active" : ""}`}
            aria-pressed={scope === "all"}
            onClick={() => setScope("all")}
          >
            {scope === "all" && (
              <span className="md-check-mark" aria-hidden="true">
                ✓
              </span>
            )}
            <span>全站雷達（{allRiskAlerts.length}）</span>
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="state-panel">
          <h3 className="card-title">目前範圍尚無風險與私募追蹤項目</h3>
        </div>
      ) : (
        <div className="radar-grid">
          {activeList.map((item) => {
            const isOtherTheme = item.themeId !== theme.id;
            return (
              <article
                key={item.id}
                className={`radar-card radar-card--${item.severity}`}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span className={`status-badge ${severityBadgeClass(item.severity)}`}>
                    {item.severityLabel}
                  </span>
                  <span className="caption-meta font-mono">{item.themeShortTitle}</span>
                </div>

                <h3 className="card-title">{item.name}</h3>

                <div
                  className="text-sm"
                  style={{
                    fontWeight: 600,
                    color: "var(--md-sys-color-on-surface)",
                  }}
                >
                  狀態：{item.status}
                </div>

                <div className="caption-meta">{item.role}</div>

                <p className="md-type-body" style={{ marginTop: "4px" }}>
                  {item.note}
                </p>

                {isOtherTheme && (
                  <div style={{ marginTop: "auto", paddingTop: "var(--space-2)" }}>
                    <Link
                      href={`/themes/${item.themeId}?tab=radar`}
                      className="md-btn md-btn-outlined btn-compact"
                    >
                      切換至{item.themeShortTitle} →
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
