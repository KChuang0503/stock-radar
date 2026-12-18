import { getRepository } from "@/lib/repository";
import { MethodologyView } from "@/components/methodology/MethodologyView";

export default async function MethodologyPage() {
  const overview = await getRepository().getOverview();
  return <MethodologyView meta={overview.meta} />;
}
