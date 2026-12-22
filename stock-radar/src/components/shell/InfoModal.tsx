"use client";

import Link from "next/link";
import {
  useAppShellInternal,
  type InfoDocKey,
} from "@/components/shell/AppShellContext";

interface InfoDocContent {
  eyebrow: string;
  title: string;
  summary: string;
  bullets: string[];
}

const INFO_DOCS: Record<InfoDocKey, InfoDocContent> = {
  methodology: {
    eyebrow: "METHODOLOGY · 研究口徑",
    title: "三階訂單位階與權重評分口徑",
    summary:
      "股市雷達以「美股上游資本支出與訂單定義權」向台美供應鏈傳導為核心，強制排除純題材與未兌現現金流標的。",
    bullets: [
      "核心通吃（Core）：掌握關鍵瓶頸製程、長約定價權與實質自由現金流（FCF）轉化。",
      "外溢分食（Spillover）：受惠總體擴產外溢或次要料件放量，但面臨價格彈性與同業替代壓力。",
      "邊緣化警戒（Marginalized）：技術路線落後、燒錢無護城河、履約失血或具下市／稀釋風險。",
      "影響力權重（1–100）：由訂單定義權 40% ＋ 自由現金流驗證 35% ＋ 技術壁壘與替代難度 25% 加權評定。",
    ],
  },
  "themes-discovery": {
    eyebrow: "DISCOVERY · 題材探索口徑",
    title: "三大題材探索榜單排序邏輯",
    summary:
      "全站 19 個細分題材 100% 由正規化個股主檔、位階分佈與 159 條上下游關係邊即時計算產生。",
    bullets: [
      "強勢領漲與核心動能：依「核心通吃佔比」與「平均影響力權重」雙因子由高至低排序。",
      "弱勢修正與警戒分化：篩選含邊緣化警戒標的或估值大幅回撤族群，揭露履約與商業模式風險。",
      "其他人也在看的焦點題材：依跨市場關聯邊密度與雙主題重疊樞紐數綜合排序。",
    ],
  },
  "theme-energy": {
    eyebrow: "ENERGY & AI POWER · 主題口徑",
    title: "能源與 AI 電力供應鏈研究範圍",
    summary:
      "涵蓋美股上游油氣開採、中游管線與 LNG、燃氣輪機、核電基載，向台股重電電網、高壓電纜與 AI 機櫃 800V 電源／BBU 傳導（共 47 檔、10 細分題材）。",
    bullets: [
      "上游資源與算力用電由美股主導（8 檔美股 / 0 檔台股），台股實質吃單集中於中游重電與 AI 機櫃電源。",
      "同步納入森崴能源（6806）強制下市預警與原油供給週期回調之反方檢核。",
    ],
  },
  "theme-ai": {
    eyebrow: "AI COMPUTE · 主題口徑",
    title: "AI 算力供應鏈研究範圍",
    summary:
      "追蹤北美雲端巨頭 $750B–$800B 級資本支出向 GPU/ASIC、先進晶圓代工與 HBM、CoWoS 封裝設備、L11 液冷機櫃與 800G 光電傳導（共 75 檔、9 細分題材）。",
    bullets: [
      "嚴格區分「算力硬體賣鏟者實質獲利」與「下游企業軟體變現分化」。",
      "同步追蹤 OpenAI 與 Databricks 等未上市關鍵發單方之資本與掛牌動態。",
    ],
  },
  overlap: {
    eyebrow: "DUAL-THEME HUBS · 去重主檔口徑",
    title: "跨雙主題核心樞紐個股（6 檔）",
    summary:
      "全站採單一唯一個股主檔正規化，能源電力與 AI 算力兩大主軸共計 6 檔重疊核心樞紐（GEV、2308、CEG、VRT、2301、3211）。",
    bullets: [
      "單一個股研究頁支援即時切換兩大主題視角，分別保留各自獨立的權重、所屬族群、現金流驗證與上下游關係。",
      "徹底消除跨主題重複建檔與研究口徑前後矛盾問題。",
    ],
  },
  directory: {
    eyebrow: "STOCK DIRECTORY · 索引口徑",
    title: "全站 116 檔跨市場去重個股主檔",
    summary:
      "彙整美股 49 檔與台股 67 檔（合計 116 檔唯一標的），支援市場、訂單位階、多選產業主題與即時關鍵字篩選。",
    bullets: [
      "核心通吃 50 檔、外溢分食 47 檔、邊緣化警戒 19 檔（按個股最高權重主位階歸類）。",
      "提供「極簡多欄目錄」與「權重清冊表格」雙視角，點選任一標的開啟 L2 快覽並可直達 L3 個股深度研究頁。",
    ],
  },
};

export function InfoModal() {
  const { activeInfoKey, closeInfoModal } = useAppShellInternal();

  if (!activeInfoKey) {
    return null;
  }

  const doc = INFO_DOCS[activeInfoKey];

  return (
    <div
      className="md-dialog-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeInfoModal();
        }
      }}
    >
      <div
        className="md-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span className="eyebrow">{doc.eyebrow}</span>
            <h3 id="info-modal-title" className="card-title">
              {doc.title}
            </h3>
          </div>
          <button
            type="button"
            className="md-icon-btn"
            onClick={closeInfoModal}
            aria-label="關閉口徑說明視窗"
          >
            ×
          </button>
        </div>

        <p className="md-type-body" style={{ margin: 0 }}>
          {doc.summary}
        </p>

        <ul
          style={{
            margin: 0,
            paddingLeft: "1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            color: "var(--md-sys-color-on-surface-variant)",
            fontSize: "var(--text-meta)",
            lineHeight: 1.55,
          }}
        >
          {doc.bullets.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            paddingTop: "12px",
            borderTop: "1px solid var(--md-sys-color-outline-variant)",
          }}
        >
          <Link
            href="/methodology"
            className="underline-action"
            onClick={closeInfoModal}
          >
            <span className="underline-action-label">查看完整研究口徑</span>
            <span className="arrow-square-btn" aria-hidden="true">
              →
            </span>
          </Link>

          <button
            type="button"
            className="md-btn md-btn-filled"
            onClick={closeInfoModal}
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
