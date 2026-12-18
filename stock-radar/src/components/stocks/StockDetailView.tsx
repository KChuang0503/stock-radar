"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { RelationStrength, StockDetailResponse, ThemeId } from "@/lib/types";
import { useAppShell } from "@/components/shell/AppShellContext";

interface StockDetailViewProps {
  detail: StockDetailResponse;
}

function strengthLabel(strength: RelationStrength): string {
  if (strength === "strong") return "強傳導";
  if (strength === "medium") return "中度連動";
  return "觀察連動";
}

export function StockDetailView({ detail }: StockDetailViewProps) {
  const { isStarred, toggleStar, notesByStock, saveNote, openStockDrawer } = useAppShell();
  const { meta, stock, memberships, upstreamRelations, downstreamRelations, relatedClusterPeers } = detail;

  const [activeThemeId, setActiveThemeId] = useState<ThemeId>(stock.primaryThemeId);
  const [noteDraft, setNoteDraft] = useState<string>("");
  const [savedHint, setSavedHint] = useState<string>("自動同步於本機研究空間");
  const dirtyRef = useRef<boolean>(false);

  // 僅在切換至另一檔個股時重置預設主題視角與編輯旗標
  useEffect(() => {
    setActiveThemeId(stock.primaryThemeId);
    dirtyRef.current = false;
    setNoteDraft(notesByStock[stock.key] ?? "");
    setSavedHint("已載入本機研究筆記");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stock.key, stock.primaryThemeId]);

  // 首次自 localStorage 載入既有筆記時同步一次（使用者開始輸入後絕不覆蓋）
  useEffect(() => {
    if (dirtyRef.current) return;
    const persisted = notesByStock[stock.key] ?? "";
    setNoteDraft(persisted);
  }, [notesByStock, stock.key]);

  const activeMembership = useMemo(() => {
    return (
      memberships.find((m) => m.themeId === activeThemeId) ??
      memberships[0]
    );
  }, [memberships, activeThemeId]);

  const scopedRelations = useMemo(() => {
    const up = upstreamRelations.filter((r) => r.themeId === activeMembership.themeId);
    const down = downstreamRelations.filter((r) => r.themeId === activeMembership.themeId);
    return [...up, ...down];
  }, [upstreamRelations, downstreamRelations, activeMembership.themeId]);

  const scopedPeers = useMemo(() => {
    return relatedClusterPeers.filter(
      (p) => p.themeId === activeMembership.themeId && p.clusterId === activeMembership.clusterId
    );
  }, [relatedClusterPeers, activeMembership.themeId, activeMembership.clusterId]);

  const starred = isStarred(stock.key);

  const handleNoteChange = (nextText: string) => {
    dirtyRef.current = true;
    setNoteDraft(nextText);
    saveNote(stock.key, nextText);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    setSavedHint(`已自動儲存 · ${hh}:${mm}`);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="container">
      {/* 麵包屑導覽 */}
      <nav
        aria-label="頁面路徑"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          flexWrap: "wrap",
          paddingTop: "var(--space-6)",
          fontSize: "var(--text-caption)",
          color: "var(--ink-muted)",
        }}
      >
        <Link href="/">研究總覽</Link>
        <span>/</span>
        <Link href="/themes">題材探索</Link>
        <span>/</span>
        <Link href={`/themes/${activeMembership.themeId}`}>{activeMembership.themeShortTitle}</Link>
        <span>/</span>
        <span className="font-mono" style={{ color: "var(--md-sys-color-on-surface)" }}>
          {stock.ticker} {stock.name}
        </span>
      </nav>

      {/* L1 頂部表頭＋雙主題視角切換器＋4 格關鍵指標 */}
      <section
        style={{
          display: "flex",
          alignItems: "stretch",
          gap: "var(--space-5)",
          padding: "var(--space-6) 0",
          borderBottom: "1px solid var(--md-sys-color-outline-variant)",
        }}
      >
        <span
          className={`status-rail status-rail--${activeMembership.orderStatus}`}
          style={{ width: "4px" }}
          aria-hidden="true"
        />

        <div style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", gap: "var(--space-4)", minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap" }}>
            <div>
              <div className="meta-dot-group">
                <span className={`market-tag market-tag--${stock.market.toLowerCase()}`}>
                  {stock.market === "US" ? "美股 US" : "台股 TW"}
                </span>
                <span className="font-mono text-sm" style={{ fontWeight: 700 }}>
                  {stock.ticker}
                </span>
                <span className={`status-badge status-badge--${activeMembership.orderStatus}`}>
                  {meta.statusLabels[activeMembership.orderStatus]}
                </span>
                {stock.isDualTheme && (
                  <span
                    className="caption-meta"
                    style={{
                      padding: "2px 8px",
                      borderRadius: "var(--md-sys-shape-sm)",
                      background: "var(--md-sys-color-tertiary-container)",
                      color: "var(--md-sys-color-on-tertiary-container)",
                      border: "1px solid var(--accent-amber-border)",
                      fontWeight: 600,
                    }}
                  >
                    雙主題核心樞紐
                  </span>
                )}
              </div>
              <h1 className="display-title" style={{ marginTop: "8px" }}>
                {stock.name}
              </h1>
              <div className="text-sm text-muted" style={{ marginTop: "4px" }}>
                {activeMembership.segment}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", maxWidth: "100%", minWidth: 0 }}>
              {stock.isDualTheme && memberships.length > 1 && (
                <div className="md-segmented pill-switch" role="group" aria-label="跨雙主題視角切換">
                  {memberships.map((m) => {
                    const active = m.themeId === activeMembership.themeId;
                    return (
                      <button
                        key={m.themeId}
                        type="button"
                        className={`md-segmented-btn pill-switch-btn${active ? " is-active" : ""}`}
                        onClick={() => setActiveThemeId(m.themeId)}
                        aria-pressed={active}
                      >
                        {active && <span className="md-check-mark" aria-hidden="true">✓</span>}
                        <span>{m.themeShortTitle}視角</span>
                        <span className="tab-count">{m.weight}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                className={`md-btn ${starred ? "md-btn-filled--tertiary" : "md-btn-outlined"}`}
                onClick={() => toggleStar(stock.key)}
                aria-pressed={starred}
              >
                {starred ? "★ 已加入自選" : "☆ 加入自選"}
              </button>
            </div>
          </div>

          <p className="prose-lead" style={{ margin: 0 }}>
            {activeMembership.orderVerdict}
          </p>

          <div className="kpi-strip">
            <div className="kpi-card">
              <span className="kpi-label">影響力權重</span>
              <div className="weight-cell">
                <span className="kpi-value">{activeMembership.weight}</span>
                <div className="weight-bar">
                  <div
                    className={`weight-bar-fill weight-bar-fill--${activeMembership.orderStatus}`}
                    style={{ width: `${activeMembership.weight}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">產業定性標籤</span>
              <span className="rail-cell-title" style={{ fontSize: "18px" }}>
                {activeMembership.statusBadge}
              </span>
              <span className="kpi-sub">{meta.statusLabels[activeMembership.orderStatus]}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">供應鏈層級</span>
              <span className="rail-cell-title" style={{ fontSize: "17px" }}>
                {activeMembership.tierLabel.split("·")[0]?.trim() || activeMembership.tierLabel}
              </span>
              <span className="kpi-sub">{activeMembership.themeShortTitle}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">歸屬細分題材</span>
              <Link
                href={`/themes/${activeMembership.themeId}?tab=matrix&cluster=${encodeURIComponent(activeMembership.clusterId)}`}
                className="rail-cell-title"
                style={{ fontSize: "15px" }}
              >
                {activeMembership.clusterTitle}
              </Link>
              <span className="kpi-sub">查看同族群清冊 →</span>
            </div>
          </div>
        </div>
      </section>

      {/* L3 編輯長文剖析（700px 閱讀欄寬＋左側固定目錄） */}
      <section className="section-band section-band--compact">
        <div className="prose-layout">
          <aside className="prose-toc" aria-label="個股研究目錄">
            <button type="button" className="prose-toc-link is-active" onClick={() => scrollToSection("sec-verdict")}>
              01 核心訂單定性
            </button>
            <button type="button" className="prose-toc-link" onClick={() => scrollToSection("sec-moat")}>
              02 技術壁壘與定位
            </button>
            <button type="button" className="prose-toc-link" onClick={() => scrollToSection("sec-fcf")}>
              03 FCF 自由現金流驗證
            </button>
            <button type="button" className="prose-toc-link" onClick={() => scrollToSection("sec-risk")}>
              04 反方壓力測試
            </button>
            <button type="button" className="prose-toc-link" onClick={() => scrollToSection("sec-relations")}>
              05 上下游因果傳導
            </button>
            <button type="button" className="prose-toc-link" onClick={() => scrollToSection("sec-notes")}>
              06 個人研究筆記
            </button>
          </aside>

          <article className="reading-prose">
            <h2 id="sec-verdict">01 · 核心訂單定性</h2>
            <p>{activeMembership.orderVerdict}</p>

            <h2 id="sec-moat">02 · 技術壁壘與細分定位</h2>
            <p>{activeMembership.orderDetail}</p>
            <div className="prose-callout prose-callout--amber">
              <div className="eyebrow" style={{ marginBottom: "4px" }}>
                細分定位 · {activeMembership.clusterTitle}
              </div>
              <p style={{ margin: 0 }}>
                {activeMembership.tierLabel} ｜ 細分領域：{activeMembership.segment}
              </p>
            </div>

            <h2 id="sec-fcf">03 · FCF 自由現金流驗證</h2>
            <div className="prose-callout prose-callout--proof">
              <div className="eyebrow" style={{ color: "var(--status-core-ink)", marginBottom: "4px" }}>
                FCF &amp; PRICING POWER CHECK
              </div>
              <p style={{ margin: 0 }}>{activeMembership.cashflowProof}</p>
            </div>

            <h2 id="sec-risk">04 · 反方壓力測試與警戒</h2>
            <div className="prose-callout prose-callout--risk">
              <div className="eyebrow" style={{ color: "var(--status-marginal-ink)", marginBottom: "4px" }}>
                CONTRARIAN RISK CHECK
              </div>
              <p style={{ margin: 0 }}>{activeMembership.riskNote}</p>
            </div>
          </article>
        </div>
      </section>

      {/* 05 · 上下游因果傳導表（所有 tr > td 垂直置中，順序對齊目錄） */}
      <section id="sec-relations" className="section-band section-band--compact">
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="section-heading">05 · 上下游因果傳導表</h2>
            <span className="caption-meta font-mono tabular-nums">
              {activeMembership.themeShortTitle} · 共 {scopedRelations.length} 條關聯
            </span>
          </div>
          <Link href={`/themes/${activeMembership.themeId}?tab=topology`} className="underline-action">
            <span className="underline-action-label">開啟完整互動拓撲圖</span>
            <span className="arrow-square-btn" aria-hidden="true">→</span>
          </Link>
        </div>

        {scopedRelations.length === 0 ? (
          <div className="md-card-filled">
            <p className="md-type-body">本主題圖譜目前未列直接一階上下游邊，屬獨立定價或終端節點。</p>
          </div>
        ) : (
          <div className="editorial-table-wrap">
            <table className="editorial-table editorial-table--responsive">
              <thead>
                <tr>
                  <th style={{ minWidth: "120px", verticalAlign: "middle" }}>傳導方向</th>
                  <th style={{ minWidth: "220px", verticalAlign: "middle" }}>關聯對手股</th>
                  <th style={{ minWidth: "240px", verticalAlign: "middle" }}>因果傳導關係</th>
                  <th style={{ minWidth: "130px", verticalAlign: "middle" }}>跨市場性質</th>
                  <th style={{ minWidth: "120px", verticalAlign: "middle" }}>傳導強度</th>
                </tr>
              </thead>
              <tbody>
                {scopedRelations.map((rel) => (
                  <tr key={rel.id}>
                    <td style={{ verticalAlign: "middle" }}>
                      <span
                        className={`status-badge ${
                          rel.direction === "upstream" ? "status-badge--spillover" : "status-badge--core"
                        }`}
                      >
                        {rel.direction === "upstream" ? "↑ 上游供給" : "↓ 下游受惠"}
                      </span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <div className="rail-cell">
                        <span
                          className={`status-rail status-rail--${rel.counterparty.primaryStatus}`}
                          aria-hidden="true"
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span className={`market-tag market-tag--${rel.counterparty.market.toLowerCase()}`}>
                            {rel.counterparty.market}
                          </span>
                          <Link
                            href={`/stocks/${rel.counterparty.slug}`}
                            className="rail-cell-title"
                            style={{ borderBottom: "1px solid var(--md-sys-color-outline-variant)" }}
                          >
                            {rel.counterparty.ticker} {rel.counterparty.name}
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="text-sm" style={{ color: "var(--md-sys-color-on-surface)" }}>
                        {rel.label}
                      </span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <span className="caption-meta font-mono">
                        {rel.isCrossMarket ? "台美跨市場傳導" : "同市場傳導"}
                      </span>
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      <div className="weight-cell">
                        <span className="weight-num">
                          {rel.weight}{" "}
                          <span className="caption-meta" style={{ fontWeight: 400 }}>
                            {strengthLabel(rel.strength)}
                          </span>
                        </span>
                        <div className="weight-bar">
                          <div
                            className={`weight-bar-fill weight-bar-fill--${rel.counterparty.primaryStatus}`}
                            style={{ width: `${rel.weight}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 06 · 個人研究筆記（順序對齊左側目錄 05 → 06） */}
      <section id="sec-notes" className="section-band section-band--compact">
        <div style={{ maxWidth: "700px", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <h2 className="section-heading">06 · 個人研究筆記</h2>
          <div className="md-card-outlined" style={{ gap: "var(--space-3)" }}>
            <div className="md-text-field">
              <label htmlFor="stockResearchNotes" className="md-text-field-label">
                本機持久化筆記（{stock.market}:{stock.ticker} {stock.name}）
              </label>
              <textarea
                id="stockResearchNotes"
                className="md-text-field-input"
                style={{ minHeight: "120px", resize: "vertical", fontSize: "var(--text-body)", lineHeight: "var(--lh-body)" }}
                value={noteDraft}
                onChange={(e) => handleNoteChange(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <span className="caption-meta">{savedHint}</span>
              <button
                type="button"
                className="md-btn md-btn-outlined"
                onClick={() => handleNoteChange("")}
              >
                清空筆記
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 同族群同業對照列 */}
      {scopedPeers.length > 0 && (
        <section className="section-band">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", maxWidth: "100%", minWidth: 0 }}>
              <h2 className="section-heading">同族群同業對照</h2>
              <span className="caption-meta">{activeMembership.clusterTitle}</span>
            </div>
            <Link
              href={`/themes/${activeMembership.themeId}?tab=matrix&cluster=${encodeURIComponent(activeMembership.clusterId)}`}
              className="underline-action"
            >
              <span className="underline-action-label">檢視族群完整比較</span>
              <span className="arrow-square-btn" aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="editorial-grid editorial-grid--4">
            {scopedPeers.map((peer) => (
              <div key={peer.key} className="editorial-cell">
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div className="meta-dot-group">
                    <span className={`market-tag market-tag--${peer.market.toLowerCase()}`}>{peer.ticker}</span>
                    <span className={`status-badge status-badge--${peer.orderStatus}`}>
                      {meta.statusLabels[peer.orderStatus]}
                    </span>
                  </div>
                  <Link href={`/stocks/${peer.slug}`} className="rail-cell-title">
                    {peer.name}
                  </Link>
                </div>
                <div className="editorial-cell-meta">
                  <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: "var(--md-sys-color-on-surface)" }}>
                    權重 {peer.weight}
                  </span>
                  <button
                    type="button"
                    className="md-btn md-btn-text"
                    style={{ minHeight: "36px", padding: "4px 10px" }}
                    onClick={() => openStockDrawer(peer.slug, peer.themeId)}
                  >
                    快覽
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
