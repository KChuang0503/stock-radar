"use client";

import type { ReactNode } from "react";
import { AppShellProvider } from "@/components/shell/AppShellContext";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { MobileDrawer } from "@/components/shell/MobileDrawer";
import { QuickSearchModal } from "@/components/shell/QuickSearchModal";
import { InfoModal } from "@/components/shell/InfoModal";
import { StockQuickDrawer } from "@/components/shell/StockQuickDrawer";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppShellProvider>
      <div className="page-shell">
        <SiteHeader />
        <main className="page-main">{children}</main>
        <SiteFooter />
      </div>
      <MobileDrawer />
      <QuickSearchModal />
      <InfoModal />
      <StockQuickDrawer />
    </AppShellProvider>
  );
}
