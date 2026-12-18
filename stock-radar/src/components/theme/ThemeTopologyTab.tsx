"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import { useAppShell } from "@/components/shell/AppShellContext";
import type {
  Cluster,
  Market,
  OrderStatus,
  RelationStrength,
  StockRelation,
  Theme,
  ThemeDetailStock,
  TierId,
} from "@/lib/types";

type MarketFilter = "ALL" | Market;
type StatusFilter = "ALL" | OrderStatus;

const MIN_SCALE = 0.5;
const MAX_SCALE = 1.4;
const SCALE_STEP = 0.15;

interface ThemeTopologyTabProps {
  theme: Theme;
  clusters: Cluster[];
  stocks: ThemeDetailStock[];
  relations: StockRelation[];
  statusLabels: Record<OrderStatus, string>;
}

interface ComputedPath {
  id: string;
  d: string;
  label: string;
  weight: number;
  kind: "cluster" | "upstream" | "downstream";
  strength?: RelationStrength;
}

interface BoxMetrics {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
}

function strengthLabel(level: RelationStrength): string {
  if (level === "strong") return "強傳導";
  if (level === "medium") return "中度連動";
  return "觀察連動";
}

function buildBezierPath(a: BoxMetrics, b: BoxMetrics): string {
  const dxCenter = Math.abs(a.cx - b.cx);
  if (dxCenter < 48) {
    // 同欄連線：由右側優雅外弧連接，避免直接穿過卡片文字
    const x1 = a.right;
    const y1 = a.cy;
    const x2 = b.right;
    const y2 = b.cy;
    const bulge = Math.min(56, Math.max(28, Math.abs(y2 - y1) * 0.25));
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + bulge).toFixed(1)} ${y1.toFixed(1)}, ${(x2 + bulge).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  const goRight = a.cx < b.cx;
  const x1 = goRight ? a.right : a.left;
  const y1 = a.cy;
  const x2 = goRight ? b.left : b.right;
  const y2 = b.cy;
  const ctrl = Math.max(36, Math.abs(x2 - x1) * 0.44);
  const cx1 = goRight ? x1 + ctrl : x1 - ctrl;
  const cx2 = goRight ? x2 - ctrl : x2 + ctrl;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function ThemeTopologyTab({
  theme,
  clusters,
  stocks,
  relations,
  statusLabels,
}: ThemeTopologyTabProps) {
  const { openStockDrawer } = useAppShell();

  const [marketFilter, setMarketFilter] = useState<MarketFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [focusedStockKey, setFocusedStockKey] = useState<string | null>(null);
  const [openTiers, setOpenTiers] = useState<Record<TierId, boolean>>({
    tier1: true,
    tier2: true,
    tier3: false,
    tier4: false,
  });

  const [svgSize, setSvgSize] = useState<{ width: number; height: number }>({
    width: 1120,
    height: 600,
  });
  const [clusterPaths, setClusterPaths] = useState<ComputedPath[]>([]);
  const [relationPaths, setRelationPaths] = useState<ComputedPath[]>([]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const focusPanelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const stocksByKey = useMemo(() => {
    const map = new Map<string, ThemeDetailStock>();
    for (const s of stocks) {
      map.set(s.key, s);
    }
    return map;
  }, [stocks]);

  const clustersByTier = useMemo(() => {
    const map = new Map<TierId, Cluster[]>();
    for (const tier of theme.tiers) {
      map.set(tier.id, []);
    }
    for (const c of clusters) {
      const arr = map.get(c.tier);
      if (arr) {
        arr.push(c);
      }
    }
    return map;
  }, [theme.tiers, clusters]);

  const focusedStock = focusedStockKey ? stocksByKey.get(focusedStockKey) ?? null : null;

  const focusedCausal = useMemo(() => {
    if (!focusedStock) {
      return {
        upstream: [] as Array<{ rel: StockRelation; peer: ThemeDetailStock }>,
        downstream: [] as Array<{ rel: StockRelation; peer: ThemeDetailStock }>,
        upstreamKeys: new Set<string>(),
        downstreamKeys: new Set<string>(),
      };
    }

    const upstream: Array<{ rel: StockRelation; peer: ThemeDetailStock }> = [];
    const downstream: Array<{ rel: StockRelation; peer: ThemeDetailStock }> = [];
    const upstreamKeys = new Set<string>();
    const downstreamKeys = new Set<string>();

    for (const rel of relations) {
      if (rel.toKey === focusedStock.key) {
        const peer = stocksByKey.get(rel.fromKey);
        if (peer) {
          upstream.push({ rel, peer });
          upstreamKeys.add(peer.key);
        }
      }
      if (rel.fromKey === focusedStock.key) {
        const peer = stocksByKey.get(rel.toKey);
        if (peer) {
          downstream.push({ rel, peer });
          downstreamKeys.add(peer.key);
        }
      }
    }

    upstream.sort((a, b) => b.rel.weight - a.rel.weight);
    downstream.sort((a, b) => b.rel.weight - a.rel.weight);

    return { upstream, downstream, upstreamKeys, downstreamKeys };
  }, [focusedStock, relations, stocksByKey]);

  const recomputeEdges = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const width = Math.max(1, stage.scrollWidth);
    const height = Math.max(1, stage.scrollHeight);
    if (width <= 1 || height <= 1) return;
    setSvgSize({ width, height });

    const measureElement = (el: HTMLElement): BoxMetrics => {
      let left = 0;
      let top = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== stage) {
        left += cur.offsetLeft;
        top += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      return {
        left,
        right: left + w,
        top,
        bottom: top + h,
        cx: left + w / 2,
        cy: top + h / 2,
      };
    };

    const clusterBoxes = new Map<string, BoxMetrics>();
    stage.querySelectorAll<HTMLElement>("[data-cluster-id]").forEach((el) => {
      const cid = el.getAttribute("data-cluster-id");
      if (cid) {
        clusterBoxes.set(cid, measureElement(el));
      }
    });

    const nextClusterPaths: ComputedPath[] = [];
    for (const link of theme.clusterLinks) {
      const a = clusterBoxes.get(link.from);
      const b = clusterBoxes.get(link.to);
      if (!a || !b) continue;
      nextClusterPaths.push({
        id: `cluster-${link.from}-${link.to}`,
        d: buildBezierPath(a, b),
        label: link.label,
        weight: link.weight,
        kind: "cluster",
      });
    }
    setClusterPaths(nextClusterPaths);

    if (!focusedStockKey) {
      setRelationPaths([]);
      return;
    }

    const stockBoxes = new Map<string, BoxMetrics>();
    stage.querySelectorAll<HTMLElement>("[data-stock-key]").forEach((el) => {
      const sk = el.getAttribute("data-stock-key");
      if (sk) {
        stockBoxes.set(sk, measureElement(el));
      }
    });

    const nextRelationPaths: ComputedPath[] = [];
    for (const rel of relations) {
      const isUpstream = rel.toKey === focusedStockKey;
      const isDownstream = rel.fromKey === focusedStockKey;
      if (!isUpstream && !isDownstream) continue;

      const fromBox = stockBoxes.get(rel.fromKey);
      const toBox = stockBoxes.get(rel.toKey);
      if (!fromBox || !toBox) continue;

      nextRelationPaths.push({
        id: `rel-${rel.id}`,
        d: buildBezierPath(fromBox, toBox),
        label: rel.label,
        weight: rel.weight,
        kind: isUpstream ? "upstream" : "downstream",
        strength: rel.strength,
      });
    }
    setRelationPaths(nextRelationPaths);
  }, [theme.clusterLinks, relations, focusedStockKey]);

  useLayoutEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      recomputeEdges();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [recomputeEdges]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      recomputeEdges();
    });
    observer.observe(stage);

    const handleResize = () => recomputeEdges();
    window.addEventListener("resize", handleResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [recomputeEdges]);

  const handleZoomOut = () => {
    setScale((prev) => Math.max(MIN_SCALE, Number((prev - SCALE_STEP).toFixed(2))));
  };

  const handleZoomIn = () => {
    setScale((prev) => Math.min(MAX_SCALE, Number((prev + SCALE_STEP).toFixed(2))));
  };

  const handleResetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest("button, a, select, input")) {
      return;
    }

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 略過部分環境不支援 pointer capture
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setPan({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    });
  };

  const endPointerDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // 略過釋放異常
    }
  };

  const handleSelectStock = (stockKey: string) => {
    setFocusedStockKey((prev) => (prev === stockKey ? null : stockKey));
  };

  const handleFocusFromPeer = (peerKey: string) => {
    setFocusedStockKey(peerKey);
    if (focusPanelRef.current) {
      focusPanelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const toggleAccordionTier = (tierId: TierId) => {
    setOpenTiers((prev) => ({ ...prev, [tierId]: !prev[tierId] }));
  };

  const isNodeDimmed = (st: ThemeDetailStock): boolean => {
    if (marketFilter !== "ALL" && st.market !== marketFilter) {
      return true;
    }
    if (statusFilter !== "ALL" && st.orderStatus !== statusFilter) {
      return true;
    }
    if (focusedStockKey) {
      const isSelf = st.key === focusedStockKey;
      const isPeer =
        focusedCausal.upstreamKeys.has(st.key) ||
        focusedCausal.downstreamKeys.has(st.key);
      if (!isSelf && !isPeer) {
        return true;
      }
    }
    return false;
  };

  const renderStockNodeButton = (st: ThemeDetailStock, includeDataKey: boolean) => {
    const selected = focusedStockKey === st.key;
    const isUpstreamPeer = focusedCausal.upstreamKeys.has(st.key);
    const isDownstreamPeer = focusedCausal.downstreamKeys.has(st.key);
    const dimmed = isNodeDimmed(st);

    let peerBorderColor: string | undefined;
    if (!selected && isUpstreamPeer) {
      peerBorderColor = "var(--status-core)";
    } else if (!selected && isDownstreamPeer) {
      peerBorderColor = "var(--md-sys-color-tertiary)";
    }

    return (
      <button
        key={st.key}
        type="button"
        {...(includeDataKey ? { "data-stock-key": st.key } : {})}
        className={`topology-node topology-node--${st.orderStatus}${selected ? " is-selected" : ""}${dimmed ? " is-dimmed" : ""}`}
        style={{
          opacity: dimmed ? 0.22 : 1,
          borderColor: peerBorderColor,
        }}
        aria-pressed={selected}
        onClick={() => handleSelectStock(st.key)}
      >
        <span className="topology-node-main">
          <span
            className={`status-dot status-dot--${st.orderStatus}`}
            aria-hidden="true"
            style={{ alignSelf: "center" }}
          />
          <span className="topology-node-ticker">{st.ticker}</span>
          <span className="topology-node-name">{st.name}</span>
        </span>
        <span className="topology-node-weight">{st.weight}</span>
      </button>
    );
  };

  const renderClusterCard = (cluster: Cluster, isDesktopCanvas: boolean) => {
    const clusterStocks = cluster.stockKeys
      .map((k) => stocksByKey.get(k))
      .filter((s): s is ThemeDetailStock => Boolean(s));

    const allDimmed =
      clusterStocks.length > 0 && clusterStocks.every((s) => isNodeDimmed(s));

    return (
      <div
        key={cluster.id}
        className={`topology-cluster${allDimmed ? " is-dimmed" : ""}`}
        {...(isDesktopCanvas ? { "data-cluster-id": cluster.id } : {})}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <div className="topology-cluster-title">{cluster.title}</div>
          <span className="caption-meta font-mono tabular-nums">
            {clusterStocks.length} 檔
          </span>
        </div>
        <div className="topology-nodes">
          {clusterStocks.map((st) => renderStockNodeButton(st, isDesktopCanvas))}
        </div>
      </div>
    );
  };

  const quickLeadStocks = useMemo(() => {
    return stocks.slice(0, 4);
  }, [stocks]);

  return (
    <section aria-label="互動因果拓撲圖譜">
      <div className="topology-shell">
        {/* 工具列：市場篩選 + 位階高亮 + 縮放控制 + 清除聚焦 */}
        <div className="topology-toolbar">
          <div className="filter-toolbar-group">
            <div className="md-chips filter-pills" role="group" aria-label="拓撲市場篩選">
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
                    onClick={() => setMarketFilter(opt.value)}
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

            <div className="md-chips filter-pills" role="group" aria-label="拓撲位階高亮">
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
                    onClick={() => setStatusFilter(opt.value)}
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
            <div className="header-desktop-only">
              <div className="topo-zoom-bar" aria-label="畫布縮放控制">
                <button
                  type="button"
                  className="md-btn md-btn-outlined btn-compact font-mono"
                  onClick={handleZoomOut}
                  disabled={scale <= MIN_SCALE}
                  aria-label="縮小拓撲畫布"
                  style={{ minWidth: "36px", paddingInline: "10px" }}
                >
                  −
                </button>
                <span className="topo-zoom-readout">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  className="md-btn md-btn-outlined btn-compact font-mono"
                  onClick={handleZoomIn}
                  disabled={scale >= MAX_SCALE}
                  aria-label="放大拓撲畫布"
                  style={{ minWidth: "36px", paddingInline: "10px" }}
                >
                  +
                </button>
                <button
                  type="button"
                  className="md-btn md-btn-text btn-compact"
                  onClick={handleResetView}
                >
                  重設視角
                </button>
              </div>
            </div>

            {focusedStock && (
              <button
                type="button"
                className="md-btn md-btn-outlined btn-compact"
                onClick={() => setFocusedStockKey(null)}
              >
                清除聚焦 ×
              </button>
            )}
          </div>
        </div>

        {/* 桌面端（> 900px）：可拖曳平移與縮放之四層橫向泳道畫布 + SVG 有向貝茲曲線 */}
        <div
          ref={viewportRef}
          className={`topology-viewport topo-viewport${isDragging ? " is-dragging" : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointerDrag}
          onPointerCancel={endPointerDrag}
          style={{
            overflow: "hidden",
            minHeight: "560px",
            padding: 0,
          }}
        >
            <div
              ref={stageRef}
              className="topo-canvas-stage"
              style={{
                position: "relative",
                width: "max-content",
                minWidth: "100%",
                padding: "var(--space-6)",
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                transformOrigin: "0 0",
                transition: isDragging ? "none" : "transform 160ms var(--ease-editorial)",
              }}
            >
              <svg
                className="topology-edge-svg"
                width={svgSize.width}
                height={svgSize.height}
                viewBox={`0 0 ${svgSize.width} ${svgSize.height}`}
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="topo-arrow-cluster"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--md-sys-color-outline)" />
                  </marker>
                  <marker
                    id="topo-arrow-upstream"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--status-core)" />
                  </marker>
                  <marker
                    id="topo-arrow-downstream"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--md-sys-color-tertiary)" />
                  </marker>
                </defs>

                {/* 族群層級實線有向連線 */}
                {clusterPaths.map((edge) => (
                  <path
                    key={edge.id}
                    d={edge.d}
                    fill="none"
                    stroke="var(--md-sys-color-outline)"
                    strokeWidth={edge.weight >= 90 ? 1.8 : 1.2}
                    strokeOpacity={focusedStockKey ? 0.16 : 0.58}
                    markerEnd="url(#topo-arrow-cluster)"
                  >
                    <title>{edge.label}</title>
                  </path>
                ))}

                {/* 聚焦個股之上下游因果傳導線 */}
                {relationPaths.map((edge) => {
                  const isUp = edge.kind === "upstream";
                  const strokeColor = isUp
                    ? "var(--status-core)"
                    : "var(--md-sys-color-tertiary)";
                  const markerUrl = isUp
                    ? "url(#topo-arrow-upstream)"
                    : "url(#topo-arrow-downstream)";
                  const strokeW = edge.strength === "strong" ? 2.6 : 1.9;
                  return (
                    <path
                      key={edge.id}
                      d={edge.d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokeW}
                      strokeOpacity={0.94}
                      markerEnd={markerUrl}
                    >
                      <title>{edge.label}</title>
                    </path>
                  );
                })}
              </svg>

              <div className="topology-lanes">
                {theme.tiers.map((tier) => {
                  const tierClusters = clustersByTier.get(tier.id) ?? [];
                  return (
                    <div key={tier.id} className="topology-lane">
                      <div className="topology-lane-head">
                        <span className="topology-lane-title">{tier.name}</span>
                        <span className="caption-meta">{tier.stageLabel}</span>
                      </div>
                      {tierClusters.map((cluster) => renderClusterCard(cluster, true))}
                    </div>
                  );
                })}
              </div>
            </div>
        </div>

        {/* 桌面端精簡圖例列（< 900px 隨 header-desktop-only 收合） */}
        <div className="header-desktop-only">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              padding: "10px var(--space-5)",
              borderTop: "1px solid var(--md-sys-color-outline-variant)",
              background: "var(--md-sys-color-surface)",
            }}
          >
            <div className="meta-dot-group caption-meta">
              <span>拖曳背景可平移畫布</span>
              <span className="meta-sq-sep" aria-hidden="true" />
              <span>實線：族群傳導</span>
              <span className="meta-sq-sep" aria-hidden="true" />
              <span style={{ color: "var(--status-core-ink)", fontWeight: 600 }}>
                綠線：上游供給
              </span>
              <span className="meta-sq-sep" aria-hidden="true" />
              <span style={{ color: "var(--md-sys-color-on-tertiary-container)", fontWeight: 600 }}>
                琥珀線：下游去向
              </span>
            </div>

            {!focusedStock && quickLeadStocks.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <span className="caption-meta">快速聚焦：</span>
                {quickLeadStocks.map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    className="md-chip"
                    style={{ minHeight: "32px", padding: "4px 10px" }}
                    onClick={() => handleSelectStock(st.key)}
                  >
                    <span className="font-mono" style={{ fontWeight: 700 }}>
                      {st.ticker}
                    </span>
                    <span>{st.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 行動端（< 900px）：四層可折疊手風琴（預設展開 tier1 / tier2） */}
        <div className="topology-accordion">
          {theme.tiers.map((tier) => {
            const tierClusters = clustersByTier.get(tier.id) ?? [];
            const isOpen = openTiers[tier.id];
            const tierStockCount = tierClusters.reduce(
              (sum, c) => sum + c.stockKeys.length,
              0
            );

            return (
              <div key={tier.id} className="accordion-tier">
                <button
                  type="button"
                  className="accordion-tier-btn"
                  aria-expanded={isOpen}
                  onClick={() => toggleAccordionTier(tier.id)}
                >
                  <span>{tier.name}</span>
                  <span className="font-mono caption-meta tabular-nums">
                    {tierStockCount} 檔 {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && (
                  <div className="accordion-tier-body">
                    {tierClusters.map((cluster) => renderClusterCard(cluster, false))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 下方：三欄因果聚焦視圖（上游來源 → 焦點個股 → 下游去向；行動端自動垂直三段） */}
      {focusedStock && (
        <div
          ref={focusPanelRef}
          id="topologyFocusPanel"
          style={{
            marginTop: "var(--space-6)",
            padding: "var(--space-5)",
            background: "var(--md-sys-color-surface-container-low)",
            border: "1px solid var(--md-sys-color-outline-variant)",
            borderRadius: "var(--md-sys-shape-lg)",
          }}
          aria-label="三欄因果聚焦視圖"
        >
          <div className="section-header-row" style={{ marginBottom: "var(--space-4)" }}>
            <div className="section-header-left">
              <span className="eyebrow">CAUSAL FOCUS</span>
              <h3 className="card-title">
                {focusedStock.ticker} {focusedStock.name} — 上下游因果傳導
              </h3>
            </div>
            <button
              type="button"
              className="md-btn md-btn-outlined btn-compact"
              onClick={() => setFocusedStockKey(null)}
            >
              收合聚焦視圖 ×
            </button>
          </div>

          <div className="topology-focus-grid">
            {/* 左欄：上游來源 */}
            <div className="focus-column">
              <div className="focus-column-head">
                <span>上游依賴 / 供給來源</span>
                <span className="font-mono tabular-nums">{focusedCausal.upstream.length}</span>
              </div>
              {focusedCausal.upstream.length === 0 ? (
                <div className="md-card-outlined" style={{ padding: "var(--space-4)" }}>
                  <span className="caption-meta">本主題圖譜未列直接上游依賴節點</span>
                </div>
              ) : (
                focusedCausal.upstream.map(({ rel, peer }) => (
                  <button
                    key={rel.id}
                    type="button"
                    className={`relation-card relation-card--${peer.orderStatus}`}
                    onClick={() => handleFocusFromPeer(peer.key)}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        width: "100%",
                      }}
                    >
                      <div className="meta-dot-group">
                        <span className={`market-tag market-tag--${peer.market.toLowerCase()}`}>
                          {peer.ticker}
                        </span>
                        <span
                          style={{
                            fontWeight: 600,
                            color: "var(--md-sys-color-on-surface)",
                          }}
                        >
                          {peer.name}
                        </span>
                      </div>
                      <span className="font-mono caption-meta tabular-nums">{peer.weight}</span>
                    </div>
                    <span className="relation-verb-tag">{rel.label}</span>
                    <div className="caption-meta font-mono tabular-nums">
                      {strengthLabel(rel.strength)} · 權重 {rel.weight}
                      {rel.isCrossMarket ? " · 跨市場" : ""}
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* 中欄：焦點個股 */}
            <div className="focus-column">
              <div className="focus-column-head">
                <span>焦點個股</span>
                <span className="font-mono">
                  {focusedStock.market}:{focusedStock.ticker}
                </span>
              </div>
              <div className={`focus-center-card focus-center-card--${focusedStock.orderStatus}`}>
                <div className="meta-dot-group">
                  <span
                    className={`market-tag market-tag--${focusedStock.market.toLowerCase()}`}
                  >
                    {focusedStock.market === "US" ? "美股 US" : "台股 TW"}
                  </span>
                  <span className={`status-badge status-badge--${focusedStock.orderStatus}`}>
                    {statusLabels[focusedStock.orderStatus] ?? focusedStock.orderStatus}
                  </span>
                  {focusedStock.isDualTheme && <span className="dual-chip">雙主題</span>}
                </div>

                <div>
                  <h3 className="card-title">{focusedStock.name}</h3>
                  <div className="caption-meta" style={{ marginTop: "4px" }}>
                    {focusedStock.segment}
                  </div>
                </div>

                <div className="weight-cell">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                    }}
                  >
                    <span className="caption-meta">影響力權重</span>
                    <span className="weight-num">{focusedStock.weight}</span>
                  </div>
                  <div className="weight-bar" aria-hidden="true">
                    <div
                      className={`weight-bar-fill weight-bar-fill--${focusedStock.orderStatus}`}
                      style={{
                        width: `${Math.min(100, Math.max(0, focusedStock.weight))}%`,
                      }}
                    />
                  </div>
                </div>

                <p className="md-type-body">{focusedStock.orderVerdict}</p>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="md-btn md-btn-outlined"
                    onClick={() => openStockDrawer(focusedStock.slug, theme.id)}
                  >
                    開啟 L2 快覽
                  </button>
                  <Link
                    href={`/stocks/${focusedStock.slug}`}
                    className="md-btn md-btn-filled--tertiary"
                  >
                    前往完整個股頁 →
                  </Link>
                </div>
              </div>
            </div>

            {/* 右欄：下游去向 */}
            <div className="focus-column">
              <div className="focus-column-head">
                <span>下游去向 / 傳導對象</span>
                <span className="font-mono tabular-nums">{focusedCausal.downstream.length}</span>
              </div>
              {focusedCausal.downstream.length === 0 ? (
                <div className="md-card-outlined" style={{ padding: "var(--space-4)" }}>
                  <span className="caption-meta">屬本主題終端應用或直接收費受惠節點</span>
                </div>
              ) : (
                focusedCausal.downstream.map(({ rel, peer }) => (
                  <button
                    key={rel.id}
                    type="button"
                    className={`relation-card relation-card--${peer.orderStatus}`}
                    onClick={() => handleFocusFromPeer(peer.key)}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        width: "100%",
                      }}
                    >
                      <div className="meta-dot-group">
                        <span className={`market-tag market-tag--${peer.market.toLowerCase()}`}>
                          {peer.ticker}
                        </span>
                        <span
                          style={{
                            fontWeight: 600,
                            color: "var(--md-sys-color-on-surface)",
                          }}
                        >
                          {peer.name}
                        </span>
                      </div>
                      <span className="font-mono caption-meta tabular-nums">{peer.weight}</span>
                    </div>
                    <span className="relation-verb-tag">{rel.label}</span>
                    <div className="caption-meta font-mono tabular-nums">
                      {strengthLabel(rel.strength)} · 權重 {rel.weight}
                      {rel.isCrossMarket ? " · 跨市場" : ""}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
