"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Cluster, OverviewResponse, StockMaster } from "@/lib/types";
import { useAppShell } from "@/components/shell/AppShellContext";

interface HomeViewProps {
  data: OverviewResponse;
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function HomeView({ data }: HomeViewProps) {
  const router = useRouter();
  const { openInfoModal, openStockDrawer, watchlist, isStarred, toggleStar } = useAppShell();
  const { meta, themes, featuredLeadingSubThemes, featuredLaggingSubThemes, dualThemeStocks, riskAlerts, topCoreStocks } = data;
  const stats = meta.stats;

  // 從總覽真實標的集合建立索引，供個人自選追蹤條呈現
  const stockPoolMap = new Map<string, StockMaster>();
  for (const st of [...dualThemeStocks, ...topCoreStocks]) {
    stockPoolMap.set(st.key, st);
  }
  const starredStocks = watchlist
    .map((key) => stockPoolMap.get(key))
    .filter((item): item is StockMaster => Boolean(item));

  const criticalAlert = riskAlerts.find((a) => a.severity === "critical") ?? riskAlerts[0];

  const renderSubThemeSpot = (cluster: Cluster, variant: "leading" | "lagging") => {
    const badgeClass = variant === "leading" ? "status-badge--core" : "status-badge--marginalized";
    const leaderLabel = variant === "leading" ? "核心龍頭" : "連動焦點";
    const targetUrl = `/themes/${cluster.themeId}?tab=matrix&cluster=${encodeURIComponent(cluster.id)}`;

    return (
      <article
        key={cluster.id}
        className={`theme-spot-card theme-spot-card--${variant}`}
        onClick={() => router.push(targetUrl)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="theme-card-top">
            <div className="theme-card-badges">
              <span className={`status-badge ${badgeClass}`}>{cluster.discovery.momentumBadge}</span>
              <span className="caption-meta">{cluster.themeShortTitle}</span>
            </div>
            <Link
              href={targetUrl}
              className="arrow-square-btn arrow-square-btn--ghost"
              aria-label={`前往 ${cluster.title}`}
              onClick={(e) => e.stopPropagation()}
            >
              ↗
            </Link>
          </div>
          <h3 className="theme-spot-title">
            <Link href={targetUrl} onClick={(e) => e.stopPropagation()}>
              {cluster.title}
            </Link>
          </h3>
          <p className="theme-spot-brief">{cluster.brief}</p>
        </div>
        <div className="theme-card-footer">
          <div className="theme-stock-chips">
            <span className="caption-meta font-mono tabular-nums">
              共 {cluster.discovery.stockCount} 檔 ｜ {leaderLabel}：
            </span>
            {cluster.discovery.leadTickers.map((lead) => (
              <button
                key={lead.key}
                type="button"
                className="theme-stock-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  openStockDrawer(lead.slug, cluster.themeId);
                }}
              >
                <span className="font-mono" style={{ fontWeight: 700 }}>{lead.ticker}</span>
                <span>{lead.name}</span>
              </button>
            ))}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="container">
      {/* 編輯感主標頭 */}
      <section style={{ paddingTop: "var(--space-10)", paddingBottom: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <span className="eyebrow">
          {meta.brandEn} · {meta.asOf}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <h1 className="display-title">{meta.siteName}</h1>
          <button
            type="button"
            className="info-trigger"
            onClick={() => openInfoModal("methodology")}
            aria-label="檢視研究口徑與權重準則"
          >
            i
          </button>
        </div>
        <p className="md-type-body" style={{ maxWidth: "68ch" }}>
          整合台美能源電力與 AI 算力供應鏈，聚焦實體自由現金流、定價權壁壘與跨市場訂單傳導。
        </p>
      </section>

      {/* Country Dusk 重點風險快訊橫幅 */}
      {criticalAlert && (
        <section style={{ marginBottom: "var(--space-6)" }}>
          <div className="dusk-banner">
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
              <div className="meta-dot-group">
                <span className="status-badge status-badge--marginalized">
                  {criticalAlert.severityLabel} · {meta.asOf}
                </span>
                <span className="caption-meta font-mono">TW:6806 · Brent $84–$85</span>
              </div>
              <h3 className="card-title">森崴能源（6806）強制下市警鐘與 12 月原油回調追蹤</h3>
              <p className="md-type-body">
                離岸風電統包淨值轉負終止上市，疊加 IEA 預警 2027 原油過剩，凸顯長約電力硬體與高履約風險 EPC 的本質分化。
              </p>
            </div>
            <Link href="/themes/energy?tab=radar" className="md-btn md-btn-filled--tertiary">
              檢視風險雷達 →
            </Link>
          </div>
        </section>
      )}

      {/* 靜謐 4 格 KPI 列 */}
      <section style={{ marginBottom: "var(--space-8)" }}>
        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-label">去重追蹤標的</span>
            <span className="kpi-value">{stats.uniqueStocks}</span>
            <span className="kpi-sub">
              美 {stats.usStocks} · 台 {stats.twStocks}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">主軸與細分題材</span>
            <span className="kpi-value">
              {stats.themesCount} / {stats.clustersCount}
            </span>
            <span className="kpi-sub">能源 10 · AI 9</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">核心通吃標竿</span>
            <span className="kpi-value">{stats.byStatus.core}</span>
            <span className="kpi-sub">
              占比 {Math.round((stats.byStatus.core / stats.uniqueStocks) * 100)}% · 雙主題樞紐 {stats.dualThemeStocksCount}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">因果傳導關聯</span>
            <span className="kpi-value">{stats.relationsCount}</span>
            <span className="kpi-sub">含 {stats.crossMarketRelationsCount} 條台美跨市場邊</span>
          </div>
        </div>
      </section>

      {/* 個人自選追蹤速覽 */}
      {starredStocks.length > 0 && (
        <section className="section-band section-band--compact">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h2 className="section-heading">個人自選追蹤</h2>
              <span className="status-badge status-badge--core tabular-nums">{watchlist.length} 檔</span>
            </div>
            <Link href="/stocks" className="underline-action">
              <span className="underline-action-label">管理全站標的</span>
              <span className="arrow-square-btn" aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="editorial-grid editorial-grid--4">
            {starredStocks.slice(0, 4).map((st) => (
              <div
                key={st.key}
                className="editorial-cell"
                role="button"
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onClick={() => openStockDrawer(st.slug, st.primaryThemeId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openStockDrawer(st.slug, st.primaryThemeId);
                  }
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <div className="meta-dot-group">
                      <span className={`market-tag market-tag--${st.market.toLowerCase()}`}>{st.ticker}</span>
                      <span className={`status-badge status-badge--${st.primaryStatus}`}>
                        {meta.statusLabels[st.primaryStatus]}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="star-btn-circle is-starred"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleStar(st.key);
                      }}
                      aria-pressed={true}
                      aria-label={`移出自選 ${st.name}`}
                    >
                      <StarIcon filled={true} />
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span className="rail-cell-title">{st.name}</span>
                    <span className="caption-meta">{st.primarySegment}</span>
                  </div>
                </div>
                <div className="editorial-cell-meta">
                  <div className="weight-cell" style={{ width: "100%" }}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px" }}>
                      <span className="caption-meta">最高權重</span>
                      <span className="weight-num">{st.maxWeight}</span>
                    </div>
                    <div className="weight-bar">
                      <div
                        className={`weight-bar-fill weight-bar-fill--${st.primaryStatus}`}
                        style={{ width: `${st.maxWeight}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 雙大產業主軸入口格（LimeIQ 1px 建築細線網格） */}
      <section className="section-band section-band--compact">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="section-heading">產業主題研究</h2>
            <span className="caption-meta font-mono">
              {stats.clustersCount} SUB-THEMES · {stats.relationsCount} RELATIONS
            </span>
          </div>
          <Link href="/themes" className="underline-action">
            <span className="underline-action-label">探索全部 {stats.clustersCount} 個潛力題材</span>
            <span className="arrow-square-btn" aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="editorial-grid editorial-grid--2">
          {themes.map((theme, idx) => (
            <Link key={theme.id} href={`/themes/${theme.slug}`} className="editorial-cell">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                <span className="eyebrow">
                  THEME 0{idx + 1} · {theme.updatedAt}
                </span>
                <h3 className="card-title">{theme.shortTitle}</h3>
                <div style={{ marginTop: "var(--space-2)" }}>
                  <div className="kpi-value">{theme.kpiHighlight}</div>
                  <div className="caption-meta" style={{ marginTop: "4px" }}>
                    {theme.kpi.label} · {theme.kpi.meta}
                  </div>
                </div>
              </div>
              <div className="editorial-cell-meta">
                <div className="meta-dot-group font-mono tabular-nums">
                  <span>{theme.stats.totalStocks} 檔</span>
                  <span className="meta-sq-sep" aria-hidden="true" />
                  <span>
                    美 {theme.stats.usStocks} / 台 {theme.stats.twStocks}
                  </span>
                  <span className="meta-sq-sep" aria-hidden="true" />
                  <span>核心 {theme.stats.byStatus.core}</span>
                  <span className="meta-sq-sep" aria-hidden="true" />
                  <span>{theme.stats.clusterCount} 題材</span>
                </div>
                <span className="arrow-square-btn arrow-square-btn--ghost" aria-hidden="true">↗</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 熱門領漲與警戒細分題材速覽 */}
      <section className="section-band section-band--compact">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="section-heading">焦點領漲與警戒分化題材</h2>
            <span className="caption-meta font-mono">BENTO SNAPSHOT</span>
          </div>
          <Link href="/themes" className="underline-action">
            <span className="underline-action-label">進入題材探索中心</span>
            <span className="arrow-square-btn" aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="discovery-bento">
          {featuredLeadingSubThemes.slice(0, 2).map((c) => renderSubThemeSpot(c, "leading"))}
          {featuredLaggingSubThemes.slice(0, 2).map((c) => renderSubThemeSpot(c, "lagging"))}
        </div>
      </section>

      {/* 6 檔跨雙主題核心樞紐（Horizon Studio 序號橫列） */}
      <section className="section-band section-band--compact">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="section-heading">跨雙主題核心樞紐</h2>
            <button
              type="button"
              className="info-trigger"
              onClick={() => openInfoModal("overlap")}
              aria-label="雙主題樞紐定義"
            >
              i
            </button>
          </div>
          <span className="caption-meta font-mono">01 — 0{dualThemeStocks.length} · DUAL-THEME HUBS</span>
        </div>

        <div className="index-list">
          {dualThemeStocks.map((st, idx) => {
            const num = idx < 9 ? `0${idx + 1}` : String(idx + 1);
            const starred = isStarred(st.key);
            return (
              <div
                key={st.key}
                className="index-row"
                role="button"
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onClick={() => openStockDrawer(st.slug, st.primaryThemeId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openStockDrawer(st.slug, st.primaryThemeId);
                  }
                }}
              >
                <span className="index-num">{num}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <span className="font-mono text-xs" style={{ fontWeight: 700 }}>
                      {st.market}:{st.ticker}
                    </span>
                    <span className="index-title">{st.name}</span>
                    <span className="index-sub font-mono tabular-nums">最高權重 {st.maxWeight}</span>
                  </div>
                  <div className="index-sub" style={{ marginTop: "2px" }}>
                    {st.primarySegment}
                  </div>
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className={`status-badge status-badge--${st.primaryStatus}`}>{st.primaryStatusBadge}</span>
                  <button
                    type="button"
                    className={`star-btn-circle${starred ? " is-starred" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStar(st.key);
                    }}
                    aria-pressed={starred}
                    aria-label={starred ? `移出自選 ${st.name}` : `加入自選 ${st.name}`}
                  >
                    <StarIcon filled={starred} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 全站風險與私募雷達快訊列 */}
      <section className="section-band">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="section-heading">全站風險與私募雷達</h2>
            <span className="caption-meta font-mono">{riskAlerts.length} ACTIVE ALERTS</span>
          </div>
          <Link href="/themes/energy?tab=radar" className="underline-action">
            <span className="underline-action-label">檢視完整雷達分頁</span>
            <span className="arrow-square-btn" aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="editorial-grid editorial-grid--2">
          {riskAlerts.map((alert) => {
            const badgeCls =
              alert.severity === "critical"
                ? "status-badge--marginalized"
                : alert.severity === "high"
                  ? "status-badge--spillover"
                  : "status-badge--core";
            return (
              <Link
                key={alert.id}
                href={`/themes/${alert.themeId}?tab=radar`}
                className="editorial-cell"
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                    <span className={`status-badge ${badgeCls}`}>{alert.severityLabel}</span>
                    <span className="caption-meta font-mono">{alert.themeShortTitle}</span>
                  </div>
                  <h3 className="card-title">{alert.name}</h3>
                  <div className="text-sm" style={{ fontWeight: 600, color: "var(--md-sys-color-on-surface)" }}>
                    狀態：{alert.status}
                  </div>
                  <p className="md-type-body" style={{ fontSize: "var(--text-meta)", lineHeight: 1.6 }}>
                    {alert.note}
                  </p>
                </div>
                <div className="editorial-cell-meta">
                  <span>{alert.role}</span>
                  <span className="arrow-square-btn arrow-square-btn--ghost" aria-hidden="true">↗</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
