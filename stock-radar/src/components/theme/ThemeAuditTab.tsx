"use client";

import { useState } from "react";
import { useProseScrollSpy } from "@/lib/useProseScrollSpy";
import type { AuditPanel, Cluster, Theme } from "@/lib/types";

interface ThemeAuditTabProps {
  theme: Theme;
  clusters: Cluster[];
  audits: AuditPanel[];
}

const AUDIT_SECTION_IDS = [
  "audit-loop",
  "audit-asym",
  "audit-cash",
  "audit-risk",
] as const;

type AuditSectionId = (typeof AUDIT_SECTION_IDS)[number];

export function ThemeAuditTab({ theme, clusters, audits }: ThemeAuditTabProps) {
  const [showAllClusters, setShowAllClusters] = useState<boolean>(false);
  const { activeId, tocRef, scrollToSection } = useProseScrollSpy(AUDIT_SECTION_IDS);

  const closedLoopPanel = audits.find(
    (panel): panel is Extract<AuditPanel, { kind: "closedLoop" | "counterRisk" }> =>
      panel.kind === "closedLoop"
  );
  const asymmetryPanel = audits.find(
    (panel): panel is Extract<AuditPanel, { kind: "asymmetry" }> =>
      panel.kind === "asymmetry"
  );
  const counterRiskPanel = audits.find(
    (panel): panel is Extract<AuditPanel, { kind: "closedLoop" | "counterRisk" }> =>
      panel.kind === "counterRisk"
  );

  const visibleClusters = showAllClusters ? clusters : clusters.slice(0, 5);
  const remainingClusters = Math.max(0, clusters.length - visibleClusters.length);

  const tocItems: Array<{ id: AuditSectionId; label: string }> = [
    { id: "audit-loop", label: `01 ${closedLoopPanel?.title ?? theme.auditClosedLoopLabel}` },
    { id: "audit-asym", label: `02 ${asymmetryPanel?.title ?? "台美結構不對稱對照"}` },
    { id: "audit-cash", label: "03 族群現金流檢核" },
    { id: "audit-risk", label: `04 ${counterRiskPanel?.title ?? "反方壓力測試"}` },
  ];

  return (
    <section
      className="prose-layout"
      style={{ paddingBottom: "var(--space-8)" }}
      aria-label="深度檢核與反方壓力測試"
    >
      <aside ref={tocRef} className="prose-toc" aria-label="章節目錄">
        {tocItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`prose-toc-link${activeId === item.id ? " is-active" : ""}`}
            aria-current={activeId === item.id ? "true" : undefined}
            onClick={() => scrollToSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </aside>

      <article
        className="reading-prose"
        style={{
          maxWidth: "720px",
          width: "100%",
          minWidth: 0,
          fontSize: "16px",
          lineHeight: 1.68,
        }}
      >
        {/* 01 · 現金流閉環檢核 */}
        <h2 id="audit-loop">
          01 · {closedLoopPanel?.title ?? theme.auditClosedLoopLabel}
        </h2>
        <p className="prose-lead">{theme.tiersFlowDesc}</p>
        {closedLoopPanel && closedLoopPanel.items.length > 0 && (
          <div>
            {closedLoopPanel.items.map((item, idx) => (
              <div key={item.title} style={{ marginBottom: "var(--space-5)" }}>
                <h3>
                  {String(idx + 1).padStart(2, "0")} · {item.title}
                </h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        )}

        {/* 02 · 台美結構不對稱對照（桌機固定比例換行表 vertical-align: middle；平板/行動端上下對照卡，零橫滑） */}
        <h2 id="audit-asym">02 · {asymmetryPanel?.title ?? "台美結構性不對稱總表"}</h2>
        {asymmetryPanel && asymmetryPanel.rows.length > 0 && (
          <div style={{ margin: "var(--space-4) 0 var(--space-6)", width: "100%", overflowX: "clip" }}>
            <table className="editorial-table editorial-table--clean editorial-table--responsive">
              <colgroup>
                <col style={{ width: "18%" }} />
                <col style={{ width: "27%" }} />
                <col style={{ width: "27%" }} />
                <col style={{ width: "28%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={{ verticalAlign: "middle" }}>層級</th>
                  <th style={{ verticalAlign: "middle" }}>美股角色</th>
                  <th style={{ verticalAlign: "middle" }}>台股角色</th>
                  <th style={{ verticalAlign: "middle" }}>配置意涵</th>
                </tr>
              </thead>
              <tbody>
                {asymmetryPanel.rows.map((row) => (
                  <tr key={row.tier}>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="rail-cell-title">{row.tier}</span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="mobile-field-label">美股角色</span>
                      <span>{row.usRole}</span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="mobile-field-label">台股角色</span>
                      <span>{row.twRole}</span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="mobile-field-label">配置意涵</span>
                      <strong
                        style={{
                          color: "var(--md-sys-color-on-surface)",
                          fontWeight: 600,
                        }}
                      >
                        {row.implication}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 03 · 族群現金流驗證與反方摘記 */}
        <h2 id="audit-cash">03 · 族群現金流檢核（{clusters.length} 族群）</h2>
        <div>
          {visibleClusters.map((cluster) => (
            <div key={cluster.id} className="prose-callout prose-callout--proof">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                  marginBottom: "6px",
                }}
              >
                <span className="eyebrow" style={{ color: "var(--status-core-ink)" }}>
                  {cluster.title}
                </span>
                <span className="caption-meta font-mono tabular-nums">
                  {cluster.tierLabel} · {cluster.stockKeys.length} 檔
                </span>
              </div>
              <p style={{ margin: "0 0 8px" }}>{cluster.brief}</p>
              <p className="text-sm" style={{ margin: "0 0 6px", color: "var(--md-sys-color-on-surface)" }}>
                <strong>現金流驗證：</strong>
                {cluster.cashflowCheck}
              </p>
              <p className="text-sm text-muted" style={{ margin: 0 }}>
                <strong>族群反方檢驗：</strong>
                {cluster.counterThesis}
              </p>
            </div>
          ))}
        </div>

        {clusters.length > 5 && (
          <div style={{ marginTop: "var(--space-3)", marginBottom: "var(--space-6)" }}>
            <button
              type="button"
              className="md-btn md-btn-outlined"
              onClick={() => setShowAllClusters((prev) => !prev)}
            >
              {showAllClusters
                ? "收合族群檢核列表 ↑"
                : `展開全部 ${clusters.length} 個族群檢核（尚餘 ${remainingClusters} 個）↓`}
            </button>
          </div>
        )}

        {/* 04 · 反方壓力測試（赤陶紅左側 4px 語義細線） */}
        <h2 id="audit-risk">
          04 · {counterRiskPanel?.title ?? "反方壓力測試與利潤重分配"}
        </h2>
        {counterRiskPanel && counterRiskPanel.items.length > 0 && (
          <div>
            {counterRiskPanel.items.map((item) => (
              <div key={item.title} className="prose-callout prose-callout--risk">
                <h3 style={{ marginTop: 0, color: "var(--status-marginal-ink)" }}>
                  {item.title}
                </h3>
                <p style={{ marginBottom: 0 }}>{item.detail}</p>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
