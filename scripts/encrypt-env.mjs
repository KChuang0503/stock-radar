import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const FORMAT_ID = "stock-radar-env-enc-v1";
const CIPHER_NAME = "aes-256-gcm";
const KDF_NAME = "scrypt";

function parseArgs(argv) {
  let inPath = path.join(ROOT_DIR, ".env");
  let outPath = path.join(ROOT_DIR, ".env.enc");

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

function deriveKey(password, salt) {
  return crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
}

function encryptPayload(plaintextBuffer, password) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = deriveKey(password, salt);

  const cipher = crypto.createCipheriv(CIPHER_NAME, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    format: FORMAT_ID,
    kdf: KDF_NAME,
    kdfParams: { N: 16384, r: 8, p: 1, keyLen: 32 },
    cipher: CIPHER_NAME,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    updatedAt: new Date().toISOString(),
  };
}

function verifyRoundTrip(envelope, password, expectedPlaintext) {
  const salt = Buffer.from(envelope.salt, "base64");
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64");
  const key = deriveKey(password, salt);

  const decipher = crypto.createDecipheriv(CIPHER_NAME, key, iv);
  decipher.setAuthTag(tag);
  const recovered = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  if (!recovered.equals(expectedPlaintext)) {
    throw new Error("加密後回解密校驗不一致，已中止寫入。");
  }
}

async function main() {
  const { inPath, outPath } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(inPath)) {
    console.error(`[錯誤] 找不到來源環境變數檔：${inPath}`);
    process.exit(1);
  }

  let password = (process.env.ENV_MASTER_PASSWORD ?? "").trim();
  if (!password) {
    password = await readHiddenPassword("請輸入主密碼以加密 .env（輸入時隱藏為 *）：");
    if (!password) {
      console.error("[錯誤] 主密碼不可為空。");
      process.exit(1);
    }
    const confirm = await readHiddenPassword("請再次輸入主密碼確認：");
    if (password !== confirm) {
      console.error("[錯誤] 兩次輸入的主密碼不一致，已取消加密。");
      process.exit(1);
    }
  }

  const plaintext = fs.readFileSync(inPath);
  const keyCount = plaintext
    .toString("utf8")
    .split(/\r?\n/)
    .filter((line) => /^\s*[A-Za-z_][A-Za-z0-9_]*\s*=/.test(line)).length;

  const envelope = encryptPayload(plaintext, password);
  verifyRoundTrip(envelope, password, plaintext);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(envelope, null, 2)}\n`, "utf8");

  console.log(`[成功] 已使用 AES-256-GCM + scrypt 加密並通過回解密校驗：${outPath}`);
  console.log(`[資訊] 偵測到變數數量：${keyCount} 組（明文內容未印出）。`);
}

main().catch((err) => {
  console.error(`[錯誤] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
