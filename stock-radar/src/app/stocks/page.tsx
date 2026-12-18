import { getRepository } from "@/lib/repository";
import { StocksDirectoryView } from "@/components/stocks/StocksDirectoryView";

export default async function StocksPage() {
  const repo = getRepository();
  const [stocksData, discoveryData] = await Promise.all([
    repo.getStocks({ limit: 200 }),
    repo.getThemesDiscovery(),
  ]);

  return (
    <StocksDirectoryView
      stocksData={stocksData}
      clusters={discoveryData.subThemes}
      themes={discoveryData.themes}
    />
  );
}
