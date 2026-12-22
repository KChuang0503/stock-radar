"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

interface ScrollLockState {
  targetId: string;
  targetY: number;
  expiresAt: number;
}

function resolveHeadingTarget(el: HTMLElement): HTMLElement {
  if (el.tagName === "SECTION" || el.tagName === "DIV") {
    const innerHeading = el.querySelector<HTMLElement>("h2, h3");
    if (innerHeading) return innerHeading;
  }
  return el;
}

function getHeaderHeightPx(): number {
  const header = document.querySelector<HTMLElement>(".site-header");
  if (header) {
    const rect = header.getBoundingClientRect();
    if (rect.height > 0) return rect.height;
  }
  const rootVal = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--header-height")
  );
  return Number.isFinite(rootVal) && rootVal > 0 ? rootVal : 64;
}

function getAnchorTop(tocEl: HTMLElement | null): number {
  if (tocEl) {
    const tocStyle = getComputedStyle(tocEl);
    if (tocStyle.position === "sticky") {
      const stickyTop = parseFloat(tocStyle.top);
      if (Number.isFinite(stickyTop)) {
        return stickyTop;
      }
      return 88;
    }
  }
  return getHeaderHeightPx() + 20;
}

function getHeadingTextTop(el: HTMLElement): number {
  const target = resolveHeadingTarget(el);
  const style = getComputedStyle(target);
  const paddingTop = parseFloat(style.paddingTop) || 0;
  const borderTop = parseFloat(style.borderTopWidth) || 0;
  return target.getBoundingClientRect().top + borderTop + paddingTop;
}

export function useProseScrollSpy(sectionIds: readonly string[]): {
  activeId: string;
  tocRef: RefObject<HTMLElement | null>;
  scrollToSection: (id: string) => void;
} {
  const idsKey = sectionIds.join("|");
  const idsRef = useRef<readonly string[]>(sectionIds);
  idsRef.current = sectionIds;

  const [activeId, setActiveId] = useState<string>(sectionIds[0] ?? "");
  const tocRef = useRef<HTMLElement | null>(null);
  const lockRef = useRef<ScrollLockState | null>(null);
  const lockTimerRef = useRef<number | null>(null);

  // 當章節清單切換時確保 activeId 有效
  useEffect(() => {
    const ids = idsRef.current;
    if (ids.length === 0) return;
    setActiveId((prev) => (ids.includes(prev) ? prev : ids[0]));
  }, [idsKey]);

  const computeActiveId = useCallback(() => {
    const ids = idsRef.current;
    if (ids.length === 0) return;

    const lock = lockRef.current;
    if (lock) {
      const reached = Math.abs(window.scrollY - lock.targetY) <= 4;
      const expired = Date.now() >= lock.expiresAt;
      if (!reached && !expired) {
        return;
      }
      lockRef.current = null;
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    }

    const existing: Array<{ id: string; el: HTMLElement }> = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) existing.push({ id, el });
    }
    if (existing.length === 0) return;

    // 捲動到達頁面底部時激活最後一個章節
    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 16;
    if (atBottom) {
      setActiveId(existing[existing.length - 1].id);
      return;
    }

    const anchorTop = getAnchorTop(tocRef.current);
    const threshold = anchorTop + 36;

    let current = existing[0].id;
    for (const item of existing) {
      const textTop = getHeadingTextTop(item.el);
      if (textTop <= threshold) {
        current = item.id;
      } else {
        break;
      }
    }
    setActiveId(current);
  }, []);

  useEffect(() => {
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        computeActiveId();
      });
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [idsKey, computeActiveId]);

  const scrollToSection = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;

      const anchorTop = getAnchorTop(tocRef.current);
      const textTop = getHeadingTextTop(el);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const targetScrollY = Math.min(
        maxScroll,
        Math.max(0, Math.round(window.scrollY + textTop - anchorTop))
      );

      setActiveId(id);
      lockRef.current = {
        targetId: id,
        targetY: targetScrollY,
        expiresAt: Date.now() + 650,
      };
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
      }
      lockTimerRef.current = window.setTimeout(() => {
        lockRef.current = null;
        lockTimerRef.current = null;
      }, 660);

      window.scrollTo({ top: targetScrollY, behavior: "smooth" });
    },
    []
  );

  return { activeId, tocRef, scrollToSection };
}
