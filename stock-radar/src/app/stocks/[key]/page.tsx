import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRepository } from "@/lib/repository";
import { StockDetailView } from "@/components/stocks/StockDetailView";

export const dynamicParams = false;

interface StockDetailPageProps {
  params: Promise<{ key: string }>;
}

export async function generateStaticParams() {
  const { items } = await getRepository().getStocks({ limit: 200 });
  return items.map((s) => ({ key: s.slug }));
}

export async function generateMetadata({ params }: StockDetailPageProps): Promise<Metadata> {
  const { key } = await params;
  const detail = await getRepository().getStockDetail(key);
  if (!detail) {
    return {
      title: "查無個股資料 — 股市雷達",
    };
  }
  return {
    title: `${detail.stock.ticker} ${detail.stock.name} — 股市雷達`,
    description: detail.memberships[0]?.orderVerdict ?? `${detail.stock.name} 供應鏈與自由現金流研究`,
  };
}

export default async function StockDetailPage({ params }: StockDetailPageProps) {
  const { key } = await params;
  const detail = await getRepository().getStockDetail(key);
  if (!detail) {
    notFound();
  }
  return <StockDetailView detail={detail} />;
}
