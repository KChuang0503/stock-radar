import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "股市雷達 — 台美跨市場供應鏈研究平台",
  description:
    "股市雷達（STOCK RADAR）聚焦台美跨市場能源電力與 AI 算力供應鏈，以訂單定義權、自由現金流驗證與反方壓力測試拆解 116 檔核心標的。",
};

const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem("stock_radar_color_mode");if(m==="dark"||m==="light"){document.documentElement.setAttribute("data-theme",m);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+TC:wght@400;500;600;700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
