// 股市雷達（STOCK RADAR）共用型別與 URL 轉換工具契約

export type ThemeId = "energy" | "ai";
export type Market = "US" | "TW";
export type OrderStatus = "core" | "spillover" | "marginalized";
export type TierId = "tier1" | "tier2" | "tier3" | "tier4";
export type TierStage = "upstream" | "core" | "downstream";
export type RelationStrength = "strong" | "medium" | "weak";
export type RiskSeverity = "critical" | "high" | "watch";
export type AuditKind = "closedLoop" | "asymmetry" | "counterRisk";
export type DiscoverySignal = "leading" | "lagging";

export interface StatusCounts {
  core: number;
  spillover: number;
  marginalized: number;
}

export interface DatabaseStats {
  uniqueStocks: number;
  usStocks: number;
  twStocks: number;
  themesCount: number;
  clustersCount: number;
  clusterLinksCount: number;
  membershipsCount: number;
  relationsCount: number;
  crossMarketRelationsCount: number;
  auditsCount: number;
  riskAlertsCount: number;
  dualThemeStocksCount: number;
  dualThemeStockKeys: string[];
  byStatus: StatusCounts;
}

export interface MetaInfo {
  siteName: string;
  brandEn: string;
  subtitle: string;
  asOf: string;
  asOfLabel: string;
  statusLabels: Record<OrderStatus, string>;
  stats: DatabaseStats;
}

export interface ThemeKpi {
  label: string;
  value: string;
  meta: string;
  riskMeta: string;
}

export interface ThemeStats {
  totalStocks: number;
  usStocks: number;
  twStocks: number;
  clusterCount: number;
  clusterLinkCount: number;
  relationCount: number;
  byStatus: StatusCounts;
}

export interface TierDef {
  id: TierId;
  name: string;
  stage: TierStage;
  stageLabel: string;
  brief: string;
}

export interface ClusterLink {
  from: string;
  to: string;
  weight: number;
  label: string;
}

export interface Theme {
  id: ThemeId;
  slug: ThemeId;
  title: string;
  shortTitle: string;
  subtitle: string;
  updatedAt: string;
  kpiHighlight: string;
  kpi: ThemeKpi;
  tiersFlowDesc: string;
  weightTechDesc: string;
  radarTitle: string;
  auditClosedLoopLabel: string;
  defaultExpandedClusterIds: string[];
  stats: ThemeStats;
  tiers: TierDef[];
  clusterLinks: ClusterLink[];
}

export interface LeadTicker {
  key: string;
  slug: string;
  ticker: string;
  name: string;
  market: Market;
  weight: number;
  orderStatus: OrderStatus;
}

export interface ClusterDiscoveryMetrics {
  stockCount: number;
  usCount: number;
  twCount: number;
  coreCount: number;
  spilloverCount: number;
  marginalizedCount: number;
  avgWeight: number;
  coreRatio: number;
  marginalizedRatio: number;
  relationCount: number;
  dualCount: number;
  leadTickers: LeadTicker[];
  statusSignal: DiscoverySignal;
  momentumBadge: string;
}

export interface Cluster {
  id: string;
  themeId: ThemeId;
  themeShortTitle: string;
  tier: TierId;
  tierLabel: string;
  title: string;
  brief: string;
  pos: { x: number; y: number };
  cashflowCheck: string;
  counterThesis: string;
  stockKeys: string[];
  discovery: ClusterDiscoveryMetrics;
}

export interface ThemeDiscoveryIndex {
  leadingIds: string[];
  laggingIds: string[];
  trendingIds: string[];
}

export interface StockMaster {
  key: string;
  slug: string;
  ticker: string;
  name: string;
  market: Market;
  primaryThemeId: ThemeId;
  themeIds: ThemeId[];
  themeCount: number;
  isDualTheme: boolean;
  primaryStatus: OrderStatus;
  primaryStatusBadge: string;
  primarySegment: string;
  primaryTier: TierId;
  primaryClusterId: string;
  maxWeight: number;
  orderVerdict: string;
  orderDetail: string;
  cashflowProof: string;
  riskNote: string;
}

export interface ThemeMembership {
  id: string;
  stockKey: string;
  stockSlug: string;
  themeId: ThemeId;
  tier: TierId;
  clusterId: string;
  segment: string;
  orderStatus: OrderStatus;
  statusBadge: string;
  weight: number;
  orderVerdict: string;
  orderDetail: string;
  cashflowProof: string;
  riskNote: string;
}

export interface StockRelation {
  id: string;
  themeId: ThemeId;
  fromKey: string;
  toKey: string;
  fromSlug: string;
  toSlug: string;
  label: string;
  weight: number;
  strength: RelationStrength;
  isCrossMarket: boolean;
}

export interface AuditPointItem {
  title: string;
  detail: string;
}

export interface AsymmetryRow {
  tier: string;
  usRole: string;
  twRole: string;
  implication: string;
}

export type AuditPanel =
  | {
      id: string;
      themeId: ThemeId;
      kind: "closedLoop" | "counterRisk";
      title: string;
      items: AuditPointItem[];
    }
  | {
      id: string;
      themeId: ThemeId;
      kind: "asymmetry";
      title: string;
      rows: AsymmetryRow[];
    };

export interface RiskAlert {
  id: string;
  themeId: ThemeId;
  themeShortTitle: string;
  name: string;
  status: string;
  role: string;
  severity: RiskSeverity;
  severityLabel: string;
  note: string;
}

export interface NormalizedDatabase {
  meta: MetaInfo;
  themes: Theme[];
  clusters: Cluster[];
  themeDiscovery: ThemeDiscoveryIndex;
  stocks: StockMaster[];
  memberships: ThemeMembership[];
  relations: StockRelation[];
  audits: AuditPanel[];
  riskAlerts: RiskAlert[];
}

// ==================== URL / Key 轉換工具 ====================

/** 將唯一主鍵（如 "TW:2308"）轉為 URL 安全 slug（如 "TW-2308"） */
export function stockKeyToSlug(key: string): string {
  return key.trim().toUpperCase().replace(":", "-");
}

/**
 * 將路由參數（如 "TW-2308"、"TW:2308"、"TW%3A2308"）正規化為標準 key（"TW:2308"）。
 * 若傳入無市場前綴的純代碼（如 "2308"、"NVDA"），則回傳大寫純代碼交由 Repository 解析。
 */
export function slugToStockKey(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const normalized = decoded.trim().toUpperCase();
  const prefixedMatch = normalized.match(/^(US|TW)[:\-](.+)$/);
  if (prefixedMatch) {
    return `${prefixedMatch[1]}:${prefixedMatch[2]}`;
  }
  return normalized;
}

// ==================== Query Params 與 API DTO 型別 ====================

export interface ThemesDiscoveryParams {
  filter?: string; // "all" | "energy" | "ai" | "leading" | "lagging"
  q?: string;
}

export interface ThemeSummaryItem {
  id: ThemeId;
  slug: ThemeId;
  title: string;
  shortTitle: string;
  subtitle: string;
  updatedAt: string;
  kpiHighlight: string;
  kpi: ThemeKpi;
  stats: ThemeStats;
}

export interface ThemesListResponse {
  meta: Pick<MetaInfo, "siteName" | "brandEn" | "asOf" | "asOfLabel">;
  themes: ThemeSummaryItem[];
}

export interface ThemesDiscoveryResponse {
  meta: MetaInfo;
  themes: ThemeSummaryItem[];
  subThemes: Cluster[];
  themeDiscovery: ThemeDiscoveryIndex;
  appliedFilter: string;
  query: string;
  totalMatched: number;
}

export interface OverviewResponse {
  meta: MetaInfo;
  themes: ThemeSummaryItem[];
  featuredLeadingSubThemes: Cluster[];
  featuredLaggingSubThemes: Cluster[];
  dualThemeStocks: StockMaster[];
  riskAlerts: RiskAlert[];
  topCoreStocks: StockMaster[];
}

export interface ThemeDetailStock {
  key: string;
  slug: string;
  ticker: string;
  name: string;
  market: Market;
  isDualTheme: boolean;
  themeIds: ThemeId[];
  otherThemeIds: ThemeId[];
  tier: TierId;
  clusterId: string;
  segment: string;
  orderStatus: OrderStatus;
  statusBadge: string;
  weight: number;
  orderVerdict: string;
  orderDetail: string;
  cashflowProof: string;
  riskNote: string;
}

export interface ThemeDetailResponse {
  meta: Pick<MetaInfo, "siteName" | "brandEn" | "asOf" | "asOfLabel" | "statusLabels">;
  theme: Theme;
  allThemes: ThemeSummaryItem[];
  clusters: Cluster[];
  stocks: ThemeDetailStock[];
  relations: StockRelation[];
  audits: AuditPanel[];
  riskAlerts: RiskAlert[];
}

export type StockSortOption =
  | "weight_desc"
  | "weight_asc"
  | "ticker_asc"
  | "ticker_desc"
  | "name_asc";

export interface StocksQueryParams {
  market?: string; // "ALL" | "US" | "TW"
  status?: string; // "all" | "core" | "spillover" | "marginalized"
  theme?: string; // "all" | "energy" | "ai"
  dualOnly?: boolean;
  q?: string;
  sort?: StockSortOption | string;
  page?: number;
  limit?: number;
}

export interface StocksListResponse {
  meta: Pick<MetaInfo, "siteName" | "brandEn" | "asOf" | "asOfLabel" | "statusLabels">;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    byMarket: { US: number; TW: number };
    byStatus: StatusCounts;
    dualCount: number;
  };
  items: StockMaster[];
}

export interface StockDetailMembership extends ThemeMembership {
  themeTitle: string;
  themeShortTitle: string;
  tierLabel: string;
  clusterTitle: string;
}

export interface StockDetailRelation {
  id: string;
  themeId: ThemeId;
  themeShortTitle: string;
  direction: "upstream" | "downstream";
  label: string;
  weight: number;
  strength: RelationStrength;
  isCrossMarket: boolean;
  counterparty: {
    key: string;
    slug: string;
    ticker: string;
    name: string;
    market: Market;
    primaryStatus: OrderStatus;
    maxWeight: number;
  };
}

export interface StockDetailResponse {
  meta: Pick<MetaInfo, "siteName" | "brandEn" | "asOf" | "asOfLabel" | "statusLabels">;
  stock: StockMaster;
  memberships: StockDetailMembership[];
  upstreamRelations: StockDetailRelation[];
  downstreamRelations: StockDetailRelation[];
  relatedClusterPeers: Array<{
    key: string;
    slug: string;
    ticker: string;
    name: string;
    market: Market;
    orderStatus: OrderStatus;
    weight: number;
    clusterId: string;
    themeId: ThemeId;
  }>;
}

/**
 * 全站快速檢索嚴格契約：
 * 禁止包含 segment / orderVerdict / orderDetail 或任何簡介文字欄位。
 */
export interface QuickSearchItem {
  key: string;
  slug: string;
  ticker: string;
  market: Market;
  name: string;
  primaryStatus: OrderStatus;
  maxWeight: number;
  themeCount: number;
  isDualTheme: boolean;
}

export interface QuickSearchResponse {
  query: string;
  total: number;
  items: QuickSearchItem[];
}

export interface HealthResponse {
  status: "ok";
  service: "stock-radar";
  siteName: string;
  asOf: string;
  timestamp: string;
  stats: DatabaseStats;
}
