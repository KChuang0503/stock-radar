import type { StockRadarRepository } from "@/lib/repository/interface";
import { JsonStockRadarRepository } from "@/lib/repository/json-repository";

let singletonRepo: StockRadarRepository | null = null;

/**
 * 取得全域單例 Repository。未來 P1 切換至 SQLite / PostgreSQL 時僅需在此替換實作。
 */
export function getRepository(): StockRadarRepository {
  if (!singletonRepo) {
    singletonRepo = new JsonStockRadarRepository();
  }
  return singletonRepo;
}

export type { StockRadarRepository } from "@/lib/repository/interface";
export { JsonStockRadarRepository, clearRepositoryCache } from "@/lib/repository/json-repository";
