"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  OrderStatus,
  QuickSearchItem,
} from "@/lib/types";
import { getRepository } from "@/lib/repository";
import { useAppShellInternal } from "@/components/shell/AppShellContext";

const STATUS_LABEL: Record<OrderStatus, string> = {
  core: "核心通吃",
  spillover: "外溢分食",
  marginalized: "邊緣化警戒",
};

export function QuickSearchModal() {
  const router = useRouter();
  const { quickSearchOpen, closeQuickSearch } = useAppShellInternal();

  const [query, setQuery] = useState("");
  const [items, setItems] = useState<QuickSearchItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [retryTick, setRetryTick] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!quickSearchOpen) {
      return;
    }
    setActiveIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [quickSearchOpen]);

  useEffect(() => {
    if (!quickSearchOpen) {
      return;
    }

    let cancelled = false;
    const trimmed = query.trim();
    const delayMs = trimmed ? 100 : 0;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await getRepository().quickSearch(trimmed, 12);
        if (cancelled) {
          return;
        }
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setActiveIndex(0);
      } catch {
        if (cancelled) {
          return;
        }
        setErrorMsg("檢索資料載入失敗，請重試。");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [quickSearchOpen, query, retryTick]);

  if (!quickSearchOpen) {
    return null;
  }

  const handleSelect = (item: QuickSearchItem) => {
    closeQuickSearch();
    router.push(`/stocks/${item.slug}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        items.length > 0 ? (prev + 1) % items.length : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        items.length > 0 ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (event.key === "Enter" && items[activeIndex]) {
      event.preventDefault();
      handleSelect(items[activeIndex]);
    }
  };

  return (
    <div
      className="md-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeQuickSearch();
        }
      }}
    >
      <div
        className="md-dialog md-dialog--search"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-search-title"
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span className="eyebrow">STOCK RADAR · QUICK SEARCH</span>
            <h3 id="quick-search-title" className="card-title">
              全站標的快速檢索
            </h3>
          </div>
          <button
            type="button"
            className="md-icon-btn"
            onClick={closeQuickSearch}
            aria-label="關閉快速檢索"
          >
            ×
          </button>
        </div>

        <div className="md-search-bar" style={{ width: "100%" }}>
          <svg
            className="search-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            className="md-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="輸入股票代碼或公司名稱"
            placeholder="輸入代碼或公司名稱，例如 2308、NVDA、Constellation"
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setQuery("")}
              aria-label="清除檢索關鍵字"
            >
              ×
            </button>
          )}
        </div>

        <div
          className="caption-meta"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <span>
            {query.trim()
              ? `符合「${query.trim()}」共 ${total} 檔（顯示前 ${items.length} 檔）`
              : `高權重熱門標的（前 ${items.length} 檔 / 全站 116 檔）`}
          </span>
          <span className="font-mono">↑↓ 切換 · Enter 前往 · Esc 關閉</span>
        </div>

        <div className="quick-search-results" role="listbox" aria-label="檢索結果">
          {loading && items.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px 0" }}>
              <div className="skeleton-pulse skeleton-line" />
              <div className="skeleton-pulse skeleton-line" />
              <div className="skeleton-pulse skeleton-line" />
            </div>
          ) : errorMsg ? (
            <div className="state-panel state-panel--error" style={{ padding: "24px" }}>
              <p className="md-type-body">{errorMsg}</p>
              <button
                type="button"
                className="md-btn md-btn-outlined"
                onClick={() => setRetryTick((n) => n + 1)}
              >
                重新嘗試
              </button>
            </div>
          ) : items.length === 0 ? (
            <div style={{ padding: "28px 12px", textAlign: "center" }}>
              <p className="md-type-body" style={{ margin: 0 }}>
                找不到符合「{query.trim()}」的追蹤標的
              </p>
            </div>
          ) : (
            items.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  className="quick-search-item"
                  style={
                    isHighlighted
                      ? { background: "var(--md-state-hover-on-surface)" }
                      : undefined
                  }
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                >
                  <div className="quick-search-main">
                    <span
                      className={`market-tag market-tag--${item.market.toLowerCase()}`}
                    >
                      {item.market}
                    </span>
                    <span className="quick-search-ticker">{item.ticker}</span>
                    <span className="quick-search-name">{item.name}</span>
                    {item.isDualTheme && (
                      <span className="dual-chip">雙主題</span>
                    )}
                  </div>

                  <div className="quick-search-meta">
                    <span
                      className={`status-badge status-badge--${item.primaryStatus}`}
                    >
                      {STATUS_LABEL[item.primaryStatus]}
                    </span>
                    <span className="weight-num tabular-nums">
                      {item.maxWeight}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
