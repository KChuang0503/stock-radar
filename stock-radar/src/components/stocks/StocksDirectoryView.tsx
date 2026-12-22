"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type {
  Cluster,
  Market,
  OrderStatus,
  StockMaster,
  StockSortOption,
  StocksListResponse,
  ThemeId,
  ThemeSummaryItem,
} from "@/lib/types";
import { useAppShell } from "@/components/shell/AppShellContext";

interface StocksDirectoryViewProps {
  stocksData: StocksListResponse;
  clusters: Cluster[];
  themes: ThemeSummaryItem[];
}

type ViewMode = "directory" | "table";

const MAX_VISIBLE_THEME_CHIPS = 4;
const MAX_ROW_THEMES = 4;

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

export function StocksDirectoryView({ stocksData, clusters, themes }: StocksDirectoryViewProps) {
  const { openInfoModal, openStockDrawer, isStarred, toggleStar } = useAppShell();
  const [viewMode, setViewMode] = useState<ViewMode>("directory");
  const [market, setMarket] = useState<"ALL" | Market>("ALL");
  const [status, setStatus] = useState<"ALL" | OrderStatus>("ALL");
  const [selectedThemes, setSelectedThemes] = useState<ThemeId[]>([]);
  const [showAllThemes, setShowAllThemes] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<StockSortOption>("weight_desc");

  const toggleThemeSelection = (tid: ThemeId) => {
    setSelectedThemes((prev) =>
      prev.includes(tid) ? prev.filter((item) => item !== tid) : [...prev, tid]
    );
  };

  const visibleThemeChips = useMemo(() => {
    if (showAllThemes || themes.length <= MAX_VISIBLE_THEME_CHIPS) {
      return themes;
    }
    const base = themes.slice(0, MAX_VISIBLE_THEME_CHIPS);
    const baseIds = new Set(base.map((t) => t.id));
    const extraSelected = themes.filter(
      (t) => !baseIds.has(t.id) && selectedThemes.includes(t.id)
    );
    return [...base, ...extraSelected];
  }, [themes, showAllThemes, selectedThemes]);

  const hiddenThemeCount = Math.max(0, themes.length - visibleThemeChips.length);

  const themeTitleMap = useMemo(() => {
    const map: Record<ThemeId, string> = { energy: "能源與 AI 電力", ai: "AI 算力供應鏈" };
    for (const t of themes) {
      map[t.id] = t.shortTitle;
    }
    return map;
  }, [themes]);

  const filteredStocks = useMemo(() => {
    const kw = query.trim().toLowerCase();
    const list = stocksData.items.filter((st) => {
      if (market !== "ALL" && st.market !== market) return false;
      if (status !== "ALL" && st.primaryStatus !== status) return false;
      if (
        selectedThemes.length > 0 &&
        !st.themeIds.some((tid) => selectedThemes.includes(tid))
      ) {
        return false;
      }
      if (kw) {
        const hay = `${st.ticker} ${st.name} ${st.primarySegment} ${st.orderVerdict}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sort) {
        case "weight_asc":
          return a.maxWeight - b.maxWeight || a.ticker.localeCompare(b.ticker);
        case "ticker_asc":
          return a.ticker.localeCompare(b.ticker);
        case "ticker_desc":
          return b.ticker.localeCompare(a.ticker);
        case "name_asc":
          return a.name.localeCompare(b.name, "zh-Hant");
        case "weight_desc":
        default:
          return b.maxWeight - a.maxWeight || a.ticker.localeCompare(b.ticker);
      }
    });
    return sorted;
  }, [stocksData.items, market, status, selectedThemes, query, sort]);

  // 依主題 → 細分族群組織極簡多欄索引（跨多主題呈現時去重唯一）
  const directorySections = useMemo(() => {
    const filteredMap = new Map<string, StockMaster>();
    for (const st of filteredStocks) {
      filteredMap.set(st.key, st);
    }

    const targetThemes =
      selectedThemes.length === 0
        ? themes
        : themes.filter((t) => selectedThemes.includes(t.id));

    const shouldDedupe = targetThemes.length > 1;
    const seen = new Set<string>();
    const sections: Array<{
      theme: ThemeSummaryItem;
      groups: Array<{ cluster: Cluster; items: StockMaster[] }>;
    }> = [];

    for (const theme of targetThemes) {
      const themeClusters = clusters.filter((c) => c.themeId === theme.id);
      const groups: Array<{ cluster: Cluster; items: StockMaster[] }> = [];

      for (const cluster of themeClusters) {
        const items: StockMaster[] = [];
        for (const stockKey of cluster.stockKeys) {
          const st = filteredMap.get(stockKey);
          if (!st) continue;
          if (shouldDedupe && seen.has(stockKey)) continue;
          seen.add(stockKey);
          items.push(st);
        }
        items.sort((a, b) => b.maxWeight - a.maxWeight);
        if (items.length > 0) {
          groups.push({ cluster, items });
        }
      }
      if (groups.length > 0) {
        sections.push({ theme, groups });
      }
    }

    return sections;
  }, [filteredStocks, selectedThemes, themes, clusters]);

  const hasActiveFilter =
    market !== "ALL" || status !== "ALL" || selectedThemes.length > 0 || Boolean(query.trim());

  const resetAll = () => {
    setMarket("ALL");
    setStatus("ALL");
    setSelectedThemes([]);
    setQuery("");
    setSort("weight_desc");
  };

  return (
    <div className="container">
      {/* 頁首＋雙視角切換 */}
      <section
        style={{
          paddingTop: "var(--space-10)",
          paddingBottom: "var(--space-5)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "var(--space-5)",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span className="eyebrow">
            MASTER DIRECTORY · {stocksData.total} UNIQUE ENTITIES
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <h1 className="page-title">全站跨市場個股索引</h1>
            <button
              type="button"
              className="info-trigger"
              onClick={() => openInfoModal("directory")}
              aria-label="索引去重規則說明"
            >
              i
            </button>
          </div>
        </div>

        <div className="md-segmented pill-switch" role="group" aria-label="索引顯示模式">
          <button
            type="button"
            className={`md-segmented-btn pill-switch-btn${viewMode === "directory" ? " is-active" : ""}`}
            onClick={() => setViewMode("directory")}
            aria-pressed={viewMode === "directory"}
          >
            {viewMode === "directory" && <span className="md-check-mark" aria-hidden="true">✓</span>}
            <span>極簡多欄索引</span>
          </button>
          <button
            type="button"
            className={`md-segmented-btn pill-switch-btn${viewMode === "table" ? " is-active" : ""}`}
            onClick={() => setViewMode("table")}
            aria-pressed={viewMode === "table"}
          >
            {viewMode === "table" && <span className="md-check-mark" aria-hidden="true">✓</span>}
            <span>權重清冊表格</span>
          </button>
        </div>
      </section>

      {/* 多維篩選列 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "var(--space-3)",
          padding: "var(--space-4) 0",
          borderTop: "1px solid var(--md-sys-color-outline-variant)",
          borderBottom: "1px solid var(--md-sys-color-outline-variant)",
          marginBottom: "var(--space-4)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          <div className="md-chips filter-pills" role="group" aria-label="市場篩選">
            {(
              [
                { id: "ALL", label: `全部 (${stocksData.total})` },
                { id: "US", label: `美股 US (${stocksData.facets.byMarket.US})` },
                { id: "TW", label: `台股 TW (${stocksData.facets.byMarket.TW})` },
              ] as const
            ).map((opt) => {
              const active = market === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                  onClick={() => setMarket(opt.id)}
                  aria-pressed={active}
                >
                  {active && <span className="md-check-mark" aria-hidden="true">✓</span>}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="md-chips filter-pills" role="group" aria-label="訂單位階篩選">
            {(
              [
                { id: "ALL", label: "全部位階" },
                { id: "core", label: `核心通吃 (${stocksData.facets.byStatus.core})` },
                { id: "spillover", label: `外溢分食 (${stocksData.facets.byStatus.spillover})` },
                { id: "marginalized", label: `邊緣化警戒 (${stocksData.facets.byStatus.marginalized})` },
              ] as const
            ).map((opt) => {
              const active = status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                  onClick={() => setStatus(opt.id)}
                  aria-pressed={active}
                >
                  {active && <span className="md-check-mark" aria-hidden="true">✓</span>}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="md-chips filter-pills" role="group" aria-label="產業主題多選篩選">
            <button
              type="button"
              className={`md-chip filter-pill${selectedThemes.length === 0 ? " is-active is-selected" : ""}`}
              onClick={() => setSelectedThemes([])}
              aria-pressed={selectedThemes.length === 0}
            >
              {selectedThemes.length === 0 && <span className="md-check-mark" aria-hidden="true">✓</span>}
              <span>全部主題</span>
            </button>
            {visibleThemeChips.map((themeItem) => {
              const active = selectedThemes.includes(themeItem.id);
              return (
                <button
                  key={themeItem.id}
                  type="button"
                  className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                  onClick={() => toggleThemeSelection(themeItem.id)}
                  aria-pressed={active}
                >
                  {active && <span className="md-check-mark" aria-hidden="true">✓</span>}
                  <span>{themeItem.shortTitle}</span>
                </button>
              );
            })}
            {themes.length > MAX_VISIBLE_THEME_CHIPS && (
              <button
                type="button"
                className="md-chip filter-pill md-chip--assist"
                onClick={() => setShowAllThemes((prev) => !prev)}
                aria-expanded={showAllThemes}
              >
                <span>
                  {showAllThemes ? "收合主題" : `+ 更多主題（${hiddenThemeCount}）`}
                </span>
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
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
              aria-label="搜尋全站個股代碼或名稱"
              title="搜尋代碼、公司名或細分領域"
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
                搜尋代碼、公司名或領域
              </span>
            )}
          </div>

          <select
            className="select-field"
            value={sort}
            onChange={(e) => setSort(e.target.value as StockSortOption)}
            aria-label="排序方式"
          >
            <option value="weight_desc">權重由高到低</option>
            <option value="weight_asc">權重由低到高</option>
            <option value="ticker_asc">代碼升冪</option>
            <option value="name_asc">名稱升冪</option>
          </select>
        </div>
      </div>

      {/* 篩選計數列 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "var(--space-4)",
        }}
      >
        <span className="caption-meta font-mono tabular-nums">
          符合條件 {filteredStocks.length} / {stocksData.total} 檔唯一主檔
        </span>
        {hasActiveFilter && (
          <button type="button" className="md-btn md-btn-text" onClick={resetAll}>
            重設全部篩選
          </button>
        )}
      </div>

      {/* 內容呈現：空狀態 / 極簡多欄索引 / 權重清冊表格 */}
      {filteredStocks.length === 0 ? (
        <div className="state-panel" style={{ marginBottom: "var(--space-10)" }}>
          <h3 className="card-title">查無符合條件標的</h3>
          <p className="md-type-body">請調整市場、位階、主題或檢索關鍵字。</p>
          <button type="button" className="md-btn md-btn-outlined" onClick={resetAll}>
            恢復全站 116 檔索引
          </button>
        </div>
      ) : viewMode === "directory" ? (
        <div style={{ paddingBottom: "var(--space-12)" }}>
          {directorySections.map((sec) => (
            <section key={sec.theme.id} className="directory-section">
              <h3 className="directory-title">{sec.theme.shortTitle}</h3>
              <div className="directory-grid">
                {sec.groups.map((group) => (
                  <div key={group.cluster.id}>
                    <div className="directory-group-title">
                      {group.cluster.title} <span className="tab-count">{group.items.length}</span>
                    </div>
                    <ul className="directory-links">
                      {group.items.map((st) => (
                        <li key={st.key}>
                          <Link
                            href={`/stocks/${st.slug}`}
                            className="directory-link"
                            style={{ minHeight: "44px", alignItems: "center" }}
                          >
                            <span
                              style={{
                                display: "inline-block",
                                width: "7px",
                                height: "7px",
                                borderRadius: "9999px",
                                flexShrink: 0,
                                background:
                                  st.primaryStatus === "core"
                                    ? "var(--status-core)"
                                    : st.primaryStatus === "spillover"
                                      ? "var(--status-spillover)"
                                      : "var(--status-marginal)",
                              }}
                              aria-hidden="true"
                            />
                            <span
                              className="font-mono"
                              style={{ color: "var(--md-sys-color-on-surface)", fontWeight: 600, minWidth: "52px" }}
                            >
                              {st.ticker}
                            </span>
                            <span>{st.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div style={{ paddingBottom: "var(--space-12)" }}>
          {/* 桌機版（>= 1025px）：5 欄 table-layout: fixed 零橫向滾動，無冗餘操作欄 */}
          <div className="stock-list-desktop">
            <div className="editorial-table-wrap">
              <table className="editorial-table editorial-table--clean">
                <colgroup>
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "29%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ verticalAlign: "middle" }}>標的 / 細分領域</th>
                    <th style={{ verticalAlign: "middle" }}>訂單位階</th>
                    <th style={{ verticalAlign: "middle" }}>歸屬主題</th>
                    <th style={{ verticalAlign: "middle" }}>L1 一句話定性</th>
                    <th style={{ verticalAlign: "middle" }}>最高權重</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStocks.map((st) => {
                    const starred = isStarred(st.key);
                    const visibleRowThemes = st.themeIds.slice(0, MAX_ROW_THEMES);
                    const hiddenRowThemes = Math.max(0, st.themeIds.length - MAX_ROW_THEMES);
                    return (
                      <tr
                        key={st.key}
                        className="is-clickable"
                        role="button"
                        tabIndex={0}
                        onClick={() => openStockDrawer(st.slug, st.primaryThemeId)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openStockDrawer(st.slug, st.primaryThemeId);
                          }
                        }}
                      >
                        <td style={{ verticalAlign: "middle" }}>
                          <div className="rail-cell">
                            <span className={`status-rail status-rail--${st.primaryStatus}`} aria-hidden="true" />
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
                            <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <span className={`market-tag market-tag--${st.market.toLowerCase()}`}>{st.market}</span>
                                <span className="font-mono text-sm" style={{ fontWeight: 700, color: "var(--md-sys-color-on-surface)" }}>
                                  {st.ticker}
                                </span>
                                <span className="rail-cell-title">{st.name}</span>
                              </div>
                              <div className="rail-cell-sub">{st.primarySegment}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ verticalAlign: "middle" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                            <span className={`status-badge status-badge--${st.primaryStatus}`}>
                              {stocksData.meta.statusLabels[st.primaryStatus]}
                            </span>
                            <span className="caption-meta">{st.primaryStatusBadge}</span>
                          </div>
                        </td>
                        <td style={{ verticalAlign: "middle" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            {visibleRowThemes.map((tid) => (
                              <span key={tid} className="caption-meta" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                                {themeTitleMap[tid]}
                              </span>
                            ))}
                            {hiddenRowThemes > 0 && (
                              <span className="caption-meta font-mono">+{hiddenRowThemes}</span>
                            )}
                          </div>
                        </td>
                        <td style={{ verticalAlign: "middle" }}>
                          <div className="text-sm" style={{ color: "var(--md-sys-color-on-surface-variant)", lineHeight: 1.55 }}>
                            {st.orderVerdict}
                          </div>
                        </td>
                        <td style={{ verticalAlign: "middle" }}>
                          <div className="weight-cell">
                            <span className="weight-num">{st.maxWeight}</span>
                            <div className="weight-bar">
                              <div
                                className={`weight-bar-fill weight-bar-fill--${st.primaryStatus}`}
                                style={{ width: `${st.maxWeight}%` }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 平板與手機版（<= 1024px）：結構化卡片清單，零橫向滾動 */}
          <div className="stock-list-compact">
            {filteredStocks.map((st) => {
              const starred = isStarred(st.key);
              const visibleRowThemes = st.themeIds.slice(0, MAX_ROW_THEMES);
              const hiddenRowThemes = Math.max(0, st.themeIds.length - MAX_ROW_THEMES);
              const rowThemesLabel =
                visibleRowThemes.map((tid) => themeTitleMap[tid]).join(" · ") +
                (hiddenRowThemes > 0 ? ` +${hiddenRowThemes}` : "");
              return (
                <article
                  key={st.key}
                  className={`stock-compact-card stock-compact-card--${st.primaryStatus}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => openStockDrawer(st.slug, st.primaryThemeId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openStockDrawer(st.slug, st.primaryThemeId);
                    }
                  }}
                >
                  <div className="stock-compact-head">
                    <div className="stock-compact-title-group">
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
                      <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span className={`market-tag market-tag--${st.market.toLowerCase()}`}>{st.market}</span>
                          <span className="font-mono text-sm" style={{ fontWeight: 700, color: "var(--md-sys-color-on-surface)" }}>
                            {st.ticker}
                          </span>
                          <span className="rail-cell-title">{st.name}</span>
                        </div>
                        <div className="rail-cell-sub">{st.primarySegment}</div>
                      </div>
                    </div>

                    <div className="stock-compact-meta-top">
                      <span className={`status-badge status-badge--${st.primaryStatus}`}>
                        {stocksData.meta.statusLabels[st.primaryStatus]}
                      </span>
                      <span className="caption-meta">{rowThemesLabel}</span>
                    </div>
                  </div>

                  <p className="stock-compact-verdict">{st.orderVerdict}</p>

                  <div className="stock-compact-weight">
                    <span className="caption-meta" style={{ flexShrink: 0 }}>最高權重</span>
                    <span className="weight-num" style={{ flexShrink: 0 }}>{st.maxWeight}</span>
                    <div className="weight-bar">
                      <div
                        className={`weight-bar-fill weight-bar-fill--${st.primaryStatus}`}
                        style={{ width: `${st.maxWeight}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
