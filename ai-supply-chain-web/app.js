(function () {
  const THEME_REGISTRY = {
    energy: window.SUPPLY_CHAIN_THEMES && window.SUPPLY_CHAIN_THEMES.energy,
    ai: window.SUPPLY_CHAIN_DATA
  };

  function getInitialThemeKey() {
    try {
      const param = new URLSearchParams(window.location.search).get("theme");
      if (param && THEME_REGISTRY[param]) return param;
    } catch (_) {
      // 忽略 URL 解析限制
    }
    return THEME_REGISTRY.energy ? "energy" : "ai";
  }

  let currentIndustryTheme = getInitialThemeKey();
  let DATA = THEME_REGISTRY[currentIndustryTheme] || window.SUPPLY_CHAIN_DATA;
  if (!DATA) return;

  const STATUS_LABEL = {
    core: "核心通吃",
    spillover: "外溢分食",
    marginalized: "邊緣化警戒"
  };

  const STATUS_BADGE_CLASS = {
    core: "badge-core",
    spillover: "badge-spill",
    marginalized: "badge-marginal"
  };

  let TIER_MAP = {};
  let STOCK_MAP = {};
  let CLUSTER_MAP = {};

  function rebuildDataMaps() {
    TIER_MAP = {};
    DATA.tiers.forEach((t) => {
      TIER_MAP[t.id] = t;
    });

    STOCK_MAP = {};
    DATA.stocks.forEach((s) => {
      STOCK_MAP[s.id] = s;
    });

    CLUSTER_MAP = {};
    DATA.mindMap.clusters.forEach((c) => {
      CLUSTER_MAP[c.id] = c;
    });
  }

  rebuildDataMaps();

  function cloneDefaultPositions() {
    const map = {};
    DATA.mindMap.clusters.forEach((c) => {
      map[c.id] = { x: c.pos.x, y: c.pos.y };
    });
    return map;
  }

  const SWIMLANE_DEFS = [
    { tierId: "tier1", x: 36 },
    { tierId: "tier2", x: 646 },
    { tierId: "tier3", x: 1256 },
    { tierId: "tier4", x: 1866 }
  ];

  const state = {
    theme: "light",
    cycle: "expansion", // expansion | monetization
    displayMode: "canvas", // canvas | matrix
    conceptMode: "overview", // overview | focus
    marketFilter: "ALL", // ALL | US | TW
    statusFilter: "all", // all | core | spillover | marginalized
    tierFilter: "all", // all | tier1 | tier2 | tier3 | tier4
    searchQuery: "",
    conceptSelectedClusterId: null,
    conceptFocusStockId: null,
    clusterPositions: cloneDefaultPositions(),
    hasCustomLayout: false,
    canvasZoom: 0.72,
    canvasPanX: 16,
    canvasPanY: 16,
    canvasHasAutoFit: false,
    canvasContentW: 2320,
    canvasContentH: 1560,
    auditTab: "closed-loop", // closed-loop | asymmetry | counter-risk
    utilityCollapsed: false
  };

  // DOM 參照
  const htmlEl = document.documentElement;
  const infoToggleBtn = document.getElementById("infoToggleBtn");
  const infoPopover = document.getElementById("infoPopover");
  const infoCloseBtn = document.getElementById("infoCloseBtn");
  const weightInfoBtn = document.getElementById("weightInfoBtn");
  const weightInfoPopover = document.getElementById("weightInfoPopover");
  const weightInfoCloseBtn = document.getElementById("weightInfoCloseBtn");
  const utilityToggleBtn = document.getElementById("utilityToggleBtn");
  const utilityToggleLabel = document.getElementById("utilityToggleLabel");
  const utilityBar = document.getElementById("utilityBar");

  const conceptBackBtn = document.getElementById("conceptBackBtn");
  const canvasResetLayoutBtn = document.getElementById("canvasResetLayoutBtn");
  const conceptOpenDrawerBtn = document.getElementById("conceptOpenDrawerBtn");
  const canvasZoomControls = document.getElementById("canvasZoomControls");
  const canvasZoomReadoutBtn = document.getElementById("canvasZoomReadoutBtn");
  const tierSelectFilter = document.getElementById("tierSelectFilter");
  const stockSearchInput = document.getElementById("stockSearchInput");

  const mindmapWeightBar = document.getElementById("mindmapWeightBar");
  const crossSelectionStatus = document.getElementById("crossSelectionStatus");

  const canvasWorkspaceSection = document.getElementById("canvasWorkspaceSection");
  const conceptViewport = document.getElementById("conceptViewport");
  const conceptStage = document.getElementById("conceptStage");
  const conceptSwimlanesLayer = document.getElementById("conceptSwimlanesLayer");
  const conceptEdgesSvg = document.getElementById("conceptEdgesSvg");
  const conceptNodesLayer = document.getElementById("conceptNodesLayer");
  const conceptEdgeLabelsSvg = document.getElementById("conceptEdgeLabelsSvg");
  const conceptParticleLayer = document.getElementById("conceptParticleLayer");
  const globalParticleOverlay = document.getElementById("globalParticleOverlay");
  const conceptMinimap = document.getElementById("conceptMinimap");
  const minimapSvg = document.getElementById("minimapSvg");
  const mobileConceptContainer = document.getElementById("mobileConceptContainer");

  const matrixViewContainer = document.getElementById("matrixViewContainer");
  const privateRadarSection = document.getElementById("privateRadarSection");
  const auditContent = document.getElementById("auditContent");

  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const detailDrawer = document.getElementById("detailDrawer");
  const drawerBadges = document.getElementById("drawerBadges");
  const drawerTitle = document.getElementById("drawerTitle");
  const drawerBody = document.getElementById("drawerBody");
  const drawerCloseBtn = document.getElementById("drawerCloseBtn");

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== 主題與全域 KPI ====================
  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem("ai_sc_theme") || "light";
    } catch (_) {
      saved = "light";
    }
    applyTheme(saved === "dark" ? "dark" : "light");
  }

  function applyTheme(theme) {
    state.theme = theme;
    htmlEl.classList.add("theme-switching");
    htmlEl.setAttribute("data-theme", theme);
    void htmlEl.offsetWidth;
    try {
      localStorage.setItem("ai_sc_theme", theme);
    } catch (_) {
      // 忽略私密模式存儲限制
    }
    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-theme-choice") === theme);
    });
    requestAnimationFrame(() => {
      htmlEl.classList.remove("theme-switching");
    });
  }

  function applyThemeMeta() {
    const meta = DATA.meta || {};
    const defaults = {
      pageTitle: "台美 AI 跨市場供應鏈關係圖譜",
      appTitle: "台美 AI 跨市場供應鏈關係圖譜",
      kpi2Label: "2026 巨頭年化 AI CapEx",
      kpi2Value: "$750B–$800B",
      kpi2Meta: "電力與液冷取代晶片成新瓶頸",
      kpi4Meta: "規格脫節、低毛利或遭 AI 替代",
      tiersFlowDesc: "上游 · 訂單來源 → 中游 · 核心製造 → 中游供應商 · 設備 · 使能者 → 下游 · 終端應用。",
      weightTechDesc: "是否卡位先進製程、微影、CoWoS、水冷或軟體核心標準。",
      auditClosedLoopLabel: "CapEx ↔ 下游 FCF 資金閉環"
    };
    document.title = meta.pageTitle || defaults.pageTitle;
    const appTitleEl = document.getElementById("appTitle");
    if (appTitleEl) appTitleEl.textContent = meta.appTitle || defaults.appTitle;
    const kpi2LabelEl = document.getElementById("kpi2Label");
    if (kpi2LabelEl) kpi2LabelEl.textContent = meta.kpi2Label || defaults.kpi2Label;
    const kpi2ValueEl = document.getElementById("kpi2Value");
    if (kpi2ValueEl) kpi2ValueEl.textContent = meta.kpi2Value || defaults.kpi2Value;
    const kpi2MetaEl = document.getElementById("kpi2Meta");
    if (kpi2MetaEl) kpi2MetaEl.textContent = meta.kpi2Meta || defaults.kpi2Meta;
    const kpi4MetaEl = document.getElementById("kpi4Meta");
    if (kpi4MetaEl) kpi4MetaEl.textContent = meta.kpi4Meta || defaults.kpi4Meta;
    const infoTiersEl = document.getElementById("infoTiersDesc");
    if (infoTiersEl) infoTiersEl.textContent = meta.tiersFlowDesc || defaults.tiersFlowDesc;
    const weightTechEl = document.getElementById("weightTechDesc");
    if (weightTechEl) weightTechEl.textContent = meta.weightTechDesc || defaults.weightTechDesc;
    const auditTabEl = document.getElementById("auditClosedLoopTab");
    if (auditTabEl) auditTabEl.textContent = meta.auditClosedLoopLabel || defaults.auditClosedLoopLabel;

    if (tierSelectFilter) {
      const prevVal = state.tierFilter;
      tierSelectFilter.innerHTML = [
        `<option value="all">全部四層</option>`,
        ...DATA.tiers.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`)
      ].join("");
      tierSelectFilter.value = prevVal;
    }

    document.querySelectorAll("[data-industry-theme]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-industry-theme") === currentIndustryTheme);
    });
  }

  function switchIndustryTheme(themeId) {
    if (!THEME_REGISTRY[themeId] || themeId === currentIndustryTheme) return;
    clearDisintegrateEffects();
    currentIndustryTheme = themeId;
    DATA = THEME_REGISTRY[themeId];
    rebuildDataMaps();

    state.conceptMode = "overview";
    state.conceptFocusStockId = null;
    state.conceptSelectedClusterId = null;
    state.clusterPositions = cloneDefaultPositions();
    state.hasCustomLayout = false;
    state.marketFilter = "ALL";
    state.statusFilter = "all";
    state.tierFilter = "all";
    state.searchQuery = "";
    stockSearchInput.value = "";

    document.querySelectorAll("[data-market-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-market-filter") === "ALL");
    });
    document.querySelectorAll("[data-status-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-status-filter") === "all");
    });

    closeDrawer();
    applyThemeMeta();
    renderWorkspace();
    renderAuditContent();
    if (state.displayMode === "canvas" && window.innerWidth >= 960) {
      requestAnimationFrame(() => {
        drawOverviewClusterEdges();
        fitCanvasToViewport(true);
      });
    }
  }

  function renderGlobalKpis() {
    const active = DATA.stocks.filter((s) => state.marketFilter === "ALL" || s.market === state.marketFilter);
    const usCount = active.filter((s) => s.market === "US").length;
    const twCount = active.filter((s) => s.market === "TW").length;
    const coreCount = active.filter((s) => s.orderStatus === "core").length;
    const marginalCount = active.filter((s) => s.orderStatus === "marginalized").length;

    document.getElementById("kpiTotalCount").textContent = String(active.length);
    document.getElementById("kpiMarketSplit").textContent =
      state.marketFilter === "ALL"
        ? `美股 ${usCount} 檔 / 台股 ${twCount} 檔`
        : state.marketFilter === "US"
        ? `僅顯示美股 ${usCount} 檔`
        : `僅顯示台股 ${twCount} 檔`;
    document.getElementById("kpiCoreCount").textContent = String(coreCount);
    document.getElementById("kpiMarginalCount").textContent = String(marginalCount);
  }

  // ==================== 共用資料計算與篩選器 ====================
  function matchesTierFilter(tierId) {
    return state.tierFilter === "all" || tierId === state.tierFilter;
  }

  function hasActiveStockHighlightFilter() {
    return (
      state.statusFilter !== "all" ||
      state.tierFilter !== "all" ||
      Boolean(state.searchQuery.trim())
    );
  }

  function matchesStockFilters(s, ignoreStatus) {
    if (state.marketFilter !== "ALL" && s.market !== state.marketFilter) return false;
    if (!ignoreStatus && state.statusFilter !== "all" && s.orderStatus !== state.statusFilter) return false;
    if (!matchesTierFilter(s.tier)) return false;
    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${s.ticker} ${s.name} ${s.segment} ${s.orderVerdict}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function getClusterStocks(clusterId, marketFilter) {
    const cluster = CLUSTER_MAP[clusterId];
    if (!cluster) return [];
    return cluster.stockIds
      .map((id) => STOCK_MAP[id])
      .filter((s) => s && (marketFilter === "ALL" || s.market === marketFilter))
      .sort((a, b) => b.weight - a.weight);
  }

  function getClusterWeightStats(clusterId) {
    const all = getClusterStocks(clusterId, "ALL");
    let usWeight = 0;
    let twWeight = 0;
    let usCount = 0;
    let twCount = 0;
    all.forEach((s) => {
      if (s.market === "US") {
        usWeight += s.weight;
        usCount += 1;
      } else {
        twWeight += s.weight;
        twCount += 1;
      }
    });
    const totalWeight = usWeight + twWeight;
    const usPct = totalWeight ? Math.round((usWeight / totalWeight) * 100) : 0;
    const twPct = totalWeight ? 100 - usPct : 0;
    return { usWeight, twWeight, totalWeight, usPct, twPct, usCount, twCount };
  }

  function getStockRelations(stockId) {
    const upstream = [];
    const downstream = [];
    DATA.mindMap.stockRelations.forEach((rel) => {
      if (rel.to === stockId && STOCK_MAP[rel.from]) {
        upstream.push({ stock: STOCK_MAP[rel.from], weight: rel.weight, label: rel.label });
      }
      if (rel.from === stockId && STOCK_MAP[rel.to]) {
        downstream.push({ stock: STOCK_MAP[rel.to], weight: rel.weight, label: rel.label });
      }
    });
    upstream.sort((a, b) => b.weight - a.weight);
    downstream.sort((a, b) => b.weight - a.weight);
    return { upstream, downstream };
  }

  // ==================== 統一市場權重與吃單統計條 ====================
  function renderUnifiedSummary() {
    const scopeStocks = DATA.stocks.filter((s) => matchesStockFilters(s, true));
    const usStocks = scopeStocks.filter((s) => s.market === "US");
    const twStocks = scopeStocks.filter((s) => s.market === "TW");
    const usW = usStocks.reduce((acc, s) => acc + s.weight, 0);
    const twW = twStocks.reduce((acc, s) => acc + s.weight, 0);
    const totalW = usW + twW || 1;
    const usPct = Math.round((usW / totalW) * 100);
    const twPct = 100 - usPct;

    const coreCnt = scopeStocks.filter((s) => s.orderStatus === "core").length;
    const spillCnt = scopeStocks.filter((s) => s.orderStatus === "spillover").length;
    const margCnt = scopeStocks.filter((s) => s.orderStatus === "marginalized").length;

    const marketLabel =
      state.marketFilter === "ALL" ? "台美混編總覽" : state.marketFilter === "US" ? "美股供應鏈視角" : "台股供應鏈視角";

    mindmapWeightBar.innerHTML = `
      <div class="weight-bar-head">
        <span>${marketLabel}（<strong class="tabular-nums">${scopeStocks.length}</strong> 檔 · 累積權重 <strong class="tabular-nums">${usW + twW}</strong>）</span>
        <span class="weight-status-inline tabular-nums">
          <span class="badge badge-core">核心 ${coreCnt}</span>
          <span class="badge badge-spill">外溢 ${spillCnt}</span>
          <span class="badge badge-marginal">邊緣 ${margCnt}</span>
          <span>美股 ${usStocks.length} (${usPct}%) / 台股 ${twStocks.length} (${twPct}%)</span>
        </span>
      </div>
      <div class="weight-bar-track" aria-hidden="true">
        <div class="weight-seg-us" style="width:${usPct}%"></div>
        <div class="weight-seg-tw" style="width:${twPct}%"></div>
      </div>
    `;
  }

  // ==================== 無限畫布縮放與小地圖 ====================
  function updateSemanticZoomUI() {
    const isMacro = state.conceptMode === "overview" && state.canvasZoom < 0.68;
    const pct = Math.round(state.canvasZoom * 100);
    if (conceptViewport) {
      conceptViewport.classList.toggle("is-macro", isMacro);
    }
    if (canvasZoomReadoutBtn) {
      const modeTag = state.conceptMode === "focus" ? "子圖" : isMacro ? "宏觀" : "微觀";
      canvasZoomReadoutBtn.textContent = `${pct}% · ${modeTag}`;
    }
  }

  let minimapBlocks = [];

  function renderMinimap() {
    if (!minimapSvg || !conceptViewport) return;
    if (state.displayMode !== "canvas" || state.conceptMode !== "overview") {
      conceptMinimap.hidden = true;
      return;
    }
    conceptMinimap.hidden = false;
    const vpRect = conceptViewport.getBoundingClientRect();
    if (vpRect.width <= 0 || vpRect.height <= 0) return;

    const vx = -state.canvasPanX / state.canvasZoom;
    const vy = -state.canvasPanY / state.canvasZoom;
    const vw = vpRect.width / state.canvasZoom;
    const vh = vpRect.height / state.canvasZoom;

    const rectsHtml = minimapBlocks
      .map((b) => {
        const isActive = state.conceptSelectedClusterId === b.id;
        return `<rect class="minimap-node-rect ${isActive ? "is-active" : ""}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="18"></rect>`;
      })
      .join("");

    minimapSvg.setAttribute("viewBox", `0 0 ${state.canvasContentW} ${state.canvasContentH}`);
    minimapSvg.innerHTML = `${rectsHtml}<rect class="minimap-vp-rect" x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" rx="20"></rect>`;
  }

  function applyCanvasTransform(skipMacroSync) {
    if (!conceptStage) return;
    const prevMacro = conceptViewport ? conceptViewport.classList.contains("is-macro") : false;
    conceptStage.style.transform = `translate(${state.canvasPanX.toFixed(1)}px, ${state.canvasPanY.toFixed(1)}px) scale(${state.canvasZoom.toFixed(3)})`;
    updateSemanticZoomUI();
    const nextMacro = conceptViewport ? conceptViewport.classList.contains("is-macro") : false;
    if (!skipMacroSync && state.conceptMode === "overview" && state.displayMode === "canvas" && prevMacro !== nextMacro) {
      drawOverviewClusterEdges();
      return;
    }
    renderMinimap();
  }

  function fitCanvasToViewport(preferMicro) {
    if (!conceptViewport) return;
    const vpRect = conceptViewport.getBoundingClientRect();
    if (vpRect.width <= 0 || vpRect.height <= 0) return;

    const calcZoom = (w, h, forceMacro, forceMicro) => {
      const pad = 20;
      const scaleX = (vpRect.width - pad * 2) / w;
      const scaleY = (vpRect.height - pad * 2) / h;
      const raw = Math.min(scaleX, scaleY);
      if (state.conceptMode === "overview") {
        if (forceMacro) return Math.max(0.34, Math.min(0.66, raw));
        if (forceMicro) return Math.max(0.69, Math.min(0.82, raw));
        return Math.max(0.34, Math.min(1.0, raw));
      }
      return Math.max(0.42, Math.min(1.05, raw));
    };

    let zoom = calcZoom(state.canvasContentW, state.canvasContentH, false, preferMicro);
    if (state.conceptMode === "overview") {
      const prevMacro = conceptViewport.classList.contains("is-macro");
      const nextMacro = zoom < 0.68;
      if (prevMacro !== nextMacro) {
        conceptViewport.classList.toggle("is-macro", nextMacro);
        drawOverviewClusterEdges();
        zoom = calcZoom(state.canvasContentW, state.canvasContentH, nextMacro, !nextMacro && preferMicro);
      }
    }

    state.canvasZoom = zoom;
    state.canvasPanX = Math.max(14, (vpRect.width - state.canvasContentW * zoom) / 2);
    state.canvasPanY = Math.max(14, (vpRect.height - state.canvasContentH * zoom) / 2);
    applyCanvasTransform(true);
  }

  // ==================== 無限畫布全景（四層泳道 ＋ 9 混編群組框 ＋ 無碰撞關係線） ====================
  function estimateLabelWidth(text) {
    let width = 0;
    for (const ch of String(text)) {
      width += ch.charCodeAt(0) > 255 ? 12.6 : 7.4;
    }
    return Math.max(84, Math.ceil(width + 22));
  }

  function evalCubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  function rectOverlapArea(a, b) {
    const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    if (ox <= 0) return 0;
    const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return ox * oy;
  }

  function padRect(r, pad) {
    return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
  }

  function autoPackOverviewClusters() {
    if (
      state.conceptMode !== "overview" ||
      state.displayMode !== "canvas" ||
      state.hasCustomLayout ||
      !conceptViewport ||
      conceptViewport.offsetHeight <= 0
    ) {
      return;
    }

    const START_Y = 76;
    const CARD_GAP_Y = 80;
    const laneXMap = {};
    SWIMLANE_DEFS.forEach((lane) => {
      laneXMap[lane.tierId] = lane.x + 20;
    });

    const laneClusters = { tier1: [], tier2: [], tier3: [], tier4: [] };
    DATA.mindMap.clusters.forEach((cl) => {
      if (laneClusters[cl.tierId]) {
        laneClusters[cl.tierId].push(cl);
      }
    });

    let maxThreeTierBottom = START_Y + 320;
    ["tier1", "tier2", "tier3"].forEach((tid) => {
      let curY = START_Y;
      const laneX = laneXMap[tid];
      let hasCards = false;
      laneClusters[tid].forEach((cl) => {
        const el = conceptNodesLayer.querySelector(`[data-cg-id="${cl.id}"]`);
        if (!el) return;
        hasCards = true;
        const h = el.offsetHeight > 0 ? el.offsetHeight : 300;
        state.clusterPositions[cl.id] = { x: laneX, y: curY };
        el.style.left = `${laneX}px`;
        el.style.top = `${curY}px`;
        curY += h + CARD_GAP_Y;
      });
      if (hasCards) {
        const lastBottom = curY - CARD_GAP_Y;
        if (lastBottom > maxThreeTierBottom) {
          maxThreeTierBottom = lastBottom;
        }
      }
    });

    const visibleTier4 = laneClusters.tier4.filter((cl) =>
      Boolean(conceptNodesLayer.querySelector(`[data-cg-id="${cl.id}"]`))
    );
    const tier4X = laneXMap.tier4;
    if (visibleTier4.length === 1) {
      const cl = visibleTier4[0];
      const el = conceptNodesLayer.querySelector(`[data-cg-id="${cl.id}"]`);
      const h = el.offsetHeight > 0 ? el.offsetHeight : 320;
      const centeredY = Math.max(START_Y, Math.round(START_Y + (maxThreeTierBottom - START_Y - h) / 2));
      state.clusterPositions[cl.id] = { x: tier4X, y: centeredY };
      el.style.left = `${tier4X}px`;
      el.style.top = `${centeredY}px`;
    } else {
      let curY = START_Y;
      visibleTier4.forEach((cl) => {
        const el = conceptNodesLayer.querySelector(`[data-cg-id="${cl.id}"]`);
        const h = el.offsetHeight > 0 ? el.offsetHeight : 320;
        state.clusterPositions[cl.id] = { x: tier4X, y: curY };
        el.style.left = `${tier4X}px`;
        el.style.top = `${curY}px`;
        curY += h + CARD_GAP_Y;
      });
    }
  }

  function drawOverviewClusterEdges() {
    if (!conceptEdgesSvg || state.conceptMode !== "overview" || state.displayMode !== "canvas") return;

    autoPackOverviewClusters();

    const rects = {};
    minimapBlocks = [];
    let maxRight = 2320;
    let maxBottom = 1040;

    DATA.mindMap.clusters.forEach((cl) => {
      const el = conceptNodesLayer.querySelector(`[data-cg-id="${cl.id}"]`);
      if (!el) return;
      const pos = state.clusterPositions[cl.id] || cl.pos;
      const w = el.offsetWidth > 0 ? el.offsetWidth : 370;
      const h = el.offsetHeight > 0 ? el.offsetHeight : 280;
      rects[cl.id] = { x: pos.x, y: pos.y, w, h, cx: pos.x + w / 2, cy: pos.y + h / 2 };
      minimapBlocks.push({ id: cl.id, x: pos.x, y: pos.y, w, h });
      if (pos.x + w + 60 > maxRight) maxRight = pos.x + w + 60;
      if (pos.y + h + 90 > maxBottom) maxBottom = pos.y + h + 90;
    });

    const selCid = state.conceptSelectedClusterId;
    const defs = `
      <defs>
        <marker id="cm-arrow-muted" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--border)"></path>
        </marker>
        <marker id="cm-arrow-up" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto">
          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--warning)"></path>
        </marker>
        <marker id="cm-arrow-down" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto">
          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--success)"></path>
        </marker>
      </defs>
    `;

    // 端口分散：對同卡片同側的多條跨欄連線依對端高度排序，分散於中段 22%–78%
    const portSlots = {};
    const registerPort = (cid, side, edgeIdx, otherCy) => {
      const key = `${cid}:${side}`;
      if (!portSlots[key]) portSlots[key] = [];
      portSlots[key].push({ edgeIdx, otherCy });
    };

    const linkMeta = DATA.mindMap.clusterLinks.map((lk, idx) => {
      const a = rects[lk.from];
      const b = rects[lk.to];
      if (!a || !b) return null;
      const isSameCol = Math.abs(a.cx - b.cx) < 220;
      let isBlockedSameCol = false;
      if (isSameCol) {
        const minCy = Math.min(a.cy, b.cy);
        const maxCy = Math.max(a.cy, b.cy);
        isBlockedSameCol = Object.keys(rects).some((otherId) => {
          if (otherId === lk.from || otherId === lk.to) return false;
          const o = rects[otherId];
          return Math.abs(o.cx - a.cx) < 220 && o.cy > minCy && o.cy < maxCy;
        });
      } else {
        const fromSide = a.cx < b.cx ? "right" : "left";
        const toSide = a.cx < b.cx ? "left" : "right";
        registerPort(lk.from, fromSide, idx, b.cy);
        registerPort(lk.to, toSide, idx, a.cy);
      }
      return { lk, idx, a, b, isSameCol, isBlockedSameCol };
    });

    const portYLookup = {};
    Object.keys(portSlots).forEach((key) => {
      const [cid] = key.split(":");
      const r = rects[cid];
      const list = portSlots[key];
      list.sort((u, v) => u.otherCy - v.otherCy || u.edgeIdx - v.edgeIdx);
      const n = list.length;
      list.forEach((item, posIdx) => {
        const ratio = n === 1 ? 0.5 : 0.22 + (posIdx / (n - 1)) * 0.56;
        portYLookup[`${key}:${item.edgeIdx}`] = r.y + r.h * ratio;
      });
    });

    // 建立標籤碰撞障礙物（群組卡片外擴 10px ＋ 泳道標題外擴 6px）
    const cardObstacles = Object.values(rects).map((r) => padRect(r, 10));
    const laneHeaderObstacles = SWIMLANE_DEFS.map((lane) =>
      padRect({ x: lane.x, y: 16, w: 410, h: 44 }, 6)
    );
    const staticObstacles = cardObstacles.concat(laneHeaderObstacles);
    const placedLabels = [];
    const T_CANDIDATES = [
      0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74, 0.2, 0.8, 0.15, 0.85, 0.11, 0.89, 0.08, 0.92
    ];
    const DY_CANDIDATES = [0, -22, 22, -44, 44];

    const pathMarkups = [];
    const labelJobs = [];

    linkMeta.forEach((meta) => {
      if (!meta) return;
      const { lk, idx, a, b, isSameCol, isBlockedSameCol } = meta;
      let p0, p1, p2, p3;

      if (isSameCol) {
        if (isBlockedSameCol) {
          // 同欄跨卡：從右側拉進 240px 走廊繞開中間卡片
          const x1 = a.x + a.w;
          const y1 = a.y + a.h * 0.62;
          const x2 = b.x + b.w;
          const y2 = b.y + b.h * 0.38;
          const ctrlX = Math.max(x1, x2) + 125;
          p0 = { x: x1, y: y1 };
          p1 = { x: ctrlX, y: y1 };
          p2 = { x: ctrlX, y: y2 };
          p3 = { x: x2, y: y2 };
        } else if (a.cy < b.cy) {
          const x1 = a.cx;
          const y1 = a.y + a.h;
          const x2 = b.cx;
          const y2 = b.y;
          const ctrlY = Math.max(40, Math.abs(y2 - y1) * 0.45);
          p0 = { x: x1, y: y1 };
          p1 = { x: x1, y: y1 + ctrlY };
          p2 = { x: x2, y: y2 - ctrlY };
          p3 = { x: x2, y: y2 };
        } else {
          const x1 = a.cx;
          const y1 = a.y;
          const x2 = b.cx;
          const y2 = b.y + b.h;
          const ctrlY = Math.max(40, Math.abs(y2 - y1) * 0.45);
          p0 = { x: x1, y: y1 };
          p1 = { x: x1, y: y1 - ctrlY };
          p2 = { x: x2, y: y2 + ctrlY };
          p3 = { x: x2, y: y2 };
        }
      } else {
        const fromSide = a.cx < b.cx ? "right" : "left";
        const toSide = a.cx < b.cx ? "left" : "right";
        const x1 = fromSide === "right" ? a.x + a.w : a.x;
        const y1 = portYLookup[`${lk.from}:${fromSide}:${idx}`] || a.cy;
        const x2 = toSide === "left" ? b.x : b.x + b.w;
        const y2 = portYLookup[`${lk.to}:${toSide}:${idx}`] || b.cy;
        const dx = Math.abs(x2 - x1);
        const dir = x2 >= x1 ? 1 : -1;
        const ctrl = Math.max(80, dx * 0.42);
        const spread = ((idx % 3) - 1) * 18;
        p0 = { x: x1, y: y1 };
        p1 = { x: x1 + dir * ctrl, y: y1 + spread };
        p2 = { x: x2 - dir * ctrl, y: y2 + spread };
        p3 = { x: x2, y: y2 };
      }

      const d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
      const isUpEdge = selCid && lk.to === selCid;
      const isDownEdge = selCid && lk.from === selCid;
      const isActive = isUpEdge || isDownEdge;
      const isDimmed = selCid && !isActive;
      const strokeW = (1.6 + ((lk.weight - 60) / 40) * 1.8).toFixed(1);
      const pathCls = [
        "cm-edge-path",
        isUpEdge ? "is-up" : "",
        isDownEdge ? "is-down" : "",
        isDimmed ? "is-dimmed" : ""
      ]
        .filter(Boolean)
        .join(" ");
      const marker = isUpEdge
        ? 'marker-end="url(#cm-arrow-up)"'
        : isDownEdge
        ? 'marker-end="url(#cm-arrow-down)"'
        : 'marker-end="url(#cm-arrow-muted)"';

      pathMarkups.push(
        `<path class="${pathCls}" d="${d}" style="stroke-width:${isActive ? Number(strokeW) + 0.9 : strokeW}" ${marker}></path>`
      );

      if (isActive || !selCid) {
        const colDist = Math.abs(a.cx - b.cx);
        // 短距／受限連線優先配置標籤（同欄相鄰 → 單欄跨線 → 同欄跨卡 → 跨多欄長線）
        const priority = isSameCol
          ? isBlockedSameCol
            ? 2
            : 0
          : colDist < 900
          ? 1
          : 3;
        labelJobs.push({ lk, idx, p0, p1, p2, p3, isActive, isDimmed, priority });
      }
    });

    labelJobs.sort((u, v) => u.priority - v.priority || u.idx - v.idx);
    const labelMarkups = [];

    labelJobs.forEach(({ lk, p0, p1, p2, p3, isActive, isDimmed }) => {
      const pillW = estimateLabelWidth(lk.label);
      const pillH = 24;
      let bestScore = Infinity;
      let bestPos = evalCubicBezier(p0, p1, p2, p3, 0.5);

      for (let ti = 0; ti < T_CANDIDATES.length; ti += 1) {
        const tVal = T_CANDIDATES[ti];
        const basePt = evalCubicBezier(p0, p1, p2, p3, tVal);
        for (let di = 0; di < DY_CANDIDATES.length; di += 1) {
          const dyOff = DY_CANDIDATES[di];
          const cx = basePt.x;
          const cy = basePt.y + dyOff;
          if (cx - pillW / 2 < 24 || cy - pillH / 2 < 24) continue;

          const box = { x: cx - pillW / 2, y: cy - pillH / 2, w: pillW, h: pillH };
          let staticOverlap = 0;
          for (let k = 0; k < staticObstacles.length; k += 1) {
            staticOverlap += rectOverlapArea(box, staticObstacles[k]);
          }
          let labelOverlap = 0;
          for (let k = 0; k < placedLabels.length; k += 1) {
            labelOverlap += rectOverlapArea(box, placedLabels[k]);
          }

          const score =
            staticOverlap * 10000 +
            labelOverlap * 5000 +
            Math.abs(tVal - 0.5) * 40 +
            Math.abs(dyOff) * 1.5;

          if (score < bestScore) {
            bestScore = score;
            bestPos = { x: cx, y: cy };
            if (staticOverlap === 0 && labelOverlap === 0 && ti === 0 && di === 0) {
              break;
            }
          }
        }
        if (bestScore === 0) break;
      }

      const chosenBox = {
        x: bestPos.x - pillW / 2,
        y: bestPos.y - pillH / 2,
        w: pillW,
        h: pillH
      };
      placedLabels.push(padRect(chosenBox, 8));
      if (chosenBox.x + chosenBox.w + 40 > maxRight) maxRight = chosenBox.x + chosenBox.w + 40;
      if (chosenBox.y + chosenBox.h + 60 > maxBottom) maxBottom = chosenBox.y + chosenBox.h + 60;

      labelMarkups.push(
        `<g transform="translate(${bestPos.x.toFixed(1)}, ${bestPos.y.toFixed(1)})" opacity="${isDimmed ? 0.2 : 1}">
           <rect class="cm-edge-label-bg ${isActive ? "is-active" : ""}" x="${(-pillW / 2).toFixed(1)}" y="-12" width="${pillW}" height="24" rx="12"></rect>
           <text class="cm-edge-label-text ${isActive ? "is-active" : ""}" x="0" y="4.5" text-anchor="middle">${esc(lk.label)}</text>
         </g>`
      );
    });

    state.canvasContentW = maxRight;
    state.canvasContentH = maxBottom;
    conceptStage.style.width = `${maxRight}px`;
    conceptStage.style.height = `${maxBottom}px`;
    conceptNodesLayer.style.width = `${maxRight}px`;
    conceptNodesLayer.style.height = `${maxBottom}px`;
    conceptSwimlanesLayer.style.width = `${maxRight}px`;
    conceptSwimlanesLayer.style.height = `${maxBottom}px`;
    conceptEdgesSvg.setAttribute("width", String(maxRight));
    conceptEdgesSvg.setAttribute("height", String(maxBottom));
    if (conceptEdgeLabelsSvg) {
      conceptEdgeLabelsSvg.setAttribute("width", String(maxRight));
      conceptEdgeLabelsSvg.setAttribute("height", String(maxBottom));
    }

    const hasTierConstraint = state.tierFilter !== "all";
    conceptSwimlanesLayer.innerHTML = SWIMLANE_DEFS.map((lane) => {
      const t = TIER_MAP[lane.tierId];
      const matched = matchesTierFilter(lane.tierId);
      const cls = [
        "cg-swimlane",
        hasTierConstraint && matched ? "is-highlighted" : "",
        hasTierConstraint && !matched ? "is-dimmed" : ""
      ]
        .filter(Boolean)
        .join(" ");
      return `
        <div class="${cls}" style="left:${lane.x}px;height:${maxBottom - 32}px;">
          <div class="cg-swimlane-header">
            <span class="cg-swimlane-title">${esc(t.name)}</span>
            <span class="cg-swimlane-stage">${esc(t.stageLabel)}</span>
          </div>
        </div>
      `;
    }).join("");

    conceptEdgesSvg.innerHTML = defs + pathMarkups.join("");
    if (conceptEdgeLabelsSvg) {
      conceptEdgeLabelsSvg.innerHTML = labelMarkups.join("");
    }
    renderMinimap();
  }

  function renderConceptOverview() {
    const selCid = state.conceptSelectedClusterId;
    const connectedCids = new Set();
    if (selCid) {
      connectedCids.add(selCid);
      DATA.mindMap.clusterLinks.forEach((lk) => {
        if (lk.from === selCid) connectedCids.add(lk.to);
        if (lk.to === selCid) connectedCids.add(lk.from);
      });
    }

    const filterActive = hasActiveStockHighlightFilter();
    const hasSearch = Boolean(state.searchQuery.trim());

    conceptNodesLayer.innerHTML = DATA.mindMap.clusters
      .map((cl) => {
        const visibleMembers = getClusterStocks(cl.id, state.marketFilter);
        if (visibleMembers.length === 0) return "";

        const pos = state.clusterPositions[cl.id] || cl.pos;
        const stats = getClusterWeightStats(cl.id);
        const tierInfo = TIER_MAP[cl.tierId];
        const tierMatched = matchesTierFilter(cl.tierId);
        const anyStockMatched = visibleMembers.some((s) => matchesStockFilters(s, false));

        const isSel = selCid === cl.id;
        const isLinked = selCid && !isSel && connectedCids.has(cl.id);
        const isDimBySel = selCid && !connectedCids.has(cl.id);
        const isDimByFilter = !selCid && filterActive && (!tierMatched || !anyStockMatched);

        const frameCls = [
          "cg-frame",
          isSel ? "is-selected" : "",
          isLinked ? "is-linked" : "",
          isDimBySel || isDimByFilter ? "is-dimmed" : ""
        ]
          .filter(Boolean)
          .join(" ");

        const chipsHtml = visibleMembers
          .map((s) => {
            const matched = matchesStockFilters(s, false);
            const matchCls =
              filterActive && matched
                ? hasSearch
                  ? "is-match-search"
                  : `is-match-${s.orderStatus}`
                : "";
            const dimCls = filterActive && !matched ? "is-dimmed" : "";
            const chipCls = ["cg-chip", s.weight >= 85 ? "is-heavy" : "", matchCls, dimCls]
              .filter(Boolean)
              .join(" ");
            const mktCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
            const labelTxt = s.market === "US" ? s.ticker : `${s.ticker} ${s.name}`;

            return `
              <button type="button" class="${chipCls}" data-cg-stock="${esc(s.id)}" data-market="${s.market}">
                <div class="cg-chip-left">
                  <span class="mm-mkt-badge ${mktCls}">${s.market}</span>
                  <span class="cg-chip-name">${esc(labelTxt)}</span>
                </div>
                <div class="cg-chip-right">
                  <span class="mm-status-dot mm-status-${s.orderStatus}" title="${STATUS_LABEL[s.orderStatus]}"></span>
                  <span class="cg-chip-weight tabular-nums">${s.weight}</span>
                </div>
              </button>
            `;
          })
          .join("");

        const leadersHtml = visibleMembers
          .slice(0, 3)
          .map((s) => `<span class="ticker-chip">${s.market} ${esc(s.ticker)} (${s.weight})</span>`)
          .join("");

        const cycleText = state.cycle === "expansion" ? cl.expansionView : cl.monetizationView;
        const mktMetaText =
          state.marketFilter === "ALL"
            ? `<span>US ${stats.usCount} 檔 (${stats.usPct}%)</span><span>TW ${stats.twCount} 檔 (${stats.twPct}%)</span>`
            : state.marketFilter === "US"
            ? `<span>美股 ${visibleMembers.length} 檔（佔該族群 ${stats.usPct}%）</span><span>台股已隱藏</span>`
            : `<span>台股 ${visibleMembers.length} 檔（佔該族群 ${stats.twPct}%）</span><span>美股已隱藏</span>`;

        return `
          <div class="${frameCls}" data-cg-id="${esc(cl.id)}" style="left:${pos.x}px;top:${pos.y}px;">
            <div class="cg-drag-handle" data-cg-drag="${esc(cl.id)}" title="拖曳自由排列或點擊高亮上下游族群">
              <div class="cg-head-left">
                <span class="cg-tier-tag">${esc(tierInfo.name)}</span>
                <h3 class="cg-title">${esc(cl.title)}</h3>
              </div>
              <div class="cg-head-actions">
                <button type="button" class="cg-info-btn" data-cg-info="${esc(cl.id)}" aria-label="${esc(cl.title)}景氣與現金流剖析" title="檢視族群景氣與現金流剖析">i</button>
                <span class="cg-drag-grip">⋮⋮</span>
              </div>
            </div>
            <div class="weight-mini-track" aria-hidden="true">
              <div class="weight-seg-us" style="width:${stats.usPct}%"></div>
              <div class="weight-seg-tw" style="width:${stats.twPct}%"></div>
            </div>
            <div class="cg-weight-row tabular-nums">${mktMetaText}</div>
            <p class="cg-cycle-note">${esc(cycleText)}</p>
            <div class="cg-stock-grid">${chipsHtml}</div>
            <div class="cg-macro-body">
              <p class="cg-macro-brief">${esc(cycleText)}</p>
              <div class="cg-macro-leaders">${leadersHtml}</div>
            </div>
          </div>
        `;
      })
      .join("");

    requestAnimationFrame(drawOverviewClusterEdges);
  }

  // ==================== 三欄聚焦概念子圖 ====================
  function renderConceptFocus(stockId) {
    const s = STOCK_MAP[stockId];
    if (!s) return;
    const cl = CLUSTER_MAP[s.mindClusterId];
    const clStats = cl ? getClusterWeightStats(cl.id) : null;
    const rels = getStockRelations(stockId);

    const X_UP = 60;
    const X_CENTER = 510;
    const X_DOWN = 1000;
    const W_PEER = 290;
    const H_PEER = 84;
    const GAP_Y = 14;
    const W_CENTER = 330;
    const H_CENTER = 264;
    const TOP_PAD = 76;

    const upCount = rels.upstream.length;
    const downCount = rels.downstream.length;
    const upTotalH = upCount ? upCount * H_PEER + (upCount - 1) * GAP_Y : H_PEER;
    const downTotalH = downCount ? downCount * H_PEER + (downCount - 1) * GAP_Y : H_PEER;
    const maxColH = Math.max(upTotalH, downTotalH, H_CENTER);

    const totalW = X_DOWN + W_PEER + 70;
    const totalH = TOP_PAD + maxColH + 60;
    state.canvasContentW = totalW;
    state.canvasContentH = totalH;
    conceptStage.style.width = `${totalW}px`;
    conceptStage.style.height = `${totalH}px`;
    conceptNodesLayer.style.width = `${totalW}px`;
    conceptNodesLayer.style.height = `${totalH}px`;
    conceptSwimlanesLayer.innerHTML = "";
    conceptEdgesSvg.setAttribute("width", String(totalW));
    conceptEdgesSvg.setAttribute("height", String(totalH));
    if (conceptEdgeLabelsSvg) {
      conceptEdgeLabelsSvg.innerHTML = "";
      conceptEdgeLabelsSvg.setAttribute("width", String(totalW));
      conceptEdgeLabelsSvg.setAttribute("height", String(totalH));
    }

    const upStartY = TOP_PAD + (maxColH - upTotalH) / 2;
    const downStartY = TOP_PAD + (maxColH - downTotalH) / 2;
    const centerY = TOP_PAD + (maxColH - H_CENTER) / 2;

    const nodesParts = [
      `<div class="fg-col-label" style="left:${X_UP}px;top:24px;">上游供給／發單來源 (${upCount})</div>`,
      `<div class="fg-col-label" style="left:${X_CENTER}px;top:24px;">當前聚焦標的</div>`,
      `<div class="fg-col-label" style="left:${X_DOWN}px;top:24px;">下游出貨／受惠去向 (${downCount})</div>`
    ];

    const mktCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
    nodesParts.push(`
      <div class="fg-center-card" style="left:${X_CENTER}px;top:${centerY}px;">
        <div class="mm-stock-top">
          <div class="mm-stock-ident">
            <span class="mm-mkt-badge ${mktCls}">${s.market}</span>
            <span class="ticker-chip">${esc(s.ticker)}</span>
          </div>
          <span class="badge ${STATUS_BADGE_CLASS[s.orderStatus]}">${STATUS_LABEL[s.orderStatus]}</span>
        </div>
        <h3 class="fg-center-title">${esc(s.name)}</h3>
        <div class="mm-stock-weight-row">
          <div class="mm-weight-bar-bg"><div class="mm-weight-bar-fill" style="width:${s.weight}%"></div></div>
          <span class="mm-weight-num tabular-nums">權重 ${s.weight} / 100</span>
        </div>
        ${cl && clStats ? `<div class="cg-tier-tag">${esc(cl.title)}（US ${clStats.usPct}% / TW ${clStats.twPct}%）</div>` : ""}
        <p class="fg-center-verdict">${esc(s.orderVerdict)}</p>
        <button type="button" class="btn btn-primary btn-sm" data-fg-open-drawer="${esc(s.id)}">開啟深度剖析抽屜</button>
      </div>
    `);

    if (!upCount) {
      nodesParts.push(`<div class="fg-peer-card" data-fg-up-empty="1" style="left:${X_UP}px;top:${upStartY}px;justify-content:center;"><span class="cg-tier-tag">屬於鏈條發端，無更上游直接發單節點</span></div>`);
    } else {
      rels.upstream.forEach((r, idx) => {
        const py = upStartY + idx * (H_PEER + GAP_Y);
        const p = r.stock;
        const pMktCls = p.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
        const pName = p.market === "US" ? p.ticker : `${p.ticker} ${p.name}`;

        nodesParts.push(`
          <button type="button" class="fg-peer-card is-up" data-fg-jump="${esc(p.id)}" data-fg-up-idx="${idx}" style="left:${X_UP}px;top:${py}px;">
            <div class="mm-stock-top">
              <div class="mm-stock-ident">
                <span class="mm-mkt-badge ${pMktCls}">${p.market}</span>
                <span class="mm-stock-label">${esc(pName)}</span>
              </div>
              <span class="mm-weight-num tabular-nums">權重 ${p.weight}</span>
            </div>
            <div class="fg-peer-rel-row">
              <span class="fg-rel-verb">${esc(r.label)}</span>
              <span class="badge badge-spill tabular-nums">強度 ${r.weight}</span>
            </div>
          </button>
        `);
      });
    }

    if (!downCount) {
      nodesParts.push(`<div class="fg-peer-card" data-fg-down-empty="1" style="left:${X_DOWN}px;top:${downStartY}px;justify-content:center;"><span class="cg-tier-tag">屬於終端交付或變現出口</span></div>`);
    } else {
      rels.downstream.forEach((r, idx) => {
        const py = downStartY + idx * (H_PEER + GAP_Y);
        const p = r.stock;
        const pMktCls = p.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
        const pName = p.market === "US" ? p.ticker : `${p.ticker} ${p.name}`;

        nodesParts.push(`
          <button type="button" class="fg-peer-card is-down" data-fg-jump="${esc(p.id)}" data-fg-down-idx="${idx}" style="left:${X_DOWN}px;top:${py}px;">
            <div class="mm-stock-top">
              <div class="mm-stock-ident">
                <span class="mm-mkt-badge ${pMktCls}">${p.market}</span>
                <span class="mm-stock-label">${esc(pName)}</span>
              </div>
              <span class="mm-weight-num tabular-nums">權重 ${p.weight}</span>
            </div>
            <div class="fg-peer-rel-row">
              <span class="fg-rel-verb">${esc(r.label)}</span>
              <span class="badge badge-core tabular-nums">強度 ${r.weight}</span>
            </div>
          </button>
        `);
      });
    }

    conceptNodesLayer.innerHTML = nodesParts.join("");

    // 量測中央卡片實際高度後同步更新縱向置中與貝茲曲線座標
    const centerEl = conceptNodesLayer.querySelector(".fg-center-card");
    const realCenterH = centerEl && centerEl.offsetHeight > 0 ? centerEl.offsetHeight : H_CENTER;
    const finalMaxColH = Math.max(upTotalH, downTotalH, realCenterH);
    const finalTotalH = TOP_PAD + finalMaxColH + 60;
    const finalUpStartY = TOP_PAD + (finalMaxColH - upTotalH) / 2;
    const finalDownStartY = TOP_PAD + (finalMaxColH - downTotalH) / 2;
    const finalCenterY = TOP_PAD + (finalMaxColH - realCenterH) / 2;

    if (finalTotalH !== totalH) {
      state.canvasContentH = finalTotalH;
      conceptStage.style.height = `${finalTotalH}px`;
      conceptNodesLayer.style.height = `${finalTotalH}px`;
      conceptEdgesSvg.setAttribute("height", String(finalTotalH));
      if (conceptEdgeLabelsSvg) {
        conceptEdgeLabelsSvg.setAttribute("height", String(finalTotalH));
      }
    }
    if (centerEl) centerEl.style.top = `${finalCenterY}px`;
    const upEmptyEl = conceptNodesLayer.querySelector("[data-fg-up-empty]");
    if (upEmptyEl) upEmptyEl.style.top = `${finalUpStartY}px`;
    const downEmptyEl = conceptNodesLayer.querySelector("[data-fg-down-empty]");
    if (downEmptyEl) downEmptyEl.style.top = `${finalDownStartY}px`;

    const defs = `
      <defs>
        <marker id="fg-arrow-up" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--warning)"></path>
        </marker>
        <marker id="fg-arrow-down" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--success)"></path>
        </marker>
      </defs>
    `;
    const edgePaths = [];
    const cLeftX = X_CENTER;
    const cRightX = X_CENTER + W_CENTER;
    const cCy = finalCenterY + realCenterH / 2;

    rels.upstream.forEach((r, idx) => {
      const py = finalUpStartY + idx * (H_PEER + GAP_Y);
      const cardEl = conceptNodesLayer.querySelector(`[data-fg-up-idx="${idx}"]`);
      if (cardEl) cardEl.style.top = `${py}px`;
      const pCy = py + H_PEER / 2;
      const sx = X_UP + W_PEER;
      const dx = (cLeftX - sx) * 0.5;
      const sw = (1.8 + ((r.weight - 30) / 70) * 2.0).toFixed(1);
      edgePaths.push(
        `<path class="cm-edge-path is-up" d="M ${sx} ${pCy} C ${sx + dx} ${pCy}, ${cLeftX - dx} ${cCy}, ${cLeftX} ${cCy}" style="stroke-width:${sw}" marker-end="url(#fg-arrow-up)"></path>`
      );
    });

    rels.downstream.forEach((r, idx) => {
      const py = finalDownStartY + idx * (H_PEER + GAP_Y);
      const cardEl = conceptNodesLayer.querySelector(`[data-fg-down-idx="${idx}"]`);
      if (cardEl) cardEl.style.top = `${py}px`;
      const pCy = py + H_PEER / 2;
      const tx = X_DOWN;
      const dx = (tx - cRightX) * 0.5;
      const sw = (1.8 + ((r.weight - 30) / 70) * 2.0).toFixed(1);
      edgePaths.push(
        `<path class="cm-edge-path is-down" d="M ${cRightX} ${cCy} C ${cRightX + dx} ${cCy}, ${tx - dx} ${pCy}, ${tx} ${pCy}" style="stroke-width:${sw}" marker-end="url(#fg-arrow-down)"></path>`
      );
    });

    conceptEdgesSvg.innerHTML = defs + edgePaths.join("");
    renderMinimap();
  }

  // ==================== 行動端流式概念圖 ====================
  function renderMobileConcept() {
    if (!mobileConceptContainer) return;

    if (state.conceptMode === "focus" && state.conceptFocusStockId && STOCK_MAP[state.conceptFocusStockId]) {
      const s = STOCK_MAP[state.conceptFocusStockId];
      const rels = getStockRelations(s.id);
      const cl = CLUSTER_MAP[s.mindClusterId];
      const clStats = cl ? getClusterWeightStats(cl.id) : null;
      const mktCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";

      const renderMobPeers = (list, dirCls, emptyMsg) => {
        if (!list.length) return `<span class="cg-tier-tag">${emptyMsg}</span>`;
        return list
          .map((r) => {
            const p = r.stock;
            const pMktCls = p.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
            return `
              <button type="button" class="mob-peer-btn" data-mob-fg-jump="${esc(p.id)}">
                <div class="node-top-row">
                  <div class="mm-stock-ident">
                    <span class="mm-mkt-badge ${pMktCls}">${p.market}</span>
                    <strong>${esc(p.ticker)} ${esc(p.name)}</strong>
                  </div>
                  <span class="badge ${dirCls} tabular-nums">強度 ${r.weight}</span>
                </div>
                <div class="node-top-row">
                  <span class="fg-rel-verb">${esc(r.label)}</span>
                  <span class="mm-weight-num tabular-nums">權重 ${p.weight}</span>
                </div>
              </button>
            `;
          })
          .join("");
      };

      mobileConceptContainer.innerHTML = `
        <div class="mob-focus-stack">
          <div class="mob-focus-group">
            <div class="cg-tier-tag">上游供給／發單來源 (${rels.upstream.length})</div>
            ${renderMobPeers(rels.upstream, "badge-spill", "無更上游直接發單節點")}
          </div>
          <div class="mob-focus-arrow">↓ 供應傳導至焦點</div>
          <div class="mob-center-card">
            <div class="node-top-row">
              <div class="mm-stock-ident">
                <span class="mm-mkt-badge ${mktCls}">${s.market}</span>
                <span class="ticker-chip">${esc(s.ticker)}</span>
              </div>
              <span class="badge ${STATUS_BADGE_CLASS[s.orderStatus]}">${STATUS_LABEL[s.orderStatus]}</span>
            </div>
            <h3 class="fg-center-title">${esc(s.name)}</h3>
            <div class="mm-stock-weight-row">
              <div class="mm-weight-bar-bg"><div class="mm-weight-bar-fill" style="width:${s.weight}%"></div></div>
              <span class="mm-weight-num tabular-nums">權重 ${s.weight} / 100</span>
            </div>
            ${cl && clStats ? `<div class="cg-tier-tag">${esc(cl.title)}（US ${clStats.usPct}% / TW ${clStats.twPct}%）</div>` : ""}
            <p class="fg-center-verdict">${esc(s.orderVerdict)}</p>
            <button type="button" class="btn btn-primary btn-sm" data-fg-open-drawer="${esc(s.id)}">開啟深度剖析抽屜</button>
          </div>
          <div class="mob-focus-arrow">↓ 延伸出貨與受惠</div>
          <div class="mob-focus-group">
            <div class="cg-tier-tag">下游出貨／受惠去向 (${rels.downstream.length})</div>
            ${renderMobPeers(rels.downstream, "badge-core", "屬於終端交付或變現出口")}
          </div>
        </div>
      `;
      return;
    }

    const clustersToShow = DATA.mindMap.clusters.filter(
      (cl) => matchesTierFilter(cl.tierId) && getClusterStocks(cl.id, state.marketFilter).length > 0
    );
    mobileConceptContainer.innerHTML = clustersToShow
      .map((cl) => {
        const stats = getClusterWeightStats(cl.id);
        const members = getClusterStocks(cl.id, state.marketFilter).filter((s) => matchesStockFilters(s, false));
        const cycleText = state.cycle === "expansion" ? cl.expansionView : cl.monetizationView;

        const chips = members.length
          ? members
              .map((s) => {
                const mCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
                return `
                  <button type="button" class="mob-cg-chip" data-mob-cg-stock="${esc(s.id)}" data-market="${s.market}">
                    <div class="node-top-row">
                      <span class="mm-mkt-badge ${mCls}">${s.market}</span>
                      <span class="mm-weight-num tabular-nums">${s.weight}</span>
                    </div>
                    <span class="cg-chip-name">${esc(s.ticker)} ${esc(s.name)}</span>
                  </button>
                `;
              })
              .join("")
          : '<span class="cg-tier-tag">目前篩選條件無符合成員</span>';

        return `
          <div class="mob-cg-card" data-cg-id="${esc(cl.id)}">
            <div class="node-top-row">
              <div class="cg-head-left">
                <span class="cg-tier-tag">${esc(TIER_MAP[cl.tierId].name)}</span>
                <h3 class="cg-title">${esc(cl.title)}</h3>
              </div>
              <button type="button" class="cg-info-btn" data-cg-info="${esc(cl.id)}" aria-label="${esc(cl.title)}詳情">i</button>
            </div>
            <div class="weight-mini-track" aria-hidden="true">
              <div class="weight-seg-us" style="width:${stats.usPct}%"></div>
              <div class="weight-seg-tw" style="width:${stats.twPct}%"></div>
            </div>
            <div class="cg-weight-row tabular-nums">
              <span>美股 ${stats.usCount} 檔 (${stats.usPct}%)</span>
              <span>台股 ${stats.twCount} 檔 (${stats.twPct}%)</span>
            </div>
            <p class="cg-cycle-note">${esc(cycleText)}</p>
            <div class="mob-cg-chips">${chips}</div>
          </div>
        `;
      })
      .join("");
  }

  // ==================== 吃單矩陣視角 ====================
  function renderMatrixCard(s) {
    const tierInfo = TIER_MAP[s.tier];
    const mktCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
    return `
      <div class="stock-card" role="button" tabindex="0" data-matrix-stock="${esc(s.id)}" data-market="${s.market}">
        <div class="stock-card-top">
          <div class="stock-name-line">
            <span class="mm-mkt-badge ${mktCls}">${s.market}</span>
            <span class="ticker-chip">${esc(s.ticker)}</span>
            <span class="stock-name">${esc(s.name)}</span>
          </div>
          <span class="badge ${STATUS_BADGE_CLASS[s.orderStatus]}">${STATUS_LABEL[s.orderStatus]}</span>
        </div>
        <div class="node-top-row">
          <span class="stock-segment">${esc(s.segment)}</span>
          <span class="badge badge-neutral tabular-nums">權重 ${s.weight}</span>
        </div>
        <p class="stock-verdict">${esc(s.orderVerdict)}</p>
        <div class="stock-card-footer">
          <span class="stock-segment">${esc(tierInfo.name)}</span>
          <button type="button" class="stock-focus-canvas-btn" data-matrix-focus="${esc(s.id)}">畫布聚焦 ↗</button>
        </div>
      </div>
    `;
  }

  function renderMatrixView() {
    const filtered = DATA.stocks
      .filter((s) => matchesStockFilters(s, false))
      .sort((a, b) => b.weight - a.weight);

    if (filtered.length === 0) {
      matrixViewContainer.innerHTML =
        '<div class="empty-state">查無符合條件的個股，請放寬市場／位階／層級篩選或清除搜尋關鍵字。</div>';
      return;
    }

    const cols = [
      { key: "core", title: "核心通吃 · 鎖定大單與定價權", badge: "badge-core" },
      { key: "spillover", title: "外溢分食 · 有單但受二供／波動牽制", badge: "badge-spill" },
      { key: "marginalized", title: "邊緣化警戒 · 規格落後或遭替代", badge: "badge-marginal" }
    ];

    matrixViewContainer.innerHTML = `
      <div class="matrix-grid">
        ${cols
          .map((col) => {
            const items = filtered.filter((s) => s.orderStatus === col.key);
            return `
              <div class="matrix-col">
                <div class="matrix-col-header">
                  <span class="matrix-col-title">${col.title}</span>
                  <span class="badge ${col.badge} tabular-nums">${items.length}</span>
                </div>
                ${items.length ? items.map(renderMatrixCard).join("") : '<div class="empty-state">目前篩選無此位階標的</div>'}
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderPrivateRadar() {
    if (state.marketFilter === "TW" && currentIndustryTheme === "ai") {
      privateRadarSection.hidden = true;
      privateRadarSection.innerHTML = "";
      return;
    }
    const radarTitle =
      (DATA.meta && DATA.meta.radarTitle) ||
      "焦點未上市／維持私募追蹤（影響上游發單與軟體競爭格局）";
    privateRadarSection.hidden = false;
    privateRadarSection.innerHTML = `
      <h3 class="radar-title">${esc(radarTitle)}</h3>
      <div class="radar-grid">
        ${DATA.privateRadar
          .map(
            (item) => `
            <div class="radar-card">
              <div class="node-top-row">
                <strong>${esc(item.name)}</strong>
                <span class="badge badge-neutral">${esc(item.status)}</span>
              </div>
              <span class="stock-segment">${esc(item.role)}</span>
              <p class="stock-verdict">${esc(item.note)}</p>
            </div>
          `
          )
          .join("")}
      </div>
    `;
  }

  // ==================== 統一工作台主渲染 ====================
  function renderWorkspace() {
    renderGlobalKpis();
    renderUnifiedSummary();
    renderPrivateRadar();

    const isCanvas = state.displayMode === "canvas";
    const isFocus = isCanvas && state.conceptMode === "focus" && state.conceptFocusStockId && STOCK_MAP[state.conceptFocusStockId];

    canvasWorkspaceSection.hidden = !isCanvas;
    matrixViewContainer.hidden = isCanvas;
    canvasZoomControls.hidden = !isCanvas;
    conceptBackBtn.hidden = !isFocus;
    conceptOpenDrawerBtn.hidden = !isFocus;
    canvasResetLayoutBtn.hidden = !isCanvas || isFocus;

    if (!isCanvas) {
      const mText = state.marketFilter === "ALL" ? "台美" : state.marketFilter === "US" ? "美股" : "台股";
      crossSelectionStatus.innerHTML = `<span>吃單矩陣模式（${mText}）</span>`;
      renderMatrixView();
      return;
    }

    const visibleClusters = DATA.mindMap.clusters.filter(
      (cl) => getClusterStocks(cl.id, state.marketFilter).length > 0
    );

    if (isFocus) {
      const s = STOCK_MAP[state.conceptFocusStockId];
      const rels = getStockRelations(s.id);
      crossSelectionStatus.innerHTML = `<span>聚焦概念子圖：<span class="mm-mkt-badge ${s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw"}">${s.market}</span> <strong>${esc(s.ticker)} ${esc(s.name)}</strong>（權重 <strong class="tabular-nums">${s.weight}</strong> · 上游 ${rels.upstream.length} / 下游 ${rels.downstream.length}）</span>`;
      renderConceptFocus(s.id);
    } else if (state.conceptSelectedClusterId && CLUSTER_MAP[state.conceptSelectedClusterId]) {
      const cl = CLUSTER_MAP[state.conceptSelectedClusterId];
      const st = getClusterWeightStats(cl.id);
      crossSelectionStatus.innerHTML = `<span>已選族群：<strong>${esc(cl.title)}</strong>（美股 ${st.usPct}% / 台股 ${st.twPct}% · 琥珀線＝上游、綠線＝下游）</span>`;
      renderConceptOverview();
    } else {
      const mTag = state.marketFilter === "ALL" ? "台美混編" : state.marketFilter === "US" ? "僅顯示美股" : "僅顯示台股";
      crossSelectionStatus.innerHTML = `<span>全景概念圖 · ${visibleClusters.length} 族群（${mTag}）</span>`;
      renderConceptOverview();
    }

    renderMobileConcept();
    applyCanvasTransform();
  }

  function enterConceptFocus(stockId) {
    if (!STOCK_MAP[stockId]) return;
    state.displayMode = "canvas";
    document.querySelectorAll("[data-display-mode]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-display-mode") === "canvas");
    });
    state.conceptMode = "focus";
    state.conceptFocusStockId = stockId;
    renderWorkspace();
    if (window.innerWidth >= 960) {
      requestAnimationFrame(() => fitCanvasToViewport(false));
    }
  }

  function exitConceptFocus() {
    state.conceptMode = "overview";
    state.conceptFocusStockId = null;
    closeDrawer();
    renderWorkspace();
    if (window.innerWidth >= 960) {
      requestAnimationFrame(() => fitCanvasToViewport(true));
    }
  }

  // ==================== 詳情抽屜：個股剖析 ＆ 族群景氣剖析 ====================
  function openStockDetailDrawer(stockId) {
    const s = STOCK_MAP[stockId];
    if (!s) return;
    const cl = CLUSTER_MAP[s.mindClusterId];
    const clStats = cl ? getClusterWeightStats(cl.id) : null;
    const rels = getStockRelations(stockId);
    const mktCls = s.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";

    drawerBadges.innerHTML = `
      <span class="mm-mkt-badge ${mktCls}">${s.market}</span>
      <span class="ticker-chip">${esc(s.ticker)}</span>
      <span class="badge ${STATUS_BADGE_CLASS[s.orderStatus]}">${STATUS_LABEL[s.orderStatus]}</span>
      <span class="badge badge-neutral tabular-nums">權重 ${s.weight} / 100</span>
    `;
    drawerTitle.textContent = `${s.name}（${s.market === "US" ? "美股" : "台股"}）`;

    const renderRelList = (list, dirLabel) => {
      if (!list.length) {
        return `<span class="stock-segment">無直接${dirLabel}個股節點</span>`;
      }
      return `
        <div class="drawer-rel-list">
          ${list
            .map((r) => {
              const p = r.stock;
              const pMktCls = p.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
              return `
                <button type="button" class="drawer-rel-btn" data-jump-focus="${esc(p.id)}">
                  <div class="drawer-rel-left">
                    <span class="mm-mkt-badge ${pMktCls}">${p.market}</span>
                    <strong>${esc(p.ticker)} ${esc(p.name)}</strong>
                    <span class="stock-segment">${esc(r.label)}</span>
                  </div>
                  <span class="badge badge-neutral tabular-nums">強度 ${r.weight}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    };

    drawerBody.innerHTML = `
      <div class="drawer-block">
        <div class="drawer-block-label">供應鏈核心權重與混編族群佔比</div>
        <div class="mm-stock-weight-row">
          <div class="mm-weight-bar-bg"><div class="mm-weight-bar-fill" style="width:${s.weight}%"></div></div>
          <span class="mm-weight-num tabular-nums">${s.weight} / 100</span>
        </div>
        ${
          cl && clStats
            ? `<p>所屬族群：<strong>${esc(cl.title)}</strong>（美股 ${clStats.usPct}% / 台股 ${clStats.twPct}%）</p>`
            : ""
        }
        ${
          state.displayMode === "matrix" || state.conceptFocusStockId !== s.id
            ? `<div class="drawer-link-list">
                 <button type="button" class="btn btn-primary btn-sm" data-jump-focus="${esc(s.id)}">在無限畫布中聚焦此股</button>
               </div>`
            : ""
        }
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">上游供應／訂單來源（點擊切換聚焦子圖）</div>
        ${renderRelList(rels.upstream, "上游")}
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">下游出貨／受惠去向（點擊切換聚焦子圖）</div>
        ${renderRelList(rels.downstream, "下游")}
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">吃單與邊緣化定性結論</div>
        <p>${esc(s.orderVerdict)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">訂單傳導與技術壁壘</div>
        <p>${esc(s.orderDetail)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">自由現金流與定價權檢驗</div>
        <p>${esc(s.cashflowProof)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">反方壓力點</div>
        <p>${esc(s.riskNote)}</p>
      </div>
    `;
    showDrawer();
  }

  function openClusterDetailDrawer(clusterId) {
    const cl = CLUSTER_MAP[clusterId];
    if (!cl) return;
    const stats = getClusterWeightStats(clusterId);
    const members = getClusterStocks(clusterId, "ALL");
    const tierInfo = TIER_MAP[cl.tierId];

    drawerBadges.innerHTML = `
      <span class="badge badge-neutral">${esc(tierInfo.name)}</span>
      <span class="badge badge-neutral tabular-nums">台美混編 ${members.length} 檔</span>
    `;
    drawerTitle.textContent = cl.title;
    drawerBody.innerHTML = `
      <div class="drawer-block">
        <div class="drawer-block-label">族群台美權重分配</div>
        <div class="weight-mini-track" aria-hidden="true">
          <div class="weight-seg-us" style="width:${stats.usPct}%"></div>
          <div class="weight-seg-tw" style="width:${stats.twPct}%"></div>
        </div>
        <p class="tabular-nums">美股 ${stats.usCount} 檔（權重 ${stats.usWeight}，佔 ${stats.usPct}%）｜ 台股 ${stats.twCount} 檔（權重 ${stats.twWeight}，佔 ${stats.twPct}%）</p>
        <p>${esc(cl.brief)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">${state.cycle === "expansion" ? "擴張建置期視角（當前）" : "擴張建置期視角"}</div>
        <p>${esc(cl.expansionView)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">${state.cycle === "monetization" ? "應用變現驗證期視角（當前）" : "應用變現驗證期視角"}</div>
        <p>${esc(cl.monetizationView)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">自由現金流與商業模式檢核</div>
        <p>${esc(cl.cashflowCheck)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">反方壓力測試要點</div>
        <p>${esc(cl.counterThesis)}</p>
      </div>
      <div class="drawer-block">
        <div class="drawer-block-label">成員依權重排序（點擊切入三欄聚焦子圖）</div>
        <div class="drawer-rel-list">
          ${members
            .map((m) => {
              const mCls = m.market === "US" ? "mm-mkt-us" : "mm-mkt-tw";
              return `
                <button type="button" class="drawer-rel-btn" data-jump-focus="${esc(m.id)}">
                  <div class="drawer-rel-left">
                    <span class="mm-mkt-badge ${mCls}">${m.market}</span>
                    <strong>${esc(m.ticker)} ${esc(m.name)}</strong>
                    <span class="badge ${STATUS_BADGE_CLASS[m.orderStatus]}">${STATUS_LABEL[m.orderStatus]}</span>
                  </div>
                  <span class="badge badge-neutral tabular-nums">權重 ${m.weight}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
    showDrawer();
  }

  // ==================== 底部深度檢核區 ====================
  function renderAuditContent() {
    if (state.auditTab === "closed-loop") {
      auditContent.innerHTML = `
        <div class="audit-grid">
          ${DATA.auditPanels.closedLoop
            .map(
              (c) => `
              <article class="audit-card">
                <h3>${esc(c.title)}</h3>
                <p>${esc(c.detail)}</p>
              </article>
            `
            )
            .join("")}
        </div>
      `;
    } else if (state.auditTab === "asymmetry") {
      auditContent.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>供應鏈層級</th>
                <th>美股角色定位</th>
                <th>台股角色定位</th>
                <th>跨市場配置推論</th>
              </tr>
            </thead>
            <tbody>
              ${DATA.auditPanels.asymmetryRows
                .map(
                  (r) => `
                  <tr>
                    <td><strong>${esc(r.tier)}</strong></td>
                    <td>${esc(r.usRole)}</td>
                    <td>${esc(r.twRole)}</td>
                    <td>${esc(r.implication)}</td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    } else {
      auditContent.innerHTML = `
        <div class="audit-grid">
          ${DATA.auditPanels.counterRisks
            .map(
              (c) => `
              <article class="audit-card">
                <h3>${esc(c.title)}</h3>
                <p>${esc(c.detail)}</p>
              </article>
            `
            )
            .join("")}
        </div>
      `;
    }
  }

  // ==================== 抽屜與浮層控制 ====================
  function showDrawer() {
    drawerBackdrop.hidden = false;
    detailDrawer.hidden = false;
  }

  function closeDrawer() {
    drawerBackdrop.hidden = true;
    detailDrawer.hidden = true;
  }

  function toggleInfoPopover(forceState) {
    const next = typeof forceState === "boolean" ? forceState : infoPopover.hidden;
    infoPopover.hidden = !next;
    infoToggleBtn.setAttribute("aria-expanded", String(next));
  }

  function toggleWeightPopover(forceState) {
    if (!weightInfoPopover || !weightInfoBtn) return;
    const next = typeof forceState === "boolean" ? forceState : weightInfoPopover.hidden;
    weightInfoPopover.hidden = !next;
    weightInfoBtn.setAttribute("aria-expanded", String(next));
  }

  // ==================== 粒子消散（Disintegrate）與重新浮現引擎 ====================
  let marketTransitionSeq = 0;
  let marketSwitchTimer = null;
  let particleCleanupTimer = null;
  let reappearCleanupTimer = null;

  function clearDisintegrateEffects() {
    if (marketSwitchTimer) {
      clearTimeout(marketSwitchTimer);
      marketSwitchTimer = null;
    }
    if (particleCleanupTimer) {
      clearTimeout(particleCleanupTimer);
      particleCleanupTimer = null;
    }
    if (reappearCleanupTimer) {
      clearTimeout(reappearCleanupTimer);
      reappearCleanupTimer = null;
    }
    if (conceptParticleLayer) conceptParticleLayer.innerHTML = "";
    if (globalParticleOverlay) globalParticleOverlay.innerHTML = "";

    document.querySelectorAll(".disint-char").forEach((ch) => {
      const parent = ch.parentElement;
      if (parent && parent.querySelector(".disint-char")) {
        parent.textContent = (parent.textContent || "").replace(/\u00a0/g, " ");
      }
    });
    document.querySelectorAll(".is-disintegrating").forEach((el) => {
      el.classList.remove("is-disintegrating");
    });
  }

  function wrapDisintChars(targetEl) {
    if (!targetEl) return;
    const text = targetEl.textContent || "";
    if (!text) return;
    const chars = Array.from(text);
    const maxAnimated = 12;
    targetEl.innerHTML = chars
      .map((ch, idx) => {
        const delayIdx = Math.min(idx, maxAnimated);
        const safeCh = ch === " " ? "&nbsp;" : esc(ch);
        return `<span class="disint-char" style="--char-i:${delayIdx}">${safeCh}</span>`;
      })
      .join("");
  }

  function spawnParticlesForRect(layer, rect, market, count) {
    if (!layer || !rect || rect.w <= 0 || rect.h <= 0) return;
    const tones =
      market === "US"
        ? ["p-tone-fg", "p-tone-muted", "p-tone-border", "p-tone-primary"]
        : ["p-tone-success", "p-tone-fg", "p-tone-muted", "p-tone-border"];

    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const rx = Math.random();
      const ry = Math.random();
      const px = rect.x - 4 + rx * (rect.w + 8);
      const py = rect.y - 4 + ry * (rect.h + 8);
      const size = (3 + Math.random() * 3.5).toFixed(1);
      const dx = (14 + Math.random() * 44).toFixed(1);
      const dy = (-12 - Math.random() * 42).toFixed(1);
      const rot = Math.round((Math.random() - 0.35) * 65);
      const delay = Math.round(rx * 220 + Math.random() * 60);
      const dur = Math.round(460 + Math.random() * 220);
      const toneCls = tones[i % tones.length];

      const p = document.createElement("span");
      p.className = `disint-particle ${toneCls}`;
      p.style.left = `${px.toFixed(1)}px`;
      p.style.top = `${py.toFixed(1)}px`;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.setProperty("--dx", `${dx}px`);
      p.style.setProperty("--dy", `${dy}px`);
      p.style.setProperty("--rot", `${rot}deg`);
      p.style.setProperty("--delay", `${delay}ms`);
      p.style.setProperty("--dur", `${dur}ms`);
      frag.appendChild(p);
    }
    layer.appendChild(frag);
  }

  function applyReappearAnimation(enteringMarket) {
    const selector =
      state.displayMode === "matrix"
        ? `#matrixViewContainer .stock-card${enteringMarket ? `[data-market="${enteringMarket}"]` : ""}`
        : window.innerWidth >= 960
        ? `#conceptNodesLayer .cg-chip${enteringMarket ? `[data-market="${enteringMarket}"]` : ""}`
        : `#mobileConceptContainer .mob-cg-chip${enteringMarket ? `[data-market="${enteringMarket}"]` : ""}`;

    const targets = Array.from(document.querySelectorAll(selector));
    targets.forEach((el, idx) => {
      el.style.setProperty("--enter-i", String(Math.min(idx, 18)));
      el.classList.add("is-reappearing");
    });

    reappearCleanupTimer = setTimeout(() => {
      targets.forEach((el) => {
        el.classList.remove("is-reappearing");
        el.style.removeProperty("--enter-i");
      });
    }, 680);
  }

  function switchMarketWithDisintegrate(nextMarket) {
    const prevMarket = state.marketFilter;
    if (nextMarket === prevMarket) return;

    marketTransitionSeq += 1;
    const seq = marketTransitionSeq;
    clearDisintegrateEffects();

    document.querySelectorAll("[data-market-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-market-filter") === nextMarket);
    });

    let exitingMarket = null;
    if (prevMarket === "ALL" && (nextMarket === "US" || nextMarket === "TW")) {
      exitingMarket = nextMarket === "US" ? "TW" : "US";
    } else if ((prevMarket === "US" || prevMarket === "TW") && nextMarket !== "ALL") {
      exitingMarket = prevMarket;
    }

    if (!exitingMarket) {
      // 由單一市場擴展回 ALL：直接呈現並對新浮現之另一市場套用重新浮現效果
      const enteringMarket = prevMarket === "US" ? "TW" : "US";
      state.marketFilter = nextMarket;
      if (
        state.conceptSelectedClusterId &&
        getClusterStocks(state.conceptSelectedClusterId, nextMarket).length === 0
      ) {
        state.conceptSelectedClusterId = null;
      }
      if (state.conceptMode === "focus") {
        state.conceptMode = "overview";
        state.conceptFocusStockId = null;
      }
      renderWorkspace();
      if (state.displayMode === "canvas" && window.innerWidth >= 960) {
        requestAnimationFrame(() => fitCanvasToViewport(true));
      }
      applyReappearAnimation(enteringMarket);
      return;
    }

    // 階段 1：鎖定即將離場的股市卡片與空族群，觸發逐字消散與方塊粒子
    const isDesktopCanvas = state.displayMode === "canvas" && window.innerWidth >= 960;
    const isDesktopOverview = isDesktopCanvas && state.conceptMode === "overview";
    const particleTargets = [];

    if (isDesktopOverview) {
      const exitingChips = Array.from(
        conceptNodesLayer.querySelectorAll(`.cg-chip[data-market="${exitingMarket}"]`)
      );
      exitingChips.forEach((chip) => {
        const frame = chip.closest(".cg-frame");
        if (!frame) return;
        wrapDisintChars(chip.querySelector(".cg-chip-name"));
        chip.classList.add("is-disintegrating");
        particleTargets.push({
          rect: {
            x: frame.offsetLeft + chip.offsetLeft,
            y: frame.offsetTop + chip.offsetTop,
            w: chip.offsetWidth,
            h: chip.offsetHeight
          },
          market: exitingMarket
        });
      });

      // 即將清空的族群框整框消散
      DATA.mindMap.clusters.forEach((cl) => {
        if (getClusterStocks(cl.id, nextMarket).length === 0) {
          const frame = conceptNodesLayer.querySelector(`.cg-frame[data-cg-id="${cl.id}"]`);
          if (frame) {
            wrapDisintChars(frame.querySelector(".cg-title"));
            frame.classList.add("is-disintegrating");
          }
        }
      });

      const budget = Math.min(200, Math.max(40, particleTargets.length * 5));
      const perChip = Math.max(2, Math.floor(budget / Math.max(1, particleTargets.length)));
      particleTargets.forEach((item) => {
        spawnParticlesForRect(conceptParticleLayer, item.rect, item.market, perChip);
      });
    } else if (isDesktopCanvas && state.conceptMode === "focus") {
      const focusCards = Array.from(
        conceptNodesLayer.querySelectorAll(".fg-center-card, .fg-peer-card")
      ).filter((el) => {
        const badge = el.querySelector(".mm-mkt-badge");
        return badge && badge.textContent.trim() === exitingMarket;
      });
      focusCards.forEach((el) => {
        wrapDisintChars(el.querySelector(".fg-center-title, .mm-stock-label"));
        el.classList.add("is-disintegrating");
        spawnParticlesForRect(
          conceptParticleLayer,
          { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
          exitingMarket,
          14
        );
      });
    } else {
      const selector =
        state.displayMode === "matrix"
          ? `#matrixViewContainer .stock-card[data-market="${exitingMarket}"]`
          : `#mobileConceptContainer .mob-cg-chip[data-market="${exitingMarket}"]`;
      const els = Array.from(document.querySelectorAll(selector));
      const perEl = Math.max(2, Math.floor(150 / Math.max(1, els.length)));
      els.forEach((el) => {
        wrapDisintChars(el.querySelector(".stock-name, .cg-chip-name"));
        el.classList.add("is-disintegrating");
        const r = el.getBoundingClientRect();
        if (r.bottom >= 0 && r.top <= window.innerHeight) {
          spawnParticlesForRect(
            globalParticleOverlay,
            { x: r.left, y: r.top, w: r.width, h: r.height },
            exitingMarket,
            perEl
          );
        }
      });

      if (state.displayMode === "canvas") {
        DATA.mindMap.clusters.forEach((cl) => {
          if (getClusterStocks(cl.id, nextMarket).length === 0) {
            const mobCard = mobileConceptContainer.querySelector(`.mob-cg-card[data-cg-id="${cl.id}"]`);
            if (mobCard) {
              wrapDisintChars(mobCard.querySelector(".cg-title"));
              mobCard.classList.add("is-disintegrating");
            }
          }
        });
      }
    }

    // 階段 2：消散完成後正式隱藏離場市場並重新浮現
    marketSwitchTimer = setTimeout(() => {
      if (seq !== marketTransitionSeq) return;
      state.marketFilter = nextMarket;
      if (
        state.conceptSelectedClusterId &&
        getClusterStocks(state.conceptSelectedClusterId, nextMarket).length === 0
      ) {
        state.conceptSelectedClusterId = null;
      }
      if (state.conceptMode === "focus") {
        state.conceptMode = "overview";
        state.conceptFocusStockId = null;
      }
      renderWorkspace();
      if (state.displayMode === "canvas" && window.innerWidth >= 960) {
        requestAnimationFrame(() => fitCanvasToViewport(true));
      }
      applyReappearAnimation(nextMarket === "ALL" ? null : nextMarket);

      particleCleanupTimer = setTimeout(() => {
        if (seq !== marketTransitionSeq) return;
        if (conceptParticleLayer) conceptParticleLayer.innerHTML = "";
        if (globalParticleOverlay) globalParticleOverlay.innerHTML = "";
      }, 450);
    }, 520);
  }

  // ==================== 事件綁定 ====================
  infoToggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleWeightPopover(false);
    toggleInfoPopover();
  });

  infoCloseBtn.addEventListener("click", () => toggleInfoPopover(false));

  weightInfoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleInfoPopover(false);
    toggleWeightPopover();
  });

  weightInfoCloseBtn.addEventListener("click", () => toggleWeightPopover(false));

  document.addEventListener("click", (e) => {
    if (!infoPopover.hidden && !infoPopover.contains(e.target) && e.target !== infoToggleBtn) {
      toggleInfoPopover(false);
    }
    if (!weightInfoPopover.hidden && !weightInfoPopover.contains(e.target) && e.target !== weightInfoBtn) {
      toggleWeightPopover(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      toggleInfoPopover(false);
      toggleWeightPopover(false);
      closeDrawer();
    }
  });

  utilityToggleBtn.addEventListener("click", () => {
    state.utilityCollapsed = !state.utilityCollapsed;
    utilityBar.hidden = state.utilityCollapsed;
    utilityToggleBtn.setAttribute("aria-expanded", String(!state.utilityCollapsed));
    utilityToggleLabel.textContent = state.utilityCollapsed ? "展開控制列" : "收起控制列";
  });

  document.querySelectorAll("[data-cycle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.cycle = btn.getAttribute("data-cycle");
      document.querySelectorAll("[data-cycle]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderWorkspace();
    });
  });

  document.querySelectorAll("[data-industry-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchIndustryTheme(btn.getAttribute("data-industry-theme"));
    });
  });

  document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTheme(btn.getAttribute("data-theme-choice"));
    });
  });

  // 股市拆解切換（全部台美 / 僅看美股 / 僅看台股，含粒子消散離場動畫）
  document.querySelectorAll("[data-market-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMarket = btn.getAttribute("data-market-filter");
      switchMarketWithDisintegrate(nextMarket);
    });
  });

  // 呈現模式切換（無限畫布 / 吃單矩陣）
  document.querySelectorAll("[data-display-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearDisintegrateEffects();
      state.displayMode = btn.getAttribute("data-display-mode");
      document.querySelectorAll("[data-display-mode]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderWorkspace();
      if (state.displayMode === "canvas" && window.innerWidth >= 960) {
        requestAnimationFrame(() => fitCanvasToViewport(state.conceptMode === "overview"));
      }
    });
  });

  // 吃單 vs 邊緣化位階篩選
  document.querySelectorAll("[data-status-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.statusFilter = btn.getAttribute("data-status-filter");
      document.querySelectorAll("[data-status-filter]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      if (state.conceptMode === "focus") {
        state.conceptMode = "overview";
        state.conceptFocusStockId = null;
      }
      renderWorkspace();
    });
  });

  // 四層下拉選單
  tierSelectFilter.addEventListener("change", () => {
    state.tierFilter = tierSelectFilter.value;
    if (state.conceptMode === "focus") {
      state.conceptMode = "overview";
      state.conceptFocusStockId = null;
    }
    renderWorkspace();
  });

  // 搜尋框即時高亮與 Enter 聚焦
  stockSearchInput.addEventListener("input", () => {
    state.searchQuery = stockSearchInput.value;
    renderWorkspace();
  });

  stockSearchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const hits = DATA.stocks.filter((s) => matchesStockFilters(s, false));
      if (hits.length === 1) {
        enterConceptFocus(hits[0].id);
      }
    }
  });

  conceptBackBtn.addEventListener("click", exitConceptFocus);

  conceptOpenDrawerBtn.addEventListener("click", () => {
    if (state.conceptFocusStockId) {
      openStockDetailDrawer(state.conceptFocusStockId);
    }
  });

  canvasResetLayoutBtn.addEventListener("click", () => {
    clearDisintegrateEffects();
    state.hasCustomLayout = false;
    state.clusterPositions = cloneDefaultPositions();
    state.conceptSelectedClusterId = null;
    state.conceptMode = "overview";
    state.conceptFocusStockId = null;
    state.marketFilter = "ALL";
    state.statusFilter = "all";
    state.tierFilter = "all";
    state.searchQuery = "";
    stockSearchInput.value = "";
    tierSelectFilter.value = "all";

    document.querySelectorAll("[data-market-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-market-filter") === "ALL");
    });
    document.querySelectorAll("[data-status-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-status-filter") === "all");
    });
    closeDrawer();
    renderWorkspace();
    if (window.innerWidth >= 960) {
      requestAnimationFrame(() => fitCanvasToViewport(true));
    }
  });

  function zoomAtCenter(nextZoom) {
    if (!conceptViewport) return;
    const clamped = Math.max(0.34, Math.min(1.55, nextZoom));
    const vpRect = conceptViewport.getBoundingClientRect();
    const cx = vpRect.width / 2;
    const cy = vpRect.height / 2;
    const worldX = (cx - state.canvasPanX) / state.canvasZoom;
    const worldY = (cy - state.canvasPanY) / state.canvasZoom;
    state.canvasZoom = clamped;
    state.canvasPanX = cx - worldX * clamped;
    state.canvasPanY = cy - worldY * clamped;
    applyCanvasTransform();
  }

  document.getElementById("canvasZoomInBtn").addEventListener("click", () => {
    zoomAtCenter(state.canvasZoom + 0.14);
  });

  document.getElementById("canvasZoomOutBtn").addEventListener("click", () => {
    zoomAtCenter(state.canvasZoom - 0.14);
  });

  canvasZoomReadoutBtn.addEventListener("click", () => {
    if (state.conceptMode === "focus") {
      fitCanvasToViewport(false);
    } else {
      zoomAtCenter(state.canvasZoom < 0.68 ? 0.85 : 0.56);
    }
  });

  document.getElementById("canvasFitBtn").addEventListener("click", () => {
    fitCanvasToViewport(false);
  });

  // 無限畫布平移、滾輪縮放、群組框自由拖曳與點擊互動
  let panActive = false;
  let didDragAction = false;
  let panStartX = 0;
  let panStartY = 0;
  let panInitX = 0;
  let panInitY = 0;

  let draggingClusterId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragInitPos = null;

  if (conceptViewport) {
    conceptViewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const vpRect = conceptViewport.getBoundingClientRect();
      const mx = e.clientX - vpRect.left;
      const my = e.clientY - vpRect.top;
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      const nextZoom = Math.max(0.34, Math.min(1.55, state.canvasZoom * factor));
      const worldX = (mx - state.canvasPanX) / state.canvasZoom;
      const worldY = (my - state.canvasPanY) / state.canvasZoom;
      state.canvasZoom = nextZoom;
      state.canvasPanX = mx - worldX * nextZoom;
      state.canvasPanY = my - worldY * nextZoom;
      applyCanvasTransform();
    }, { passive: false });

    conceptViewport.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#conceptMinimap") || e.target.closest("[data-cg-info]")) {
        return;
      }

      const dragHandle = e.target.closest("[data-cg-drag]");
      if (dragHandle && state.conceptMode === "overview") {
        draggingClusterId = dragHandle.getAttribute("data-cg-drag");
        didDragAction = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        const p = state.clusterPositions[draggingClusterId];
        dragInitPos = { x: p.x, y: p.y };
        return;
      }

      if (e.target.closest("button")) return;
      panActive = true;
      didDragAction = false;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panInitX = state.canvasPanX;
      panInitY = state.canvasPanY;
      conceptViewport.classList.add("is-panning");
    });

    window.addEventListener("pointermove", (e) => {
      if (draggingClusterId) {
        const dx = (e.clientX - dragStartX) / state.canvasZoom;
        const dy = (e.clientY - dragStartY) / state.canvasZoom;
        if (Math.abs(e.clientX - dragStartX) > 4 || Math.abs(e.clientY - dragStartY) > 4) {
          didDragAction = true;
          state.hasCustomLayout = true;
        }
        const nx = Math.max(20, dragInitPos.x + dx);
        const ny = Math.max(68, dragInitPos.y + dy);
        state.clusterPositions[draggingClusterId] = { x: nx, y: ny };
        const frameEl = conceptNodesLayer.querySelector(`[data-cg-id="${draggingClusterId}"]`);
        if (frameEl) {
          frameEl.style.left = `${nx}px`;
          frameEl.style.top = `${ny}px`;
        }
        drawOverviewClusterEdges();
        return;
      }

      if (!panActive) return;
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) didDragAction = true;
      state.canvasPanX = panInitX + dx;
      state.canvasPanY = panInitY + dy;
      applyCanvasTransform();
    });

    window.addEventListener("pointerup", () => {
      if (draggingClusterId) {
        draggingClusterId = null;
      }
      if (panActive) {
        panActive = false;
        conceptViewport.classList.remove("is-panning");
      }
    });

    conceptViewport.addEventListener("click", (e) => {
      if (didDragAction) {
        didDragAction = false;
        return;
      }

      const infoBtn = e.target.closest("[data-cg-info]");
      if (infoBtn) {
        openClusterDetailDrawer(infoBtn.getAttribute("data-cg-info"));
        return;
      }

      const openDrawerBtn = e.target.closest("[data-fg-open-drawer]");
      if (openDrawerBtn) {
        openStockDetailDrawer(openDrawerBtn.getAttribute("data-fg-open-drawer"));
        return;
      }

      const jumpPeer = e.target.closest("[data-fg-jump]");
      if (jumpPeer) {
        enterConceptFocus(jumpPeer.getAttribute("data-fg-jump"));
        return;
      }

      const stockChip = e.target.closest("[data-cg-stock]");
      if (stockChip) {
        enterConceptFocus(stockChip.getAttribute("data-cg-stock"));
        return;
      }

      const dragHandle = e.target.closest("[data-cg-drag]");
      if (dragHandle && state.conceptMode === "overview") {
        const cid = dragHandle.getAttribute("data-cg-drag");
        state.conceptSelectedClusterId = state.conceptSelectedClusterId === cid ? null : cid;
        renderWorkspace();
      }
    });
  }

  if (conceptMinimap) {
    conceptMinimap.addEventListener("click", (e) => {
      if (state.conceptMode !== "overview" || !conceptViewport) return;
      const mmRect = conceptMinimap.getBoundingClientRect();
      const vpRect = conceptViewport.getBoundingClientRect();
      const relX = (e.clientX - mmRect.left) / mmRect.width;
      const relY = (e.clientY - mmRect.top) / mmRect.height;
      const targetWorldX = relX * state.canvasContentW;
      const targetWorldY = relY * state.canvasContentH;
      state.canvasPanX = vpRect.width / 2 - targetWorldX * state.canvasZoom;
      state.canvasPanY = vpRect.height / 2 - targetWorldY * state.canvasZoom;
      applyCanvasTransform();
    });
  }

  // 行動端概念圖點擊
  if (mobileConceptContainer) {
    mobileConceptContainer.addEventListener("click", (e) => {
      const infoBtn = e.target.closest("[data-cg-info]");
      if (infoBtn) {
        openClusterDetailDrawer(infoBtn.getAttribute("data-cg-info"));
        return;
      }
      const stockChip = e.target.closest("[data-mob-cg-stock]");
      if (stockChip) {
        enterConceptFocus(stockChip.getAttribute("data-mob-cg-stock"));
        return;
      }
      const mobJump = e.target.closest("[data-mob-fg-jump]");
      if (mobJump) {
        enterConceptFocus(mobJump.getAttribute("data-mob-fg-jump"));
        return;
      }
      const openDrawerBtn = e.target.closest("[data-fg-open-drawer]");
      if (openDrawerBtn) {
        openStockDetailDrawer(openDrawerBtn.getAttribute("data-fg-open-drawer"));
      }
    });
  }

  // 吃單矩陣點擊與鍵盤事件
  matrixViewContainer.addEventListener("click", (e) => {
    const focusBtn = e.target.closest("[data-matrix-focus]");
    if (focusBtn) {
      enterConceptFocus(focusBtn.getAttribute("data-matrix-focus"));
      return;
    }
    const card = e.target.closest("[data-matrix-stock]");
    if (card) {
      openStockDetailDrawer(card.getAttribute("data-matrix-stock"));
    }
  });

  matrixViewContainer.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const card = e.target.closest("[data-matrix-stock]");
      if (card && !e.target.closest("button")) {
        e.preventDefault();
        openStockDetailDrawer(card.getAttribute("data-matrix-stock"));
      }
    }
  });

  // 抽屜內部跳轉按鈕
  drawerBody.addEventListener("click", (e) => {
    const jumpFocusBtn = e.target.closest("[data-jump-focus]");
    if (jumpFocusBtn) {
      const nextId = jumpFocusBtn.getAttribute("data-jump-focus");
      enterConceptFocus(nextId);
      openStockDetailDrawer(nextId);
    }
  });

  drawerCloseBtn.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);

  // 底部深度檢核分頁
  document.querySelectorAll(".audit-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.auditTab = btn.getAttribute("data-audit-tab");
      document.querySelectorAll(".audit-tab-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderAuditContent();
    });
  });

  window.addEventListener("resize", () => {
    if (state.displayMode === "canvas" && window.innerWidth >= 960) {
      requestAnimationFrame(() => fitCanvasToViewport(state.conceptMode === "overview"));
    }
  });

  // 初始渲染
  initTheme();
  applyThemeMeta();
  renderGlobalKpis();
  renderWorkspace();
  renderAuditContent();
  if (window.innerWidth >= 960) {
    requestAnimationFrame(() => {
      drawOverviewClusterEdges();
      fitCanvasToViewport(true);
      state.canvasHasAutoFit = true;
    });
  }
})();
