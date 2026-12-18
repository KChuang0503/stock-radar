import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ThemeDetailView } from "@/components/theme/ThemeDetailView";
import { getRepository } from "@/lib/repository";

export const dynamicParams = false;

interface ThemePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const { themes } = await getRepository().getThemesList();
  return themes.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: ThemePageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getRepository().getThemeDetail(slug);
  if (!detail) {
    return {
      title: "查無產業主題 — 股市雷達",
    };
  }
  return {
    title: `${detail.theme.shortTitle} — 股市雷達`,
    description: detail.theme.subtitle,
  };
}

export default async function ThemeDetailPage({ params }: ThemePageProps) {
  const { slug } = await params;
  const repo = getRepository();

  const [detail, overview, discovery] = await Promise.all([
    repo.getThemeDetail(slug),
    repo.getOverview(),
    repo.getThemesDiscovery(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="page-container" style={{ padding: "48px 24px" }}>
          載入產業主題工作台中…
        </div>
      }
    >
      <ThemeDetailView
        detail={detail}
        allRiskAlerts={overview.riskAlerts}
        allSubThemes={discovery.subThemes}
        initialTab="matrix"
        initialClusterId="ALL"
      />
    </Suspense>
  );
}
