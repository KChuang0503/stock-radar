import type {
  OverviewResponse,
  QuickSearchResponse,
  StockDetailResponse,
  StocksListResponse,
  StocksQueryParams,
  ThemeDetailResponse,
  ThemesDiscoveryParams,
  ThemesDiscoveryResponse,
  ThemesListResponse,
} from "@/lib/types";

/**
 * 股市雷達資料存取抽象介面（Repository Pattern）。
 * P0 階段以記憶體快取 JSON 實作；P1 可無痛替換為 SQLite / PostgreSQL 實作而不更動任何 API Route 或頁面元件。
 */
export interface StockRadarRepository {
  getOverview(): Promise<OverviewResponse>;
  getThemesDiscovery(params?: ThemesDiscoveryParams): Promise<ThemesDiscoveryResponse>;
  getThemesList(): Promise<ThemesListResponse>;
  getThemeDetail(slug: string): Promise<ThemeDetailResponse | null>;
  getStocks(params?: StocksQueryParams): Promise<StocksListResponse>;
  getStockDetail(rawKeyOrSlug: string): Promise<StockDetailResponse | null>;
  quickSearch(q: string, limit?: number): Promise<QuickSearchResponse>;
}
