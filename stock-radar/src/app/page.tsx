import { getRepository } from "@/lib/repository";
import { HomeView } from "@/components/home/HomeView";

export default async function HomePage() {
  const data = await getRepository().getOverview();
  return <HomeView data={data} />;
}
