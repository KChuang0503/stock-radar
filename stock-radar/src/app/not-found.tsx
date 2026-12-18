import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section-band">
      <div className="container-narrow">
        <div className="state-panel">
          <span className="eyebrow">STOCK RADAR · 404</span>
          <h1 className="page-title">找不到對應的研究頁面</h1>
          <p className="md-type-body" style={{ maxWidth: "46ch" }}>
            您造訪的產業主題或個股代碼不在目前正規化資料庫追蹤清單中，請返回研究總覽或重新探索細分題材。
          </p>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "8px",
            }}
          >
            <Link href="/" className="md-btn md-btn-filled">
              返回研究總覽
            </Link>
            <Link href="/themes" className="md-btn md-btn-outlined">
              探索潛力題材
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
