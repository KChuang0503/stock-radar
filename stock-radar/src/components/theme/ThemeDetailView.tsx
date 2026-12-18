"use client";

import { useCallback, useMemo, type ChangeEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAppShell } from "@/components/shell/AppShellContext";
import { ThemeAuditTab } from "@/components/theme/ThemeAuditTab";
import { ThemeMatrixTab } from "@/components/theme/ThemeMatrixTab";
import { ThemeRadarTab } from "@/components/theme/ThemeRadarTab";
import { ThemeTopologyTab } from "@/components/theme/ThemeTopologyTab";
import type { Cluster, RiskAlert, ThemeDetailResponse } from "@/lib/types";

export type ThemeTabKey = "matrix" | "topology" | "audit" | "radar";

const VALID_TABS: ReadonlySet<string> = new Set<ThemeTabKey>([
  "matrix",
  "topology",
  "audit",
  "radar",
]);

interface ThemeDetailViewProps {
  detail: ThemeDetailResponse;
  allRiskAlerts: RiskAlert[];
  allSubThemes: Cluster[];
  initialTab: ThemeTabKey;
  initialClusterId: string;
}

export function ThemeDetailView({
  detail,
  allRiskAlerts,
  allSubThemes,
  initialTab,
  initialClusterId,
}: ThemeDetailViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openInfoModal } = useAppShell();

  const { theme, allThemes, clusters, stocks, relations, audits, riskAlerts, meta } = detail;

  const validClusterIds = useMemo(
    () => new Set(clusters.map((c) => c.id)),
    [clusters]
  );

  const activeTab: ThemeTabKey = useMemo(() => {
    const raw = searchParams.get("tab");
    if (raw && VALID_TABS.has(raw)) {
      return raw as ThemeTabKey;
    }
    return initialTab;
  }, [searchParams, initialTab]);

  const activeClusterId: string = useMemo(() => {
    const raw = searchParams.get("cluster");
    if (raw && validClusterIds.has(raw)) {
      return raw;
    }
    if (raw === null && initialClusterId !== "ALL" && validClusterIds.has(initialClusterId)) {
      return initialClusterId;
    }
    return "ALL";
  }, [searchParams, initialClusterId, validClusterIds]);

  const syncQuery = useCallback(
    (nextTab: ThemeTabKey, nextClusterId: string) => {
      const sp = new URLSearchParams();
      sp.set("tab", nextTab);
      if (nextClusterId && nextClusterId !== "ALL" && validClusterIds.has(nextClusterId)) {
        sp.set("cluster", nextClusterId);
      }
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    },
    [pathname, router, validClusterIds]
  );

  const handleTabChange = (nextTab: ThemeTabKey) => {
    syncQuery(nextTab, activeClusterId);
  };

  const handleClusterChange = (nextClusterId: string) => {
    syncQuery(activeTab, nextClusterId);
  };

  const switcherValue =
    activeClusterId !== "ALL"
      ? `cluster:${theme.id}:${activeClusterId}`
      : `theme:${theme.slug}`;

  const handleThemeSwitcherChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val.startsWith("theme:")) {
      const nextSlug = val.slice("theme:".length);
      if (nextSlug === theme.slug) {
        syncQuery(activeTab, "ALL");
      } else {
        router.push(`/themes/${encodeURIComponent(nextSlug)}?tab=${activeTab}`);
      }
      return;
    }

    if (val.startsWith("cluster:")) {
      const parts = val.split(":");
      const targetThemeId = parts[1];
      const targetClusterId = parts.slice(2).join(":");
      if (targetThemeId === theme.id) {
        syncQuery("matrix", targetClusterId);
      } else {
        router.push(
          `/themes/${encodeURIComponent(targetThemeId)}?tab=matrix&cluster=${encodeURIComponent(targetClusterId)}`
        );
      }
    }
  };

  const infoDocKey = theme.id === "energy" ? "theme-energy" : "theme-ai";

  return (
    <div className="container">
      {/* 單一產業主題頁首：返回題材探索 + M3 可無限擴充下拉主題切換器 + i 口徑按鈕 */}
      <section className="theme-header-bar">
        <div className="theme-header-title-block">
          <Link href="/themes" className="theme-back-link">
            ← 返回題材探索
          </Link>
          <span className="eyebrow">INDUSTRY THEME · {theme.updatedAt}</span>
          <div className="title-with-info">
            <h1 className="page-title">{theme.shortTitle}</h1>
            <button
              type="button"
              className="info-trigger"
              onClick={() => openInfoModal(infoDocKey)}
              aria-label={`檢視${theme.shortTitle}研究口徑與四層脈絡`}
            >
              i
            </button>
          </div>
        </div>

        <div className="theme-header-controls">
          <label htmlFor="themeSwitcherSelect" className="sr-only">
            切換產業主題或細分題材
          </label>
          <select
            id="themeSwitcherSelect"
            className="theme-switcher-select"
            value={switcherValue}
            onChange={handleThemeSwitcherChange}
            aria-label="切換產業主題或細分題材"
          >
            <optgroup label="完整產業主軸">
              {allThemes.map((t) => (
                <option key={t.id} value={`theme:${t.slug}`}>
                  {t.shortTitle}（全部 {t.stats.totalStocks} 檔）
                </option>
              ))}
            </optgroup>
            <optgroup label={`細分題材直達（${allSubThemes.length}）`}>
              {allSubThemes.map((sub) => (
                <option key={sub.id} value={`cluster:${sub.themeId}:${sub.id}`}>
                  {sub.themeShortTitle} · {sub.title}（{sub.discovery.stockCount} 檔）
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </section>

      {/* 精煉主題統計摘要列（4 格 KPI，壓縮首屏控制區高度） */}
      <section style={{ marginBottom: "var(--space-6)" }} aria-label="主題統計摘要">
        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-label">{theme.kpi.label}</span>
            <span className="kpi-value">{theme.kpi.value}</span>
            <span className="kpi-sub">{theme.kpi.meta}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">涵蓋標的</span>
            <span className="kpi-value">{theme.stats.totalStocks}</span>
            <span className="kpi-sub">
              美 {theme.stats.usStocks} · 台 {theme.stats.twStocks}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">核心通吃 / 外溢 / 警戒</span>
            <span className="kpi-value">
              {theme.stats.byStatus.core} / {theme.stats.byStatus.spillover} /{" "}
              {theme.stats.byStatus.marginalized}
            </span>
            <span className="kpi-sub">實質定價權分層</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">族群與因果關係</span>
            <span className="kpi-value">{theme.stats.relationCount}</span>
            <span className="kpi-sub">
              {theme.stats.clusterCount} 族群 · {theme.stats.clusterLinkCount} 脈絡連線
            </span>
          </div>
        </div>
      </section>

      {/* 4 個 URL 同步 M3 Primary Tabs */}
      <nav className="sub-nav-tabs md-tabs" aria-label="主題研究子分頁" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "matrix"}
          className={`sub-nav-tab md-tab${activeTab === "matrix" ? " is-active" : ""}`}
          onClick={() => handleTabChange("matrix")}
        >
          <span>吃單矩陣清冊</span>
          <span className="tab-count">{theme.stats.totalStocks}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "topology"}
          className={`sub-nav-tab md-tab${activeTab === "topology" ? " is-active" : ""}`}
          onClick={() => handleTabChange("topology")}
        >
          <span>因果拓撲圖譜</span>
          <span className="tab-count">{theme.stats.clusterCount}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "audit"}
          className={`sub-nav-tab md-tab${activeTab === "audit" ? " is-active" : ""}`}
          onClick={() => handleTabChange("audit")}
        >
          <span>深度檢核與反方</span>
          <span className="tab-count">{audits.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "radar"}
          className={`sub-nav-tab md-tab${activeTab === "radar" ? " is-active" : ""}`}
          onClick={() => handleTabChange("radar")}
        >
          <span>風險與私募雷達</span>
          <span className="tab-count">{riskAlerts.length}</span>
        </button>
      </nav>

      {/* 子分頁內容容器 */}
      <div style={{ paddingTop: "var(--space-5)" }} role="tabpanel">
        {activeTab === "matrix" && (
          <ThemeMatrixTab
            key={theme.id}
            theme={theme}
            clusters={clusters}
            stocks={stocks}
            statusLabels={meta.statusLabels}
            activeClusterId={activeClusterId}
            onClusterChange={handleClusterChange}
          />
        )}

        {activeTab === "topology" && (
          <ThemeTopologyTab
            key={theme.id}
            theme={theme}
            clusters={clusters}
            stocks={stocks}
            relations={relations}
            statusLabels={meta.statusLabels}
          />
        )}

        {activeTab === "audit" && (
          <ThemeAuditTab
            key={theme.id}
            theme={theme}
            clusters={clusters}
            audits={audits}
          />
        )}

        {activeTab === "radar" && (
          <ThemeRadarTab
            key={theme.id}
            theme={theme}
            themeRiskAlerts={riskAlerts}
            allRiskAlerts={allRiskAlerts}
          />
        )}
      </div>
    </div>
  );
}
