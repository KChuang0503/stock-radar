"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  OrderStatus,
  StockDetailMembership,
  StockDetailResponse,
  ThemeId,
} from "@/lib/types";
import { getRepository } from "@/lib/repository";
import {
  useAppShell,
  useAppShellInternal,
} from "@/components/shell/AppShellContext";

const STATUS_LABEL: Record<OrderStatus, string> = {
  core: "核心通吃",
  spillover: "外溢分食",
  marginalized: "邊緣化警戒",
};

export function StockQuickDrawer() {
  const { openStockDrawer, isStarred, toggleStar } = useAppShell();
  const { stockDrawerTarget, closeStockDrawer } = useAppShellInternal();

  const [data, setData] = useState<StockDetailResponse | null>(null);
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const isOpen = stockDrawerTarget !== null;

  useEffect(() => {
    if (!stockDrawerTarget) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    getRepository()
      .getStockDetail(stockDrawerTarget.stockSlug)
      .then((payload) => {
        if (cancelled) {
          return;
        }
        if (!payload) {
          setData(null);
          setErrorMsg("查無此個股摘要資料。");
          return;
        }
        setData(payload);
        const preferred =
          stockDrawerTarget.themeId &&
          payload.memberships.some(
            (m) => m.themeId === stockDrawerTarget.themeId
          )
            ? stockDrawerTarget.themeId
            : payload.memberships[0]?.themeId ?? null;
        setSelectedThemeId(preferred);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setErrorMsg("個股資料載入失敗，請重試。");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [stockDrawerTarget, retryTick]);

  const activeMembership: StockDetailMembership | null =
    data?.memberships.find((m) => m.themeId === selectedThemeId) ??
    data?.memberships[0] ??
    null;

  const filteredUpstream = (data?.upstreamRelations ?? [])
    .filter((r) => !activeMembership || r.themeId === activeMembership.themeId)
    .slice(0, 3);

  const filteredDownstream = (data?.downstreamRelations ?? [])
    .filter((r) => !activeMembership || r.themeId === activeMembership.themeId)
    .slice(0, 3);

  const starred = data ? isStarred(data.stock.key) : false;

  return (
    <>
      <div
        className={`detail-drawer-backdrop${isOpen ? " is-open" : ""}`}
        onClick={closeStockDrawer}
        aria-hidden={!isOpen}
      />
      <aside
        className={`detail-drawer md-side-sheet${isOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal={isOpen ? "true" : undefined}
        aria-label="個股 L2 摘要快覽"
        aria-hidden={!isOpen}
      >
        <div className="detail-drawer-head">
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
            {data ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span
                    className={`market-tag market-tag--${data.stock.market.toLowerCase()}`}
                  >
                    {data.stock.market}
                  </span>
                  <span className="font-mono" style={{ fontWeight: 700, fontSize: "15px" }}>
                    {data.stock.ticker}
                  </span>
                </div>
                <h3 className="card-title" style={{ wordBreak: "break-word" }}>
                  {data.stock.name}
                </h3>
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "220px" }}>
                <div className="skeleton-pulse skeleton-line" style={{ width: "45%" }} />
                <div className="skeleton-pulse skeleton-line--title" style={{ width: "85%" }} />
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            {data && (
              <button
                type="button"
                className={`star-btn-circle${starred ? " is-starred" : ""}`}
                onClick={() => toggleStar(data.stock.key)}
                aria-label={starred ? "移出自選追蹤" : "加入自選追蹤"}
                title={starred ? "移出自選追蹤" : "加入自選追蹤"}
                aria-pressed={starred}
                tabIndex={isOpen ? 0 : -1}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill={starred ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </button>
            )}
            <button
              type="button"
              className="md-icon-btn"
              onClick={closeStockDrawer}
              aria-label="關閉快覽抽屜"
              tabIndex={isOpen ? 0 : -1}
            >
              ×
            </button>
          </div>
        </div>

        <div className="detail-drawer-body">
          {loading && !data ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="skeleton-pulse skeleton-block" style={{ height: "72px" }} />
              <div className="skeleton-pulse skeleton-line" />
              <div className="skeleton-pulse skeleton-line" style={{ width: "85%" }} />
              <div className="skeleton-pulse skeleton-block" />
            </div>
          ) : errorMsg ? (
            <div className="state-panel state-panel--error">
              <p className="md-type-body">{errorMsg}</p>
              <button
                type="button"
                className="md-btn md-btn-outlined"
                onClick={() => setRetryTick((n) => n + 1)}
              >
                重新載入
              </button>
            </div>
          ) : data && activeMembership ? (
            <>
              {data.memberships.length > 1 && (
                <div
                  className="md-segmented"
                  role="tablist"
                  aria-label="所屬主題視角切換"
                >
                  {data.memberships.map((m) => {
                    const active = m.themeId === activeMembership.themeId;
                    return (
                      <button
                        key={m.themeId}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`md-segmented-btn${active ? " is-active" : ""}`}
                        onClick={() => setSelectedThemeId(m.themeId)}
                        tabIndex={isOpen ? 0 : -1}
                      >
                        {active && (
                          <span className="md-check-mark" aria-hidden="true">
                            ✓
                          </span>
                        )}
                        <span>{m.themeShortTitle}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* L2 位階與權重核心列 */}
              <div
                className="md-card-outlined"
                style={{
                  padding: "16px",
                  gap: "12px",
                  borderLeft: `4px solid var(--status-${
                    activeMembership.orderStatus === "marginalized"
                      ? "marginal"
                      : activeMembership.orderStatus
                  })`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    className={`status-badge status-badge--${activeMembership.orderStatus}`}
                  >
                    {STATUS_LABEL[activeMembership.orderStatus]}
                  </span>
                  <div className="weight-cell" style={{ minWidth: "110px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <span className="caption-meta">影響力權重</span>
                      <span className="weight-num tabular-nums">
                        {activeMembership.weight}
                      </span>
                    </div>
                    <div className="weight-bar">
                      <div
                        className={`weight-bar-fill weight-bar-fill--${activeMembership.orderStatus}`}
                        style={{ width: `${activeMembership.weight}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="caption-meta">
                  {activeMembership.tierLabel} · {activeMembership.clusterTitle}
                </div>
              </div>

              {/* L2 一句話核心定性 */}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <span className="eyebrow">核心訂單定性</span>
                <p className="prose-lead" style={{ margin: 0 }}>
                  {activeMembership.orderVerdict}
                </p>
              </div>

              {/* L2 現金流驗證摘要 */}
              <div className="prose-callout prose-callout--proof" style={{ margin: 0 }}>
                <div
                  className="caption-meta"
                  style={{
                    fontWeight: 600,
                    color: "var(--status-core-ink)",
                    marginBottom: "6px",
                  }}
                >
                  自由現金流與訂單驗證
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: "var(--text-meta)",
                    lineHeight: 1.6,
                    color: "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {activeMembership.cashflowProof}
                </p>
              </div>

              {/* 上游 / 下游快速跳轉（各最多 3 筆） */}
              {(filteredUpstream.length > 0 || filteredDownstream.length > 0) && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {filteredUpstream.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <span className="caption-meta" style={{ fontWeight: 600 }}>
                        上游傳導來源（前 {filteredUpstream.length} 筆）
                      </span>
                      <div className="theme-stock-chips">
                        {filteredUpstream.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            className="theme-stock-chip"
                            onClick={() =>
                              openStockDrawer(
                                rel.counterparty.slug,
                                activeMembership.themeId
                              )
                            }
                            tabIndex={isOpen ? 0 : -1}
                          >
                            <span className="font-mono" style={{ fontWeight: 700 }}>
                              {rel.counterparty.ticker}
                            </span>
                            <span>{rel.counterparty.name}</span>
                            <span className="caption-meta">· {rel.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredDownstream.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <span className="caption-meta" style={{ fontWeight: 600 }}>
                        下游吃單去向（前 {filteredDownstream.length} 筆）
                      </span>
                      <div className="theme-stock-chips">
                        {filteredDownstream.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            className="theme-stock-chip"
                            onClick={() =>
                              openStockDrawer(
                                rel.counterparty.slug,
                                activeMembership.themeId
                              )
                            }
                            tabIndex={isOpen ? 0 : -1}
                          >
                            <span className="font-mono" style={{ fontWeight: 700 }}>
                              {rel.counterparty.ticker}
                            </span>
                            <span>{rel.counterparty.name}</span>
                            <span className="caption-meta">· {rel.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="detail-drawer-foot">
          <button
            type="button"
            className="md-btn md-btn-outlined"
            onClick={closeStockDrawer}
            tabIndex={isOpen ? 0 : -1}
          >
            關閉
          </button>
          {data && (
            <Link
              href={`/stocks/${data.stock.slug}`}
              className="md-btn md-btn-filled--tertiary"
              style={{ flex: "1 1 auto" }}
              onClick={closeStockDrawer}
              tabIndex={isOpen ? 0 : -1}
            >
              <span>前往完整個股研究頁</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
