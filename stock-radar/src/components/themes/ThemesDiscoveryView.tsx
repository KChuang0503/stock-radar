"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Cluster, ThemeSummaryItem, ThemesDiscoveryResponse } from "@/lib/types";
import { useAppShell } from "@/components/shell/AppShellContext";

interface ThemesDiscoveryViewProps {
  data: ThemesDiscoveryResponse;
}

type DiscoveryFilterKey = "all" | "energy" | "ai" | "leading" | "lagging";

export function ThemesDiscoveryView({ data }: ThemesDiscoveryViewProps) {
  const router = useRouter();
  const { openInfoModal, openStockDrawer } = useAppShell();
  const [filter, setFilter] = useState<DiscoveryFilterKey>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState({
    leading: false,
    lagging: false,
    trending: false,
  });

  const subThemeMap = useMemo(() => {
    const map = new Map<string, Cluster>();
    for (const c of data.subThemes) {
      map.set(c.id, c);
    }
    return map;
  }, [data.subThemes]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesCluster = (cluster: Cluster): boolean => {
    if (filter === "energy" && cluster.themeId !== "energy") return false;
    if (filter === "ai" && cluster.themeId !== "ai") return false;
    if (filter === "leading" && cluster.discovery.statusSignal !== "leading") return false;
    if (filter === "lagging" && cluster.discovery.statusSignal !== "lagging") return false;

    if (normalizedQuery) {
      const leadText = cluster.discovery.leadTickers
        .map((s) => `${s.ticker} ${s.name}`)
        .join(" ");
      const hay = `${cluster.title} ${cluster.brief} ${cluster.discovery.momentumBadge} ${cluster.themeShortTitle} ${leadText}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  };

  const leadingList = useMemo(
    () =>
      data.themeDiscovery.leadingIds
        .map((id) => subThemeMap.get(id))
        .filter((c): c is Cluster => c !== undefined && matchesCluster(c)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.themeDiscovery.leadingIds, subThemeMap, filter, normalizedQuery]
  );

  const laggingList = useMemo(
    () =>
      data.themeDiscovery.laggingIds
        .map((id) => subThemeMap.get(id))
        .filter((c): c is Cluster => c !== undefined && matchesCluster(c)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.themeDiscovery.laggingIds, subThemeMap, filter, normalizedQuery]
  );

  const trendingList = useMemo(
    () =>
      data.themeDiscovery.trendingIds
        .map((id) => subThemeMap.get(id))
        .filter((c): c is Cluster => c !== undefined && matchesCluster(c)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.themeDiscovery.trendingIds, subThemeMap, filter, normalizedQuery]
  );

  const atlasMainThemes = useMemo(() => {
    if (normalizedQuery) return [];
    if (filter === "leading" || filter === "lagging") return [];
    return data.themes.filter((t) => {
      if (filter === "energy") return t.id === "energy";
      if (filter === "ai") return t.id === "ai";
      return true;
    });
  }, [data.themes, filter, normalizedQuery]);

  const energyCount = data.subThemes.filter((c) => c.themeId === "energy").length;
  const aiCount = data.subThemes.filter((c) => c.themeId === "ai").length;

  const filterChips: Array<{ id: DiscoveryFilterKey; label: string }> = [
    { id: "all", label: `全部題材 (${data.subThemes.length})` },
    { id: "energy", label: `能源與 AI 電力 (${energyCount})` },
    { id: "ai", label: `AI 算力供應鏈 (${aiCount})` },
    { id: "leading", label: `核心領漲 (${data.themeDiscovery.leadingIds.length})` },
    { id: "lagging", label: `警戒分化 (${data.themeDiscovery.laggingIds.length})` },
  ];

  const renderSpotCard = (
    cluster: Cluster,
    variant: "leading" | "lagging" | "trending",
    leaderLabel: string
  ) => {
    const badgeCls =
      variant === "leading"
        ? "status-badge--core"
        : variant === "lagging"
          ? "status-badge--marginalized"
          : "status-badge--spillover";
    const href = `/themes/${cluster.themeId}?tab=matrix&cluster=${encodeURIComponent(cluster.id)}`;

    return (
      <article
        key={cluster.id}
        className={`theme-spot-card theme-spot-card--${variant}`}
        onClick={() => router.push(href)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="theme-card-top">
            <div className="theme-card-badges">
              <span className={`status-badge ${badgeCls}`}>{cluster.discovery.momentumBadge}</span>
              <span className="caption-meta">{cluster.themeShortTitle}</span>
            </div>
            <Link
              href={href}
              className="arrow-square-btn arrow-square-btn--ghost"
              aria-label={`進入 ${cluster.title}`}
              onClick={(e) => e.stopPropagation()}
            >
              ↗
            </Link>
          </div>
          <h3 className="theme-spot-title">
            <Link href={href} onClick={(e) => e.stopPropagation()}>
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

  const renderCompactCard = (
    cluster: Cluster,
    variant: "leading" | "lagging" | "trending",
    leaderLabel: string
  ) => {
    const badgeCls =
      variant === "leading"
        ? "status-badge--core"
        : variant === "lagging"
          ? "status-badge--marginalized"
          : "status-badge--spillover";
    const href = `/themes/${cluster.themeId}?tab=matrix&cluster=${encodeURIComponent(cluster.id)}`;

    return (
      <article
        key={cluster.id}
        className={`theme-compact-card theme-compact-card--${variant}`}
        onClick={() => router.push(href)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <div className="theme-card-top">
            <span className={`status-badge ${badgeCls}`}>{cluster.discovery.momentumBadge}</span>
            <span className="caption-meta font-mono tabular-nums">{cluster.discovery.stockCount} 檔</span>
          </div>
          <div className="theme-compact-title">
            <Link href={href} onClick={(e) => e.stopPropagation()}>
              {cluster.title}
            </Link>
          </div>
          <div className="theme-compact-meta">
            <span>{cluster.themeShortTitle}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">均權 {cluster.discovery.avgWeight}</span>
          </div>
        </div>
        <div className="theme-compact-leaders">
          <span className="caption-meta">{leaderLabel}：</span>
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
      </article>
    );
  };

  const renderAtlasMainCard = (theme: ThemeSummaryItem) => {
    const href = `/themes/${theme.slug}`;
    return (
      <article
        key={theme.id}
        className="theme-spot-card theme-spot-card--atlas"
        onClick={() => router.push(href)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="theme-card-top">
            <div className="theme-card-badges">
              <span className="status-badge status-badge--core">
                完整產業主軸 · {theme.kpiHighlight}
              </span>
              <span className="caption-meta font-mono">{theme.stats.clusterCount} 題材</span>
            </div>
            <Link
              href={href}
              className="arrow-square-btn arrow-square-btn--ghost"
              aria-label={`進入 ${theme.shortTitle} 主軸頁`}
              onClick={(e) => e.stopPropagation()}
            >
              ↗
            </Link>
          </div>
          <h3 className="theme-spot-title">
            <Link href={href} onClick={(e) => e.stopPropagation()}>
              {theme.shortTitle}
            </Link>
          </h3>
          <p className="theme-spot-brief">
            {theme.subtitle} — {theme.kpi.label}：{theme.kpi.meta}
          </p>
        </div>
        <div className="theme-card-footer">
          <span className="caption-meta font-mono tabular-nums">
            共 {theme.stats.totalStocks} 檔（美 {theme.stats.usStocks} / 台 {theme.stats.twStocks}）· 核心通吃 {theme.stats.byStatus.core} 檔
          </span>
          <Link
            href={href}
            className="text-sm"
            style={{ fontWeight: 600, color: "var(--md-sys-color-on-tertiary-container)" }}
            onClick={(e) => e.stopPropagation()}
          >
            檢視完整圖譜 →
          </Link>
        </div>
      </article>
    );
  };

  const isEmpty = leadingList.length === 0 && laggingList.length === 0 && trendingList.length === 0;

  return (
    <div className="container">
      {/* 頁首 */}
      <section style={{ paddingTop: "var(--space-10)", paddingBottom: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <span className="eyebrow">THEME DISCOVERY · {data.meta.asOf}</span>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <h1 className="page-title">探索更多潛力題材</h1>
          <button
            type="button"
            className="info-trigger"
            onClick={() => openInfoModal("themes-discovery")}
            aria-label="題材分類與排序說明"
          >
            i
          </button>
        </div>
        <p className="md-type-body" style={{ maxWidth: "68ch" }}>
          由台美 {data.subThemes.length} 個細分產業族群即時歸納動能強弱與跨市場關聯熱度，點擊任一題材進入供應鏈清冊與拓撲圖。
        </p>
      </section>

      {/* 篩選晶片與搜尋列 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-3)",
          padding: "var(--space-4) 0",
          borderBottom: "1px solid var(--md-sys-color-outline-variant)",
          marginBottom: "var(--space-2)",
        }}
      >
        <div className="md-chips filter-pills" role="group" aria-label="題材分類篩選">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                onClick={() => setFilter(chip.id)}
                aria-pressed={active}
              >
                {active && <span className="md-check-mark" aria-hidden="true">✓</span>}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        <div className="search-field md-search-bar">
          <span className="search-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="search"
            className="search-input md-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜尋產業題材名稱或代表個股"
            title="搜尋題材名稱、訊號或代表股"
          />
          {!query && (
            <span
              style={{
                position: "absolute",
                left: "40px",
                right: "16px",
                top: "50%",
                transform: "translateY(-50%)",
                fontSize: "var(--text-meta)",
                color: "var(--ink-muted)",
                pointerEvents: "none",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              搜尋題材名稱、訊號或代表股
            </span>
          )}
        </div>
      </div>

      {/* 空狀態 */}
      {isEmpty ? (
        <div className="state-panel" style={{ marginTop: "var(--space-6)" }}>
          <h3 className="card-title">查無吻合條件的產業題材</h3>
          <p className="md-type-body">請調整搜尋關鍵字或分類篩選，探索全部 {data.subThemes.length} 個台美細分題材。</p>
          <button
            type="button"
            className="md-btn md-btn-outlined"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
          >
            重置題材篩選
          </button>
        </div>
      ) : (
        <>
          {/* 區塊 1：強勢領漲與核心動能 */}
          {leadingList.length > 0 && (
            <section className="discovery-section">
              <div className="discovery-section-head">
                <div className="discovery-section-title-group">
                  <span className="discovery-signal-dot discovery-signal-dot--leading" aria-hidden="true" />
                  <h2 className="section-heading">強勢領漲與核心動能</h2>
                </div>
                <span className="discovery-count">
                  {leadingList.length} 個強勢題材 · 依核心佔比與權重排序
                </span>
              </div>

              <div className="discovery-bento">
                {(expanded.leading || Boolean(normalizedQuery) ? leadingList : leadingList.slice(0, 5)).map(
                  (cluster, idx) =>
                    idx < 2
                      ? renderSpotCard(cluster, "leading", "核心龍頭")
                      : renderCompactCard(cluster, "leading", "核心龍頭")
                )}
              </div>

              {leadingList.length > 5 && !normalizedQuery && (
                <div className="discovery-expand-row">
                  <button
                    type="button"
                    className="discovery-expand-btn"
                    onClick={() => setExpanded((prev) => ({ ...prev, leading: !prev.leading }))}
                  >
                    {expanded.leading
                      ? "收合強勢題材列表 ↑"
                      : `查看更多強勢題材（尚餘 ${leadingList.length - 5} 個）↓`}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* 區塊 2：弱勢修正與警戒分化 */}
          {laggingList.length > 0 && (
            <section className="discovery-section">
              <div className="discovery-section-head">
                <div className="discovery-section-title-group">
                  <span className="discovery-signal-dot discovery-signal-dot--lagging" aria-hidden="true" />
                  <h2 className="section-heading">弱勢修正與警戒分化</h2>
                </div>
                <span className="discovery-count">
                  {laggingList.length} 個修正警戒題材 · 估值回撤與履約風險
                </span>
              </div>

              <div className="discovery-bento">
                {(expanded.lagging || Boolean(normalizedQuery) ? laggingList : laggingList.slice(0, 5)).map(
                  (cluster, idx) =>
                    idx < 2
                      ? renderSpotCard(cluster, "lagging", "連動焦點")
                      : renderCompactCard(cluster, "lagging", "連動焦點")
                )}
              </div>

              {laggingList.length > 5 && !normalizedQuery && (
                <div className="discovery-expand-row">
                  <button
                    type="button"
                    className="discovery-expand-btn"
                    onClick={() => setExpanded((prev) => ({ ...prev, lagging: !prev.lagging }))}
                  >
                    {expanded.lagging
                      ? "收合警戒題材列表 ↑"
                      : `查看更多警戒題材（尚餘 ${laggingList.length - 5} 個）↓`}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* 區塊 3：其他人也在看的焦點題材 */}
          {(trendingList.length > 0 || atlasMainThemes.length > 0) && (
            <section className="discovery-section" style={{ paddingBottom: "var(--space-10)" }}>
              <div className="discovery-section-head">
                <div className="discovery-section-title-group">
                  <span className="discovery-signal-dot discovery-signal-dot--trending" aria-hidden="true" />
                  <h2 className="section-heading">其他人也在看的焦點題材</h2>
                </div>
                <span className="discovery-count">
                  {trendingList.length} 個跨市場題材 · 依供應鏈關聯熱度排序
                </span>
              </div>

              <div className="discovery-bento">
                {atlasMainThemes.map((t) => renderAtlasMainCard(t))}
                {(expanded.trending || Boolean(normalizedQuery) ? trendingList : trendingList.slice(0, 6)).map(
                  (cluster) => renderCompactCard(cluster, "trending", "焦點代表")
                )}
              </div>

              {trendingList.length > 6 && !normalizedQuery && (
                <div className="discovery-expand-row">
                  <button
                    type="button"
                    className="discovery-expand-btn"
                    onClick={() => setExpanded((prev) => ({ ...prev, trending: !prev.trending }))}
                  >
                    {expanded.trending
                      ? "收合焦點題材列表 ↑"
                      : `查看更多題材（尚餘 ${trendingList.length - 6} 個）↓`}
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
