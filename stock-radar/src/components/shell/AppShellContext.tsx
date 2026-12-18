"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { ThemeId } from "@/lib/types";

export type ColorMode = "light" | "dark";
export type InfoDocKey =
  | "methodology"
  | "themes-discovery"
  | "theme-energy"
  | "theme-ai"
  | "overlap"
  | "directory";

export interface AppShellContextValue {
  colorMode: ColorMode;
  toggleColorMode: () => void;
  openQuickSearch: () => void;
  openInfoModal: (infoKey: InfoDocKey) => void;
  openStockDrawer: (stockSlug: string, themeId?: ThemeId) => void;
  closeStockDrawer: () => void;
  watchlist: string[]; // stock keys e.g. "TW:2308"
  isStarred: (stockKey: string) => boolean;
  toggleStar: (stockKey: string) => void;
  notesByStock: Record<string, string>;
  getNote: (stockKey: string) => string;
  saveNote: (stockKey: string, text: string) => void;
}

export interface StockDrawerTarget {
  stockSlug: string;
  themeId?: ThemeId;
}

export interface AppShellInternalState {
  mobileDrawerOpen: boolean;
  openMobileDrawer: () => void;
  closeMobileDrawer: () => void;
  quickSearchOpen: boolean;
  closeQuickSearch: () => void;
  activeInfoKey: InfoDocKey | null;
  closeInfoModal: () => void;
  stockDrawerTarget: StockDrawerTarget | null;
  closeStockDrawer: () => void;
}

const COLOR_MODE_KEY = "stock_radar_color_mode";
const WATCHLIST_KEY = "stock_radar_watchlist_v1";
const NOTES_KEY = "stock_radar_notes_v1";

const DEFAULT_WATCHLIST: string[] = [
  "TW:2308",
  "US:NVDA",
  "TW:2330",
  "US:GEV",
];

const DEFAULT_NOTES: Record<string, string> = {
  "TW:2308":
    "跨能源電力與 AI 算力雙核心樞紐：追蹤 800V HVDC 機櫃電源、BBU 與液冷系統營收佔比，以及海外擴產資本支出對自由現金流（FCF）之轉化節奏。",
};

const AppShellContext = createContext<AppShellContextValue | null>(null);
const AppShellInternalContext = createContext<AppShellInternalState | null>(null);

export function AppShellProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  const [colorMode, setColorMode] = useState<ColorMode>("light");
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST);
  const [notesByStock, setNotesByStock] =
    useState<Record<string, string>>(DEFAULT_NOTES);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [activeInfoKey, setActiveInfoKey] = useState<InfoDocKey | null>(null);
  const [stockDrawerTarget, setStockDrawerTarget] =
    useState<StockDrawerTarget | null>(null);

  // 初始化讀取 localStorage 持久化狀態
  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(COLOR_MODE_KEY);
      if (savedMode === "dark" || savedMode === "light") {
        setColorMode(savedMode);
        document.documentElement.setAttribute("data-theme", savedMode);
      } else {
        const attrMode = document.documentElement.getAttribute("data-theme");
        if (attrMode === "dark" || attrMode === "light") {
          setColorMode(attrMode);
        }
      }

      const savedWatchlist = window.localStorage.getItem(WATCHLIST_KEY);
      if (savedWatchlist) {
        const parsed: unknown = JSON.parse(savedWatchlist);
        if (
          Array.isArray(parsed) &&
          parsed.every((item) => typeof item === "string")
        ) {
          setWatchlist(parsed);
        }
      }

      const savedNotes = window.localStorage.getItem(NOTES_KEY);
      if (savedNotes) {
        const parsed: unknown = JSON.parse(savedNotes);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const cleanNotes: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string") {
              cleanNotes[k] = v;
            }
          }
          setNotesByStock({ ...DEFAULT_NOTES, ...cleanNotes });
        }
      }
    } catch {
      // 忽略無痕模式或 storage 存取限制
    }
  }, []);

  // 路由切換時自動收合所有浮層與行動抽屜
  useEffect(() => {
    setMobileDrawerOpen(false);
    setQuickSearchOpen(false);
    setActiveInfoKey(null);
    setStockDrawerTarget(null);
  }, [pathname]);

  // 全域快捷鍵：Cmd/Ctrl + K 開啟全站快速檢索、Esc 關閉最上層浮層
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMobileDrawerOpen(false);
        setActiveInfoKey(null);
        setQuickSearchOpen((prev) => !prev);
        return;
      }

      if (event.key === "Escape") {
        if (quickSearchOpen) {
          setQuickSearchOpen(false);
        } else if (activeInfoKey) {
          setActiveInfoKey(null);
        } else if (stockDrawerTarget) {
          setStockDrawerTarget(null);
        } else if (mobileDrawerOpen) {
          setMobileDrawerOpen(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [quickSearchOpen, activeInfoKey, stockDrawerTarget, mobileDrawerOpen]);

  const toggleColorMode = useCallback(() => {
    setColorMode((prev) => {
      const next: ColorMode = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem(COLOR_MODE_KEY, next);
      } catch {
        // 忽略 storage 寫入異常
      }
      return next;
    });
  }, []);

  const openQuickSearch = useCallback(() => {
    setMobileDrawerOpen(false);
    setActiveInfoKey(null);
    setQuickSearchOpen(true);
  }, []);

  const closeQuickSearch = useCallback(() => {
    setQuickSearchOpen(false);
  }, []);

  const openInfoModal = useCallback((infoKey: InfoDocKey) => {
    setMobileDrawerOpen(false);
    setQuickSearchOpen(false);
    setActiveInfoKey(infoKey);
  }, []);

  const closeInfoModal = useCallback(() => {
    setActiveInfoKey(null);
  }, []);

  const openStockDrawer = useCallback((stockSlug: string, themeId?: ThemeId) => {
    setMobileDrawerOpen(false);
    setQuickSearchOpen(false);
    setStockDrawerTarget({ stockSlug, themeId });
  }, []);

  const closeStockDrawer = useCallback(() => {
    setStockDrawerTarget(null);
  }, []);

  const openMobileDrawer = useCallback(() => {
    setQuickSearchOpen(false);
    setActiveInfoKey(null);
    setStockDrawerTarget(null);
    setMobileDrawerOpen(true);
  }, []);

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  const isStarred = useCallback(
    (stockKey: string) => watchlist.includes(stockKey),
    [watchlist]
  );

  const toggleStar = useCallback((stockKey: string) => {
    setWatchlist((prev) => {
      const exists = prev.includes(stockKey);
      const next = exists
        ? prev.filter((item) => item !== stockKey)
        : [stockKey, ...prev];
      try {
        window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // 忽略 storage 寫入異常
      }
      return next;
    });
  }, []);

  const getNote = useCallback(
    (stockKey: string) => notesByStock[stockKey] ?? "",
    [notesByStock]
  );

  const saveNote = useCallback((stockKey: string, text: string) => {
    setNotesByStock((prev) => {
      const next = { ...prev, [stockKey]: text };
      try {
        window.localStorage.setItem(NOTES_KEY, JSON.stringify(next));
      } catch {
        // 忽略 storage 寫入異常
      }
      return next;
    });
  }, []);

  const publicValue = useMemo<AppShellContextValue>(
    () => ({
      colorMode,
      toggleColorMode,
      openQuickSearch,
      openInfoModal,
      openStockDrawer,
      closeStockDrawer,
      watchlist,
      isStarred,
      toggleStar,
      notesByStock,
      getNote,
      saveNote,
    }),
    [
      colorMode,
      toggleColorMode,
      openQuickSearch,
      openInfoModal,
      openStockDrawer,
      closeStockDrawer,
      watchlist,
      isStarred,
      toggleStar,
      notesByStock,
      getNote,
      saveNote,
    ]
  );

  const internalValue = useMemo<AppShellInternalState>(
    () => ({
      mobileDrawerOpen,
      openMobileDrawer,
      closeMobileDrawer,
      quickSearchOpen,
      closeQuickSearch,
      activeInfoKey,
      closeInfoModal,
      stockDrawerTarget,
      closeStockDrawer,
    }),
    [
      mobileDrawerOpen,
      openMobileDrawer,
      closeMobileDrawer,
      quickSearchOpen,
      closeQuickSearch,
      activeInfoKey,
      closeInfoModal,
      stockDrawerTarget,
      closeStockDrawer,
    ]
  );

  return (
    <AppShellContext.Provider value={publicValue}>
      <AppShellInternalContext.Provider value={internalValue}>
        {children}
      </AppShellInternalContext.Provider>
    </AppShellContext.Provider>
  );
}

export function useAppShell(): AppShellContextValue {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used within AppShellProvider");
  }
  return ctx;
}

export function useAppShellInternal(): AppShellInternalState {
  const ctx = useContext(AppShellInternalContext);
  if (!ctx) {
    throw new Error("useAppShellInternal must be used within AppShellProvider");
  }
  return ctx;
}
