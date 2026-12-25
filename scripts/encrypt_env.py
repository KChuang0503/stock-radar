"""相容轉發腳本：呼叫同目錄 zero-dependency Node.js encrypt-env.mjs（AES-256-GCM + scrypt）。"""

from pathlib import Path
import shutil
import subprocess
import sys


def main() -> int:
    node = shutil.which("node")
    if not node:
        print("[錯誤] 找不到 node 執行檔，請先安裝 Node.js 18+。", file=sys.stderr)
        return 1
    target = Path(__file__).resolve().parent / "encrypt-env.mjs"
    return subprocess.call([node, str(target), *sys.argv[1:]])


if __name__ == "__main__":
    raise SystemExit(main())
