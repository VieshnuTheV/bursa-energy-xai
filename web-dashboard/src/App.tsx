import { useState, useEffect, type CSSProperties, type ReactNode } from "react";
import Papa from "papaparse";

/* ============================================================================
   Bursa Malaysia Energy Index Forecasting Dashboard
   Recreated from the hi-fi design handoff. Hand-drawn SVG charts, no chart lib.
   All numbers are real pipeline values (see data constants below).
   ========================================================================== */

// ── Palette ──────────────────────────────────────────────────────────────
const C = {
  navy: "#1F3864",
  blue: "#2E74B5",
  ice: "#CADCFC",
  steel: "#9bb2d6",
  red: "#C0504D",
  page: "#eef1f7",
  cardBorder: "#e6eaf2",
  divider: "#eef1f7",
  winnerTint: "#f3f7fe",
  grid: "#e6eaf2",
  zero: "#aeb9d0",
  textPrimary: "#1b2333",
  textBody: "#2b3b4d",
  muted: "#5b6677",
  faint: "#7d8aa0",
  faint2: "#9aa6ba",
  onNavyBody: "#dbe5f7",
  caveatBg: "#fbeceb",
  caveatBorder: "#e3b6b3",
  caveatText: "#5a2b29",
};
const SERIF = "'IBM Plex Serif', Georgia, serif";
const SANS = "'IBM Plex Sans', system-ui, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, monospace";

// ── Reusable style fragments ─────────────────────────────────────────────
const card: CSSProperties = {
  background: "#fff",
  border: `1px solid ${C.cardBorder}`,
  borderRadius: 12,
  boxShadow: "0 1px 2px rgba(31,56,100,.04)",
};
const navyPanel: CSSProperties = {
  background: C.navy,
  borderRadius: 12,
  color: "#fff",
  boxShadow: "0 2px 8px rgba(31,56,100,.18)",
};
const sectionTitle: CSSProperties = {
  fontFamily: SERIF,
  fontWeight: 600,
  fontSize: 18,
  color: C.navy,
  margin: 0,
};

// ── Data (real pipeline values) ──────────────────────────────────────────
const KPIS = [
  { num: "0.045", suffix: "", color: C.navy, label: "Close-safe pooled MCC", sub: "LogReg baseline · 2022–2024 · not significant" },
  { num: "0.192", suffix: "", color: C.muted, label: "Same-day pooled MCC", sub: "Relies on Brent prices settled after the Bursa close" },
  { num: "0 / 26", suffix: "", color: C.navy, label: "Close-safe configs significant", sub: "After Holm correction · all four models" },
  { num: "+0.4", suffix: "%", color: C.navy, label: "Best close-safe backtest", sub: "vs +19.2% buy-and-hold · 2022–2024 · 10 bps" },
];

const FINDINGS: ReactNode[] = [
  <><strong>No reliable next-day skill once timing is enforced.</strong> With close-safe inputs all four models score MCC 0.040–0.047, and none of 26 configurations is significant (RQ2).</>,
  <>The same-day edge (MCC 0.192, best year 0.270) <strong>comes from Brent prices that settle after the Bursa close</strong> and mostly predicts the next opening gap.</>,
  <><strong>Sentiment gives no statistically reliable gain</strong> under either protocol; the largest close-safe gain, +0.046, has an interval that includes zero (RQ1).</>,
  <>SHAP and LIME <strong>agree with each other but not with measured value</strong>, and could not reveal the timing problem (RQ3).</>,
  <>The findings hold on <strong>four index constructions</strong>. FinBERT validation against manual labels is in progress.</>,
];

const MODELS = [
  { name: "Random Forest", acc: "57.6%", roc: "0.619", mcc: 0.177, winner: true, fill: C.navy, note: "" },
  { name: "XGBoost", acc: "57.6%", roc: "0.607", mcc: 0.167, winner: false, fill: C.blue, note: "" },
  { name: "Logistic Regression", acc: "55.5%", roc: "0.592", mcc: 0.112, winner: false, fill: C.blue, note: "" },
  { name: "LSTM", acc: "53.9%", roc: "0.518", mcc: 0.081, winner: false, fill: C.steel, note: " · near chance, data-starved (~700 seqs)" },
];

const ABLATION = [
  { model: "Logistic Reg.", base: 0.214, full: 0.112, effect: "DEGRADED" },
  { model: "Random Forest", base: 0.157, full: 0.207, effect: "IMPROVED" },
  { model: "XGBoost", base: 0.168, full: -0.036, effect: "COLLAPSED" },
  { model: "LSTM", base: 0.116, full: 0.006, effect: "DEGRADED" },
];

const THRESHOLDS = [0.40, 0.42, 0.44, 0.46, 0.48, 0.50, 0.52, 0.54, 0.56, 0.58];
const THRESH_MCC = [0.09, 0.13, 0.16, 0.20, 0.270, 0.22, 0.18, 0.14, 0.10, 0.06];
const PEAK_IDX = 4;

const SHAP_GROUPS = [
  { model: "Random Forest", price: 53.8, sentiment: 30.3, technical: 15.9 },
  { model: "XGBoost", price: 57.6, sentiment: 24.6, technical: 17.8 },
  { model: "Logistic Reg.", price: 36.9, sentiment: 49.1, technical: 14.0 },
  { model: "LSTM", price: 21.1, sentiment: 51.4, technical: 27.4 },
];

// Per-model SHAP plot files (saved by the pipeline). LSTM has none by design.
const SHAP_MODELS = [
  { key: "random_forest", label: "Random Forest" },
  { key: "xgboost", label: "XGBoost" },
  { key: "logreg", label: "Logistic Reg." },
  { key: "lstm", label: "LSTM" },
] as const;
type ShapModel = (typeof SHAP_MODELS)[number]["key"];

// Readable names for raw feature columns.
const FEATURE_LABEL: Record<string, string> = {
  brent_return: "Brent crude return (t)",
  ret_1d: "Index return (t)",
  ret_1d_lag1: "Index return (t−1)",
  ret_1d_lag2: "Index return (t−2)",
  usdmyr_return: "USD/MYR return",
  sentiment_std: "Sentiment dispersion",
  sentiment_vol_3d: "Sentiment volatility (3d)",
  share_negative: "Share negative headlines",
  headline_count: "Headline count",
  bb_width: "Bollinger band width",
  px_to_sma5: "Price / SMA-5",
};
type Grp = "price_macro" | "sentiment" | "technical";
const GRP_COLOR: Record<Grp, string> = { price_macro: "#1F3864", sentiment: "#2E74B5", technical: "#CADCFC" };

// Top-8 features by mean |SHAP| (% of model total). Real pipeline values.
const TOP_FEATURES: Record<ShapModel, { f: string; pct: number; g: Grp }[]> = {
  random_forest: [
    { f: "brent_return", pct: 28.5, g: "price_macro" }, { f: "ret_1d_lag1", pct: 9.2, g: "price_macro" },
    { f: "sentiment_std", pct: 7.3, g: "sentiment" }, { f: "ret_1d", pct: 6.0, g: "price_macro" },
    { f: "usdmyr_return", pct: 5.6, g: "price_macro" }, { f: "ret_1d_lag2", pct: 4.5, g: "price_macro" },
    { f: "bb_width", pct: 4.5, g: "technical" }, { f: "share_negative", pct: 4.1, g: "sentiment" },
  ],
  xgboost: [
    { f: "brent_return", pct: 32.3, g: "price_macro" }, { f: "ret_1d_lag1", pct: 9.6, g: "price_macro" },
    { f: "usdmyr_return", pct: 6.9, g: "price_macro" }, { f: "ret_1d", pct: 5.9, g: "price_macro" },
    { f: "sentiment_std", pct: 5.3, g: "sentiment" }, { f: "bb_width", pct: 4.8, g: "technical" },
    { f: "px_to_sma5", pct: 4.6, g: "technical" }, { f: "sentiment_vol_3d", pct: 4.0, g: "sentiment" },
  ],
  logreg: [
    { f: "brent_return", pct: 16.4, g: "price_macro" }, { f: "sentiment_std", pct: 13.4, g: "sentiment" },
    { f: "headline_count", pct: 12.2, g: "sentiment" }, { f: "ret_1d", pct: 7.5, g: "price_macro" },
    { f: "ret_1d_lag1", pct: 7.4, g: "price_macro" }, { f: "usdmyr_return", pct: 5.2, g: "price_macro" },
    { f: "bb_width", pct: 4.4, g: "technical" }, { f: "sentiment_vol_3d", pct: 3.9, g: "sentiment" },
  ],
  lstm: [], // group-level only; no per-feature beeswarm produced
};

// Attribution (SHAP sentiment share) vs predictive value (ablation MCC delta).
const ATTR_VS_PRED: { model: string; share: number; delta: number }[] = [
  { model: "Random Forest", share: 30.3, delta: 0.05 },
  { model: "XGBoost", share: 24.6, delta: -0.204 },
  { model: "Logistic Reg.", share: 49.1, delta: -0.102 },
  { model: "LSTM", share: 51.4, delta: -0.11 },
];

const EQ_STRATEGY = [0, 1.2, 0.8, 3.5, 4.0, 4.0, 6.5, 9.0, 8.2, 12.0, 14.5, 16.0, 17.8];
const EQ_BENCH = [0, 2.5, -1.0, -4.0, -8.0, -12.4, -7.0, -3.0, 1.0, 4.5, 2.0, 5.0, 6.9];

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "timing", label: "Timing audit · close-safe" },
  { key: "checks", label: "Sentiment & XAI checks" },
  { key: "index", label: "Index sensitivity" },
  { key: "data", label: "Data" },
  { key: "models", label: "Models · RQ2" },
  { key: "ablation", label: "Ablation · RQ1" },
  { key: "explain", label: "Explainability · RQ3" },
  { key: "trials", label: "Improvement" },
  { key: "backtest", label: "Backtest" },
  { key: "weekly", label: "Robustness · T+5" },
] as const;

// Weekly-horizon (T+5) MCC by model — every model below zero (worse than chance).
const WEEKLY_MCC = [
  { model: "Logistic Reg.", mcc: -0.0833 },
  { model: "LSTM", mcc: -0.0839 },
  { model: "XGBoost", mcc: -0.1084 },
  { model: "Random Forest", mcc: -0.1334 },
];
type TabKey = (typeof TABS)[number]["key"];

// ── Data provenance (real pipeline values) ───────────────────────────────
const DATA_KPIS = [
  { num: "1,190", label: "Daily observations", sub: "2020–2024, trading days" },
  { num: "29", label: "Features per day", sub: "sentiment + technical + macro" },
  { num: "10,776", label: "Aligned headlines", sub: "10,668 unique titles scored once with FinBERT" },
  { num: "14", label: "Energy constituents", sub: "equal weights at the base date, not rebalanced" },
];
const DATA_SOURCES = [
  { stream: "Equity prices", detail: "14 Bursa energy constituents via yfinance, 2020–2024 → custom proxy index, equal-weighted at the base date and not rebalanced (no point-in-time official index available)." },
  { stream: "Macro", detail: "Brent crude oil and USD/MYR exchange rate, as daily returns. Day-t Brent settles about 03:00 MYT on day t+1, after the Bursa close." },
  { stream: "News", detail: "The Edge (6,010) + Google News (9,124) → 11,926 after filtering → 10,776 aligned to trading days; 10,668 unique titles, each scored once with FinBERT." },
];
const SPLITS = [
  { split: "Train", rows: 701, dates: "2020-02-20 → 2022-12-30", up: "48.8%" },
  { split: "Validation", rows: 244, dates: "2023-01-03 → 2023-12-29", up: "51.2%" },
  { split: "Test", rows: 245, dates: "2024-01-02 → 2024-12-27", up: "51.4%" },
];
const FEATURE_CATALOG: { group: string; color: string; items: string[] }[] = [
  { group: "Sentiment (14)", color: C.blue, items: ["headline_count", "has_news", "avg_positive", "avg_negative", "avg_neutral", "sentiment_score", "net_polarity", "share_positive", "share_negative", "sentiment_std", "sentiment_mom_3d", "sentiment_vol_3d", "sentiment_score_lag1", "sentiment_score_lag2"] },
  { group: "Technical (10)", color: C.ice, items: ["px_to_sma5", "px_to_sma20", "sma5_to_sma20", "ema12_to_ema26", "macd", "macd_signal", "macd_hist", "rsi_14", "bb_pct_b", "bb_width"] },
  { group: "Price / Macro (5)", color: C.navy, items: ["ret_1d", "brent_return", "usdmyr_return", "ret_1d_lag1", "ret_1d_lag2"] },
];

// ── Small helpers ────────────────────────────────────────────────────────
function Swatch({ color, size = 13 }: { color: string; size?: number }) {
  return <span style={{ display: "inline-block", width: size, height: size, background: color, borderRadius: 3, marginRight: 6, verticalAlign: "middle" }} />;
}

// Chart ⇄ Table view toggle
function ViewToggle({ view, setView }: { view: "chart" | "table"; setView: (v: "chart" | "table") => void }) {
  return (
    <div style={{ display: "inline-flex", border: `1px solid ${C.cardBorder}`, borderRadius: 8, overflow: "hidden" }}>
      {(["chart", "table"] as const).map((v) => {
        const active = v === view;
        return (
          <button key={v} onClick={() => setView(v)} style={{ padding: "6px 14px", border: "none", background: active ? C.navy : "#fff", color: active ? "#fff" : C.muted, fontFamily: SANS, fontSize: 12.5, fontWeight: 600, cursor: "pointer", textTransform: "capitalize" }}>{v}</button>
        );
      })}
    </div>
  );
}

// Tiny static table (col 0 left/sans, rest right/mono).
function DataTableLite({ head, rows }: { head: string[]; rows: string[][] }) {
  const cell: CSSProperties = { padding: "8px 10px", fontSize: 13, borderBottom: `1px solid ${C.divider}` };
  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead><tr style={{ borderBottom: `2px solid ${C.navy}` }}>
        {head.map((h, i) => <th key={h} style={{ ...cell, borderBottom: "none", fontWeight: 600, color: C.navy, textAlign: i === 0 ? "left" : "right", fontFamily: i === 0 ? SANS : MONO }}>{h}</th>)}
      </tr></thead>
      <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} style={{ ...cell, textAlign: ci === 0 ? "left" : "right", fontFamily: ci === 0 ? SANS : MONO, color: ci === 0 ? C.textPrimary : C.textBody, fontWeight: ci === 0 ? 600 : 400 }}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

// Loads a CSV from /public and renders every column and row verbatim.
function CsvTable({ src, highlight }: { src: string; highlight?: (row: Record<string, unknown>) => boolean }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [cols, setCols] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [sort, setSort] = useState<{ col: string; dir: 1 | -1 } | null>(null);
  useEffect(() => {
    let live = true;
    fetch(src)
      .then((r) => { if (!r.ok) throw new Error(r.statusText); return r.text(); })
      .then((text) => {
        const res = Papa.parse<Record<string, unknown>>(text, { header: true, dynamicTyping: true, skipEmptyLines: true });
        if (!live) return;
        const data = res.data.filter((r) => Object.keys(r).length);
        setRows(data);
        setCols(res.meta.fields ?? (data[0] ? Object.keys(data[0]) : []));
      })
      .catch((e) => live && setErr(String(e)));
    return () => { live = false; };
  }, [src]);

  if (err) return <div style={{ fontFamily: MONO, fontSize: 12, color: C.red, padding: 12 }}>Failed to load {src}: {err}</div>;
  if (!rows.length) return <div style={{ fontFamily: MONO, fontSize: 12, color: C.muted, padding: 12 }}>Loading {src.split("/").pop()}…</div>;

  const fmt = (v: unknown) => {
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(4)));
    return v == null || v === "" ? "—" : String(v);
  };
  const cell: CSSProperties = { padding: "8px 12px", fontSize: 13, borderBottom: `1px solid ${C.divider}`, whiteSpace: "nowrap" };
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const av = a[sort.col], bv = b[sort.col];
        if (typeof av === "number" && typeof bv === "number") return (av - bv) * sort.dir;
        return String(av).localeCompare(String(bv)) * sort.dir;
      })
    : rows;
  const clickSort = (c: string) => setSort((s) => (s && s.col === c ? { col: c, dir: (s.dir * -1) as 1 | -1 } : { col: c, dir: 1 }));
  return (
    <div style={{ overflowX: "auto", maxHeight: 460, overflowY: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={c} onClick={() => clickSort(c)} title="Click to sort" style={{ ...cell, position: "sticky", top: 0, background: "#fff", borderBottom: `2px solid ${C.navy}`, fontFamily: i === 0 ? SANS : MONO, fontWeight: 600, color: C.navy, textAlign: i === 0 ? "left" : "right", textTransform: "uppercase", letterSpacing: "0.03em", fontSize: 11.5, cursor: "pointer", userSelect: "none" }}>
                {c}{sort?.col === c ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, ri) => (
            <tr key={ri} style={highlight?.(r) ? { background: C.winnerTint } : undefined}>
              {cols.map((c, ci) => {
                const v = r[c];
                const neg = typeof v === "number" && v < 0;
                return (
                  <td key={c} style={{ ...cell, fontFamily: ci === 0 ? SANS : MONO, textAlign: ci === 0 ? "left" : "right", color: neg ? C.red : ci === 0 ? C.textPrimary : C.textBody, fontWeight: ci === 0 ? 600 : 400 }}>{fmt(v)}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LineSwatch({ color }: { color: string }) {
  return <span style={{ display: "inline-block", width: 16, height: 3, background: color, borderRadius: 2, marginRight: 6, verticalAlign: "middle" }} />;
}

// ============================================================================
// CHARTS
// ============================================================================

function AblationChart() {
  const W = 760, H = 340, mL = 48, mR = 16, mT = 16, mB = 84;
  const plotW = W - mL - mR, plotH = H - mT - mB;
  const yMin = -0.08, yMax = 0.24;
  const y = (v: number) => mT + plotH * (1 - (v - yMin) / (yMax - yMin));
  const gridVals = [-0.05, 0, 0.05, 0.1, 0.15, 0.2];
  const groupW = plotW / ABLATION.length;
  const barW = groupW * 0.24;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {gridVals.map((v) => (
        <g key={v}>
          <line x1={mL} x2={W - mR} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.zero : C.grid} strokeWidth={v === 0 ? 1.5 : 1} />
          <text x={mL - 8} y={y(v) + 3.5} textAnchor="end" fontFamily={MONO} fontSize={10.5} fill={C.muted}>{v.toFixed(2)}</text>
        </g>
      ))}
      {ABLATION.map((d, i) => {
        const cx = mL + groupW * i + groupW / 2;
        const improved = d.full >= d.base;
        const fullColor = improved ? C.navy : C.red;
        const bars = [
          { v: d.base, x: cx - (barW + 5), color: C.steel },
          { v: d.full, x: cx + 5, color: fullColor },
        ];
        return (
          <g key={d.model}>
            {bars.map((b, j) => {
              const top = Math.min(y(b.v), y(0));
              const h = Math.abs(y(b.v) - y(0));
              const labelY = b.v >= 0 ? y(b.v) - 6 : y(b.v) + 14;
              return (
                <g key={j}>
                  <rect x={b.x} y={top} width={barW} height={h} rx={2} fill={b.color} style={{ cursor: "pointer" }}>
                    <title>{d.model} — {j === 0 ? "market-only" : "+ sentiment"}: MCC {b.v.toFixed(3)} ({d.effect})</title>
                  </rect>
                  <text x={b.x + barW / 2} y={labelY} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={600} fill={b.color}>
                    {b.v.toFixed(3)}
                  </text>
                </g>
              );
            })}
            <text x={cx} y={H - 50} textAnchor="middle" fontFamily={SANS} fontSize={13.5} fontWeight={600} fill={C.textPrimary}>{d.model}</text>
            <text x={cx} y={H - 32} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={600} letterSpacing="0.04em" fill={d.effect === "IMPROVED" ? C.blue : C.red}>
              {d.effect}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ThresholdChart() {
  const W = 760, H = 300, mL = 48, mR = 18, mT = 18, mB = 46;
  const plotW = W - mL - mR, plotH = H - mT - mB;
  const yMax = 0.30;
  const x = (i: number) => mL + (plotW * i) / (THRESHOLDS.length - 1);
  const y = (v: number) => mT + plotH * (1 - v / yMax);
  const pts = THRESH_MCC.map((v, i) => [x(i), y(v)]);
  const linePath = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const areaPath = `${linePath} L${x(THRESHOLDS.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {[0, 0.1, 0.2, 0.3].map((v) => (
        <g key={v}>
          <line x1={mL} x2={W - mR} y1={y(v)} y2={y(v)} stroke={C.grid} strokeWidth={1} />
          <text x={mL - 8} y={y(v) + 3.5} textAnchor="end" fontFamily={MONO} fontSize={10.5} fill={C.muted}>{v.toFixed(2)}</text>
        </g>
      ))}
      <path d={areaPath} fill={C.blue} opacity={0.08} />
      <path d={linePath} fill="none" stroke={C.blue} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => {
        const peak = i === PEAK_IDX;
        return <circle key={i} cx={p[0]} cy={p[1]} r={peak ? 5.5 : 3} fill={peak ? C.navy : C.blue} style={{ cursor: "pointer" }}><title>threshold {THRESHOLDS[i].toFixed(2)} → MCC {THRESH_MCC[i].toFixed(3)}</title></circle>;
      })}
      <g transform={`translate(${x(PEAK_IDX) - 44}, ${y(THRESH_MCC[PEAK_IDX]) - 30})`}>
        <rect width={88} height={22} rx={5} fill={C.navy} />
        <text x={44} y={15} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill="#fff">0.270 @ 0.48</text>
      </g>
      {THRESHOLDS.map((t, i) => (
        <text key={i} x={x(i)} y={H - 24} textAnchor="middle" fontFamily={MONO} fontSize={10.5} fontWeight={i === PEAK_IDX ? 600 : 400} fill={i === PEAK_IDX ? C.navy : C.muted}>
          {t.toFixed(2)}
        </text>
      ))}
    </svg>
  );
}

function ShapStackChart() {
  const W = 760, labelW = 118, mR = 14, mT = 8, rowH = 38, gap = 22;
  const trackW = W - labelW - mR;
  const H = mT + SHAP_GROUPS.length * (rowH + gap);
  const segDefs = [
    { key: "price" as const, color: C.navy, text: "#fff" },
    { key: "sentiment" as const, color: C.blue, text: "#fff" },
    { key: "technical" as const, color: C.ice, text: C.navy },
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {SHAP_GROUPS.map((d, i) => {
        const yTop = mT + i * (rowH + gap);
        const total = d.price + d.sentiment + d.technical;
        let xCur = labelW;
        return (
          <g key={d.model}>
            <text x={labelW - 10} y={yTop + rowH / 2 + 4} textAnchor="end" fontFamily={SANS} fontSize={13.5} fontWeight={600} fill={C.textPrimary}>{d.model}</text>
            {segDefs.map((s, j) => {
              const val = d[s.key];
              const segW = (trackW * val) / total;
              const xStart = xCur;
              xCur += segW;
              const isFirst = j === 0;
              return (
                <g key={s.key}>
                  <rect x={xStart} y={yTop} width={segW} height={rowH} fill={s.color} rx={isFirst ? 4 : 0} style={{ cursor: "pointer" }}>
                    <title>{d.model} — {s.key === "price" ? "Price/Macro" : s.key === "sentiment" ? "Sentiment" : "Technical"}: {val.toFixed(1)}%</title>
                  </rect>
                  {segW > 36 && (
                    <text x={xStart + segW / 2} y={yTop + rowH / 2 + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={s.text}>
                      {val.toFixed(1)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function EquityChart() {
  const W = 760, H = 320, mL = 46, mR = 78, mT = 18, mB = 38;
  const plotW = W - mL - mR, plotH = H - mT - mB;
  const yMin = -14, yMax = 20;
  const n = EQ_STRATEGY.length;
  const x = (i: number) => mL + (plotW * i) / (n - 1);
  const y = (v: number) => mT + plotH * (1 - (v - yMin) / (yMax - yMin));
  const path = (arr: number[]) => arr.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const xLabels: Record<number, string> = { 0: "Jan", 3: "Apr", 6: "Jul", 9: "Oct", 12: "Dec" };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {[-10, 0, 10, 20].map((v) => (
        <g key={v}>
          <line x1={mL} x2={W - mR} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.zero : C.grid} strokeWidth={v === 0 ? 1.5 : 1} />
          <text x={mL - 8} y={y(v) + 3.5} textAnchor="end" fontFamily={MONO} fontSize={10.5} fill={C.muted}>{v > 0 ? `+${v}%` : `${v}%`}</text>
        </g>
      ))}
      {Object.entries(xLabels).map(([i, lbl]) => (
        <text key={i} x={x(Number(i))} y={H - 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={C.muted}>{lbl}</text>
      ))}
      <path d={path(EQ_BENCH)} fill="none" stroke={C.steel} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(EQ_STRATEGY)} fill="none" stroke={C.navy} strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />
      {EQ_STRATEGY.map((v, i) => (
        <circle key={"s" + i} cx={x(i)} cy={y(v)} r={6} fill="transparent" style={{ cursor: "pointer" }}><title>Strategy month {i}: {v > 0 ? "+" : ""}{v.toFixed(1)}%</title></circle>
      ))}
      {EQ_BENCH.map((v, i) => (
        <circle key={"b" + i} cx={x(i)} cy={y(v)} r={6} fill="transparent" style={{ cursor: "pointer" }}><title>Buy-and-hold month {i}: {v > 0 ? "+" : ""}{v.toFixed(1)}%</title></circle>
      ))}
      <circle cx={x(n - 1)} cy={y(EQ_BENCH[n - 1])} r={4} fill={C.steel} />
      <circle cx={x(n - 1)} cy={y(EQ_STRATEGY[n - 1])} r={4} fill={C.navy} />
      <text x={x(n - 1) + 8} y={y(EQ_STRATEGY[n - 1]) + 4} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={C.navy}>+17.8%</text>
      <text x={x(n - 1) + 8} y={y(EQ_BENCH[n - 1]) + 4} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={C.faint}>+6.9%</text>
    </svg>
  );
}

// ============================================================================
// VIEWS
// ============================================================================

function Overview() {
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px,1fr))", gap: 16, marginBottom: 20 }}>
        {KPIS.map((k) => (
          <div key={k.label} style={{ ...card, padding: "22px 22px 20px" }}>
            <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 46, lineHeight: 1, letterSpacing: "-0.02em", color: k.color }}>
              {k.num}
              {k.suffix && <span style={{ fontSize: 26 }}>{k.suffix}</span>}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 12, color: C.textPrimary }}>{k.label}</div>
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, marginTop: 3 }}>{k.sub}</div>
          </div>
        ))}
      </div>
      <div className="ov-grid" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 20, alignItems: "stretch" }}>
        <div style={{ ...card, padding: "24px 26px" }}>
          <h3 style={{ ...sectionTitle, marginBottom: 16 }}>Key findings</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
            {FINDINGS.map((f, i) => (
              <div key={i} style={{ display: "flex", gap: 13 }}>
                <span style={{ flex: "0 0 24px", width: 24, height: 24, background: C.ice, color: C.navy, borderRadius: 6, fontFamily: MONO, fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                <span style={{ fontSize: 14, lineHeight: 1.5, color: C.textBody }}>{f}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...navyPanel, padding: 26, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.ice, marginBottom: 14 }}>Timing audit · Headline finding</div>
          <div style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 600, lineHeight: 1.22, color: "#fff", marginBottom: 14 }}>The edge was a timing effect.</div>
          <div style={{ fontSize: 14, lineHeight: 1.55, color: C.onNavyBody }}>
            Restricted to what is known at the Bursa close, pooled MCC falls from <strong style={{ color: "#fff" }}>0.192</strong> to <strong style={{ color: "#fff" }}>0.045</strong>. Explanations could not reveal this. <em style={{ color: C.ice }}>Check every input’s timestamp, and test every explanation out of sample.</em>
          </div>
        </div>
      </div>
    </>
  );
}

function Models() {
  const [view, setView] = useState<"chart" | "table">("chart");
  const td: CSSProperties = { padding: "10px 12px", fontSize: 14 };
  const num: CSSProperties = { ...td, textAlign: "right", fontFamily: MONO };
  return (
    <div style={{ ...card, padding: "26px 28px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <h3 style={sectionTitle}>Model comparison</h3>
        <ViewToggle view={view} setView={setView} />
      </div>
      <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 18 }}>
        {view === "table"
          ? "Full out-of-sample 2024 metrics for every model, straight from evaluation_results.csv."
          : "RQ2 · which model is most robust? Out-of-sample 2024 test, full feature set, ranked by MCC — Random Forest is strongest; XGBoost over-fits and the LSTM is data-starved."}
      </div>
      {view === "table" ? (
        <CsvTable src="/data/eval/evaluation_results.csv" highlight={(r) => r.model === "random_forest"} />
      ) : (
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${C.navy}` }}>
            <th style={{ ...td, textAlign: "left", fontWeight: 600, color: C.navy }}>Model</th>
            <th style={{ ...num, fontWeight: 600, color: C.navy }}>Accuracy</th>
            <th style={{ ...num, fontWeight: 600, color: C.navy }}>ROC-AUC</th>
            <th style={{ ...num, fontWeight: 600, color: C.navy }}>MCC</th>
            <th style={{ ...td, textAlign: "left", fontWeight: 600, color: C.navy, width: 200 }}>MCC (vs 0.30)</th>
          </tr>
        </thead>
        <tbody>
          {MODELS.map((m) => (
            <tr key={m.name} style={m.winner ? { background: C.winnerTint, borderLeft: `3px solid ${C.navy}` } : undefined}>
              <td style={{ ...td, color: C.textPrimary }}>
                {m.name}
                {m.winner && (
                  <span style={{ display: "inline-block", marginLeft: 8, background: C.navy, color: "#fff", fontFamily: MONO, fontSize: 10, fontWeight: 600, letterSpacing: "0.06em", padding: "3px 7px", borderRadius: 5 }}>STRONGEST</span>
                )}
                {m.note && <span style={{ fontSize: 12, color: C.muted }}>{m.note}</span>}
              </td>
              <td style={num}>{m.acc}</td>
              <td style={num}>{m.roc}</td>
              <td style={{ ...num, color: m.winner ? C.navy : C.textPrimary, fontWeight: m.winner ? 600 : 400 }}>{m.mcc.toFixed(3)}</td>
              <td style={td}>
                <div style={{ height: 9, background: C.grid, borderRadius: 5 }}>
                  <div style={{ height: "100%", width: `${Math.max(0, (m.mcc / 0.3) * 100)}%`, background: m.fill, borderRadius: 5 }} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      )}
      <div style={{ fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 14, marginTop: 14, lineHeight: 1.5 }}>
        All models clear the 51.4% majority baseline, but MCC stays low — directional movement of the index is only marginally predictable. ROC-AUC near 0.5 for the LSTM confirms it is close to random on this data volume.
      </div>
    </div>
  );
}

function Ablation() {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <>
      <div style={{ ...navyPanel, padding: "22px 26px", display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={{ fontFamily: SERIF, fontSize: 23, fontWeight: 600, color: "#fff" }}>Sentiment degraded 3 of 4 models.</div>
        <div style={{ fontSize: 13, color: C.onNavyBody, flex: 1, minWidth: 240, lineHeight: 1.5 }}>
          RQ1 · Comparing each model's MCC with market-only features versus market + headline-news sentiment. Only Random Forest improved; XGBoost collapsed below chance.
        </div>
      </div>
      <div style={{ ...card, padding: "24px 26px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <h3 style={sectionTitle}>MCC — without vs with sentiment</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {view === "chart" && (
              <div style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>
                <Swatch color={C.steel} />Market-only <span style={{ marginLeft: 14 }}><Swatch color={C.navy} />+ Sentiment</span>
              </div>
            )}
            <ViewToggle view={view} setView={setView} />
          </div>
        </div>
        {view === "chart" ? (
          <AblationChart />
        ) : (
          <CsvTable src="/data/eval/ablation_results.csv" highlight={(r) => r.model === "random_forest" && r.feature_set === "baseline"} />
        )}
        <div style={{ fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 14, marginTop: 6, lineHeight: 1.5 }}>
          {view === "table"
            ? "Full ablation grid: each model under baseline (market-only), full (+ sentiment), and sentiment-only feature sets."
            : "Darker bars falling below their lighter counterpart indicate degradation; bars below the zero line are worse than random. Sentiment-only feature sets sat at chance throughout (MCC −0.05 to +0.09), confirming the signal carries little standalone information."}
        </div>
      </div>
    </>
  );
}

function Improvement() {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))", gap: 16, marginBottom: 20 }}>
        <div style={{ ...card, padding: "22px 22px" }}>
          <div style={{ textTransform: "uppercase", fontSize: 12, fontWeight: 600, color: C.muted, letterSpacing: "0.04em" }}>Baseline LogReg</div>
          <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 600, color: C.muted, marginTop: 8 }}>0.112</div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>default 0.50 threshold</div>
        </div>
        <div style={{ ...card, padding: "22px 22px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 30, fontWeight: 600, color: C.blue }}>→</span>
        </div>
        <div style={{ ...navyPanel, padding: "22px 22px" }}>
          <div style={{ textTransform: "uppercase", fontSize: 12, fontWeight: 600, color: C.ice, letterSpacing: "0.04em" }}>Tuned · threshold 0.48</div>
          <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 600, color: "#fff", marginTop: 8 }}>0.270</div>
          <div style={{ fontSize: 12, color: C.onNavyBody, marginTop: 4 }}>accuracy 63.3% · market features, no sentiment</div>
        </div>
      </div>
      <div style={{ ...card, padding: "24px 26px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <h3 style={sectionTitle}>Decision-threshold sweep</h3>
          <ViewToggle view={view} setView={setView} />
        </div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 8 }}>
          Logistic Regression on market-only features. Shifting the classification threshold from 0.50 to 0.48 trades a little precision for recall on up-moves, peaking test MCC at 0.270.
        </div>
        {view === "chart" ? (
          <ThresholdChart />
        ) : (
          <CsvTable src="/data/eval/phase9_improvement.csv" highlight={(r) => r.trial === "baseline+thresh" && r.model === "logreg"} />
        )}
        <div style={{ fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 14, marginTop: 6, lineHeight: 1.5 }}>
          {view === "table"
            ? "Every improvement trial (feature set × model × threshold), ranked by MCC in the pipeline. The highlighted row is the best configuration (LogReg, baseline + tuned threshold, MCC 0.270)."
            : "The gain comes from calibration, not new information — the same market features, decided at a better operating point. This remains the single best configuration found across all trials."}
        </div>
      </div>
    </>
  );
}

// Horizontal top-feature SHAP bar chart, colored by feature group.
function TopFeaturesChart({ model }: { model: ShapModel }) {
  const data = TOP_FEATURES[model];
  const W = 760, labelW = 196, mR = 46, mT = 6, rowH = 26, gap = 12;
  const trackW = W - labelW - mR;
  const H = mT + data.length * (rowH + gap);
  const maxPct = Math.max(...data.map((d) => d.pct));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {data.map((d, i) => {
        const yTop = mT + i * (rowH + gap);
        const w = (trackW * d.pct) / maxPct;
        const name = FEATURE_LABEL[d.f] ?? d.f;
        const dominant = i === 0;
        return (
          <g key={d.f}>
            <text x={labelW - 10} y={yTop + rowH / 2 + 4} textAnchor="end" fontFamily={SANS} fontSize={12.5} fontWeight={dominant ? 700 : 500} fill={dominant ? C.navy : C.textBody}>{name}</text>
            <rect x={labelW} y={yTop} width={trackW} height={rowH} rx={4} fill="#f3f6fc" />
            <rect x={labelW} y={yTop} width={w} height={rowH} rx={4} fill={GRP_COLOR[d.g]} style={{ cursor: "pointer" }}>
              <title>{name} ({d.g === "price_macro" ? "Price/Macro" : d.g === "sentiment" ? "Sentiment" : "Technical"}): {d.pct.toFixed(1)}% of |SHAP|</title>
            </rect>
            <text x={labelW + w + 8} y={yTop + rowH / 2 + 4} fontFamily={MONO} fontSize={12} fontWeight={dominant ? 700 : 600} fill={dominant ? C.navy : C.muted}>{d.pct.toFixed(1)}%</text>
          </g>
        );
      })}
    </svg>
  );
}

// Attribution (SHAP sentiment share) vs predictive value (ablation MCC delta).
function AttributionPanel() {
  const maxShare = 60;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: "128px 1fr 132px", alignItems: "center", gap: 12, fontSize: 11, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>
        <span>Model</span>
        <span>SHAP attributes to sentiment</span>
        <span style={{ textAlign: "right" }}>Ablation MCC Δ</span>
      </div>
      {ATTR_VS_PRED.map((d) => {
        const w = (d.share / maxShare) * 100;
        const good = d.delta > 0;
        return (
          <div key={d.model} style={{ display: "grid", gridTemplateColumns: "128px 1fr 132px", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>{d.model}</span>
            <div style={{ position: "relative", height: 22, background: "#f3f6fc", borderRadius: 5 }}>
              <div style={{ position: "absolute", inset: 0, width: `${w}%`, background: C.blue, borderRadius: 5 }} />
              <span style={{ position: "absolute", left: 8, top: 3, fontFamily: MONO, fontSize: 12, fontWeight: 600, color: w > 18 ? "#fff" : C.muted }}>{d.share.toFixed(1)}%</span>
            </div>
            <span style={{ textAlign: "right", fontFamily: MONO, fontSize: 14, fontWeight: 600, color: good ? C.navy : C.red }}>
              {d.delta > 0 ? "+" : "−"}{Math.abs(d.delta).toFixed(3)}
            </span>
          </div>
        );
      })}
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5, marginTop: 4 }}>
        High SHAP attribution to sentiment (blue) buys <strong>no predictive value</strong>: removing it leaves MCC unchanged or better (Δ ≤ 0) for every model except Random Forest, where the gain is marginal.
      </div>
    </div>
  );
}

function Explainability() {
  const [model, setModel] = useState<ShapModel>("xgboost");
  const [topView, setTopView] = useState<"chart" | "table">("chart");
  const [grpView, setGrpView] = useState<"chart" | "table">("chart");
  const beeswarm = model === "lstm" ? "" : `/data/shap/${model}_beeswarm.png`;
  const bar = model === "lstm" ? "" : `/data/shap/${model}_bar.png`;
  const modelLabel = SHAP_MODELS.find((m) => m.key === model)!.label;
  const pillRow = (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {SHAP_MODELS.map((m) => {
        const active = m.key === model;
        return (
          <button key={m.key} onClick={() => setModel(m.key)} style={{ padding: "6px 12px", borderRadius: 7, border: `1px solid ${active ? C.navy : C.cardBorder}`, background: active ? C.navy : "#fff", color: active ? "#fff" : C.muted, fontFamily: SANS, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>{m.label}</button>
        );
      })}
    </div>
  );
  return (
    <>
      {/* Key callout */}
      <div className="explain-callout" style={{ ...navyPanel, padding: "24px 26px", display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 24, alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.ice, marginBottom: 12 }}>RQ3 · Key callout</div>
          <div style={{ fontFamily: SERIF, fontSize: 25, fontWeight: 600, color: "#fff", lineHeight: 1.22, marginBottom: 12 }}>Attribution is not predictive value.</div>
          <div style={{ fontSize: 14, color: C.onNavyBody, lineHeight: 1.55 }}>
            SHAP attributes a large share of importance to sentiment, yet ablation proved it adds nothing. A feature can dominate the explanation of a model that has learned little.
          </div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {[{ v: "24.6–51.4%", c: "SHAP importance on sentiment" }, { v: "≈ 0", c: "added predictive value (ablation)" }].map((t) => (
            <div key={t.c} style={{ flex: 1, background: "rgba(255,255,255,.08)", borderRadius: 10, padding: 16, textAlign: "center" }}>
              <div style={{ fontFamily: MONO, fontSize: 30, fontWeight: 600, color: "#fff" }}>{t.v}</div>
              <div style={{ color: C.ice, fontSize: 12, marginTop: 6, lineHeight: 1.4 }}>{t.c}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Attribution vs predictive value — the RQ3 argument made visual */}
      <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
        <h3 style={sectionTitle}>Attribution vs predictive value</h3>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 16 }}>
          For each model: how much SHAP credits to sentiment, set against what ablation says removing sentiment actually costs.
        </div>
        <AttributionPanel />
      </div>

      {/* Top features — what really drives each model */}
      <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <h3 style={sectionTitle}>Top features by SHAP importance</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {pillRow}
            {model !== "lstm" && <ViewToggle view={topView} setView={setTopView} />}
          </div>
        </div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 14 }}>
          {model === "lstm" ? (
            <>LSTM SHAP was computed at feature-group level only (KernelExplainer on flattened windows; near-chance model) — no per-feature ranking is produced. Pick another model.</>
          ) : (
            <><strong style={{ color: C.textPrimary }}>{FEATURE_LABEL.brent_return}</strong> dominates {modelLabel} — roughly 3× the next feature — while sentiment features form a weak scattered tail.</>
          )}
        </div>
        {model === "lstm" ? (
          <div style={{ height: 150, background: "repeating-linear-gradient(135deg,#f3f6fc 0 10px,#e9eef8 10px 20px)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 24px", fontFamily: MONO, fontSize: 11, lineHeight: 1.5, color: C.faint }}>
            no per-feature SHAP for LSTM — group-level attribution only
          </div>
        ) : topView === "chart" ? (
          <TopFeaturesChart model={model} />
        ) : (
          <CsvTable src="/data/xai/shap_feature_importance.csv" highlight={(r) => r.feature === "brent_return"} />
        )}
        {model !== "lstm" && (
          <div style={{ display: "flex", gap: 16, fontSize: 12, fontWeight: 600, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 12, marginTop: 4 }}>
            <span><Swatch color={GRP_COLOR.price_macro} />Price / Macro</span>
            <span><Swatch color={GRP_COLOR.sentiment} />Sentiment</span>
            <span><Swatch color={GRP_COLOR.technical} />Technical</span>
          </div>
        )}
      </div>

      {/* Grouped importance (secondary, kept for the per-model overview) */}
      <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <h3 style={sectionTitle}>Grouped SHAP importance by feature group</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {grpView === "chart" && (
              <div style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>
                <Swatch color={C.navy} />Price / Macro <span style={{ marginLeft: 12 }}><Swatch color={C.blue} />Sentiment</span> <span style={{ marginLeft: 12 }}><Swatch color={C.ice} />Technical</span>
              </div>
            )}
            <ViewToggle view={grpView} setView={setGrpView} />
          </div>
        </div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 8 }}>
          Share of total |SHAP| per model. Sentiment's group share looks large, but it is the sum of many individually weak features — none rivals the single Brent crude term above.
        </div>
        {grpView === "chart" ? (
          <ShapStackChart />
        ) : (
          <CsvTable src="/data/xai/shap_grouped_importance.csv" />
        )}
      </div>

      {/* Beeswarm — one large readable plot, model-selected */}
      <div style={{ ...card, padding: "24px 26px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <h3 style={sectionTitle}>SHAP detail — {modelLabel}</h3>
          {pillRow}
        </div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 14 }}>Saved per-prediction beeswarm and mean-|SHAP| bar from the pipeline.</div>
        {beeswarm ? (
          <div className="bt-grid" style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16 }}>
            <div style={{ border: `1px solid ${C.cardBorder}`, borderRadius: 10, overflow: "hidden" }}>
              <img src={beeswarm} alt={`${modelLabel} SHAP beeswarm`} style={{ width: "100%", display: "block", background: "#fff" }} />
              <div style={{ fontSize: 12, fontWeight: 600, color: C.navy, padding: "8px 12px" }}>Beeswarm</div>
            </div>
            <div style={{ border: `1px solid ${C.cardBorder}`, borderRadius: 10, overflow: "hidden" }}>
              <img src={bar} alt={`${modelLabel} SHAP bar`} style={{ width: "100%", display: "block", background: "#fff" }} />
              <div style={{ fontSize: 12, fontWeight: 600, color: C.navy, padding: "8px 12px" }}>Mean |SHAP|</div>
            </div>
          </div>
        ) : (
          <div style={{ height: 170, background: "repeating-linear-gradient(135deg,#f3f6fc 0 10px,#e9eef8 10px 20px)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 24px", fontFamily: MONO, fontSize: 11, lineHeight: 1.5, color: C.faint }}>
            no beeswarm for LSTM — SHAP computed at feature-group level only (KernelExplainer on flattened windows; near-chance model)
          </div>
        )}
      </div>
    </>
  );
}

function Backtest() {
  const statVal: CSSProperties = { fontFamily: MONO, fontSize: 22, fontWeight: 600 };
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <>
      <div className="bt-grid" style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 20, marginBottom: 20 }}>
        <div style={{ ...card, padding: "24px 26px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
            <h3 style={sectionTitle}>2024 equity curve</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              {view === "chart" && (
                <div style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>
                  <LineSwatch color={C.navy} />Strategy <span style={{ marginLeft: 12 }}><LineSwatch color={C.steel} />Buy-and-hold</span>
                </div>
              )}
              <ViewToggle view={view} setView={setView} />
            </div>
          </div>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 8 }}>Random Forest signal · long-flat · 10 bps cost per trade.</div>
          {view === "chart" ? (
            <EquityChart />
          ) : (
            <CsvTable src="/data/eval/backtest_results.csv" highlight={(r) => r.model === "random_forest" && r.strategy === "long_flat" && r.cost_bps === 10} />
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ ...navyPanel, padding: "18px 20px" }}>
            <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: C.ice }}>STRATEGY · 2024</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 12px", marginTop: 12 }}>
              {[["+17.8%", "Net return"], ["2.58", "Sharpe"], ["−3.4%", "Max drawdown"], ["93", "Trades"]].map(([v, c]) => (
                <div key={c}>
                  <div style={{ ...statVal, color: "#fff" }}>{v}</div>
                  <div style={{ fontSize: 11, color: C.ice, marginTop: 2 }}>{c}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ ...card, padding: "18px 20px" }}>
            <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: C.muted }}>BUY-AND-HOLD · 2024</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 12px", marginTop: 12 }}>
              {[["+6.9%", "Net return"], ["−12.4%", "Max drawdown"]].map(([v, c]) => (
                <div key={c}>
                  <div style={{ ...statVal, color: C.navy }}>{v}</div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{c}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div style={{ background: C.caveatBg, border: `1px solid ${C.caveatBorder}`, borderRadius: 12, padding: "18px 22px", display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 20 }}>
        <span style={{ background: C.red, color: "#fff", fontFamily: MONO, fontSize: 10, fontWeight: 600, letterSpacing: "0.06em", padding: "4px 9px", borderRadius: 5, flexShrink: 0 }}>CAVEAT</span>
        <div style={{ fontSize: 13.5, lineHeight: 1.55, color: C.caveatText }}>
          <strong>Single-year sanity check, not a strategy.</strong> The backtest covers one year (2024) and the strategy is in cash for much of it, so the drawdown and Sharpe are not robust out-of-period estimates. It demonstrates the signal is tradeable in principle — nothing more.
        </div>
      </div>
      <div style={{ ...card, padding: "20px 24px" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: C.blue, textTransform: "uppercase", letterSpacing: "0.06em" }}>Robustness · examiner-requested re-run</div>
        <div style={{ fontSize: 13.5, lineHeight: 1.55, color: C.textBody, marginTop: 8 }}>
          Re-running the full pipeline at a <strong>weekly horizon</strong> pushed every model to chance (MCC −0.08 to −0.13). This confirms the central no-sentiment finding holds across horizons — the headline result is not an artifact of the daily framing.
        </div>
      </div>
    </>
  );
}

// Weekly-horizon MCC bars — all negative, dropping below the zero line.
function WeeklyMccChart() {
  const W = 760, H = 280, mL = 48, mR = 16, mT = 30, mB = 50;
  const plotW = W - mL - mR, plotH = H - mT - mB;
  const yMin = -0.16, yMax = 0.04;
  const y = (v: number) => mT + plotH * (1 - (v - yMin) / (yMax - yMin));
  const grid = [0.0, -0.04, -0.08, -0.12, -0.16];
  const groupW = plotW / WEEKLY_MCC.length;
  const barW = groupW * 0.42;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      {grid.map((v) => (
        <g key={v}>
          <line x1={mL} x2={W - mR} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.zero : C.grid} strokeWidth={v === 0 ? 1.5 : 1} />
          <text x={mL - 8} y={y(v) + 3.5} textAnchor="end" fontFamily={MONO} fontSize={10.5} fill={C.muted}>{v.toFixed(2)}</text>
        </g>
      ))}
      {WEEKLY_MCC.map((d, i) => {
        const cx = mL + groupW * i + groupW / 2;
        const top = y(0), h = y(d.mcc) - y(0);
        return (
          <g key={d.model}>
            <rect x={cx - barW / 2} y={top} width={barW} height={h} rx={2} fill={C.red} style={{ cursor: "pointer" }}><title>{d.model}: T+5 MCC {d.mcc.toFixed(3)} (below chance)</title></rect>
            <text x={cx} y={y(d.mcc) + 15} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={600} fill={C.red}>{d.mcc.toFixed(3)}</text>
            <text x={cx} y={H - 28} textAnchor="middle" fontFamily={SANS} fontSize={13} fontWeight={600} fill={C.textPrimary}>{d.model}</text>
          </g>
        );
      })}
      <text x={mL} y={16} fontFamily={MONO} fontSize={11} fontWeight={600} fill={C.muted}>MCC (0 = chance) — every model below the line</text>
    </svg>
  );
}

function Weekly() {
  const [mccView, setMccView] = useState<"chart" | "table">("chart");
  const statVal: CSSProperties = { fontFamily: MONO, fontSize: 22, fontWeight: 600 };
  return (
    <>
      <div style={{ ...navyPanel, padding: "22px 26px", display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={{ fontFamily: SERIF, fontSize: 23, fontWeight: 600, color: "#fff" }}>The finding holds at T+5.</div>
        <div style={{ fontSize: 13, color: C.onNavyBody, flex: 1, minWidth: 240, lineHeight: 1.5 }}>
          Examiner-requested robustness check: re-run the whole pipeline forecasting the 5-day-ahead cumulative return (a 5-day forward window, 5-day embargo at split boundaries, non-overlapping weekly backtest). If the daily edge were real signal, it should survive a longer horizon.
        </div>
      </div>

      <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <h3 style={sectionTitle}>T+5 classification — MCC by model</h3>
          <ViewToggle view={mccView} setView={setMccView} />
        </div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 8 }}>
          At the weekly horizon every model collapses to <strong>below chance</strong> (MCC −0.08 to −0.13). The weak daily edge does not generalise — it was specific to the daily framing.
        </div>
        {mccView === "chart" ? <WeeklyMccChart /> : <CsvTable src="/data/eval/weekly_results.csv" />}
      </div>

      <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
        <h3 style={sectionTitle}>T+5 ablation — sentiment still does not help</h3>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 12 }}>
          Baseline (market-only), full (+ sentiment), and sentiment-only feature sets at the weekly horizon — all sit at or below chance, consistent with the daily RQ1 result.
        </div>
        <CsvTable src="/data/eval/weekly_ablation.csv" />
      </div>

      <div className="bt-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div style={{ ...navyPanel, padding: "20px 22px" }}>
          <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: C.ice }}>T+5 BACKTEST · 47 WEEKS</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 12px", marginTop: 12 }}>
            {[["−1.35%", "RF strategy"], ["+5.24%", "Buy-and-hold"], ["−0.17", "RF Sharpe"], ["−10.8%", "RF max drawdown"]].map(([v, c]) => (
              <div key={c}><div style={{ ...statVal, color: String(v).startsWith("−") ? C.ice : "#fff" }}>{v}</div><div style={{ fontSize: 11, color: C.ice, marginTop: 2 }}>{c}</div></div>
            ))}
          </div>
        </div>
        <div style={{ ...card, padding: "20px 24px", display: "flex", alignItems: "center" }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.55, color: C.textBody }}>
            At T+5 the strategy actually <strong>loses</strong> (−1.35%) and trails buy-and-hold. Taken with the classification and ablation results above, the weekly horizon confirms the central conclusion: <strong>the directional edge and the sentiment signal are both fragile</strong> — the honest daily result is not hiding a stronger effect at a longer horizon.
          </div>
        </div>
      </div>
    </>
  );
}

function Data() {
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px,1fr))", gap: 16, marginBottom: 20 }}>
        {DATA_KPIS.map((k) => (
          <div key={k.label} style={{ ...card, padding: "22px 22px 20px" }}>
            <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: 38, lineHeight: 1, letterSpacing: "-0.02em", color: C.navy }}>{k.num}</div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 12, color: C.textPrimary }}>{k.label}</div>
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, marginTop: 3 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="ov-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        <div style={{ ...card, padding: "24px 26px" }}>
          <h3 style={sectionTitle}>Three streams, five sources</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
            {DATA_SOURCES.map((s, i) => (
              <div key={s.stream} style={{ display: "flex", gap: 13 }}>
                <span style={{ flex: "0 0 24px", width: 24, height: 24, background: C.ice, color: C.navy, borderRadius: 6, fontFamily: MONO, fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                <div><div style={{ fontSize: 14, fontWeight: 600, color: C.textPrimary }}>{s.stream}</div><div style={{ fontSize: 13, color: C.textBody, lineHeight: 1.5, marginTop: 2 }}>{s.detail}</div></div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...card, padding: "24px 26px" }}>
          <h3 style={sectionTitle}>Chronological split — no shuffling</h3>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 12 }}>Time-ordered to prevent look-ahead. Up-day share is balanced (~49–51%), so no SMOTE was applied.</div>
          <DataTableLite head={["Split", "Rows", "Date range", "Up %"]} rows={SPLITS.map((s) => [s.split, String(s.rows), s.dates, s.up])} />
          <div style={{ fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 12, marginTop: 12, lineHeight: 1.5 }}>
            Next-day label · StandardScaler fitted on train only · label-source column excluded · per-feature leakage probe applied.
          </div>
        </div>
      </div>

      <div style={{ ...card, padding: "24px 26px" }}>
        <h3 style={sectionTitle}>Feature catalogue — 29 features</h3>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 16 }}>The full daily feature matrix, grouped. These are the exact columns fed to every model.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px,1fr))", gap: 16 }}>
          {FEATURE_CATALOG.map((g) => (
            <div key={g.group} style={{ border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}><span style={{ width: 11, height: 11, borderRadius: 3, background: g.color, display: "inline-block" }} /><span style={{ fontSize: 13.5, fontWeight: 700, color: C.navy }}>{g.group}</span></div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {g.items.map((f) => <span key={f} style={{ fontFamily: MONO, fontSize: 12, color: C.textBody }}>{f}</span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ============================================================================
// SECOND PHASE: timing audit, sentiment and XAI checks, index sensitivity
// ============================================================================

const FIRST_PHASE: TabKey[] = ["models", "ablation", "explain", "trials", "backtest", "weekly"];

function FirstPhaseNote({ setTab }: { setTab: (t: TabKey) => void }) {
  return (
    <div style={{ background: C.caveatBg, border: `1px solid ${C.caveatBorder}`, borderRadius: 12, padding: "14px 20px", display: "flex", gap: 14, alignItems: "center", marginBottom: 20 }}>
      <span style={{ background: C.red, color: "#fff", fontFamily: MONO, fontSize: 10, fontWeight: 600, letterSpacing: "0.06em", padding: "4px 9px", borderRadius: 5, flexShrink: 0 }}>SAME-DAY</span>
      <div style={{ fontSize: 13.5, lineHeight: 1.5, color: C.caveatText }}>
        First-phase result on the 2024 test, using same-day inputs that include Brent prices settled after the Bursa close.{" "}
        <button onClick={() => setTab("timing")} style={{ border: "none", background: "none", padding: 0, color: C.navy, fontWeight: 600, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", fontSize: "inherit" }}>See the timing audit</button> for the close-safe results.
      </div>
    </div>
  );
}

function Figure({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure style={{ margin: 0 }}>
      <img src={src} alt={alt} style={{ width: "100%", height: "auto", display: "block", borderRadius: 8, border: `1px solid ${C.cardBorder}` }} />
      <figcaption style={{ fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 1.45 }}>{caption}</figcaption>
    </figure>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ ...card, padding: "24px 26px", marginBottom: 20 }}>
      <h3 style={sectionTitle}>{title}</h3>
      {sub && <div style={{ fontSize: 13, color: C.muted, marginTop: 4, marginBottom: 12, lineHeight: 1.5 }}>{sub}</div>}
      {children}
    </div>
  );
}

function Statement({ eyebrow, title, body }: { eyebrow: string; title: string; body: ReactNode }) {
  return (
    <div style={{ ...navyPanel, padding: "22px 26px", marginBottom: 20 }}>
      <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.ice, marginBottom: 10 }}>{eyebrow}</div>
      <div style={{ fontFamily: SERIF, fontSize: 23, fontWeight: 600, color: "#fff", marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 13.5, color: C.onNavyBody, lineHeight: 1.55 }}>{body}</div>
    </div>
  );
}

// Pooled 2022–2024 MCC, default threshold (notebooks 14, 16, 18).
const PROTOCOL_MCC = [
  ["Baseline", "0.192 / 0.045", "0.167 / 0.043", "0.151 / 0.040", "0.123 / 0.047"],
  ["Full (+ sentiment)", "0.132 / 0.091", "0.190 / 0.034", "0.126 / 0.043", "0.028 / −0.021"],
  ["Sentiment only", "−0.040 / 0.086", "−0.035 / −0.012", "0.030 / −0.034", "0.023 / −0.024"],
];

function Timing() {
  return (
    <>
      <Statement eyebrow="Timing audit · RQ2" title="The same-day edge depends on information from after the close."
        body={<>Brent’s day-t settlement is struck in London at about 03:00 MYT on day t+1, after Bursa has closed. The close-safe protocol lags Brent, USD/MYR and every sentiment feature by one trading day, so each input is known when the forecast is made. Pooled LogReg MCC falls from <strong style={{ color: "#fff" }}>0.192</strong> to <strong style={{ color: "#fff" }}>0.045</strong> (paired drop 0.147, 95% CI 0.067–0.227), and none of 26 close-safe configurations is significant after Holm correction.</>} />
      <Panel title="Pooled MCC by protocol — same-day / close-safe" sub="Walk-forward test years 2022, 2023 and 2024 (732 days). All four models tuned per fold; the LSTM over 18 candidates.">
        <DataTableLite head={["Feature set", "LogReg", "Random Forest", "XGBoost", "LSTM"]} rows={PROTOCOL_MCC} />
      </Panel>
      <div className="bt-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        <Panel title="What the same-day signal predicts" sub="LogReg baseline. Next-day return split into the overnight gap and the intraday move after the open.">
          <DataTableLite head={["Measure", "Same-day", "Close-safe"]} rows={[
            ["MCC vs close-to-close", "0.192", "0.045"],
            ["MCC vs overnight gap", "0.195", "0.038"],
            ["MCC vs intraday move", "0.095", "0.031"],
            ["Long/flat from next open", "−5.0%", "−10.3%"],
          ]} />
        </Panel>
        <Panel title="Close-safe backtest, 2022–2024" sub="Long/flat from the day-t close, 10 bps per side. Every Sharpe interval includes zero.">
          <DataTableLite head={["Strategy", "Return", "Sharpe"]} rows={[
            ["Best close-safe (LogReg)", "+0.4%", "0.02"],
            ["Full / LogReg", "−0.4%", "−0.02"],
            ["Baseline / Random Forest", "−9.6%", "−0.46"],
            ["Buy-and-hold", "+19.2%", "0.41"],
          ]} />
        </Panel>
      </div>
      <Panel title="Forecast skill by information protocol" sub="Pooled MCC with 95% block-bootstrap intervals (notebook 14).">
        <Figure src="/data/timing/mcc_by_protocol.png" alt="Pooled MCC by protocol with bootstrap intervals" caption="Same-day configurations sit well above zero; close-safe and no-macro configurations straddle zero." />
      </Panel>
      <Panel title="All pooled results with significance" sub="Click a column to sort. p_holm is the Holm-adjusted permutation p-value.">
        <CsvTable src="/data/timing/timing_pooled_results.csv" highlight={(r) => r.protocol === "close_safe" && r.feature_set === "baseline" && r.model === "logreg" && r.variant === "default"} />
      </Panel>
    </>
  );
}

function Checks() {
  return (
    <>
      <Statement eyebrow="Sentiment & explanations · RQ1, RQ3" title="Sentiment adds no reliable value, and explanations stay confident anyway."
        body={<>Adding sentiment never gives a significant gain: the largest close-safe change is +0.046 for Logistic Regression, with a 95% interval of −0.013 to 0.103. SHAP and LIME still agree closely (rank correlation 0.89–0.96) while no feature has a leave-one-feature-out interval above zero. FinBERT is being validated against 300 manually labelled headlines.</>} />
      <Panel title="Change in pooled MCC when sentiment is added" sub="Paired 10-day block bootstrap, 95% intervals (notebooks 16, 18).">
        <DataTableLite head={["Model", "Same-day", "Close-safe"]} rows={[
          ["LogReg", "−0.061 [−0.152, 0.019]", "+0.046 [−0.013, 0.103]"],
          ["Random Forest", "+0.022 [−0.048, 0.079]", "−0.009 [−0.079, 0.064]"],
          ["XGBoost", "−0.025 [−0.103, 0.060]", "+0.003 [−0.067, 0.069]"],
          ["LSTM", "−0.095 [−0.188, 0.004]", "−0.067 [−0.181, 0.030]"],
        ]} />
      </Panel>
      <div className="bt-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        <Panel title="Lead-lag map" sub="Spearman correlation of each input on day t with the proxy return on day t+k (notebook 17).">
          <Figure src="/data/timing_check/lead_lag.png" alt="Lead-lag correlations for sentiment, Brent and USD/MYR" caption="Sentiment stays at 0.05 or less at every lag. Brent peaks at k = 1 (0.33), the same-day protocol’s target." />
        </Panel>
        <Panel title="Sentiment alignment sweep" sub="Sentiment-only models with sentiment from day t+1 (placebo) to t−3.">
          <Figure src="/data/timing_check/alignment_sweep.png" alt="Sentiment-only MCC by alignment" caption="Even the invalid next-day placebo scores only −0.025 to 0.026." />
        </Panel>
      </div>
      <Panel title="Attribution audit under both protocols" sub="SHAP, LIME and permutation importance compared with leave-one-feature-out (LOFO) retraining (notebooks 13, 16).">
        <DataTableLite head={["Measure (LogReg / RF / XGBoost)", "Same-day", "Close-safe"]} rows={[
          ["Brent SHAP rank, of 29", "1 / 1 / 1", "11 / 15 / 17"],
          ["Brent LOFO change in MCC", "0.112 / 0.134 / 0.104", "−0.001 / −0.022 / 0.002"],
          ["Features with LOFO interval above zero", "1 / 1 / 1", "0 / 0 / 0"],
          ["SHAP vs LIME rank correlation", "0.98 / 0.96 / 0.93", "0.96 / 0.90 / 0.89"],
          ["SHAP vs LOFO rank correlation", "−0.46 / 0.33 / 0.30", "−0.36 / 0.11 / 0.20"],
          ["Sentiment share of SHAP", "49.7% / 29.5% / 26.6%", "49.3% / 36.2% / 24.3%"],
        ]} />
        <div style={{ marginTop: 16 }}>
          <Figure src="/data/close_safe/shap_vs_lofo.png" alt="Close-safe SHAP share against LOFO contribution by model" caption="Close-safe: attribution share (x) against what each feature adds when the model is retrained without it (y)." />
        </div>
      </Panel>
      <Panel title="Close-safe feature audit" sub="Every feature and model. Click a column to sort.">
        <CsvTable src="/data/close_safe/feature_audit.csv" />
      </Panel>
    </>
  );
}

function IndexSensitivity() {
  return (
    <>
      <Statement eyebrow="Robustness · index construction" title="The main findings hold on four index constructions."
        body={<>The label and every price-based feature were rebuilt on four variants and the walk-forward repeated (notebook 19). No close-safe configuration is significant on any variant, against 21 same-day configurations. The proxy’s daily returns correlate 0.81 with the Nasdaq Malaysia Energy Index (same direction on 78% of days), a related third-party series rather than Bursa’s own index.</>} />
      <Panel title="Index variants" sub="All variants use today’s surviving stocks; none is the official index.">
        <DataTableLite head={["Variant", "Total return", "Same direction as proxy", "Annual volatility"]} rows={[
          ["Thesis proxy (14, drifting)", "+2.8%", "100%", "20.2%"],
          ["14 rebalanced daily", "+27.6%", "93.5%", "23.6%"],
          ["7 official, drifting", "−17.0%", "84.6%", "34.5%"],
          ["7 official, rebalanced", "+7.0%", "84.1%", "37.7%"],
        ]} />
      </Panel>
      <Panel title="Logistic Regression pooled MCC by variant" sub="Default threshold, 2022–2024.">
        <DataTableLite head={["Variant", "Same-day base", "Close-safe base", "Close-safe full", "Close-safe sentiment"]} rows={[
          ["Thesis proxy", "0.192", "0.045", "0.091", "0.086"],
          ["14 rebalanced", "0.165", "−0.019", "0.051", "0.062"],
          ["7 official", "0.126", "−0.036", "−0.001", "0.027"],
          ["7 official rebalanced", "0.112", "−0.040", "−0.027", "0.000"],
        ]} />
        <div style={{ marginTop: 16 }}>
          <Figure src="/data/proxy/mcc_by_variant.png" alt="Logistic Regression MCC by index variant and protocol" caption="The timing drop appears on every variant; the small sentiment gain does not survive on the seven-stock indices." />
        </div>
      </Panel>
      <Panel title="All variant results with significance" sub="Click a column to sort.">
        <CsvTable src="/data/proxy/sensitivity_results.csv" />
      </Panel>
    </>
  );
}

// ============================================================================
// SHELL
// ============================================================================

export default function App() {
  const [tab, setTab] = useState<TabKey>("overview");
  return (
    <div style={{ background: C.page, minHeight: "100vh", fontFamily: SANS, color: C.textPrimary }}>
      <div style={{ maxWidth: 1140, margin: "0 auto", padding: "28px 24px 64px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 22 }}>
          <div style={{ maxWidth: 760 }}>
            <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: C.blue, marginBottom: 10 }}>
              Final-Year Project · Viva Results Dashboard
            </div>
            <h1 style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 29, lineHeight: 1.28, color: C.navy, letterSpacing: "-0.01em", margin: 0 }}>
              An Explainable AI Framework for Forecasting the Bursa Malaysia Energy Index Directional Movement Using Headline News Sentiment
            </h1>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 12, lineHeight: 1.7, color: C.muted, textAlign: "right", whiteSpace: "nowrap" }}>
            <div>Author · Vieshnu A/L Vagananthan</div>
            <div>Supervisor · Prof. Dr. Ts. Rayner Alfred</div>
            <div>Walk-forward test · 2022–2024</div>
          </div>
        </header>

        <nav style={{ ...card, display: "flex", gap: 4, flexWrap: "wrap", padding: 6, marginBottom: 24 }}>
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                style={{
                  padding: "10px 16px",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  background: active ? C.navy : "transparent",
                  color: active ? "#fff" : C.muted,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {FIRST_PHASE.includes(tab) && <FirstPhaseNote setTab={setTab} />}
        {tab === "overview" && <Overview />}
        {tab === "timing" && <Timing />}
        {tab === "checks" && <Checks />}
        {tab === "index" && <IndexSensitivity />}
        {tab === "data" && <Data />}
        {tab === "models" && <Models />}
        {tab === "ablation" && <Ablation />}
        {tab === "trials" && <Improvement />}
        {tab === "explain" && <Explainability />}
        {tab === "backtest" && <Backtest />}
        {tab === "weekly" && <Weekly />}

        <footer style={{ textAlign: "center", fontFamily: MONO, fontSize: 11, color: C.faint2, marginTop: 34 }}>
          Results dashboard · saved pipeline outputs · no training performed at view time
        </footer>
      </div>
    </div>
  );
}
