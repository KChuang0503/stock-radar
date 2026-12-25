import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const FORMAT_ID = "stock-radar-env-enc-v1";
const CIPHER_NAME = "aes-256-gcm";

function parseArgs(argv) {
  let inPath = path.join(ROOT_DIR, ".env.enc");
  let outPath = path.join(ROOT_DIR, ".env");

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--in" && argv[i + 1]) {
      inPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--out" && argv[i + 1]) {
      outPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { inPath, outPath };
}

function readHiddenPassword(promptText) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("目前為非互動式終端，請於終端機手動執行，或暫時透過環境變數 ENV_MASTER_PASSWORD 傳入主密碼。"));
      return;
    }

    process.stdout.write(promptText);
    let value = "";
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          cleanup();
          process.stdout.write("\n");
          resolve(value.trim());
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("使用者取消操作。"));
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        process.stdout.write("*");
      }
    };

    stdin.on("data", onData);
  });
}

function extractEnvKeys(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/))
    .filter(Boolean)
    .map((m) => m[1]);
}

async function main() {
  const { inPath, outPath } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(inPath)) {
    console.error(`[錯誤] 找不到加密環境變數檔：${inPath}`);
    process.exit(1);
  }

  let envelope;
  try {
    envelope = JSON.parse(fs.readFileSync(inPath, "utf8"));
  } catch {
    console.error("[錯誤] .env.enc 不是合法 JSON 格式，無法解密。");
    process.exit(1);
  }

  if (envelope.format !== FORMAT_ID || envelope.cipher !== CIPHER_NAME) {
    console.error(`[錯誤] 不支援的加密格式：${envelope.format ?? "unknown"} / ${envelope.cipher ?? "unknown"}`);
    process.exit(1);
  }

  let password = (process.env.ENV_MASTER_PASSWORD ?? "").trim();
  if (!password) {
    password = await readHiddenPassword("請輸入主密碼以解密還原 .env（輸入時隱藏為 *）：");
    if (!password) {
      console.error("[錯誤] 主密碼不可為空。");
      process.exit(1);
    }
  }

  let recovered;
  try {
    const params = envelope.kdfParams ?? { N: 16384, r: 8, p: 1, keyLen: 32 };
    const key = crypto.scryptSync(password, Buffer.from(envelope.salt, "base64"), params.keyLen ?? 32, {
      N: params.N ?? 16384,
      r: params.r ?? 8,
      p: params.p ?? 1,
    });
    const decipher = crypto.createDecipheriv(
      CIPHER_NAME,
      key,
      Buffer.from(envelope.iv, "base64")
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
    recovered = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "base64")),
      decipher.final(),
    ]);
  } catch {
    console.error("[錯誤] 主密碼錯誤或密文已損壞（GCM 認證失敗），未覆蓋既有 .env。");
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, recovered);
  if (process.platform !== "win32") {
    try {
      fs.chmodSync(outPath, 0o600);
    } catch {
      // 某些掛載檔案系統可能不支援 chmod
    }
  }

  const keys = extractEnvKeys(recovered.toString("utf8"));
  console.log(`[成功] 已解密還原環境變數檔：${outPath}`);
  console.log(`[資訊] 已還原鍵名（共 ${keys.length} 組，不顯示機密值）：${keys.join(", ") || "(無)"}`);
}

main().catch((err) => {
  console.error(`[錯誤] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
