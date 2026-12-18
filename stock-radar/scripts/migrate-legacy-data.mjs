#!/usr/bin/env node
/**
 * 股市雷達（STOCK RADAR）— 舊版研究資料正規化遷移腳本
 *
 * 只讀讀取：
 * - ../ai-supply-chain-web/data.js
 * - ../ai-supply-chain-web/data-energy.js
 *
 * 輸出：
 * - src/data/normalized-db.json
 *
 * 嚴格保證：
 * 1. 絕不修改舊 ai-supply-chain-web 目錄任何檔案。
 * 2. 徹底清除舊版零引用死資料（flowNodes / crossMarket）與已淘汰之景氣視角（cycleMode / expansionView / monetizationView）。
 * 3. 品牌全面統一為「股市雷達」（STOCK RADAR）。
 * 4. 執行嚴格資料完整性與外鍵零孤兒斷言。
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");
const LEGACY_DIR = path.resolve(PROJECT_ROOT, "..", "ai-supply-chain-web");
const AI_SRC = path.join(LEGACY_DIR, "data.js");
const ENERGY_SRC = path.join(LEGACY_DIR, "data-energy.js");
const OUTPUT_PATH = path.join(PROJECT_ROOT, "src", "data", "normalized-db.json");

function makeStockKey(market, ticker) {
  return `${market}:${ticker}`;
}

function stockKeyToSlug(key) {
  return key.replace(":", "-");
}

function classifyStrength(weight) {
  if (weight >= 80) return "strong";
  if (weight >= 60) return "medium";
  return "weak";
}

function countByStatus(items, statusKey = "orderStatus") {
  return {
    core: items.filter((item) => item[statusKey] === "core").length,
    spillover: items.filter((item) => item[statusKey] === "spillover").length,
    marginalized: items.filter((item) => item[statusKey] === "marginalized").length,
  };
}

function buildMomentumBadge(clusterId, metrics) {
  switch (clusterId) {
    case "mm-en-refining":
      return "MPC +114% · VLO +107%";
    case "mm-en-baseload":
      return `核心佔比 100% · 平均權重 ${metrics.avgWeight}`;
    case "mm-en-midstream":
      return `核心佔比 100% · 平均權重 ${metrics.avgWeight}`;
    case "mm-en-ai-power":
      return `800V HVDC · ${metrics.dualCount} 檔跨主題`;
    case "mm-en-grid-heavy":
      return "GEV 積壓近 $2,000 億";
    case "mm-en-upstream":
      return `XOM +28% · 平均權重 ${metrics.avgWeight}`;
    case "mm-en-epc-ship":
      return "中鼎在建破 5,000 億";
    case "mm-en-cables":
      return `台電強韌電網 · 平均權重 ${metrics.avgWeight}`;
    case "mm-en-local-green":
      return "6806 下市警鐘";
    case "mm-en-nuclear-risk":
      return "URA -35% · SMR -80%";
    case "mm-cloud-capex":
      return "年化 CapEx $750B–$800B";
    case "mm-adv-pkg-equip":
      return `核心佔比 ${metrics.coreRatio}% · 平均權重 ${metrics.avgWeight}`;
    case "mm-chip-design":
      return `${metrics.relationCount} 條關聯 · 平均權重 ${metrics.avgWeight}`;
    case "mm-thermal-power":
      return `${metrics.dualCount} 檔跨主題 · ${metrics.relationCount} 條關聯`;
    case "mm-net-pcb-opt":
      return `800G/1.6T · 平均權重 ${metrics.avgWeight}`;
    case "mm-server-rack":
      return `一線通吃 · ${metrics.marginalizedCount} 檔警戒`;
    case "mm-foundry-mem":
      return "台積電 98 · 成熟製程分化";
    case "mm-edge-demand":
      return `核心 0% · 平均權重 ${metrics.avgWeight}`;
    case "mm-ai-apps":
      return `${metrics.marginalizedCount} 檔邊緣化 · 贏家分化`;
    default:
      return `平均權重 ${metrics.avgWeight}`;
  }
}

function loadLegacySources() {
  assert(fs.existsSync(AI_SRC), `找不到舊資料來源：${AI_SRC}`);
  assert(fs.existsSync(ENERGY_SRC), `找不到舊資料來源：${ENERGY_SRC}`);

  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(AI_SRC, "utf8"), ctx, { filename: "data.js" });
  vm.runInContext(fs.readFileSync(ENERGY_SRC, "utf8"), ctx, { filename: "data-energy.js" });

  const rawAI = ctx.window.SUPPLY_CHAIN_DATA;
  const rawEnergy = ctx.window.SUPPLY_CHAIN_THEMES?.energy;
  assert(rawAI && rawEnergy, "無法從舊檔解析 SUPPLY_CHAIN_DATA 或 SUPPLY_CHAIN_THEMES.energy");

  // 記錄被清除的舊版死資料位元組數（僅於遷移日誌報告，絕不寫入正式 DB）
  const droppedFlowBytes = Buffer.byteLength(JSON.stringify(rawAI.flowNodes ?? []), "utf8");
  const droppedCrossBytes = Buffer.byteLength(JSON.stringify(rawAI.crossMarket ?? {}), "utf8");

  return { rawAI, rawEnergy, droppedDeadBytes: droppedFlowBytes + droppedCrossBytes };
}

function migrate() {
  const { rawAI, rawEnergy, droppedDeadBytes } = loadLegacySources();

  const energyIdToKey = new Map(
    rawEnergy.stocks.map((s) => [s.id, makeStockKey(s.market, s.ticker)])
  );
  const aiIdToKey = new Map(rawAI.stocks.map((s) => [s.id, makeStockKey(s.market, s.ticker)]));

  // 1. 唯一標的正規化（stocks 116 檔）＋ 多對多主題歸屬（memberships 122 筆）
  const stockMap = new Map();
  const memberships = [];

  function ingestThemeStocks(rawStocks, themeId) {
    for (const s of rawStocks) {
      const key = makeStockKey(s.market, s.ticker);
      const slug = stockKeyToSlug(key);

      memberships.push({
        id: `${themeId}::${key}`,
        stockKey: key,
        stockSlug: slug,
        themeId,
        tier: s.tier,
        clusterId: s.mindClusterId,
        segment: s.segment,
        orderStatus: s.orderStatus,
        statusBadge: s.statusBadge,
        weight: s.weight,
        orderVerdict: s.orderVerdict,
        orderDetail: s.orderDetail,
        cashflowProof: s.cashflowProof,
        riskNote: s.riskNote,
      });

      if (!stockMap.has(key)) {
        stockMap.set(key, {
          key,
          slug,
          ticker: s.ticker,
          name: s.name,
          market: s.market,
          primaryThemeId: themeId,
          themeIds: [themeId],
          themeCount: 1,
          isDualTheme: false,
          primaryStatus: s.orderStatus,
          primaryStatusBadge: s.statusBadge,
          primarySegment: s.segment,
          primaryTier: s.tier,
          primaryClusterId: s.mindClusterId,
          maxWeight: s.weight,
          orderVerdict: s.orderVerdict,
          orderDetail: s.orderDetail,
          cashflowProof: s.cashflowProof,
          riskNote: s.riskNote,
        });
      } else {
        const existing = stockMap.get(key);
        if (!existing.themeIds.includes(themeId)) {
          existing.themeIds.push(themeId);
        }
        existing.themeCount = existing.themeIds.length;
        existing.isDualTheme = existing.themeCount > 1;

        // 保留更完整的正式公司全名（如 "Vertiv Holdings" 優於 "Vertiv"）
        if (s.name && s.name.length > existing.name.length) {
          existing.name = s.name;
        }

        // 以較高權重者作為主歸屬主題（同分時優先 energy）
        if (s.weight > existing.maxWeight) {
          existing.primaryThemeId = themeId;
          existing.primaryStatus = s.orderStatus;
          existing.primaryStatusBadge = s.statusBadge;
          existing.primarySegment = s.segment;
          existing.primaryTier = s.tier;
          existing.primaryClusterId = s.mindClusterId;
          existing.maxWeight = s.weight;
          existing.orderVerdict = s.orderVerdict;
          existing.orderDetail = s.orderDetail;
          existing.cashflowProof = s.cashflowProof;
          existing.riskNote = s.riskNote;
        }
      }
    }
  }

  ingestThemeStocks(rawEnergy.stocks, "energy");
  ingestThemeStocks(rawAI.stocks, "ai");

  const stocks = Array.from(stockMap.values()).sort((a, b) => {
    if (b.maxWeight !== a.maxWeight) return b.maxWeight - a.maxWeight;
    if (a.market !== b.market) return a.market === "US" ? -1 : 1;
    return a.ticker.localeCompare(b.ticker);
  });

  const membershipByThemeAndKey = new Map(
    memberships.map((m) => [`${m.themeId}::${m.stockKey}`, m])
  );

  // 2. 兩大產業主題（themes 2 筆，含 4 層 tiers 與 14 條 clusterLinks）
  const aiUsCount = rawAI.stocks.filter((s) => s.market === "US").length;
  const aiTwCount = rawAI.stocks.filter((s) => s.market === "TW").length;

  const themes = [
    {
      id: "energy",
      slug: "energy",
      title: "能源與 AI 電力基建",
      shortTitle: "能源與 AI 電力",
      subtitle: rawEnergy.mindMap.root.subtitle,
      updatedAt: "2026-12",
      kpiHighlight: rawEnergy.meta.kpi2Value,
      kpi: {
        label: rawEnergy.meta.kpi2Label,
        value: rawEnergy.meta.kpi2Value,
        meta: rawEnergy.meta.kpi2Meta,
        riskMeta: rawEnergy.meta.kpi4Meta,
      },
      tiersFlowDesc: rawEnergy.meta.tiersFlowDesc,
      weightTechDesc: rawEnergy.meta.weightTechDesc,
      radarTitle: rawEnergy.meta.radarTitle,
      auditClosedLoopLabel: rawEnergy.meta.auditClosedLoopLabel,
      defaultExpandedClusterIds: [...rawEnergy.mindMap.defaultExpandedClusterIds],
      stats: {
        totalStocks: rawEnergy.stocks.length,
        usStocks: rawEnergy.stocks.filter((s) => s.market === "US").length,
        twStocks: rawEnergy.stocks.filter((s) => s.market === "TW").length,
        clusterCount: rawEnergy.mindMap.clusters.length,
        clusterLinkCount: rawEnergy.mindMap.clusterLinks.length,
        relationCount: rawEnergy.mindMap.stockRelations.length,
        byStatus: countByStatus(rawEnergy.stocks),
      },
      tiers: rawEnergy.tiers.map((t) => ({
        id: t.id,
        name: t.name,
        stage: t.stage,
        stageLabel: t.stageLabel,
        brief: t.brief,
      })),
      clusterLinks: rawEnergy.mindMap.clusterLinks.map((l) => ({
        from: l.from,
        to: l.to,
        weight: l.weight,
        label: l.label,
      })),
    },
    {
      id: "ai",
      slug: "ai",
      title: "AI 算力與硬體供應鏈",
      shortTitle: "AI 算力供應鏈",
      subtitle: `4 大層級 · 9 大台美混編族群（${aiUsCount} 美股 + ${aiTwCount} 台股）`,
      updatedAt: "2026-12",
      kpiHighlight: "$750B–$800B",
      kpi: {
        label: "2026 巨頭年化 AI CapEx",
        value: "$750B–$800B",
        meta: "電力與液冷取代晶片成新瓶頸",
        riskMeta: "規格脫節、低毛利或遭 AI 替代",
      },
      tiersFlowDesc:
        "上游 · 訂單來源 → 中游 · 核心製造 → 中游供應商 · 設備 · 使能者 → 下游 · 終端應用。",
      weightTechDesc: "是否卡位先進製程、微影、CoWoS、水冷或軟體核心標準。",
      radarTitle: "未上市關鍵私募獨角獸追蹤（避免混淆掛牌狀態）",
      auditClosedLoopLabel: "CapEx ↔ 下游 FCF 資金閉環",
      defaultExpandedClusterIds: [...rawAI.mindMap.defaultExpandedClusterIds],
      stats: {
        totalStocks: rawAI.stocks.length,
        usStocks: aiUsCount,
        twStocks: aiTwCount,
        clusterCount: rawAI.mindMap.clusters.length,
        clusterLinkCount: rawAI.mindMap.clusterLinks.length,
        relationCount: rawAI.mindMap.stockRelations.length,
        byStatus: countByStatus(rawAI.stocks),
      },
      tiers: rawAI.tiers.map((t) => ({
        id: t.id,
        name: t.name,
        stage: t.stage,
        stageLabel: t.stageLabel,
        brief: t.brief,
      })),
      clusterLinks: rawAI.mindMap.clusterLinks.map((l) => ({
        from: l.from,
        to: l.to,
        weight: l.weight,
        label: l.label,
      })),
    },
  ];

  // 3. 個股有向邊（relations 159 條，含 isCrossMarket 標記）
  function normalizeRelations(rawRelations, themeId, idToKey) {
    return rawRelations.map((r, idx) => {
      const fromKey = idToKey.get(r.from);
      const toKey = idToKey.get(r.to);
      assert(fromKey && toKey, `無效關聯端點（${themeId}）：${r.from} -> ${r.to}`);
      const fromStock = stockMap.get(fromKey);
      const toStock = stockMap.get(toKey);
      assert(fromStock && toStock, `找不到關聯個股主檔：${fromKey} -> ${toKey}`);
      return {
        id: `rel-${themeId}-${String(idx + 1).padStart(3, "0")}`,
        themeId,
        fromKey,
        toKey,
        fromSlug: fromStock.slug,
        toSlug: toStock.slug,
        label: r.label,
        weight: r.weight,
        strength: classifyStrength(r.weight),
        isCrossMarket: fromStock.market !== toStock.market,
      };
    });
  }

  const relations = [
    ...normalizeRelations(rawEnergy.mindMap.stockRelations, "energy", energyIdToKey),
    ...normalizeRelations(rawAI.mindMap.stockRelations, "ai", aiIdToKey),
  ];

  // 4. 19 個細分題材（clusters / subThemes，完全清除 expansionView / monetizationView，計算 discovery 訊號）
  const clusters = [];

  function ingestClusters(rawClusters, theme, idToKey) {
    const tierMap = new Map(theme.tiers.map((t) => [t.id, t]));
    for (const c of rawClusters) {
      const stockKeys = c.stockIds.map((legacyId) => {
        const key = idToKey.get(legacyId);
        assert(key, `族群 ${c.id} 無法映射個股 ${legacyId}`);
        return key;
      });
      const keySet = new Set(stockKeys);
      const pairs = stockKeys.map((key) => {
        const stock = stockMap.get(key);
        const membership = membershipByThemeAndKey.get(`${theme.id}::${key}`);
        assert(stock && membership, `族群 ${c.id} 缺少歸屬紀錄 ${key}`);
        return { stock, membership };
      });

      const stockCount = pairs.length;
      const usCount = pairs.filter((p) => p.stock.market === "US").length;
      const twCount = pairs.filter((p) => p.stock.market === "TW").length;
      const coreCount = pairs.filter((p) => p.membership.orderStatus === "core").length;
      const spilloverCount = pairs.filter((p) => p.membership.orderStatus === "spillover").length;
      const marginalizedCount = pairs.filter(
        (p) => p.membership.orderStatus === "marginalized"
      ).length;
      const coreRatio = Math.round((coreCount / stockCount) * 100);
      const marginalizedRatio = Math.round((marginalizedCount / stockCount) * 100);
      const avgWeight = Math.round(
        pairs.reduce((sum, p) => sum + p.membership.weight, 0) / stockCount
      );
      const dualCount = pairs.filter((p) => p.stock.isDualTheme).length;
      const relationCount = relations.filter(
        (r) => keySet.has(r.fromKey) || keySet.has(r.toKey)
      ).length;

      const leadTickers = [...pairs]
        .sort((a, b) => {
          if (b.membership.weight !== a.membership.weight) {
            return b.membership.weight - a.membership.weight;
          }
          if (a.stock.market !== b.stock.market) {
            return a.stock.market === "US" ? -1 : 1;
          }
          return a.stock.ticker.localeCompare(b.stock.ticker);
        })
        .slice(0, 2)
        .map((p) => ({
          key: p.stock.key,
          slug: p.stock.slug,
          ticker: p.stock.ticker,
          name: p.stock.name,
          market: p.stock.market,
          weight: p.membership.weight,
          orderStatus: p.membership.orderStatus,
        }));

      const isLagging = avgWeight < 70 && (marginalizedCount > 0 || coreCount === 0);
      const statusSignal = isLagging ? "lagging" : "leading";
      const tierObj = tierMap.get(c.tierId);

      clusters.push({
        id: c.id,
        themeId: theme.id,
        themeShortTitle: theme.shortTitle,
        tier: c.tierId,
        tierLabel: tierObj ? tierObj.name : c.tierId,
        title: c.title,
        brief: c.brief,
        pos: { x: c.pos.x, y: c.pos.y },
        cashflowCheck: c.cashflowCheck,
        counterThesis: c.counterThesis,
        stockKeys,
        discovery: {
          stockCount,
          usCount,
          twCount,
          coreCount,
          spilloverCount,
          marginalizedCount,
          avgWeight,
          coreRatio,
          marginalizedRatio,
          relationCount,
          dualCount,
          leadTickers,
          statusSignal,
          momentumBadge: buildMomentumBadge(c.id, {
            avgWeight,
            coreRatio,
            marginalizedCount,
            dualCount,
            relationCount,
          }),
        },
      });
    }
  }

  ingestClusters(rawEnergy.mindMap.clusters, themes[0], energyIdToKey);
  ingestClusters(rawAI.mindMap.clusters, themes[1], aiIdToKey);

  // 5. 三大探索分組（themeDiscovery: leadingIds 12 / laggingIds 7 / trendingIds 19）
  const leadingIds = clusters
    .filter((c) => c.discovery.statusSignal === "leading")
    .sort((a, b) => {
      const scoreA = a.discovery.coreRatio * 0.45 + a.discovery.avgWeight * 0.55;
      const scoreB = b.discovery.coreRatio * 0.45 + b.discovery.avgWeight * 0.55;
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (b.discovery.avgWeight !== a.discovery.avgWeight) {
        return b.discovery.avgWeight - a.discovery.avgWeight;
      }
      return b.discovery.relationCount - a.discovery.relationCount;
    })
    .map((c) => c.id);

  const radarRiskBoostIds = new Set(["mm-en-nuclear-risk", "mm-en-local-green"]);
  const laggingIds = clusters
    .filter((c) => c.discovery.statusSignal === "lagging")
    .sort((a, b) => {
      const boostA = radarRiskBoostIds.has(a.id) ? 18 : 0;
      const boostB = radarRiskBoostIds.has(b.id) ? 18 : 0;
      const scoreA =
        a.discovery.marginalizedRatio * 0.45 +
        (100 - a.discovery.coreRatio) * 0.3 +
        (100 - a.discovery.avgWeight) * 0.25 +
        boostA;
      const scoreB =
        b.discovery.marginalizedRatio * 0.45 +
        (100 - b.discovery.coreRatio) * 0.3 +
        (100 - b.discovery.avgWeight) * 0.25 +
        boostB;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.discovery.avgWeight - b.discovery.avgWeight;
    })
    .map((c) => c.id);

  const trendingIds = [...clusters]
    .sort((a, b) => {
      const heatA = a.discovery.relationCount + a.discovery.dualCount * 5;
      const heatB = b.discovery.relationCount + b.discovery.dualCount * 5;
      if (heatB !== heatA) return heatB - heatA;
      if (b.discovery.avgWeight !== a.discovery.avgWeight) {
        return b.discovery.avgWeight - a.discovery.avgWeight;
      }
      return b.discovery.stockCount - a.discovery.stockCount;
    })
    .map((c) => c.id);

  const themeDiscovery = { leadingIds, laggingIds, trendingIds };

  // 6. 深度檢核與反方壓力測試（audits 6 篇：每主題 closedLoop / asymmetry / counterRisk 各 1）
  const audits = [
    {
      id: "audit-energy-closed-loop",
      themeId: "energy",
      kind: "closedLoop",
      title: rawEnergy.meta.auditClosedLoopLabel,
      items: rawEnergy.auditPanels.closedLoop.map((item) => ({
        title: item.title,
        detail: item.detail,
      })),
    },
    {
      id: "audit-energy-asymmetry",
      themeId: "energy",
      kind: "asymmetry",
      title: "台美結構性不對稱總表",
      rows: rawEnergy.auditPanels.asymmetryRows.map((row) => ({
        tier: row.tier,
        usRole: row.usRole,
        twRole: row.twRole,
        implication: row.implication,
      })),
    },
    {
      id: "audit-energy-counter-risk",
      themeId: "energy",
      kind: "counterRisk",
      title: "反方壓力測試與風險檢核",
      items: rawEnergy.auditPanels.counterRisks.map((item) => ({
        title: item.title,
        detail: item.detail,
      })),
    },
    {
      id: "audit-ai-closed-loop",
      themeId: "ai",
      kind: "closedLoop",
      title: "CapEx ↔ 下游 FCF 資金閉環",
      items: rawAI.auditPanels.closedLoop.map((item) => ({
        title: item.title,
        detail: item.detail,
      })),
    },
    {
      id: "audit-ai-asymmetry",
      themeId: "ai",
      kind: "asymmetry",
      title: "台美結構性不對稱總表",
      rows: rawAI.auditPanels.asymmetryRows.map((row) => ({
        tier: row.tier,
        usRole: row.usRole,
        twRole: row.twRole,
        implication: row.implication,
      })),
    },
    {
      id: "audit-ai-counter-risk",
      themeId: "ai",
      kind: "counterRisk",
      title: "反方壓力測試與風險檢核",
      items: rawAI.auditPanels.counterRisks.map((item) => ({
        title: item.title,
        detail: item.detail,
      })),
    },
  ];

  // 7. 重大風險與私募雷達（riskAlerts 4 則）
  const riskAlerts = [
    ...rawEnergy.privateRadar.map((item, idx) => ({
      id: `alert-energy-${idx + 1}`,
      themeId: "energy",
      themeShortTitle: "能源與 AI 電力",
      name: item.name,
      status: item.status,
      role: item.role,
      severity: idx === 0 ? "critical" : "high",
      severityLabel: idx === 0 ? "極高風險／已下市" : "高風險／週期反轉",
      note: item.note,
    })),
    ...rawAI.privateRadar.map((item, idx) => ({
      id: `alert-ai-${idx + 1}`,
      themeId: "ai",
      themeShortTitle: "AI 算力供應鏈",
      name: item.name,
      status: item.status,
      role: item.role,
      severity: "watch",
      severityLabel: "私募未掛牌追蹤",
      note: item.note,
    })),
  ];

  // 8. Meta 總覽
  const dualThemeStocks = stocks.filter((s) => s.isDualTheme);
  const clusterLinksCount = themes.reduce((sum, t) => sum + t.clusterLinks.length, 0);

  const db = {
    meta: {
      siteName: "股市雷達",
      brandEn: "STOCK RADAR",
      subtitle: "台美跨市場能源電力與 AI 算力供應鏈投資研究資料庫",
      asOf: "2026-12",
      asOfLabel: "2026 年 12 月",
      statusLabels: {
        core: "核心通吃",
        spillover: "外溢分食",
        marginalized: "邊緣化警戒",
      },
      stats: {
        uniqueStocks: stocks.length,
        usStocks: stocks.filter((s) => s.market === "US").length,
        twStocks: stocks.filter((s) => s.market === "TW").length,
        themesCount: themes.length,
        clustersCount: clusters.length,
        clusterLinksCount,
        membershipsCount: memberships.length,
        relationsCount: relations.length,
        crossMarketRelationsCount: relations.filter((r) => r.isCrossMarket).length,
        auditsCount: audits.length,
        riskAlertsCount: riskAlerts.length,
        dualThemeStocksCount: dualThemeStocks.length,
        dualThemeStockKeys: dualThemeStocks.map((s) => s.key),
        byStatus: countByStatus(stocks, "primaryStatus"),
      },
    },
    themes,
    clusters,
    themeDiscovery,
    stocks,
    memberships,
    relations,
    audits,
    riskAlerts,
  };

  // ==================== 強制完整性與外鍵斷言 ====================
  assertIntegrity(db);

  // 輸出正規化 JSON
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  const serialized = JSON.stringify(db, null, 2) + "\n";

  // 驗證無死資料殘留、無景氣視角、無舊站名、無原型假詞
  assertCleanSerialized(serialized);

  fs.writeFileSync(OUTPUT_PATH, serialized, "utf8");

  console.log("✅ 股市雷達正規化資料遷移成功！");
  console.log(`   輸出檔案：${OUTPUT_PATH} (${Buffer.byteLength(serialized, "utf8")} bytes)`);
  console.log(`   清除死資料（flowNodes + crossMarket）：${droppedDeadBytes} bytes`);
  console.log("   完整性斷言摘要：", JSON.stringify(db.meta.stats, null, 2));
}

function assertIntegrity(db) {
  assert.strictEqual(db.meta.siteName, "股市雷達");
  assert.strictEqual(db.meta.brandEn, "STOCK RADAR");
  assert.strictEqual(db.stocks.length, 116, "唯一主檔個股必須恰為 116 檔");
  assert.strictEqual(
    db.stocks.filter((s) => s.market === "US").length,
    49,
    "美股必須恰為 49 檔"
  );
  assert.strictEqual(
    db.stocks.filter((s) => s.market === "TW").length,
    67,
    "台股必須恰為 67 檔"
  );
  assert.strictEqual(db.themes.length, 2, "主題必須恰為 2 個");
  assert.strictEqual(db.clusters.length, 19, "族群／細分題材必須恰為 19 個");
  assert.strictEqual(db.meta.stats.clusterLinksCount, 28, "族群邊必須恰為 28 條");
  assert.strictEqual(db.memberships.length, 122, "ThemeMembership 必須恰為 122 筆（47+75）");
  assert.strictEqual(db.relations.length, 159, "個股有向邊必須恰為 159 條（54+105）");
  assert.strictEqual(db.audits.length, 6, "深度檢核面板必須恰為 6 篇");
  assert.strictEqual(db.riskAlerts.length, 4, "風險與私募雷達必須恰為 4 則");

  // 雙主題重疊股精確檢查
  const expectedDual = ["TW:2301", "TW:2308", "TW:3211", "US:CEG", "US:GEV", "US:VRT"];
  const actualDual = db.stocks
    .filter((s) => s.isDualTheme)
    .map((s) => s.key)
    .sort();
  assert.deepStrictEqual(actualDual, expectedDual, "6 檔雙主題核心股名單不符");

  // 唯一鍵與外鍵 0 孤兒檢查
  const themeIds = new Set(db.themes.map((t) => t.id));
  const clusterMap = new Map(db.clusters.map((c) => [c.id, c]));
  const stockMap = new Map(db.stocks.map((s) => [s.key, s]));
  const slugSet = new Set(db.stocks.map((s) => s.slug));
  assert.strictEqual(stockMap.size, 116, "發現重複 stock.key");
  assert.strictEqual(slugSet.size, 116, "發現重複 stock.slug");
  assert.strictEqual(clusterMap.size, 19, "發現重複 cluster.id");

  for (const t of db.themes) {
    assert.strictEqual(t.tiers.length, 4, `主題 ${t.id} 必須有 4 層`);
    assert.strictEqual(t.clusterLinks.length, 14, `主題 ${t.id} 必須有 14 條族群邊`);
    for (const cl of t.clusterLinks) {
      assert(clusterMap.has(cl.from), `孤兒 clusterLink.from: ${cl.from}`);
      assert(clusterMap.has(cl.to), `孤兒 clusterLink.to: ${cl.to}`);
    }
  }

  const membershipSet = new Set();
  for (const m of db.memberships) {
    assert(themeIds.has(m.themeId), `孤兒 membership.themeId: ${m.themeId}`);
    assert(stockMap.has(m.stockKey), `孤兒 membership.stockKey: ${m.stockKey}`);
    const cluster = clusterMap.get(m.clusterId);
    assert(cluster && cluster.themeId === m.themeId, `孤兒 membership.clusterId: ${m.clusterId}`);
    assert(!membershipSet.has(m.id), `重複 membership.id: ${m.id}`);
    membershipSet.add(m.id);
  }

  for (const c of db.clusters) {
    assert(themeIds.has(c.themeId), `孤兒 cluster.themeId: ${c.themeId}`);
    for (const sk of c.stockKeys) {
      assert(stockMap.has(sk), `孤兒 cluster.stockKeys: ${sk}`);
      assert(
        membershipSet.has(`${c.themeId}::${sk}`),
        `族群個股缺少對應 membership: ${c.themeId}::${sk}`
      );
    }
    assert.strictEqual(c.discovery.leadTickers.length, 2, `族群 ${c.id} 必須有 2 檔代表龍頭`);
  }

  for (const r of db.relations) {
    assert(themeIds.has(r.themeId), `孤兒 relation.themeId: ${r.themeId}`);
    assert(stockMap.has(r.fromKey), `孤兒 relation.fromKey: ${r.fromKey}`);
    assert(stockMap.has(r.toKey), `孤兒 relation.toKey: ${r.toKey}`);
    assert(
      membershipSet.has(`${r.themeId}::${r.fromKey}`),
      `relation.fromKey 不屬於主題 ${r.themeId}: ${r.fromKey}`
    );
    assert(
      membershipSet.has(`${r.themeId}::${r.toKey}`),
      `relation.toKey 不屬於主題 ${r.themeId}: ${r.toKey}`
    );
  }

  for (const a of db.audits) {
    assert(themeIds.has(a.themeId), `孤兒 audit.themeId: ${a.themeId}`);
  }

  for (const ra of db.riskAlerts) {
    assert(themeIds.has(ra.themeId), `孤兒 riskAlert.themeId: ${ra.themeId}`);
  }

  // themeDiscovery 完整覆蓋驗證
  const { leadingIds, laggingIds, trendingIds } = db.themeDiscovery;
  assert.strictEqual(leadingIds.length, 12, "leadingIds 應為 12 筆");
  assert.strictEqual(laggingIds.length, 7, "laggingIds 應為 7 筆");
  assert.strictEqual(trendingIds.length, 19, "trendingIds 應為 19 筆");
  assert.strictEqual(new Set([...leadingIds, ...laggingIds]).size, 19, "leading + lagging 必須無重疊覆蓋 19 題材");
  assert.strictEqual(new Set(trendingIds).size, 19, "trendingIds 必須無重複覆蓋 19 題材");
  for (const id of [...leadingIds, ...laggingIds, ...trendingIds]) {
    assert(clusterMap.has(id), `孤兒 themeDiscovery clusterId: ${id}`);
  }
}

function assertCleanSerialized(serialized) {
  const forbidden = [
    /"flowNodes"\s*:/g,
    /"crossMarket"\s*:/g,
    /cycleMode/g,
    /expansionView/g,
    /monetizationView/g,
    /expansionSummary/g,
    /monetizationSummary/g,
    /景氣視角/g,
    /擴張建置期/g,
    /應用變現驗證期/g,
    /台美供應鏈圖譜/g,
    /台美跨市場供應鏈圖譜/g,
    /示例/g,
    /測試資料/g,
    /測試數據/g,
    /占位/g,
    /佔位/g,
    /placeholder/gi,
    /\bdummy\b/gi,
    /\bmock\b/gi,
    /\bTODO\b/g,
  ];
  for (const pattern of forbidden) {
    const match = serialized.match(pattern);
    assert(!match, `正規化資料庫出現禁止詞彙 ${pattern}: ${match?.[0]}`);
  }
}

migrate();
