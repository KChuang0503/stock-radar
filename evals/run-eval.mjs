import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const DB_PATH = path.join(ROOT_DIR, "stock-radar", "src", "data", "normalized-db.json");
const DATASET_PATH = path.join(__dirname, "benchmark-dataset.json");
const BASELINE_PATH = path.join(__dirname, "baseline.json");
const OUT_DIR = path.join(ROOT_DIR, "stock-radar", "out");
const PROMPTS_DIR = path.join(ROOT_DIR, "prompts");

function parseArgs(argv) {
  let checkBuild = false;
  let updateBaseline = false;
  let outputPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check-build") {
      checkBuild = true;
    } else if (arg === "--update-baseline") {
      updateBaseline = true;
    } else if (arg === "--output") {
      outputPath = argv[i + 1] ?? null;
      i += 1;
    }
  }
  return { checkBuild, updateBaseline, outputPath };
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function listYamlFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ya?ml)$/i.test(entry.name))
    .map((entry) => path.join(dirPath, entry.name));
}

function estimateTokensFromPrompts(yamlFiles) {
  let totalChars = 0;
  for (const file of yamlFiles) {
    totalChars += fs.readFileSync(file, "utf8").length;
  }
  return {
    promptFiles: yamlFiles.length,
    totalChars,
    estimatedTokens: Math.ceil(totalChars / 3.5),
  };
}

function walkFiles(dirPath) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function runCase(testCase, ctx) {
  const t0 = performance.now();
  let passed = false;
  let detail = "";

  try {
    switch (testCase.type) {
      case "stock_count_exact": {
        const count = ctx.db.stocks.length;
        const metaCount = ctx.db.meta?.stats?.uniqueStocks;
        passed = count === testCase.expectedCount && metaCount === testCase.expectedCount;
        detail = `stocks=${count}, meta.uniqueStocks=${metaCount}, expected=${testCase.expectedCount}`;
        break;
      }

      case "unique_stock_keys_and_slugs": {
        const keys = new Set();
        const slugs = new Set();
        for (const s of ctx.db.stocks) {
          keys.add(s.key);
          slugs.add(s.slug);
        }
        passed = keys.size === ctx.db.stocks.length && slugs.size === ctx.db.stocks.length;
        detail = `uniqueKeys=${keys.size}/${ctx.db.stocks.length}, uniqueSlugs=${slugs.size}/${ctx.db.stocks.length}`;
        break;
      }

      case "ticker_format_valid": {
        const invalid = [];
        for (const s of ctx.db.stocks) {
          if (s.market === "TW" && !/^\d{4}$/.test(s.ticker)) {
            invalid.push(`${s.key}(${s.ticker})`);
          } else if (s.market === "US" && !/^[A-Z0-9.-]{1,10}$/.test(s.ticker)) {
            invalid.push(`${s.key}(${s.ticker})`);
          }
        }
        passed = invalid.length === 0;
        detail = passed ? `全部 ${ctx.db.stocks.length} 檔代碼格式有效` : `異常代碼: ${invalid.join(", ")}`;
        break;
      }

      case "foreign_key_integrity": {
        const stockKeys = new Set(ctx.db.stocks.map((s) => s.key));
        const themeIds = new Set(ctx.db.themes.map((t) => t.id));
        const clusterIds = new Set(ctx.db.clusters.map((c) => c.id));
        const errors = [];

        for (const m of ctx.db.memberships) {
          if (!stockKeys.has(m.stockKey)) errors.push(`membership ${m.id} missing stock ${m.stockKey}`);
          if (!themeIds.has(m.themeId)) errors.push(`membership ${m.id} missing theme ${m.themeId}`);
          if (!clusterIds.has(m.clusterId)) errors.push(`membership ${m.id} missing cluster ${m.clusterId}`);
        }
        for (const r of ctx.db.relations) {
          if (!stockKeys.has(r.fromKey)) errors.push(`relation ${r.id} missing from ${r.fromKey}`);
          if (!stockKeys.has(r.toKey)) errors.push(`relation ${r.id} missing to ${r.toKey}`);
          if (!themeIds.has(r.themeId)) errors.push(`relation ${r.id} missing theme ${r.themeId}`);
        }
        for (const c of ctx.db.clusters) {
          if (!themeIds.has(c.themeId)) errors.push(`cluster ${c.id} missing theme ${c.themeId}`);
          for (const sk of c.stockKeys) {
            if (!stockKeys.has(sk)) errors.push(`cluster ${c.id} missing stock ${sk}`);
          }
        }
        passed = errors.length === 0;
        detail = passed
          ? `memberships=${ctx.db.memberships.length}, relations=${ctx.db.relations.length}, clusters=${ctx.db.clusters.length} 全部關聯有效`
          : errors.slice(0, 5).join("; ");
        break;
      }

      case "required_research_fields": {
        const missing = [];
        for (const s of ctx.db.stocks) {
          if (!s.orderVerdict?.trim() || !s.cashflowProof?.trim() || !s.riskNote?.trim()) {
            missing.push(s.key);
          }
        }
        passed = missing.length === 0;
        detail = passed ? "全部標的皆具備定性、FCF 與風險欄位" : `缺欄標的: ${missing.slice(0, 5).join(", ")}`;
        break;
      }

      case "stock_fact": {
        const st = ctx.stocksByKey.get(testCase.stockKey);
        const forbidden = testCase.forbiddenKey ? ctx.stocksByKey.get(testCase.forbiddenKey) : null;
        const okTicker = Boolean(st && st.ticker === testCase.expectedTicker);
        const okName = Boolean(st && st.name.includes(testCase.nameIncludes));
        const okForbidden = !forbidden || !forbidden.name.includes(testCase.nameIncludes);
        const okDual =
          testCase.expectDualTheme === undefined || (st && st.isDualTheme === testCase.expectDualTheme);
        const okThemes =
          !testCase.expectedThemes ||
          (st && testCase.expectedThemes.every((t) => st.themeIds.includes(t)));
        passed = okTicker && okName && okForbidden && okDual && okThemes;
        detail = st
          ? `${st.key} (${st.name}), themes=[${st.themeIds.join(",")}], dual=${st.isDualTheme}`
          : `找不到 ${testCase.stockKey}`;
        break;
      }

      case "relation_exists": {
        const rel = ctx.db.relations.find(
          (r) =>
            r.fromKey === testCase.fromKey &&
            r.toKey === testCase.toKey &&
            (testCase.expectCrossMarket === undefined || r.isCrossMarket === testCase.expectCrossMarket)
        );
        passed = Boolean(rel);
        detail = rel ? `${rel.fromKey} → ${rel.toKey} (${rel.label}, weight=${rel.weight})` : "未找到指定關聯";
        break;
      }

      case "membership_status": {
        const mem = ctx.db.memberships.find(
          (m) => m.stockKey === testCase.stockKey && m.themeId === testCase.themeId
        );
        passed = Boolean(mem && mem.orderStatus === testCase.expectedStatus);
        detail = mem ? `${mem.stockKey}@${mem.themeId}: ${mem.orderStatus} (weight=${mem.weight})` : "找不到對應成員";
        break;
      }

      case "themes_structure": {
        const ids = ctx.db.themes.map((t) => t.id);
        const hasAllIds = testCase.expectedThemeIds.every((id) => ids.includes(id));
        const tiersOk = ctx.db.themes.every((t) => t.tiers.length === testCase.expectedTierCount);
        passed = ids.length === testCase.expectedThemeIds.length && hasAllIds && tiersOk;
        detail = `themes=[${ids.join(",")}], tiersPerTheme=${ctx.db.themes.map((t) => t.tiers.length).join("/")}`;
        break;
      }

      case "prompts_valid": {
        if (ctx.yamlFiles.length < testCase.minPromptFiles) {
          passed = false;
          detail = `僅找到 ${ctx.yamlFiles.length} 份 YAML`;
          break;
        }
        const missingKeys = [];
        for (const file of ctx.yamlFiles) {
          const text = fs.readFileSync(file, "utf8");
          for (const key of testCase.requiredKeys) {
            if (!text.includes(key)) {
              missingKeys.push(`${path.basename(file)} 缺少 ${key}`);
            }
          }
        }
        passed = missingKeys.length === 0;
        detail = passed
          ? `${ctx.yamlFiles.length} 份 Prompt YAML 結構完整（約 ${ctx.promptUsage.estimatedTokens} tokens）`
          : missingKeys.join("; ");
        break;
      }

      case "no_secret_patterns": {
        const targets = [...ctx.yamlFiles];
        const envExample = path.join(ROOT_DIR, ".env.example");
        if (fs.existsSync(envExample)) targets.push(envExample);

        const secretRegex = /(sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z\-_]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/;
        const hits = [];
        for (const f of targets) {
          const text = fs.readFileSync(f, "utf8");
          if (secretRegex.test(text)) {
            hits.push(path.basename(f));
          }
        }
        passed = hits.length === 0;
        detail = passed ? `已掃描 ${targets.length} 份設定與 Prompt 檔，無疑似金鑰` : `發現疑似金鑰: ${hits.join(", ")}`;
        break;
      }

      case "gitignore_rules": {
        const gitignorePath = path.join(ROOT_DIR, ".gitignore");
        if (!fs.existsSync(gitignorePath)) {
          passed = false;
          detail = "找不到根目錄 .gitignore";
          break;
        }
        const content = fs.readFileSync(gitignorePath, "utf8");
        const missing = testCase.requiredPatterns.filter((p) => !content.includes(p));
        passed = missing.length === 0;
        detail = passed ? ".gitignore 涵蓋敏感憑證、向量庫與權重規則" : `缺少規則: ${missing.join(", ")}`;
        break;
      }

      case "static_files_exist": {
        const missing = testCase.requiredPaths.filter(
          (rel) => !fs.existsSync(path.join(OUT_DIR, rel))
        );
        passed = missing.length === 0;
        detail = passed ? `核心靜態檔案 ${testCase.requiredPaths.length} 項全數就緒` : `缺少檔案: ${missing.join(", ")}`;
        break;
      }

      case "all_stock_static_pages": {
        const missing = [];
        for (const s of ctx.db.stocks) {
          const pagePath = path.join(OUT_DIR, "stocks", s.slug, "index.html");
          if (!fs.existsSync(pagePath)) {
            missing.push(s.slug);
          }
        }
        passed = missing.length === 0;
        detail = passed
          ? `116/116 檔個股明細靜態頁已產出`
          : `缺少 ${missing.length} 檔（例：${missing.slice(0, 5).join(", ")}）`;
        break;
      }

      case "no_legacy_api_calls_in_out": {
        const files = walkFiles(OUT_DIR).filter((f) => /\.(html|js)$/i.test(f));
        const polluted = [];
        for (const f of files) {
          const content = fs.readFileSync(f, "utf8");
          if (content.includes("/api/search") || content.includes("/api/stocks")) {
            polluted.push(path.relative(OUT_DIR, f));
          }
        }
        passed = files.length > 0 && polluted.length === 0;
        detail = passed
          ? `已檢查 ${files.length} 份輸出檔，零殘留 /api/ 呼叫`
          : `殘留 /api/ 呼叫: ${polluted.slice(0, 5).join(", ")}`;
        break;
      }

      default:
        passed = false;
        detail = `未知測試類型: ${testCase.type}`;
    }
  } catch (err) {
    passed = false;
    detail = err instanceof Error ? err.message : String(err);
  }

  return {
    id: testCase.id,
    category: testCase.category,
    title: testCase.title,
    passed,
    latencyMs: Number((performance.now() - t0).toFixed(2)),
    detail,
  };
}

function formatDelta(curr, prev, unit, lowerIsBetter = false) {
  if (typeof prev !== "number" || Number.isNaN(prev)) return "N/A (首次基準)";
  const diff = Number((curr - prev).toFixed(2));
  const sign = diff > 0 ? "+" : "";
  if (diff === 0) return `0${unit} (持平)`;
  const tag = lowerIsBetter ? (diff < 0 ? "改善" : "增加") : diff > 0 ? "提升" : "退化";
  return `${sign}${diff}${unit} (${tag})`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const totalStart = performance.now();

  const db = readJson(DB_PATH);
  const dataset = readJson(DATASET_PATH);
  const yamlFiles = listYamlFiles(PROMPTS_DIR);
  const promptUsage = estimateTokensFromPrompts(yamlFiles);
  const stocksByKey = new Map(db.stocks.map((s) => [s.key, s]));

  const activeCases = dataset.cases.filter(
    (c) => !c.requiresBuildFlag || args.checkBuild
  );

  const results = activeCases.map((tc) =>
    runCase(tc, { db, yamlFiles, promptUsage, stocksByKey })
  );

  const totalLatencyMs = Number((performance.now() - totalStart).toFixed(2));
  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  const accuracyPct = totalCount > 0 ? Number(((passedCount / totalCount) * 100).toFixed(2)) : 0;
  const avgLatencyMs = totalCount > 0 ? Number((totalLatencyMs / totalCount).toFixed(2)) : 0;

  let baseline = null;
  if (fs.existsSync(BASELINE_PATH)) {
    try {
      baseline = readJson(BASELINE_PATH);
    } catch {
      baseline = null;
    }
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    checkBuild: args.checkBuild,
    totalCases: totalCount,
    passedCases: passedCount,
    failedCases: totalCount - passedCount,
    accuracyPct,
    totalLatencyMs,
    avgLatencyMs,
    promptFiles: promptUsage.promptFiles,
    promptChars: promptUsage.totalChars,
    promptTokensEstimate: promptUsage.estimatedTokens,
  };

  if (args.updateBaseline) {
    fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
    baseline = summary;
  }

  const lines = [
    "<!-- stock-radar-eval-report -->",
    "## Core Eval 自動評估報告",
    "",
    `- **執行時間**：${summary.generatedAt}`,
    `- **靜態輸出檢查（--check-build）**：${args.checkBuild ? "已啟用" : "未啟用"}`,
    `- **通過狀態**：${passedCount} / ${totalCount} 通過（**${accuracyPct}%**）`,
    "",
    "### 與 `main` Baseline 對比",
    "",
    "| 指標 | main Baseline | 本次實測 | 變化 Delta |",
    "| :--- | :---: | :---: | :---: |",
    `| 準確率（Accuracy） | ${baseline ? `${baseline.accuracyPct}%` : "N/A"} | **${accuracyPct}%** | ${formatDelta(accuracyPct, baseline?.accuracyPct, "%", false)} |`,
    `| 總延遲時間（Latency） | ${baseline ? `${baseline.totalLatencyMs} ms` : "N/A"} | **${totalLatencyMs} ms** (均值 ${avgLatencyMs} ms) | ${formatDelta(totalLatencyMs, baseline?.totalLatencyMs, " ms", true)} |`,
    `| Prompt Token 消耗量（估算） | ${baseline ? `${baseline.promptTokensEstimate} tok` : "N/A"} | **${promptUsage.estimatedTokens} tok** (${promptUsage.promptFiles} 份 YAML) | ${formatDelta(promptUsage.estimatedTokens, baseline?.promptTokensEstimate, " tok", true)} |`,
    "",
    "### 分項測試明細",
    "",
    "| 編號 | 類別 | 狀態 | 耗時 | 說明 |",
    "| :--- | :--- | :---: | :---: | :--- |",
  ];

  for (const r of results) {
    lines.push(
      `| \`${r.id}\` | \`${r.category}\` | ${r.passed ? "PASS" : "FAIL"} | ${r.latencyMs} ms | ${r.title} — ${r.detail} |`
    );
  }

  const report = `${lines.join("\n")}\n`;

  if (args.outputPath) {
    const resolvedOut = path.isAbsolute(args.outputPath)
      ? args.outputPath
      : path.join(ROOT_DIR, args.outputPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, report, "utf8");
  }

  process.stdout.write(report);

  if (passedCount !== totalCount) {
    process.exitCode = 1;
  }
}

main();
