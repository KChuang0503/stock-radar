import rawDb from "@/data/normalized-db.json";
import type { StockRadarRepository } from "@/lib/repository/interface";
import {
  slugToStockKey,
  type Cluster,
  type NormalizedDatabase,
  type OverviewResponse,
  type QuickSearchItem,
  type QuickSearchResponse,
  type StockDetailMembership,
  type StockDetailRelation,
  type StockDetailResponse,
  type StockMaster,
  type StocksListResponse,
  type StocksQueryParams,
  type Theme,
  type ThemeDetailResponse,
  type ThemeDetailStock,
  type ThemeId,
  type ThemeMembership,
  type ThemeSummaryItem,
  type ThemesDiscoveryParams,
  type ThemesDiscoveryResponse,
  type ThemesListResponse,
} from "@/lib/types";

interface IndexedDatabase {
  db: NormalizedDatabase;
  themesById: Map<ThemeId, Theme>;
  clustersById: Map<string, Cluster>;
  stocksByKey: Map<string, StockMaster>;
  stocksByTicker: Map<string, StockMaster[]>;
  membershipsByStockKey: Map<string, ThemeMembership[]>;
  membershipsByThemeId: Map<ThemeId, ThemeMembership[]>;
  themeSummaries: ThemeSummaryItem[];
}

let cachedIndex: IndexedDatabase | null = null;

function toThemeSummary(t: Theme): ThemeSummaryItem {
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    shortTitle: t.shortTitle,
    subtitle: t.subtitle,
    updatedAt: t.updatedAt,
    kpiHighlight: t.kpiHighlight,
    kpi: t.kpi,
    stats: t.stats,
  };
}

function loadIndexedDatabase(): IndexedDatabase {
  if (cachedIndex) {
    return cachedIndex;
  }

  const db = rawDb as unknown as NormalizedDatabase;

  const themesById = new Map<ThemeId, Theme>();
  for (const t of db.themes) {
    themesById.set(t.id, t);
  }

  const clustersById = new Map<string, Cluster>();
  for (const c of db.clusters) {
    clustersById.set(c.id, c);
  }

  const stocksByKey = new Map<string, StockMaster>();
  const stocksByTicker = new Map<string, StockMaster[]>();
  for (const s of db.stocks) {
    stocksByKey.set(s.key, s);
    const upperTicker = s.ticker.toUpperCase();
    const list = stocksByTicker.get(upperTicker) ?? [];
    list.push(s);
    stocksByTicker.set(upperTicker, list);
  }

  const membershipsByStockKey = new Map<string, ThemeMembership[]>();
  const membershipsByThemeId = new Map<ThemeId, ThemeMembership[]>();
  for (const m of db.memberships) {
    const byStock = membershipsByStockKey.get(m.stockKey) ?? [];
    byStock.push(m);
    membershipsByStockKey.set(m.stockKey, byStock);

    const byTheme = membershipsByThemeId.get(m.themeId) ?? [];
    byTheme.push(m);
    membershipsByThemeId.set(m.themeId, byTheme);
  }

  cachedIndex = {
    db,
    themesById,
    clustersById,
    stocksByKey,
    stocksByTicker,
    membershipsByStockKey,
    membershipsByThemeId,
    themeSummaries: db.themes.map(toThemeSummary),
  };
  return cachedIndex;
}

export function clearRepositoryCache(): void {
  cachedIndex = null;
}

export class JsonStockRadarRepository implements StockRadarRepository {
  private getIndex(): IndexedDatabase {
    return loadIndexedDatabase();
  }

  async getOverview(): Promise<OverviewResponse> {
    const idx = this.getIndex();
    const { db, clustersById, themeSummaries } = idx;

    const featuredLeadingSubThemes = db.themeDiscovery.leadingIds
      .slice(0, 4)
      .map((id) => clustersById.get(id))
      .filter((c): c is Cluster => Boolean(c));

    const featuredLaggingSubThemes = db.themeDiscovery.laggingIds
      .slice(0, 2)
      .map((id) => clustersById.get(id))
      .filter((c): c is Cluster => Boolean(c));

    const dualThemeStocks = db.stocks.filter((s) => s.isDualTheme);
    const topCoreStocks = db.stocks
      .filter((s) => s.primaryStatus === "core")
      .slice(0, 8);

    return {
      meta: db.meta,
      themes: themeSummaries,
      featuredLeadingSubThemes,
      featuredLaggingSubThemes,
      dualThemeStocks,
      riskAlerts: db.riskAlerts,
      topCoreStocks,
    };
  }

  async getThemesList(): Promise<ThemesListResponse> {
    const { db, themeSummaries } = this.getIndex();
    return {
      meta: {
        siteName: db.meta.siteName,
        brandEn: db.meta.brandEn,
        asOf: db.meta.asOf,
        asOfLabel: db.meta.asOfLabel,
      },
      themes: themeSummaries,
    };
  }

  async getThemesDiscovery(params?: ThemesDiscoveryParams): Promise<ThemesDiscoveryResponse> {
    const { db, themeSummaries, stocksByKey } = this.getIndex();
    const appliedFilter = (params?.filter ?? "all").trim().toLowerCase() || "all";
    const query = (params?.q ?? "").trim();
    const qLower = query.toLowerCase();

    const matchesCluster = (c: Cluster): boolean => {
      if (appliedFilter === "energy" && c.themeId !== "energy") return false;
      if (appliedFilter === "ai" && c.themeId !== "ai") return false;
      if (appliedFilter === "leading" && c.discovery.statusSignal !== "leading") return false;
      if (appliedFilter === "lagging" && c.discovery.statusSignal !== "lagging") return false;

      if (qLower.length > 0) {
        const haystacks: string[] = [
          c.title,
          c.brief,
          c.themeShortTitle,
          c.tierLabel,
          c.discovery.momentumBadge,
          ...c.discovery.leadTickers.flatMap((t) => [t.ticker, t.name]),
          ...c.stockKeys.flatMap((k) => {
            const st = stocksByKey.get(k);
            return st ? [st.ticker, st.name] : [];
          }),
        ];
        return haystacks.some((h) => h.toLowerCase().includes(qLower));
      }
      return true;
    };

    const filteredClusters = db.clusters.filter(matchesCluster);
    const allowedIds = new Set(filteredClusters.map((c) => c.id));

    return {
      meta: db.meta,
      themes: themeSummaries,
      subThemes: filteredClusters,
      themeDiscovery: {
        leadingIds: db.themeDiscovery.leadingIds.filter((id) => allowedIds.has(id)),
        laggingIds: db.themeDiscovery.laggingIds.filter((id) => allowedIds.has(id)),
        trendingIds: db.themeDiscovery.trendingIds.filter((id) => allowedIds.has(id)),
      },
      appliedFilter,
      query,
      totalMatched: filteredClusters.length,
    };
  }

  async getThemeDetail(slug: string): Promise<ThemeDetailResponse | null> {
    const idx = this.getIndex();
    const normalizedSlug = slug.trim().toLowerCase() as ThemeId;
    const theme = idx.themesById.get(normalizedSlug);
    if (!theme) return null;

    const { db, stocksByKey, membershipsByThemeId, themeSummaries } = idx;
    const clusters = db.clusters.filter((c) => c.themeId === theme.id);
    const memberships = membershipsByThemeId.get(theme.id) ?? [];

    const themeStocks: ThemeDetailStock[] = memberships
      .map((m) => {
        const master = stocksByKey.get(m.stockKey);
        if (!master) return null;
        return {
          key: master.key,
          slug: master.slug,
          ticker: master.ticker,
          name: master.name,
          market: master.market,
          isDualTheme: master.isDualTheme,
          themeIds: master.themeIds,
          otherThemeIds: master.themeIds.filter((id) => id !== theme.id),
          tier: m.tier,
          clusterId: m.clusterId,
          segment: m.segment,
          orderStatus: m.orderStatus,
          statusBadge: m.statusBadge,
          weight: m.weight,
          orderVerdict: m.orderVerdict,
          orderDetail: m.orderDetail,
          cashflowProof: m.cashflowProof,
          riskNote: m.riskNote,
        };
      })
      .filter((s): s is ThemeDetailStock => s !== null)
      .sort((a, b) => {
        if (b.weight !== a.weight) return b.weight - a.weight;
        if (a.market !== b.market) return a.market === "US" ? -1 : 1;
        return a.ticker.localeCompare(b.ticker);
      });

    const relations = db.relations.filter((r) => r.themeId === theme.id);
    const audits = db.audits.filter((a) => a.themeId === theme.id);
    const riskAlerts = db.riskAlerts.filter((ra) => ra.themeId === theme.id);

    return {
      meta: {
        siteName: db.meta.siteName,
        brandEn: db.meta.brandEn,
        asOf: db.meta.asOf,
        asOfLabel: db.meta.asOfLabel,
        statusLabels: db.meta.statusLabels,
      },
      theme,
      allThemes: themeSummaries,
      clusters,
      stocks: themeStocks,
      relations,
      audits,
      riskAlerts,
    };
  }

  async getStocks(params?: StocksQueryParams): Promise<StocksListResponse> {
    const { db, membershipsByStockKey } = this.getIndex();
    const market = (params?.market ?? "ALL").trim().toUpperCase();
    const status = (params?.status ?? "all").trim().toLowerCase();
    const theme = (params?.theme ?? "all").trim().toLowerCase();
    const dualOnly = Boolean(params?.dualOnly);
    const q = (params?.q ?? "").trim().toLowerCase();
    const sort = (params?.sort ?? "weight_desc").trim().toLowerCase();

    const filtered = db.stocks.filter((s) => {
      if ((market === "US" || market === "TW") && s.market !== market) {
        return false;
      }
      if (
        (status === "core" || status === "spillover" || status === "marginalized") &&
        s.primaryStatus !== status
      ) {
        return false;
      }
      if ((theme === "energy" || theme === "ai") && !s.themeIds.includes(theme)) {
        return false;
      }
      if (dualOnly && !s.isDualTheme) {
        return false;
      }
      if (q.length > 0) {
        const mems = membershipsByStockKey.get(s.key) ?? [];
        const fields = [
          s.key,
          s.slug,
          s.ticker,
          s.name,
          s.primarySegment,
          s.primaryStatusBadge,
          ...mems.map((m) => m.segment),
        ];
        if (!fields.some((f) => f.toLowerCase().includes(q))) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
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
          if (b.maxWeight !== a.maxWeight) return b.maxWeight - a.maxWeight;
          if (a.market !== b.market) return a.market === "US" ? -1 : 1;
          return a.ticker.localeCompare(b.ticker);
      }
    });

    const total = sorted.length;
    const rawLimit = params?.limit ?? 116;
    const limit = Math.max(1, Math.min(200, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 116));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const rawPage = params?.page ?? 1;
    const page = Math.max(
      1,
      Math.min(totalPages, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1)
    );
    const offset = (page - 1) * limit;
    const items = sorted.slice(offset, offset + limit);

    return {
      meta: {
        siteName: db.meta.siteName,
        brandEn: db.meta.brandEn,
        asOf: db.meta.asOf,
        asOfLabel: db.meta.asOfLabel,
        statusLabels: db.meta.statusLabels,
      },
      total,
      page,
      limit,
      totalPages,
      facets: {
        byMarket: {
          US: sorted.filter((s) => s.market === "US").length,
          TW: sorted.filter((s) => s.market === "TW").length,
        },
        byStatus: {
          core: sorted.filter((s) => s.primaryStatus === "core").length,
          spillover: sorted.filter((s) => s.primaryStatus === "spillover").length,
          marginalized: sorted.filter((s) => s.primaryStatus === "marginalized").length,
        },
        dualCount: sorted.filter((s) => s.isDualTheme).length,
      },
      items,
    };
  }

  private resolveStock(rawKeyOrSlug: string): StockMaster | null {
    const { stocksByKey, stocksByTicker } = this.getIndex();
    const candidate = slugToStockKey(rawKeyOrSlug);
    if (!candidate) return null;

    const direct = stocksByKey.get(candidate);
    if (direct) return direct;

    // 支援無市場前綴的唯一代碼查詢（如 "2308" 或 "NVDA"）
    const tickerMatches = stocksByTicker.get(candidate);
    if (tickerMatches && tickerMatches.length === 1) {
      return tickerMatches[0];
    }

    return null;
  }

  async getStockDetail(rawKeyOrSlug: string): Promise<StockDetailResponse | null> {
    const stock = this.resolveStock(rawKeyOrSlug);
    if (!stock) return null;

    const { db, themesById, clustersById, stocksByKey, membershipsByStockKey } = this.getIndex();
    const rawMemberships = membershipsByStockKey.get(stock.key) ?? [];

    const memberships: StockDetailMembership[] = rawMemberships.map((m) => {
      const theme = themesById.get(m.themeId);
      const tier = theme?.tiers.find((t) => t.id === m.tier);
      const cluster = clustersById.get(m.clusterId);
      return {
        ...m,
        themeTitle: theme?.title ?? m.themeId,
        themeShortTitle: theme?.shortTitle ?? m.themeId,
        tierLabel: tier?.name ?? m.tier,
        clusterTitle: cluster?.title ?? m.clusterId,
      };
    });

    const upstreamRelations: StockDetailRelation[] = [];
    const downstreamRelations: StockDetailRelation[] = [];

    for (const r of db.relations) {
      if (r.toKey === stock.key) {
        const fromStock = stocksByKey.get(r.fromKey);
        const theme = themesById.get(r.themeId);
        if (fromStock) {
          upstreamRelations.push({
            id: r.id,
            themeId: r.themeId,
            themeShortTitle: theme?.shortTitle ?? r.themeId,
            direction: "upstream",
            label: r.label,
            weight: r.weight,
            strength: r.strength,
            isCrossMarket: r.isCrossMarket,
            counterparty: {
              key: fromStock.key,
              slug: fromStock.slug,
              ticker: fromStock.ticker,
              name: fromStock.name,
              market: fromStock.market,
              primaryStatus: fromStock.primaryStatus,
              maxWeight: fromStock.maxWeight,
            },
          });
        }
      } else if (r.fromKey === stock.key) {
        const toStock = stocksByKey.get(r.toKey);
        const theme = themesById.get(r.themeId);
        if (toStock) {
          downstreamRelations.push({
            id: r.id,
            themeId: r.themeId,
            themeShortTitle: theme?.shortTitle ?? r.themeId,
            direction: "downstream",
            label: r.label,
            weight: r.weight,
            strength: r.strength,
            isCrossMarket: r.isCrossMarket,
            counterparty: {
              key: toStock.key,
              slug: toStock.slug,
              ticker: toStock.ticker,
              name: toStock.name,
              market: toStock.market,
              primaryStatus: toStock.primaryStatus,
              maxWeight: toStock.maxWeight,
            },
          });
        }
      }
    }

    upstreamRelations.sort((a, b) => b.weight - a.weight);
    downstreamRelations.sort((a, b) => b.weight - a.weight);

    // 整理同族群同業參考清單（去重，不含自己）
    const seenPeers = new Set<string>();
    const relatedClusterPeers: StockDetailResponse["relatedClusterPeers"] = [];
    for (const m of rawMemberships) {
      const cluster = clustersById.get(m.clusterId);
      if (!cluster) continue;
      for (const peerKey of cluster.stockKeys) {
        if (peerKey === stock.key || seenPeers.has(peerKey)) continue;
        const peerMaster = stocksByKey.get(peerKey);
        const peerMem = (membershipsByStockKey.get(peerKey) ?? []).find(
          (pm) => pm.themeId === m.themeId
        );
        if (!peerMaster || !peerMem) continue;
        seenPeers.add(peerKey);
        relatedClusterPeers.push({
          key: peerMaster.key,
          slug: peerMaster.slug,
          ticker: peerMaster.ticker,
          name: peerMaster.name,
          market: peerMaster.market,
          orderStatus: peerMem.orderStatus,
          weight: peerMem.weight,
          clusterId: m.clusterId,
          themeId: m.themeId,
        });
      }
    }
    relatedClusterPeers.sort((a, b) => b.weight - a.weight);

    return {
      meta: {
        siteName: db.meta.siteName,
        brandEn: db.meta.brandEn,
        asOf: db.meta.asOf,
        asOfLabel: db.meta.asOfLabel,
        statusLabels: db.meta.statusLabels,
      },
      stock,
      memberships,
      upstreamRelations,
      downstreamRelations,
      relatedClusterPeers,
    };
  }

  /**
   * 嚴格遵守修訂 #1：快速檢索結果嚴禁回傳 segment / orderVerdict 等任何簡介字串。
   */
  async quickSearch(q: string, limit = 12): Promise<QuickSearchResponse> {
    const { db } = this.getIndex();
    const query = q.trim();
    const qLower = query.toLowerCase();
    const safeLimit = Math.max(
      1,
      Math.min(50, Number.isFinite(limit) ? Math.floor(limit) : 12)
    );

    const toQuickItem = (s: StockMaster): QuickSearchItem => ({
      key: s.key,
      slug: s.slug,
      ticker: s.ticker,
      market: s.market,
      name: s.name,
      primaryStatus: s.primaryStatus,
      maxWeight: s.maxWeight,
      themeCount: s.themeCount,
      isDualTheme: s.isDualTheme,
    });

    if (qLower.length === 0) {
      return {
        query: "",
        total: db.stocks.length,
        items: db.stocks.slice(0, safeLimit).map(toQuickItem),
      };
    }

    const scored: Array<{ stock: StockMaster; score: number }> = [];
    for (const s of db.stocks) {
      const tickerLower = s.ticker.toLowerCase();
      const nameLower = s.name.toLowerCase();
      const keyLower = s.key.toLowerCase();
      const slugLower = s.slug.toLowerCase();

      let score = 0;
      if (tickerLower === qLower || keyLower === qLower || slugLower === qLower) {
        score = 1000;
      } else if (tickerLower.startsWith(qLower)) {
        score = 700;
      } else if (nameLower.startsWith(qLower)) {
        score = 600;
      } else if (tickerLower.includes(qLower)) {
        score = 450;
      } else if (nameLower.includes(qLower)) {
        score = 350;
      } else if (keyLower.includes(qLower) || slugLower.includes(qLower)) {
        score = 250;
      }

      if (score > 0) {
        scored.push({ stock: s, score: score + s.maxWeight });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.stock.ticker.localeCompare(b.stock.ticker));

    return {
      query,
      total: scored.length,
      items: scored.slice(0, safeLimit).map((entry) => toQuickItem(entry.stock)),
    };
  }
}
