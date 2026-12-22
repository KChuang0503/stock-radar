"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { useAppShell } from "@/components/shell/AppShellContext";
import type {
  Cluster,
  Market,
  OrderStatus,
  Theme,
  ThemeDetailStock,
  TierId,
} from "@/lib/types";

type MarketFilter = "ALL" | Market;
type StatusFilter = "ALL" | OrderStatus;
type TierFilter = "ALL" | TierId;
type MatrixSort = "weight_desc" | "weight_asc" | "ticker_asc";

const PAGE_SIZE = 20;

const STATUS_RAIL_COLOR: Record<OrderStatus, string> = {
  core: "var(--status-core)",
  spillover: "var(--status-spillover)",
  marginalized: "var(--status-marginal)",
};

interface ThemeMatrixTabProps {
  theme: Theme;
  clusters: Cluster[];
  stocks: ThemeDetailStock[];
  statusLabels: Record<OrderStatus, string>;
  activeClusterId: string;
  onClusterChange: (nextClusterId: string) => void;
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

export function ThemeMatrixTab({
  theme,
  clusters,
  stocks,
  statusLabels,
  activeClusterId,
  onClusterChange,
}: ThemeMatrixTabProps) {
  const { openStockDrawer, isStarred, toggleStar } = useAppShell();

  const [marketFilter, setMarketFilter] = useState<MarketFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");
  const [query, setQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<MatrixSort>("weight_desc");
  const [page, setPage] = useState<number>(1);
  const [showAll, setShowAll] = useState<boolean>(false);

  const tierMap = useMemo(() => {
    const map = new Map<TierId, { name: string; stageLabel: string }>();
    for (const t of theme.tiers) {
      map.set(t.id, { name: t.name, stageLabel: t.stageLabel });
    }
    return map;
  }, [theme.tiers]);

  const clusterMap = useMemo(() => {
    const map = new Map<string, Cluster>();
    for (const c of clusters) {
      map.set(c.id, c);
    }
    return map;
  }, [clusters]);

  const activeCluster =
    activeClusterId !== "ALL" ? clusterMap.get(activeClusterId) ?? null : null;

  const filteredRows = useMemo(() => {
    const kw = query.trim().toLowerCase();
    const list = stocks.filter((st) => {
      if (activeClusterId !== "ALL" && st.clusterId !== activeClusterId) {
        return false;
      }
      if (marketFilter !== "ALL" && st.market !== marketFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && st.orderStatus !== statusFilter) {
        return false;
      }
      if (tierFilter !== "ALL" && st.tier !== tierFilter) {
        return false;
      }
      if (kw.length > 0) {
        const hay =
          `${st.ticker} ${st.name} ${st.segment} ${st.orderVerdict} ${st.statusBadge}`.toLowerCase();
        if (!hay.includes(kw)) {
          return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "weight_asc") {
        if (a.weight !== b.weight) return a.weight - b.weight;
        return a.ticker.localeCompare(b.ticker);
      }
      if (sortBy === "ticker_asc") {
        return a.ticker.localeCompare(b.ticker);
      }
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.ticker.localeCompare(b.ticker);
    });

    return list;
  }, [
    stocks,
    activeClusterId,
    marketFilter,
    statusFilter,
    tierFilter,
    query,
    sortBy,
  ]);

  const totalRows = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleRows = useMemo(() => {
    if (showAll) return filteredRows;
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage, showAll]);

  const hasActiveFilter =
    marketFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    tierFilter !== "ALL" ||
    activeClusterId !== "ALL" ||
    query.trim().length > 0;

  const handleResetFilters = () => {
    setMarketFilter("ALL");
    setStatusFilter("ALL");
    setTierFilter("ALL");
    setQuery("");
    setSortBy("weight_desc");
    setPage(1);
    if (activeClusterId !== "ALL") {
      onClusterChange("ALL");
    }
  };

  const handleRowKeyDown = (
    e: KeyboardEvent<HTMLElement>,
    slug: string
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openStockDrawer(slug, theme.id);
    }
  };

  const rangeStart = totalRows === 0 ? 0 : showAll ? 1 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd =
    totalRows === 0 ? 0 : showAll ? totalRows : Math.min(safePage * PAGE_SIZE, totalRows);

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    for (let i = 1; i <= totalPages; i += 1) {
      pages.push(i);
    }
    return pages;
  }, [totalPages]);

  return (
    <section aria-label="吃單矩陣清冊">
      {activeCluster && (
        <div className="active-cluster-banner">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
              minWidth: 0,
            }}
          >
            <span className="md-chip is-selected" style={{ pointerEvents: "none" }}>
              ✓ 已聚焦細分題材
            </span>
            <strong className="text-sm">{activeCluster.title}</strong>
            <span className="caption-meta">{activeCluster.brief}</span>
          </div>
          <button
            type="button"
            className="md-btn md-btn-outlined btn-compact"
            onClick={() => {
              setPage(1);
              onClusterChange("ALL");
            }}
          >
            檢視全部 {theme.stats.totalStocks} 檔 ×
          </button>
        </div>
      )}

      <div className="filter-toolbar">
        <div className="filter-toolbar-group">
          <div className="md-chips filter-pills" role="group" aria-label="市場篩選">
            {(
              [
                { value: "ALL", label: "全部市場" },
                { value: "US", label: "美股 US" },
                { value: "TW", label: "台股 TW" },
              ] as const
            ).map((opt) => {
              const active = marketFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setMarketFilter(opt.value);
                    setPage(1);
                  }}
                >
                  {active && (
                    <span className="md-check-mark" aria-hidden="true">
                      ✓
                    </span>
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="md-chips filter-pills" role="group" aria-label="訂單位階篩選">
            {(
              [
                { value: "ALL", label: "全部位階" },
                { value: "core", label: "核心通吃" },
                { value: "spillover", label: "外溢分食" },
                { value: "marginalized", label: "邊緣化警戒" },
              ] as const
            ).map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`md-chip filter-pill${active ? " is-active is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(opt.value);
                    setPage(1);
                  }}
                >
                  {active && (
                    <span className="md-check-mark" aria-hidden="true">
                      ✓
                    </span>
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-toolbar-group">
          <select
            className="select-field"
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value as TierFilter);
              setPage(1);
            }}
            aria-label="依層級篩選"
          >
            <option value="ALL">全部層級</option>
            {theme.tiers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            className="select-field"
            value={activeClusterId}
            onChange={(e) => {
              setPage(1);
              onClusterChange(e.target.value);
            }}
            aria-label="依細分題材篩選"
          >
            <option value="ALL">全部細分題材（{clusters.length}）</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}（{c.stockKeys.length} 檔）
              </option>
            ))}
          </select>

          <div className={`search-field md-search-bar${query ? " has-value" : ""}`}>
            <span className="search-icon" aria-hidden="true">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="text"
              className="search-input md-search-input"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="搜尋代碼、公司或領域"
              aria-label="搜尋標的代碼、公司名稱或細分領域"
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="清除搜尋關鍵字"
              >
                ×
              </button>
            )}
          </div>

          <select
            className="select-field"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as MatrixSort);
              setPage(1);
            }}
            aria-label="排序方式"
          >
            <option value="weight_desc">權重高 → 低</option>
            <option value="weight_asc">權重低 → 高</option>
            <option value="ticker_asc">代碼升冪</option>
          </select>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "var(--space-3)",
          flexWrap: "wrap",
        }}
      >
        <span className="caption-meta font-mono tabular-nums">
          顯示 {rangeStart}–{rangeEnd} / 符合 {totalRows} 檔（本主題共 {theme.stats.totalStocks} 檔）
        </span>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {totalRows > PAGE_SIZE && (
            <button
              type="button"
              className="md-btn md-btn-text btn-compact"
              onClick={() => {
                setShowAll((prev) => !prev);
                setPage(1);
              }}
            >
              {showAll ? `分頁檢視（每頁 ${PAGE_SIZE} 筆）` : `顯示全部 ${totalRows} 筆`}
            </button>
          )}
          {hasActiveFilter && (
            <button
              type="button"
              className="md-btn md-btn-outlined btn-compact"
              onClick={handleResetFilters}
            >
              重設篩選
            </button>
          )}
        </div>
      </div>

      {totalRows === 0 ? (
        <div className="state-panel" style={{ padding: "var(--space-10) var(--space-5)" }}>
          <div className="state-panel-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <h3 className="card-title">目前條件無吻合標的</h3>
          <p className="md-type-body">請調整細分題材、市場、位階、層級或關鍵字條件。</p>
          <button
            type="button"
            className="md-btn md-btn-outlined"
            onClick={handleResetFilters}
          >
            重設全部篩選
          </button>
        </div>
      ) : (
        <>
          {/* 桌機版（>= 1025px）：5 欄 table-layout: fixed 零橫向滾動表，點擊整列開啟 L2 快覽抽屜 */}
          <div className="stock-list-desktop">
            <div className="editorial-table-wrap">
              <table className="editorial-table editorial-table--clean data-table">
                <colgroup>
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "28%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ verticalAlign: "middle" }}>標的 / 細分領域</th>
                    <th style={{ verticalAlign: "middle" }}>訂單位階</th>
                    <th style={{ verticalAlign: "middle" }}>層級 / 族群</th>
                    <th style={{ verticalAlign: "middle" }}>L1 一句話定性</th>
                    <th style={{ verticalAlign: "middle" }}>權重</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((st) => {
                    const tierInfo = tierMap.get(st.tier);
                    const clusterInfo = clusterMap.get(st.clusterId);
                    const starred = isStarred(st.key);
                    const tierShort = tierInfo ? tierInfo.name.split("·")[0].trim() : st.tier;

                    return (
                      <tr
                        key={st.key}
                        className="is-clickable"
                        tabIndex={0}
                        role="button"
                        aria-label={`檢視 ${st.ticker} ${st.name} 快覽摘要`}
                        onClick={() => openStockDrawer(st.slug, theme.id)}
                        onKeyDown={(e) => handleRowKeyDown(e, st.slug)}
                      >
                        <td style={{ verticalAlign: "middle" }}>
                          <div className="rail-cell">
                            <span
                              className={`status-rail status-rail--${st.orderStatus}`}
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              className={`star-btn-circle${starred ? " is-starred" : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleStar(st.key);
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                              aria-label={starred ? `移出自選 ${st.name}` : `加入自選 ${st.name}`}
                              aria-pressed={starred}
                            >
                              <StarIcon filled={starred} />
                            </button>
                            <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <span className={`market-tag market-tag--${st.market.toLowerCase()}`}>
                                  {st.market}
                                </span>
                                <span
                                  className="font-mono"
                                  style={{
                                    fontSize: "var(--text-meta)",
                                    fontWeight: 700,
                                    color: "var(--md-sys-color-on-surface)",
                                  }}
                                >
                                  {st.ticker}
                                </span>
                                <span className="rail-cell-title">{st.name}</span>
                              </div>
                              <div className="rail-cell-sub">{st.segment}</div>
                            </div>
                          </div>
                        </td>

                        <td style={{ verticalAlign: "middle" }}>
                          <div
                            style={{
                              display: "inline-flex",
                              flexDirection: "column",
                              gap: "4px",
                              alignItems: "flex-start",
                            }}
                          >
                            <span className={`status-badge status-badge--${st.orderStatus}`}>
                              {statusLabels[st.orderStatus] ?? st.orderStatus}
                            </span>
                            <span className="caption-meta">{st.statusBadge}</span>
                          </div>
                        </td>

                        <td style={{ verticalAlign: "middle" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span
                              className="text-sm"
                              style={{ color: "var(--md-sys-color-on-surface)" }}
                            >
                              {tierShort}
                            </span>
                            <span className="caption-meta">
                              {clusterInfo ? clusterInfo.title : tierInfo?.stageLabel ?? ""}
                            </span>
                          </div>
                        </td>

                        <td style={{ verticalAlign: "middle" }}>
                          <div className="verdict-cell-text">{st.orderVerdict}</div>
                        </td>

                        <td style={{ verticalAlign: "middle" }}>
                          <div className="weight-cell">
                            <span className="weight-num">{st.weight}</span>
                            <div className="weight-bar" aria-hidden="true">
                              <div
                                className={`weight-bar-fill weight-bar-fill--${st.orderStatus}`}
                                style={{ width: `${Math.min(100, Math.max(0, st.weight))}%` }}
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

          {/* 平板與手機版（<= 1024px）：結構化零橫向滾動卡片清單，點擊整卡開啟 L2 快覽抽屜 */}
          <div className="stock-list-compact" aria-label="吃單矩陣卡片清單">
            {visibleRows.map((st) => {
              const tierInfo = tierMap.get(st.tier);
              const clusterInfo = clusterMap.get(st.clusterId);
              const starred = isStarred(st.key);
              const tierShort = tierInfo ? tierInfo.name.split("·")[0].trim() : st.tier;
              const clusterLabel = clusterInfo
                ? clusterInfo.title
                : tierInfo?.stageLabel ?? "";

              return (
                <article
                  key={st.key}
                  className={`stock-compact-card stock-compact-card--${st.orderStatus}`}
                  style={{ borderLeftColor: STATUS_RAIL_COLOR[st.orderStatus] }}
                  tabIndex={0}
                  role="button"
                  aria-label={`檢視 ${st.ticker} ${st.name} 快覽摘要`}
                  onClick={() => openStockDrawer(st.slug, theme.id)}
                  onKeyDown={(e) => handleRowKeyDown(e, st.slug)}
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
                        onKeyDown={(e) => e.stopPropagation()}
                        aria-label={starred ? `移出自選 ${st.name}` : `加入自選 ${st.name}`}
                        aria-pressed={starred}
                      >
                        <StarIcon filled={starred} />
                      </button>

                      <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span className={`market-tag market-tag--${st.market.toLowerCase()}`}>
                            {st.market}
                          </span>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: "var(--text-meta)",
                              fontWeight: 700,
                              color: "var(--md-sys-color-on-surface)",
                            }}
                          >
                            {st.ticker}
                          </span>
                          <span className="rail-cell-title">{st.name}</span>
                        </div>
                        <div className="rail-cell-sub">{st.segment}</div>
                      </div>
                    </div>

                    <div className="stock-compact-meta-top">
                      <span className={`status-badge status-badge--${st.orderStatus}`}>
                        {statusLabels[st.orderStatus] ?? st.orderStatus}
                      </span>
                      <span className="caption-meta">
                        {tierShort}
                        {clusterLabel ? ` · ${clusterLabel}` : ""}
                      </span>
                    </div>
                  </div>

                  <p className="stock-compact-verdict">{st.orderVerdict}</p>

                  <div className="stock-compact-weight">
                    <span className="caption-meta">影響力權重</span>
                    <span className="weight-num">{st.weight}</span>
                    <div className="weight-bar" aria-hidden="true" style={{ flex: "1 1 80px" }}>
                      <div
                        className={`weight-bar-fill weight-bar-fill--${st.orderStatus}`}
                        style={{ width: `${Math.min(100, Math.max(0, st.weight))}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {!showAll && totalPages > 1 && (
            <nav className="pagination-bar" aria-label="矩陣清冊分頁">
              <span className="pagination-info font-mono tabular-nums">
                第 {safePage} / {totalPages} 頁 · 共 {totalRows} 檔
              </span>

              <div className="pagination-controls">
                <button
                  type="button"
                  className="md-btn md-btn-outlined btn-compact"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← 上一頁
                </button>

                {pageNumbers.map((num) => {
                  const isCurrent = num === safePage;
                  return (
                    <button
                      key={num}
                      type="button"
                      className={`md-btn btn-compact font-mono tabular-nums ${
                        isCurrent ? "md-btn-filled" : "md-btn-outlined"
                      }`}
                      aria-current={isCurrent ? "page" : undefined}
                      onClick={() => setPage(num)}
                      style={{ minWidth: "40px", paddingInline: "10px" }}
                    >
                      {num}
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="md-btn md-btn-outlined btn-compact"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  下一頁 →
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
