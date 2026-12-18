import { getRepository } from "@/lib/repository";
import { ThemesDiscoveryView } from "@/components/themes/ThemesDiscoveryView";

export default async function ThemesPage() {
  const data = await getRepository().getThemesDiscovery();
  return <ThemesDiscoveryView data={data} />;
}
