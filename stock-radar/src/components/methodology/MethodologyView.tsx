"use client";

import Link from "next/link";
import type { MetaInfo } from "@/lib/types";
import { useProseScrollSpy } from "@/lib/useProseScrollSpy";

interface MethodologyViewProps {
  meta: MetaInfo;
}

const METHODOLOGY_TOC = [
  { id: "meth-status", label: "01 三級訂單位階定義" },
  { id: "meth-weight", label: "02 影響力權重評分公式" },
  { id: "meth-dedup", label: "03 跨市場去重主檔邏輯" },
  { id: "meth-discovery", label: "04 題材探索榜單演算法" },
  { id: "meth-counter", label: "05 強制反方壓力測試" },
] as const;

const METHODOLOGY_SECTION_IDS = METHODOLOGY_TOC.map((item) => item.id);

export function MethodologyView({ meta }: MethodologyViewProps) {
  const stats = meta.stats;
  const { activeId, tocRef, scrollToSection } = useProseScrollSpy(METHODOLOGY_SECTION_IDS);

  return (
    <div className="container">
      <section style={{ paddingTop: "var(--space-10)", paddingBottom: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <span className="eyebrow">
          {meta.brandEn} METHODOLOGY · {meta.asOf}
        </span>
        <h1 className="page-title">研究口徑與評估方法論</h1>
        <p className="md-type-body">
          公開「{meta.siteName}」三級訂單位階定義、權重評分公式、跨市場去重主檔邏輯、題材探索榜單演算法與強制反方壓力測試準則。
        </p>
      </section>

      <section className="section-band section-band--compact" style={{ paddingBottom: "var(--space-12)" }}>
        <div className="prose-layout">
          <aside ref={tocRef} className="prose-toc" aria-label="方法論目錄">
            {METHODOLOGY_TOC.map((item) => {
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`prose-toc-link${active ? " is-active" : ""}`}
                  aria-current={active ? "true" : undefined}
                  onClick={() => scrollToSection(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </aside>

          <article className="reading-prose">
            <h2 id="meth-status">01 · 三級訂單位階判定標準</h2>
            <p className="prose-lead">
              所有追蹤標的皆以「實質訂單能見度、自由現金流兌現度與產業定價權」劃分為三級位階，明確區分遠期題材與實體現金流贏家。
            </p>

            <div className="editorial-table-wrap" style={{ margin: "var(--space-4) 0 var(--space-6)" }}>
              <table className="editorial-table editorial-table--responsive editorial-table--clean">
                <colgroup>
                  <col style={{ width: "22%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "64%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ verticalAlign: "middle" }}>位階分類</th>
                    <th style={{ verticalAlign: "middle" }}>現有檔數</th>
                    <th style={{ verticalAlign: "middle" }}>判定標準與財務特徵</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: "middle" }}>
                      <div className="rail-cell">
                        <span className="status-rail status-rail--core" aria-hidden="true" />
                        <span className="status-badge status-badge--core">{meta.statusLabels.core}</span>
                      </div>
                    </td>
                    <td className="font-mono tabular-nums" style={{ verticalAlign: "middle", fontWeight: 700 }}>
                      {stats.byStatus.core} 檔
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      掌握不可替代技術瓶頸或一線大廠長約，毛利率與自由現金流穩健擴張，具顯著單機價值提升與定價權。
                    </td>
                  </tr>
                  <tr>
                    <td style={{ verticalAlign: "middle" }}>
                      <div className="rail-cell">
                        <span className="status-rail status-rail--spillover" aria-hidden="true" />
                        <span className="status-badge status-badge--spillover">{meta.statusLabels.spillover}</span>
                      </div>
                    </td>
                    <td className="font-mono tabular-nums" style={{ verticalAlign: "middle", fontWeight: 700 }}>
                      {stats.byStatus.spillover} 檔
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      受惠龍頭產能外溢或二供切入，營收具週期性彈性，但須持續追蹤認證進度、景氣循環與毛利稀釋風險。
                    </td>
                  </tr>
                  <tr>
                    <td style={{ verticalAlign: "middle" }}>
                      <div className="rail-cell">
                        <span className="status-rail status-rail--marginalized" aria-hidden="true" />
                        <span className="status-badge status-badge--marginalized">{meta.statusLabels.marginalized}</span>
                      </div>
                    </td>
                    <td className="font-mono tabular-nums" style={{ verticalAlign: "middle", fontWeight: 700 }}>
                      {stats.byStatus.marginalized} 檔
                    </td>
                    <td style={{ verticalAlign: "middle" }}>
                      處於遠期概念前置估值、持續燒錢研發、規格世代脫節，或面臨重大履約／淨值風險（如強制下市警鐘）。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h2 id="meth-weight">02 · 影響力權重評分公式（40% / 35% / 25%）</h2>
            <p>
              每檔標的在所歸屬的產業主題下皆獨立評定 0 至 100 分之「影響力權重」，用於量化其在該供應鏈中的不可替代性與資本開支承接能力：
            </p>
            <div className="prose-callout prose-callout--proof">
              <div className="eyebrow" style={{ color: "var(--status-core-ink)", marginBottom: "6px" }}>
                WEIGHTING MODEL
              </div>
              <p style={{ margin: "0 0 8px" }}>
                <strong>技術壁壘與瓶頸卡位（40%）</strong>：是否卡位先進製程、CoWoS、800V HVDC 機櫃電源、液冷散熱、大型燃氣輪機或高壓變壓器等關鍵規格瓶頸。
              </p>
              <p style={{ margin: "0 0 8px" }}>
                <strong>北美／全球一線客戶認證深度（35%）</strong>：直吃北美四大雲端巨頭或全球能源巨頭資本開支份額，區分一線直供與間接二供。
              </p>
              <p style={{ margin: 0 }}>
                <strong>自由現金流與定價權驗證（25%）</strong>：以實質營業利益率、可持續自由現金流（FCF）與在手長約能見度作交叉驗證。
              </p>
            </div>

            <h2 id="meth-dedup">03 · 跨市場去重唯一主檔邏輯</h2>
            <p>
              「{meta.siteName}」以 <code>US:TICKER</code> 與 <code>TW:CODE</code> 建立全域唯一主檔鍵值（URL 採 <code>TW-2308</code> 形式並相容冒號與純代碼查詢），目前共整合{" "}
              <strong>{stats.uniqueStocks} 檔去重標的</strong>（美股 {stats.usStocks} 檔、台股 {stats.twStocks} 檔）與{" "}
              <strong>{stats.relationsCount} 條因果傳導邊</strong>（其中 {stats.crossMarketRelationsCount} 條為台美跨市場傳導）。
            </p>
            <p>
              橫跨「能源與 AI 電力」與「AI 算力供應鏈」的{" "}
              <strong>{stats.dualThemeStocksCount} 檔雙主題核心樞紐</strong>（GEV、2308、CEG、VRT、2301、3211）在系統中合併為單一主檔，同時透過多對多 <code>ThemeMembership</code> 完整保留各主題獨立的權重、所屬細分族群、現金流驗證與上下游關係，讓研究員可在個股頁一鍵切換雙視角比較。
            </p>

            <h2 id="meth-discovery">04 · 題材探索三大榜單演算法</h2>
            <p>
              <Link href="/themes" style={{ textDecoration: "underline", color: "var(--md-sys-color-on-surface)" }}>
                題材探索總覽頁（/themes）
              </Link>{" "}
              由全部 {stats.clustersCount} 個台美細分題材即時計算訊號指標，完全源自底層個股權重、位階與供應鏈邊數，不參雜任何人工虛擬數值：
            </p>
            <div className="prose-callout prose-callout--amber">
              <p style={{ margin: "0 0 8px" }}>
                <strong>強勢領漲與核心動能</strong>：篩選零警戒或高核心佔比族群，依「核心通吃佔比 × 族群平均權重」降冪排序。
              </p>
              <p style={{ margin: "0 0 8px" }}>
                <strong>弱勢修正與警戒分化</strong>：聚焦含邊緣化警戒標的或經歷顯著估值回撤／履約壓力之族群，依警戒佔比與低平均權重排序，主動標示風險警鐘。
              </p>
              <p style={{ margin: 0 }}>
                <strong>其他人也在看的焦點題材</strong>：依跨市場供應鏈關聯邊數與雙主題樞紐重疊密度排序，涵蓋全站 {stats.clustersCount} 個細分題材並支援無上限橫向擴充。
              </p>
            </div>

            <h2 id="meth-counter">05 · 強制事實查核與反方壓力測試原則</h2>
            <div className="prose-callout prose-callout--risk">
              <div className="eyebrow" style={{ color: "var(--status-marginal-ink)", marginBottom: "6px" }}>
                MANDATORY CONTRARIAN AUDIT
              </div>
              <p style={{ margin: "0 0 8px" }}>
                <strong>1. 上市狀態與台股四碼二次核實</strong>：凡私募獨角獸（如 OpenAI、Databricks）或已下市警示標的（如森崴能源 6806），皆於專屬雷達頁明確揭露實際掛牌／下市狀態，嚴禁混淆未上市與公開交易標的。
              </p>
              <p style={{ margin: "0 0 8px" }}>
                <strong>2. 商業模式與 FCF 優先</strong>：嚴格區分「概念演示／遠期題材」與「已認列營收／實體自由現金流」，杜絕以題材熱度替代現金流檢核。
              </p>
              <p style={{ margin: 0 }}>
                <strong>3. 每檔個股與每個主題必備反方檢核</strong>：每一份個股研報與主題深度頁皆強制並列「估值前置壓縮、技術世代替代、關稅與履約風險、上下游利潤重分配」等反方壓力測試，確保決策具備雙向對照視野。
              </p>
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "var(--space-8)" }}>
              <Link href="/themes" className="md-btn md-btn-filled--tertiary">
                探索潛力題材 →
              </Link>
              <Link href="/stocks" className="md-btn md-btn-outlined">
                瀏覽全站 116 檔索引
              </Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
