import { useState, useRef, useCallback } from "react";

const MOCK_RESULTS = {
  product: {
    name: "Sony WH-1000XM5 Wireless Headphones",
    brand: "Sony",
    category: "Consumer Electronics / Audio",
    confidence: 94,
    description: "Industry-leading noise canceling headphones with Auto Noise Canceling Optimizer, crystal clear hands-free calling and Alexa built-in. Up to 30 hours battery life with quick charge.",
    imageUrl: null,
  },
  prices: [
    { platform: "Amazon", price: 279.99, delivery: "Tomorrow", rating: 4.7, available: true, highlight: "fastest" },
    { platform: "Best Buy", price: 249.99, delivery: "2–3 days", rating: 4.6, available: true, highlight: "lowest" },
    { platform: "Walmart", price: 269.00, delivery: "3–5 days", rating: 4.3, available: true, highlight: null },
    { platform: "B&H Photo", price: 259.95, delivery: "2–4 days", rating: 4.8, available: true, highlight: "best_rated" },
    { platform: "Costco", price: 289.99, delivery: "5–7 days", rating: 4.5, available: false, highlight: null },
  ],
  stores: [
    { name: "Best Buy", distance: "0.8 mi", rating: 4.4, available: true },
    { name: "Target", distance: "1.2 mi", rating: 4.1, available: false },
    { name: "Walmart Supercenter", distance: "2.1 mi", rating: 4.0, available: true },
    { name: "Costco Wholesale", distance: "3.4 mi", rating: 4.6, available: true },
  ],
  reviews: {
    positives: ["Exceptional noise cancellation in all environments", "Comfortable for all-day wear", "Crystal-clear call quality", "Multipoint connection works flawlessly"],
    negatives: ["Touch controls can be overly sensitive", "Case feels bulky for travel", "No IP rating for sweat resistance"],
    sentiment: 87,
  },
  ratings: {
    average: 4.6,
    count: 12847,
    distribution: { 5: 68, 4: 18, 3: 7, 2: 4, 1: 3 },
  },
  alternatives: [
    { name: "Bose QuietComfort 45", similarity: 94, price: 229.99, brand: "Bose" },
    { name: "Apple AirPods Max", similarity: 88, price: 449.00, brand: "Apple" },
    { name: "Sennheiser Momentum 4", similarity: 85, price: 259.95, brand: "Sennheiser" },
    { name: "Jabra Evolve2 85", similarity: 79, price: 379.00, brand: "Jabra" },
  ],
  priceTrend: [289, 299, 279, 299, 249, 269, 259, 249],
};

const NAV_ITEMS = [
  { id: "home", icon: "🏠", label: "Home" },
  { id: "search", icon: "🔍", label: "Search" },
  { id: "recent", icon: "🕒", label: "Recent" },
  { id: "favorites", icon: "♡", label: "Favorites" },
  { id: "profile", icon: "👤", label: "Profile" },
];

function StarBar({ pct, color }) {
  return (
    <div style={{ flex: 1, height: 6, borderRadius: 3, background: "#e5e7eb", overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.8s ease" }} />
    </div>
  );
}

function PriceTrendChart({ data }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 280, h = 80;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * (w - 20) + 10;
    const y = h - 10 - ((v - min) / range) * (h - 20);
    return `${x},${y}`;
  });
  const area = `M${pts[0]} L${pts.join(" L")} L${(data.length - 1) / (data.length - 1) * (w - 20) + 10},${h} L10,${h} Z`;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="trend-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#trend-grad)" />
      <polyline points={pts.join(" ")} fill="none" stroke="#6366f1" strokeWidth="2" strokeLinejoin="round" />
      {data.map((v, i) => {
        const x = (i / (data.length - 1)) * (w - 20) + 10;
        const y = h - 10 - ((v - min) / range) * (h - 20);
        return <circle key={i} cx={x} cy={y} r="3" fill="#6366f1" />;
      })}
    </svg>
  );
}

function ConfidenceBadge({ score }) {
  const color = score >= 90 ? "#22c55e" : score >= 75 ? "#f59e0b" : "#ef4444";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: `${color}18`, color, border: `1px solid ${color}40`, borderRadius: 20, padding: "3px 10px", fontSize: 12, fontWeight: 600 }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: color }} />
      {score}% match
    </span>
  );
}

function Card({ children, style = {} }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: "1.25rem", backdropFilter: "blur(10px)", ...style }}>
      {children}
    </div>
  );
}

function SectionTitle({ children, icon }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: "1rem" }}>
      <span style={{ fontSize: 18 }}>{icon}</span>
      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#f1f5f9", letterSpacing: "-0.01em" }}>{children}</h2>
    </div>
  );
}

function HighlightBadge({ type }) {
  const map = {
    lowest: { label: "Lowest Price", color: "#22c55e", bg: "#22c55e18" },
    fastest: { label: "Fastest Delivery", color: "#3b82f6", bg: "#3b82f618" },
    best_rated: { label: "Best Rated", color: "#f59e0b", bg: "#f59e0b18" },
  };
  if (!map[type]) return null;
  const { label, color, bg } = map[type];
  return (
    <span style={{ fontSize: 10, fontWeight: 700, color, background: bg, border: `1px solid ${color}40`, borderRadius: 20, padding: "2px 8px", letterSpacing: "0.03em", textTransform: "uppercase" }}>
      {label}
    </span>
  );
}

function ScanAnimation() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "2rem" }}>
      <div style={{ position: "relative", width: 80, height: 80 }}>
        <div style={{ width: 80, height: 80, borderRadius: "50%", border: "3px solid rgba(99,102,241,0.3)", position: "absolute" }} />
        <div style={{ width: 80, height: 80, borderRadius: "50%", border: "3px solid transparent", borderTopColor: "#6366f1", position: "absolute", animation: "spin 1s linear infinite" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28 }}>🔍</div>
      </div>
      <div style={{ textAlign: "center" }}>
        <p style={{ color: "#f1f5f9", fontWeight: 600, margin: "0 0 4px" }}>Analyzing image…</p>
        <p style={{ color: "#94a3b8", fontSize: 13, margin: 0 }}>AI is identifying your product</p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function LandingPage({ onUpload }) {
  const fileRef = useRef();
  const cameraRef = useRef();
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback((file) => {
    if (file && file.type.startsWith("image/")) onUpload(file);
  }, [onUpload]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  }, [handleFile]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Hero */}
      <section style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4rem 1.5rem 2rem", textAlign: "center", position: "relative", overflow: "hidden" }}>
        {/* Ambient glows */}
        <div style={{ position: "absolute", top: -100, left: "50%", transform: "translateX(-50%)", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle, rgba(168,85,247,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 1, maxWidth: 640 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: 20, padding: "6px 16px", marginBottom: "1.5rem" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
            <span style={{ fontSize: 12, color: "#a5b4fc", fontWeight: 600, letterSpacing: "0.05em" }}>AI-POWERED PRODUCT DISCOVERY</span>
          </div>

          <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 4rem)", fontWeight: 800, lineHeight: 1.1, margin: "0 0 1rem", letterSpacing: "-0.03em", background: "linear-gradient(135deg, #f1f5f9 0%, #a5b4fc 50%, #c084fc 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            See it. Snap it.<br />Find it.
          </h1>

          <p style={{ fontSize: "clamp(1rem, 2vw, 1.2rem)", color: "#94a3b8", lineHeight: 1.7, margin: "0 0 2.5rem", maxWidth: 480, marginLeft: "auto", marginRight: "auto" }}>
            Point your camera at any product. Our AI instantly identifies it and finds you the best prices, nearby stores, and expert reviews.
          </p>

          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: "3rem" }}>
            <button
              onClick={() => fileRef.current?.click()}
              style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff", border: "none", borderRadius: 12, padding: "14px 28px", fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 8px 30px rgba(99,102,241,0.4)", transition: "transform 0.2s, box-shadow 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 12px 40px rgba(99,102,241,0.5)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 8px 30px rgba(99,102,241,0.4)"; }}
            >
              📤 Upload Image
            </button>
            <button
              onClick={() => cameraRef.current?.click()}
              style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.08)", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 12, padding: "14px 28px", fontSize: 15, fontWeight: 700, cursor: "pointer", transition: "all 0.2s", backdropFilter: "blur(10px)" }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.12)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.25)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.08)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"; }}
            >
              📸 Take Photo
            </button>
          </div>

          {/* Drag drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            style={{ border: `2px dashed ${dragging ? "#6366f1" : "rgba(255,255,255,0.15)"}`, borderRadius: 16, padding: "2rem", cursor: "pointer", transition: "all 0.2s", background: dragging ? "rgba(99,102,241,0.08)" : "transparent" }}
          >
            <p style={{ color: "#94a3b8", fontSize: 14, margin: 0 }}>
              {dragging ? "Drop your image here" : "or drag & drop an image anywhere"}
            </p>
          </div>
        </div>

        {/* Feature pills */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: "3rem", position: "relative", zIndex: 1 }}>
          {["🏷️ Price Comparison", "🗺️ Nearby Stores", "⭐ Review Intelligence", "🔄 Find Alternatives"].map(f => (
            <span key={f} style={{ fontSize: 13, color: "#94a3b8", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20, padding: "6px 14px" }}>{f}</span>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section style={{ padding: "3rem 1.5rem", maxWidth: 800, margin: "0 auto", width: "100%" }}>
        <h2 style={{ textAlign: "center", color: "#f1f5f9", fontSize: 22, fontWeight: 700, marginBottom: "2rem", letterSpacing: "-0.02em" }}>How it works</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
          {[
            { step: "01", icon: "📸", title: "Snap", desc: "Upload or capture any product photo" },
            { step: "02", icon: "🤖", title: "Analyze", desc: "AI identifies brand, model & specs" },
            { step: "03", icon: "💰", title: "Compare", desc: "See prices across all major retailers" },
            { step: "04", icon: "🛒", title: "Buy Smart", desc: "Find the best deal near you" },
          ].map(({ step, icon, title, desc }) => (
            <Card key={step} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{icon}</div>
              <div style={{ fontSize: 10, color: "#6366f1", fontWeight: 700, letterSpacing: "0.1em", marginBottom: 4 }}>{step}</div>
              <div style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: 4 }}>{title}</div>
              <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.5 }}>{desc}</div>
            </Card>
          ))}
        </div>
      </section>

      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
    </div>
  );
}

function ResultsDashboard({ results, imagePreview, onReset, onFavorite, favorited }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [copied, setCopied] = useState(false);
  const { product, reviews, ratings, priceTrend } = results;
  const prices = results.prices || [];
  const stores = results.stores || [];
  const alternatives = results.alternatives || [];
  const currencySymbol = results.currencySymbol || "$";
  const numericPrices = prices.map(p => p.price).filter(price => Number.isFinite(price));
  const bestPrice = numericPrices.length ? Math.min(...numericPrices) : null;
  const avgPrice = numericPrices.length ? numericPrices.reduce((s, p) => s + p, 0) / numericPrices.length : null;

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "prices", label: "Prices" },
    { id: "stores", label: "Stores" },
    { id: "reviews", label: "Reviews" },
    { id: "similar", label: "Similar" },
  ];

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "1rem 1rem 6rem" }}>
      {/* Product Header */}
      <Card style={{ marginBottom: 16, display: "flex", gap: 16, flexWrap: "wrap" }}>
        {(imagePreview || product.imageUrl) && (
          <div style={{ width: 100, height: 100, borderRadius: 12, overflow: "hidden", flexShrink: 0, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
            <img src={imagePreview || product.imageUrl} alt="Product" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        )}
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
            <div>
              <div style={{ fontSize: 11, color: "#6366f1", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 4 }}>{product.brand.toUpperCase()} &middot; {product.category}</div>
              <h1 style={{ margin: 0, fontSize: "clamp(1rem, 3vw, 1.3rem)", fontWeight: 800, color: "#f1f5f9", lineHeight: 1.2, letterSpacing: "-0.02em" }}>{product.name}</h1>
            </div>
            <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              <button onClick={onFavorite} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, transition: "transform 0.2s" }} title="Save to favorites">
                {favorited ? "❤️" : "🤍"}
              </button>
              <button onClick={copyLink} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "4px 10px", color: "#94a3b8", fontSize: 12, cursor: "pointer" }}>
                {copied ? "✓ Copied" : "🔗 Share"}
              </button>
              <button onClick={onReset} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "4px 10px", color: "#94a3b8", fontSize: 12, cursor: "pointer" }}>
                ↩️ New Search
              </button>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <ConfidenceBadge score={product.confidence} />
            <span style={{ color: "#f59e0b", fontSize: 13 }}>{"★".repeat(Math.round(ratings.average))} {ratings.average}</span>
            <span style={{ color: "#64748b", fontSize: 12 }}>({ratings.count.toLocaleString()} reviews)</span>
          </div>
          <p style={{ margin: 0, color: "#94a3b8", fontSize: 13, lineHeight: 1.6 }}>{product.description}</p>
        </div>
      </Card>

      {/* Quick stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginBottom: 16 }}>
        {[
          { label: "Best Price", value: bestPrice ? `${currencySymbol}${bestPrice.toFixed(2)}` : "No match", icon: "💰", color: "#22c55e" },
          { label: "Avg. Price", value: avgPrice ? `${currencySymbol}${avgPrice.toFixed(0)}` : "No match", icon: "📊", color: "#6366f1" },
          { label: "Sellers", value: prices.length.toString(), icon: "🏪", color: "#f59e0b" },
          { label: "Nearby Stores", value: stores.filter(s => s.available).length.toString(), icon: "📍", color: "#3b82f6" },
        ].map(({ label, value, icon, color }) => (
          <div key={label} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color, letterSpacing: "-0.02em" }}>{value}</div>
            <div style={{ fontSize: 11, color: "#64748b", fontWeight: 500, marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, overflowX: "auto", marginBottom: 16, padding: "2px 0" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ flexShrink: 0, padding: "8px 18px", borderRadius: 10, border: "1px solid", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.15s", borderColor: activeTab === t.id ? "#6366f1" : "rgba(255,255,255,0.1)", background: activeTab === t.id ? "rgba(99,102,241,0.2)" : "transparent", color: activeTab === t.id ? "#a5b4fc" : "#94a3b8" }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Price Trend */}
          <Card>
            <SectionTitle icon="📈">Price Trend (8 weeks)</SectionTitle>
            <PriceTrendChart data={priceTrend} />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12, color: "#64748b" }}>
              <span>8 weeks ago</span>
              <span>Today</span>
            </div>
          </Card>

          {/* Review Intelligence */}
          <Card>
            <SectionTitle icon="🧠">Review Intelligence</SectionTitle>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{ width: 52, height: 52, borderRadius: "50%", background: `conic-gradient(#22c55e ${reviews.sentiment}%, rgba(255,255,255,0.08) 0)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#22c55e" }}>{reviews.sentiment}%</div>
              <div>
                <div style={{ color: "#f1f5f9", fontWeight: 600, fontSize: 14 }}>Positive Sentiment</div>
                <div style={{ color: "#64748b", fontSize: 12 }}>Based on {ratings.count.toLocaleString()} reviews</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: "#22c55e", fontWeight: 700, marginBottom: 8 }}>👍 What people love</div>
                {reviews.positives.map((p, i) => (
                  <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, alignItems: "flex-start" }}>
                    <span style={{ color: "#22c55e", fontSize: 10, marginTop: 3 }}>●</span>
                    <span style={{ color: "#94a3b8", fontSize: 12, lineHeight: 1.5 }}>{p}</span>
                  </div>
                ))}
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#f87171", fontWeight: 700, marginBottom: 8 }}>👎 Common complaints</div>
                {reviews.negatives.map((n, i) => (
                  <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, alignItems: "flex-start" }}>
                    <span style={{ color: "#f87171", fontSize: 10, marginTop: 3 }}>●</span>
                    <span style={{ color: "#94a3b8", fontSize: 12, lineHeight: 1.5 }}>{n}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Rating Distribution */}
          <Card>
            <SectionTitle icon="⭐">Rating Distribution</SectionTitle>
            {[5, 4, 3, 2, 1].map(star => (
              <div key={star} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span style={{ color: "#f59e0b", fontSize: 12, width: 16, textAlign: "right" }}>{star}</span>
                <span style={{ color: "#f59e0b", fontSize: 11 }}>★</span>
                <StarBar pct={ratings.distribution[star]} color={star >= 4 ? "#22c55e" : star === 3 ? "#f59e0b" : "#ef4444"} />
                <span style={{ color: "#64748b", fontSize: 12, width: 28 }}>{ratings.distribution[star]}%</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* Tab: Prices */}
      {activeTab === "prices" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SectionTitle icon="💰">Price Comparison</SectionTitle>
          {prices.length === 0 && (
            <Card style={{ color: "#94a3b8", fontSize: 13 }}>
              No online shopping matches found yet. Try a clearer product photo or include the brand/package front.
            </Card>
          )}
          {prices.map((p, i) => (
            <div key={i} style={{ background: p.highlight ? "rgba(99,102,241,0.08)" : "rgba(255,255,255,0.04)", border: `1px solid ${p.highlight ? "rgba(99,102,241,0.3)" : "rgba(255,255,255,0.08)"}`, borderRadius: 12, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 120 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{ color: "#f1f5f9", fontWeight: 700, fontSize: 14 }}>{p.platform}</span>
                  {p.highlight && <HighlightBadge type={p.highlight} />}
                </div>
                <div style={{ display: "flex", gap: 12, fontSize: 12, color: "#64748b" }}>
                  <span>🚚 {p.delivery}</span>
                  <span>⭐ {p.rating}</span>
                  <span style={{ color: p.available ? "#22c55e" : "#ef4444" }}>{p.available ? "✓ In stock" : "✗ Out of stock"}</span>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "1.2rem", fontWeight: 800, color: p.highlight === "lowest" ? "#22c55e" : "#f1f5f9" }}>{Number.isFinite(p.price) ? `${currencySymbol}${p.price.toFixed(2)}` : p.priceText || "See site"}</div>
                <button style={{ marginTop: 4, background: p.available ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255,255,255,0.06)", color: p.available ? "#fff" : "#64748b", border: "none", borderRadius: 8, padding: "5px 14px", fontSize: 12, fontWeight: 600, cursor: p.available ? "pointer" : "not-allowed" }}>
                  {p.available ? "Buy Now" : "Unavailable"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Stores */}
      {activeTab === "stores" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SectionTitle icon="🗺️">Nearby Stores</SectionTitle>
          {results.locationSource && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 8, fontSize: 11, color: "#a5b4fc" }}>
              <span>{results.locationSource === "browser-gps" ? "📡" : results.locationSource === "ip-geolocation" ? "🌐" : "📍"}</span>
              <span>{results.locationSource === "browser-gps" ? "Using your GPS location" : results.locationSource === "ip-geolocation" ? "Using approximate IP location — allow GPS for better results" : "Default location"}</span>
            </div>
          )}
          {stores.length === 0 && (
            <Card style={{ color: "#94a3b8", fontSize: 13 }}>
              No nearby stores found. Allow location access in your browser and try again, or search from an area with mapped shops.
            </Card>
          )}
          {stores.map((s, i) => (
            <div key={i} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
              <div>
                <div style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: 4 }}>{s.name}</div>
                <div style={{ display: "flex", gap: 10, fontSize: 12, color: "#64748b", flexWrap: "wrap" }}>
                  <span>📍 {s.distance}</span>
                  <span style={{ textTransform: "capitalize" }}>{s.type || "store"}</span>
                  <span style={{ color: "#22c55e" }}>● Open nearby</span>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name)}&query_place_id=${s.lat},${s.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", color: "#60a5fa", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", textDecoration: "none", whiteSpace: "nowrap" }}
              >
                🧭 Directions
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Reviews */}
      {activeTab === "reviews" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <SectionTitle icon="🧠">AI Review Summary</SectionTitle>
            <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20, flexWrap: "wrap" }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2.5rem", fontWeight: 800, color: "#f59e0b", lineHeight: 1 }}>{ratings.average}</div>
                <div style={{ color: "#f59e0b", fontSize: 16 }}>{"★".repeat(5)}</div>
                <div style={{ color: "#64748b", fontSize: 11, marginTop: 2 }}>{ratings.count.toLocaleString()} reviews</div>
              </div>
              <div style={{ flex: 1, minWidth: 160 }}>
                {[5, 4, 3, 2, 1].map(star => (
                  <div key={star} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ color: "#94a3b8", fontSize: 11, width: 12 }}>{star}</span>
                    <StarBar pct={ratings.distribution[star]} color="#f59e0b" />
                    <span style={{ color: "#64748b", fontSize: 11, width: 24 }}>{ratings.distribution[star]}%</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 10, padding: "12px 14px", marginBottom: 10 }}>
              <div style={{ fontSize: 12, color: "#22c55e", fontWeight: 700, marginBottom: 8 }}>What customers love most</div>
              {reviews.positives.map((p, i) => (
                <div key={i} style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.6, marginBottom: 4 }}>✓ {p}</div>
              ))}
            </div>
            <div style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 12, color: "#f87171", fontWeight: 700, marginBottom: 8 }}>Common concerns</div>
              {reviews.negatives.map((n, i) => (
                <div key={i} style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.6, marginBottom: 4 }}>⚠️ {n}</div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Tab: Similar */}
      {activeTab === "similar" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SectionTitle icon="🔄">Similar Products</SectionTitle>
          {alternatives.map((alt, i) => (
            <div key={i} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: 4 }}>{alt.name}</div>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: "#6366f1", background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.25)", borderRadius: 10, padding: "2px 8px" }}>{alt.similarity}% similar</span>
                  <span style={{ fontSize: 12, color: "#64748b" }}>{alt.brand}</span>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 800, color: "#f1f5f9", fontSize: "1.1rem" }}>{Number.isFinite(alt.price) && alt.price > 0 ? `${currencySymbol}${alt.price.toFixed(2)}` : "See site"}</div>
                {bestPrice && Number.isFinite(alt.price) && alt.price > 0 && (
                  <div style={{ fontSize: 12, color: alt.price < bestPrice ? "#22c55e" : "#f87171", marginTop: 2 }}>
                    {alt.price < bestPrice ? `${currencySymbol}${(bestPrice - alt.price).toFixed(0)} cheaper` : `${currencySymbol}${(alt.price - bestPrice).toFixed(0)} more`}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getBrowserLocation() {
  // Guess country from browser locale (e.g. "en-IN" → "IN")
  const localeCountry = (navigator.language || "").split("-")[1]?.toUpperCase() || null;

  if (!navigator.geolocation) return Promise.resolve({ countryCode: localeCountry });

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          countryCode: localeCountry,
        }),
      () => resolve({ countryCode: localeCountry }),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 },
    );
  });
}

export default function SnapFind() {
  const [page, setPage] = useState("home");
  const [activeNav, setActiveNav] = useState("home");
  const [imagePreview, setImagePreview] = useState(null);
  const [results, setResults] = useState(null);
  const [recentSearches, setRecentSearches] = useState([
    { name: "Sony WH-1000XM5", time: "2h ago", price: "$249.99" },
    { name: "Nike Air Max 270", time: "Yesterday", price: "$150.00" },
    { name: "Kindle Paperwhite", time: "3 days ago", price: "$139.99" },
  ]);
  const [favorites, setFavorites] = useState([]);
  const [favorited, setFavorited] = useState(false);
  const [scanError, setScanError] = useState(null);

  const handleUpload = async (file) => {
    const url = URL.createObjectURL(file);
    setImagePreview(url);
    setScanError(null);
    setPage("scanning");

    try {
      const base64 = await new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result.split(",")[1]);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });

      const location = await getBrowserLocation();
      const resp = await fetch("/api/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || "image/jpeg",
          latitude: location?.latitude,
          longitude: location?.longitude,
          countryCode: location?.countryCode,
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Could not identify this image");

      const merged = {
        ...MOCK_RESULTS,
        ...data,
        product: {
          ...MOCK_RESULTS.product,
          ...data.product,
        },
        prices: data.prices || [],
        stores: data.stores || [],
        reviews: data.reviews || MOCK_RESULTS.reviews,
        ratings: data.ratings || MOCK_RESULTS.ratings,
        alternatives: data.alternatives || [],
        priceTrend: data.priceTrend || MOCK_RESULTS.priceTrend,
      };

      setResults(merged);
      setPage("results");
      setActiveNav("search");
      setRecentSearches(prev => [
        { name: merged.product.name || "Unknown product", time: "Just now", price: merged.prices?.[0]?.price ? `${merged.currencySymbol || "$"}${merged.prices[0].price.toFixed(2)}` : "Live search" },
        ...prev.slice(0, 4)
      ]);
    } catch (err) {
      console.error(err);
      setScanError(err.message || "Could not identify this image");
      setPage("home");
    }
  };

  const handleReset = () => {
    setPage("home");
    setActiveNav("home");
    setResults(null);
    setImagePreview(null);
    setFavorited(false);
  };

  const handleFavorite = () => {
    setFavorited(f => {
      if (!f && results) setFavorites(prev => [...prev, results.product]);
      return !f;
    });
  };

  const navTo = (id) => {
    setActiveNav(id);
    if (id === "home") { handleReset(); return; }
    if (id === "search") { if (results) setPage("results"); else handleReset(); return; }
    setPage(id);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f13", color: "#f1f5f9", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", position: "relative" }}>
      {/* Top Nav */}
      <header style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(15,15,19,0.85)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "0 1.5rem" }}>
        <div style={{ maxWidth: 900, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>🔍</div>
            <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-0.03em", background: "linear-gradient(135deg, #f1f5f9, #a5b4fc)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SnapFind</span>
          </div>
          <nav style={{ display: "flex", gap: 4 }}>
            {NAV_ITEMS.slice(0, 3).map(n => (
              <button key={n.id} onClick={() => navTo(n.id)} style={{ background: "none", border: "none", color: activeNav === n.id ? "#a5b4fc" : "#64748b", fontSize: 13, fontWeight: 600, padding: "6px 12px", borderRadius: 8, cursor: "pointer", transition: "color 0.15s" }}>
                {n.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main>
        {scanError && page === "home" && (
          <div style={{ maxWidth: 700, margin: "1rem auto 0", padding: "0 1rem" }}>
            <div style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.28)", color: "#fecaca", borderRadius: 12, padding: "12px 14px", fontSize: 13 }}>
              {scanError}
            </div>
          </div>
        )}
        {page === "home" && <LandingPage onUpload={handleUpload} />}

        {page === "scanning" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "calc(100vh - 56px)", gap: 24 }}>
            {imagePreview && (
              <div style={{ position: "relative" }}>
                <img src={imagePreview} alt="Analyzing" style={{ width: 180, height: 180, objectFit: "cover", borderRadius: 16, opacity: 0.7, filter: "blur(1px)" }} />
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(15,15,19,0.4)", borderRadius: 16 }}>
                  <div style={{ width: 60, height: 60, borderRadius: "50%", border: "3px solid rgba(99,102,241,0.3)", position: "absolute" }} />
                  <div style={{ width: 60, height: 60, borderRadius: "50%", border: "3px solid transparent", borderTopColor: "#6366f1", position: "absolute", animation: "spin 0.8s linear infinite" }} />
                  <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                </div>
              </div>
            )}
            <ScanAnimation />
          </div>
        )}

        {page === "results" && results && (
          <ResultsDashboard results={results} imagePreview={imagePreview} onReset={handleReset} onFavorite={handleFavorite} favorited={favorited} />
        )}

        {page === "recent" && (
          <div style={{ maxWidth: 700, margin: "0 auto", padding: "1.5rem" }}>
            <h2 style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em" }}>Recent Searches</h2>
            {recentSearches.length === 0 ? (
              <Card style={{ textAlign: "center", color: "#64748b" }}>No recent searches yet</Card>
            ) : recentSearches.map((s, i) => (
              <Card key={i} style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ color: "#f1f5f9", fontWeight: 600 }}>{s.name}</div>
                  <div style={{ color: "#64748b", fontSize: 12, marginTop: 2 }}>{s.time} &middot; Best: {s.price}</div>
                </div>
                <button style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.25)", color: "#a5b4fc", borderRadius: 8, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}>View</button>
              </Card>
            ))}
          </div>
        )}

        {page === "favorites" && (
          <div style={{ maxWidth: 700, margin: "0 auto", padding: "1.5rem" }}>
            <h2 style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em" }}>Favorites</h2>
            {favorites.length === 0 ? (
              <Card style={{ textAlign: "center", color: "#64748b", padding: "2rem" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>🤍</div>
                <div>Save products to find them again quickly</div>
              </Card>
            ) : favorites.map((f, i) => (
              <Card key={i} style={{ marginBottom: 10 }}>
                <div style={{ color: "#f1f5f9", fontWeight: 600 }}>{f.name}</div>
                <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>{f.brand} &middot; {f.category}</div>
              </Card>
            ))}
          </div>
        )}

        {page === "profile" && (
          <div style={{ maxWidth: 700, margin: "0 auto", padding: "1.5rem" }}>
            <h2 style={{ color: "#f1f5f9", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em" }}>Profile</h2>
            <Card style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>👤</div>
                <div>
                  <div style={{ color: "#f1f5f9", fontWeight: 700, fontSize: 16 }}>Guest User</div>
                  <div style={{ color: "#64748b", fontSize: 13 }}>Sign in to sync your searches</div>
                </div>
              </div>
            </Card>
            <Card>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ color: "#94a3b8" }}>Total searches</span>
                <span style={{ color: "#f1f5f9", fontWeight: 600 }}>{recentSearches.length}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ color: "#94a3b8" }}>Saved products</span>
                <span style={{ color: "#f1f5f9", fontWeight: 600 }}>{favorites.length}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#94a3b8" }}>AI scans remaining</span>
                <span style={{ color: "#22c55e", fontWeight: 600 }}>∞ unlimited</span>
              </div>
            </Card>
          </div>
        )}
      </main>

      {/* Bottom Nav (mobile) */}
      <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(15,15,19,0.92)", backdropFilter: "blur(20px)", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-around", padding: "8px 0 12px", zIndex: 200 }}>
        {NAV_ITEMS.map(n => (
          <button key={n.id} onClick={() => navTo(n.id)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "4px 12px", transition: "opacity 0.15s" }}>
            <span style={{ fontSize: 18 }}>{n.icon}</span>
            <span style={{ fontSize: 10, fontWeight: 600, color: activeNav === n.id ? "#a5b4fc" : "#475569", letterSpacing: "0.02em" }}>{n.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

