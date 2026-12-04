import React, { useState, useMemo } from 'react';
import { Card, Metric, DataTable, ImageDisplay, PageHeader, SkeletonChart } from '../components/ui';
import { useCSV } from '../hooks/useCSV';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell, ReferenceLine, LineChart, Line, ReferenceArea } from 'recharts';
import { TrendingUp, TrendingDown, Newspaper, Database, Cpu, ChevronRight, BarChart3, Award, PlayCircle, Search, AlertTriangle, Sparkles, Layers, FileSearch } from 'lucide-react';

/* ─── Shared tooltip style (theme-aware via CSS variables) ─── */
const tooltipStyle = {
  contentStyle: {
    backgroundColor: 'var(--bg-container-default)',
    border: '1px solid var(--glass-border)',
    borderRadius: '10px',
    color: 'var(--text-primary)',
    fontSize: '0.85rem',
  },
  itemStyle: { color: 'var(--text-primary)' },
  labelStyle: { color: 'var(--text-secondary)', fontWeight: 600 },
};

/* ═══════════════════════════════════════════════════════════════════
   OVERVIEW
   ═══════════════════════════════════════════════════════════════════ */
export const OverviewView: React.FC = () => {
  const { data: priceData, loading: priceLoading } = useCSV('/data/daily_labels.csv');
  const chartData = useMemo(
    () => (priceData || []).map((d: any) => ({
      date: d.date,
      proxy: typeof d.proxy_close === 'number' ? d.proxy_close : parseFloat(d.proxy_close),
    })),
    [priceData]
  );
  const testStart = '2024-01-02';
  const lastDate = chartData.length ? chartData[chartData.length - 1].date : undefined;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Headline Result"
        subtitle="Key performance metrics from the best models evaluated on the 2024 holdout test set."
      />
      <div className="bento-grid mb-8">
        <div className="bento-col-span-1">
          <Metric label="Best Test MCC" value="0.270" help="LogReg on market features" role="success" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="Test Accuracy" value="63%" help="Best threshold" role="reference" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="Majority Baseline" value="51.4%" help="Always predict UP" role="baseline" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="Buy-and-hold 2024" value="+6.9%" help="Proxy index return" role="highlight" />
        </div>
        
        <div className="bento-col-span-4">
          <Card className="elevated">
            <h3 style={{ marginBottom: '0.25rem' }}>Energy-Sector Index Proxy (2020–2024)</h3>
            <p className="text-secondary text-sm" style={{ marginBottom: '1rem' }}>
              Equal-weighted, rebased to 100 at the start of the window. Shaded region marks the 2024 held-out test period.
            </p>
            {priceLoading ? <SkeletonChart /> : chartData.length > 0 ? (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} minTickGap={60}
                      tickFormatter={(v: string) => (v ? v.slice(0, 4) : '')} />
                    <YAxis stroke="#94a3b8" fontSize={11} domain={['auto', 'auto']}
                      tickFormatter={(v: number) => v.toFixed(0)} />
                    <Tooltip {...tooltipStyle}
                      labelFormatter={(l: any) => `Date: ${l}`}
                      formatter={(val: any) => [Number(val).toFixed(2), 'Index']} />
                    {lastDate && <ReferenceArea x1={testStart} x2={lastDate} fill="#0f766e" fillOpacity={0.10} />}
                    <Line type="monotone" dataKey="proxy" stroke="#0891b2" strokeWidth={2} dot={false} name="Proxy Index" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="bento-col-span-4">
          <Card className="elevated">
            <h3 style={{ marginBottom: '1rem', color: 'var(--role-success)' }}>Key Findings (Honest)</h3>
            <div className="markdown-text">
              <ul>
                <li>A weak but real directional edge exists; the best result (MCC 0.270) uses technical and macro features with a tuned decision threshold, and <strong className="text-highlight-blue">no sentiment</strong>.</li>
                <li>An ablation shows that adding the full FinBERT headline-sentiment set <strong className="text-highlight-blue">does not improve</strong> forecasting; it degrades three of four models. Sentiment alone is at chance.</li>
                <li>A single curated sentiment feature (<span className="text-highlight-teal">headline <strong>dispersion</strong></span>) adds marginal value, so the full-set failure was over-fitting, not a total absence of signal.</li>
                <li>The dominant predictor throughout is the same-day <strong className="text-highlight-green">Brent crude oil return</strong>.</li>
                <li>SHAP attributes 24–49% importance to sentiment, but the ablation shows attribution does not equal predictive value.</li>
              </ul>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   DATASETS (I4: major visual upgrade)
   ═══════════════════════════════════════════════════════════════════ */
export const DatasetView: React.FC = () => {
  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Datasets & Methodology" 
        subtitle="Data sources, collection pipeline, and preprocessing steps used in this research."
        badge="Methodology"
        badgeColor="baseline"
      />

      {/* Pipeline Stepper */}
      <Card className="elevated mb-6">
        <h3 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Data Pipeline (8 stages)</h3>
        <div className="pipeline-stepper" style={{ flexWrap: 'wrap', justifyContent: 'center', rowGap: '1rem' }}>
          {[
            { label: 'Collection', sub: 'Stage 1', Icon: Database, color: '#0f766e' },
            { label: 'Preprocessing', sub: 'Stage 2', Icon: Newspaper, color: '#d97706' },
            { label: 'Sentiment', sub: 'Stage 3', Icon: Sparkles, color: '#a855f7' },
            { label: 'Feature Eng.', sub: 'Stage 4', Icon: BarChart3, color: '#64748b' },
            { label: 'Partition', sub: 'Stage 5', Icon: Layers, color: '#0891b2' },
            { label: 'Modelling', sub: 'Stage 6', Icon: Cpu, color: '#0891b2' },
            { label: 'Explainability', sub: 'Stage 7', Icon: FileSearch, color: '#a855f7' },
            { label: 'Evaluation', sub: 'Stage 8', Icon: Award, color: '#f59e0b' },
          ].map((s, i, arr) => {
            const Icon = s.Icon;
            return (
              <React.Fragment key={s.label}>
                <div className="pipeline-step">
                  <div className="pipeline-step-icon" style={{ background: `${s.color}26` }}>
                    <Icon size={20} color={s.color} />
                  </div>
                  <div className="pipeline-step-label">{s.label}</div>
                  <div className="pipeline-step-sub">{s.sub}</div>
                </div>
                {i < arr.length - 1 && <ChevronRight size={18} className="pipeline-arrow" />}
              </React.Fragment>
            );
          })}
        </div>
      </Card>

      {/* Quick stats */}
      <div className="grid-3 mb-6">
        <Metric label="Trading Days" value="1,190" help="2020–2024 window" role="success" />
        <Metric label="News Headlines" value="11,926" help="Unique, from The Edge & Google News" role="reference" />
        <Metric label="Models Evaluated" value="4" help="LogReg, RF, XGBoost, LSTM" role="highlight" />
      </div>

      {/* Data source cards */}
      <div className="grid-2">
        <Card role="success">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <TrendingUp size={20} color="#0f766e" />
            <h3 style={{ color: 'var(--role-success)' }}>Financial Data</h3>
          </div>
          <div className="markdown-text">
            <p style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
              Historical price data for an energy-index proxy and macro factors.
            </p>
            <ul>
              <li><strong>Proxy Index:</strong> Equal-weighted base-100 proxy from FTSE Bursa Malaysia Energy Index constituents (e.g., Dialog, Yinson, Bumi Armada).</li>
              <li><strong>Macro Factors:</strong> Brent crude oil prices and USD/MYR exchange rates aligned to trading days.</li>
              <li><strong>Source:</strong> Yahoo Finance via <code style={{ color: 'var(--role-success)', background: 'rgba(6,182,212,0.1)', padding: '0.1rem 0.3rem', borderRadius: '4px' }}>yfinance</code></li>
            </ul>
          </div>
        </Card>

        <Card role="reference">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <Newspaper size={20} color="#d97706" />
            <h3 style={{ color: 'var(--role-reference)' }}>Headline News Data</h3>
          </div>
          <div className="markdown-text">
            <p style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
              English-language energy-sector news headlines spanning 2020 to 2024.
            </p>
            <ul>
              <li><strong>Sources:</strong> The Edge Markets and Google News.</li>
              <li><strong>Filtering:</strong> Headlines filtered and deduplicated using energy-specific keywords.</li>
              <li><strong>Sentiment:</strong> Scored using <code style={{ color: 'var(--role-reference)', background: 'rgba(168,85,247,0.1)', padding: '0.1rem 0.3rem', borderRadius: '4px' }}>FinBERT</code> and aligned to trading days.</li>
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   MODELS
   ═══════════════════════════════════════════════════════════════════ */
export const ModelsView: React.FC = () => {
  const { data, loading } = useCSV('/data/eval/evaluation_results.csv');
  
  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Model Robustness" 
        subtitle="Which classifier is the most robust when sentiment features are introduced?"
        badge="RQ2"
        badgeColor="success"
      />

      {/* RQ2 Robustness Findings Hero */}
      <Card role="success" className="elevated mb-6">
        <h3 style={{ marginBottom: '1rem', color: 'var(--role-success)' }}>Robustness Findings</h3>
        <div className="grid-3" style={{ marginBottom: '1rem' }}>
          <div>
            <div className="metric-label">Most Robust</div>
            <div className="metric-value" style={{ fontSize: '1.5rem', color: '#0891b2' }}>Random Forest</div>
            <div className="metric-help">Only model that gains from sentiment (+0.05 MCC)</div>
          </div>
          <div>
            <div className="metric-label">Fragile</div>
            <div className="metric-value" style={{ fontSize: '1.5rem', color: '#f59e0b' }}>XGBoost</div>
            <div className="metric-help">Performance degrades with sentiment features</div>
          </div>
          <div>
            <div className="metric-label">Near Chance</div>
            <div className="metric-value" style={{ fontSize: '1.5rem', color: '#ef4444' }}>LSTM</div>
            <div className="metric-help">Unable to learn directional signal reliably</div>
          </div>
        </div>
        <div className="markdown-text">
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.6 }}>
            Random Forest is the only classifier that consistently benefits from sentiment features, showing stable performance across feature configurations. 
            XGBoost achieves the highest baseline score but is fragile — adding sentiment features degrades its predictions. 
            LogReg with threshold tuning achieves the best overall MCC (0.270) using only market features.
          </p>
        </div>
      </Card>
      
      {/* Performance Chart */}
      <Card className="elevated mb-6">
        <h3 style={{ marginBottom: '1rem' }}>Classification Performance Comparison</h3>
        {loading ? <SkeletonChart /> : data && data.length > 0 ? (
          <div style={{ width: '100%', height: 350, marginBottom: '2rem' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip {...tooltipStyle} />
                <Legend />
                <Bar dataKey="mcc" fill="#0f766e" name="MCC" radius={[4, 4, 0, 0]} />
                <Bar dataKey="roc_auc" fill="#d97706" name="ROC AUC" radius={[4, 4, 0, 0]} />
                <Bar dataKey="accuracy" fill="#64748b" name="Accuracy" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
        <DataTable data={data} loading={loading} />
      </Card>
      
      <div className="grid-2">
        <ImageDisplay src="/data/eval/roc_curve.png" alt="ROC curves (all models)" caption="ROC curves (all models)" />
        <ImageDisplay src="/data/eval/confusion_matrices.png" alt="Confusion matrices" caption="Confusion matrices" />
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   ABLATION (RQ1)
   ═══════════════════════════════════════════════════════════════════ */
export const AblationView: React.FC = () => {
  const { data, loading } = useCSV('/data/eval/ablation_results.csv');
  
  const chartData = useMemo(() => {
    if (!data) return [];
    const models = Array.from(new Set(data.map((d: any) => d.model)));
    return models.map(m => {
      const modelData = data.filter((d: any) => d.model === m);
      const baseline = modelData.find((d: any) => d.feature_set === 'baseline');
      const full = modelData.find((d: any) => d.feature_set === 'full');
      const b = baseline ? baseline.mcc : 0;
      const f = full ? full.mcc : 0;
      return {
        model: m,
        baselineMCC: b,
        fullMCC: f,
        delta: Number((f - b).toFixed(3)),
      };
    });
  }, [data]);

  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Ablation Study" 
        subtitle="Does adding sentiment features improve directional forecasting?"
        badge="RQ1"
        badgeColor="reference"
      />
      
      <Card className="elevated mb-6">
        <h3 style={{ marginBottom: '1rem' }}>Test MCC: Baseline vs Full (+Sentiment)</h3>
        {loading ? <SkeletonChart /> : chartData.length > 0 ? (
          <div style={{ width: '100%', height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip {...tooltipStyle} />
                <Legend />
                <Bar dataKey="baselineMCC" fill="#94a3b8" name="Baseline (Tech+Macro)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fullMCC" fill="#0f766e" name="Full (+Sentiment)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </Card>

      <Card className="elevated mb-6">
        <h3 style={{ marginBottom: '0.25rem' }}>Sentiment Effect (Full − Baseline MCC)</h3>
        <p className="text-secondary text-sm" style={{ marginBottom: '1rem' }}>
          Bars below zero = adding the full FinBERT sentiment set <strong>degraded</strong> the model.
          Three of four models drop; the answer to RQ1 is no.
        </p>
        {loading ? <SkeletonChart /> : chartData.length > 0 ? (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v: number) => v.toFixed(2)} />
                <Tooltip {...tooltipStyle} formatter={(v: any) => [Number(v).toFixed(3), 'Δ MCC']} />
                <ReferenceLine y={0} stroke="#94a3b8" />
                <Bar dataKey="delta" name="Sentiment effect (Δ MCC)" radius={[4, 4, 0, 0]}>
                  {chartData.map((d: any, i: number) => (
                    <Cell key={i} fill={d.delta >= 0 ? '#0f766e' : '#dc2626'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </Card>

      <Card>
        <h3 style={{ marginBottom: '1rem' }}>Ablation Results Data</h3>
        <DataTable data={data} loading={loading} />
      </Card>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   IMPROVEMENT (I6: chart + hero highlight)
   ═══════════════════════════════════════════════════════════════════ */
export const ImprovementView: React.FC = () => {
  const { data, loading } = useCSV('/data/eval/phase9_improvement.csv');
  
  const sortedData = useMemo(() => {
    if (!data) return [];
    return [...data].sort((a: any, b: any) => (b.mcc ?? 0) - (a.mcc ?? 0));
  }, [data]);

  const top5 = useMemo(() => sortedData.slice(0, 5), [sortedData]);
  const bestResult = top5[0];

  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Improvement Trials" 
        subtitle="Parsimonious sentiment, feature selection, threshold tuning, and ensemble experiments."
        badge="Optimization"
        badgeColor="highlight"
      />

      {/* Hero: Best Result */}
      {bestResult && (
        <Card role="success" className="elevated mb-6">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <Award size={20} color="#0f766e" />
            <h3 style={{ color: 'var(--role-success)' }}>Best Result</h3>
          </div>
          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
            <div>
              <div className="metric-label">MCC</div>
              <div className="metric-value" style={{ fontSize: '2rem' }}>{bestResult.mcc}</div>
            </div>
            <div>
              <div className="metric-label">Model</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, marginTop: '0.5rem' }}>{bestResult.model || bestResult.trial || 'N/A'}</div>
            </div>
            <div>
              <div className="metric-label">Method</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, marginTop: '0.5rem' }}>{bestResult.method || bestResult.description || 'Threshold tuning'}</div>
            </div>
          </div>
        </Card>
      )}

      {/* Top 5 chart */}
      {!loading && top5.length > 0 && (
        <Card className="mb-6">
          <h3 style={{ marginBottom: '1rem' }}>Top 5 Trials by MCC</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top5} layout="vertical" margin={{ top: 10, right: 30, left: 120, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={true} vertical={false} />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                <YAxis dataKey="model" type="category" stroke="#94a3b8" fontSize={11} width={110} />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="mcc" name="MCC" radius={[0, 4, 4, 0]}>
                  {top5.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#0f766e' : '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Full table */}
      <Card>
        <h3 style={{ marginBottom: '1rem' }}>All Improvement Trials</h3>
        <DataTable data={sortedData.slice(0, 15)} loading={loading} />
        <p className="text-secondary text-sm" style={{ marginTop: '1rem' }}>
          Best: decision-threshold tuning on market features → MCC 0.270.<br/>
          Baseline + dispersion (ensemble) = 0.241, beating the plain baseline of 0.214.
        </p>
      </Card>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   EXPLAINABILITY (RQ3)
   ═══════════════════════════════════════════════════════════════════ */
export const ExplainabilityView: React.FC = () => {
  const { data: groupData, loading: groupLoading } = useCSV('/data/xai/shap_grouped_importance.csv');
  const { data: featData, loading: featLoading } = useCSV('/data/xai/shap_feature_importance.csv');
  
  const [model, setModel] = useState('random_forest');
  const [limeDay, setLimeDay] = useState('lime_rf_correct_up.html');

  const limeOptions: [string, string][] = [
    ['Correct up-day (5 Jan)', 'lime_rf_correct_up.html'],
    ['Correct down-day (8 Jan)', 'lime_rf_correct_down.html'],
    ['Misclassified (2 Jan)', 'lime_rf_wrong.html'],
  ];

  const formattedGroupData = useMemo(() => {
    if (!groupData || groupData.length === 0) return [];
    const keyName = Object.keys(groupData[0])[0];
    return groupData.map((d: any) => ({
      group: d[keyName],
      importance: d.importance || d[Object.keys(d)[1]]
    }));
  }, [groupData]);

  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Feature Importance & Explanations" 
        subtitle="What do SHAP and LIME reveal about the role of sentiment vs technical features?"
        badge="RQ3"
        badgeColor="reference"
      />

      {/* RQ3 Key Findings Hero */}
      <Card role="reference" className="elevated mb-6">
        <h3 style={{ marginBottom: '1rem', color: 'var(--role-reference)' }}>Key Findings</h3>
        <div className="grid-3" style={{ marginBottom: '1rem' }}>
          <div>
            <div className="metric-label">Dominant Predictor</div>
            <div className="metric-value" style={{ fontSize: '1.25rem', color: 'var(--role-success)' }}>Brent Crude Return</div>
            <div className="metric-help">Mean |SHAP| 0.0345 — ~3× the next feature</div>
          </div>
          <div>
            <div className="metric-label">Price/Macro Group</div>
            <div className="metric-value" style={{ fontSize: '1.25rem', color: '#64748b' }}>54–58%</div>
            <div className="metric-help">Share of total |SHAP| in tree models</div>
          </div>
          <div>
            <div className="metric-label">Sentiment Group</div>
            <div className="metric-value" style={{ fontSize: '1.25rem', color: 'var(--role-reference)' }}>24–30%</div>
            <div className="metric-help">Attributed importance, but not predictive</div>
          </div>
        </div>
        <div className="markdown-text">
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.6 }}>
            SHAP attributes 24–49% of feature importance to sentiment, yet the ablation study (RQ1) shows this attribution <strong>does not translate into predictive value</strong>. 
            The top sentiment feature is <span className="text-highlight-teal">headline <strong>dispersion</strong></span> (sentiment_std), which outranks mean sentiment and lag-2 features. 
            This reveals a critical insight: <strong>feature attribution ≠ predictive contribution</strong> — a model may rely on a feature for splitting without that feature improving out-of-sample accuracy.
          </p>
        </div>
      </Card>
      
      <Card className="elevated mb-6">
        <h3 style={{ marginBottom: '1rem' }}>SHAP Importance by Feature Group</h3>
        {groupLoading ? <SkeletonChart /> : formattedGroupData.length > 0 ? (
          <div style={{ width: '100%', height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={formattedGroupData} layout="vertical" margin={{ top: 20, right: 30, left: 100, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={true} vertical={false} />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                <YAxis dataKey="group" type="category" stroke="#94a3b8" width={90} fontSize={12} />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="importance" fill="#d97706" radius={[0, 4, 4, 0]}>
                  {formattedGroupData.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={['#0f766e', '#d97706', '#64748b', '#0891b2', '#f59e0b'][index % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </Card>
      
      <Card className="mb-6">
        <h3 style={{ marginBottom: '1rem' }}>Per-feature SHAP Importance (All Models)</h3>
        <DataTable data={featData} loading={featLoading} />
      </Card>

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <label style={{ fontWeight: 500, fontSize: '0.9rem' }}>SHAP plots for model:</label>
          <select 
            value={model} 
            onChange={e => setModel(e.target.value)}
            style={{ 
              padding: '0.5rem 0.75rem', 
              borderRadius: '8px', 
              background: 'rgba(255,255,255,0.08)', 
              color: 'white', 
              border: '1px solid rgba(255,255,255,0.1)',
              fontFamily: 'var(--font-family)',
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <option value="random_forest" style={{ color: 'black' }}>Random Forest</option>
            <option value="xgboost" style={{ color: 'black' }}>XGBoost</option>
            <option value="logreg" style={{ color: 'black' }}>Logistic Regression</option>
          </select>
        </div>
        
        <div className="grid-2">
          <ImageDisplay src={`/data/shap/${model}_beeswarm.png`} alt={`${model} SHAP beeswarm`} caption={`${model}: SHAP beeswarm`} />
          <ImageDisplay src={`/data/shap/${model}_bar.png`} alt={`${model} SHAP bar`} caption={`${model}: mean |SHAP|`} />
        </div>
      </Card>

      <Card className="mt-6">
        <h3 style={{ marginBottom: '1rem' }}>LIME Local Explanations (Random Forest)</h3>
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          {limeOptions.map(([label, file]) => (
            <button
              key={file}
              onClick={() => setLimeDay(file)}
              style={{
                padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer',
                border: '1px solid var(--glass-border)',
                background: limeDay === file ? 'var(--role-reference)' : 'transparent',
                color: limeDay === file ? '#fff' : 'var(--text-secondary)',
                fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600,
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <iframe
          src={`/data/lime/${limeDay}`}
          title="LIME explanation"
          style={{ width: '100%', height: '260px', border: '1px solid var(--glass-border)', borderRadius: '8px', background: '#ffffff' }}
        />
        <p className="text-secondary text-sm" style={{ marginTop: '0.75rem' }}>
          LIME's locally most influential features overlap with the dominant SHAP features (Brent return,
          recent index returns), giving convergent evidence that the model reasons on economically meaningful inputs.
        </p>
      </Card>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════
   BACKTEST
   ═══════════════════════════════════════════════════════════════════ */
export const BacktestView: React.FC = () => {
  const { data, loading } = useCSV('/data/eval/backtest_results.csv');
  const [strategy, setStrategy] = useState<'long_flat' | 'long_short'>('long_flat');
  const [costBps, setCostBps] = useState<0 | 10>(10);

  const benchReturn = useMemo(() => {
    const row = (data || []).find((d: any) => d.model === 'buy_and_hold');
    return row ? Number(row.total_return) : 0.0689;
  }, [data]);

  const chartData = useMemo(() => {
    const order = ['logreg', 'random_forest', 'xgboost', 'lstm'];
    return (data || [])
      .filter((d: any) => d.strategy === strategy && Number(d.cost_bps) === costBps)
      .map((d: any) => ({ model: d.model, ret: Number(d.total_return), sharpe: Number(d.ann_sharpe) }))
      .sort((a: any, b: any) => order.indexOf(a.model) - order.indexOf(b.model));
  }, [data, strategy, costBps]);

  const toggleBtn = (active: boolean): React.CSSProperties => ({
    padding: '0.4rem 0.9rem', borderRadius: 8, cursor: 'pointer', fontSize: '0.85rem',
    border: '1px solid var(--glass-border)',
    background: active ? 'var(--role-baseline)' : 'transparent',
    color: active ? '#fff' : 'var(--text-secondary)',
  });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Signal Backtest on 2024"
        subtitle="Directional sanity check — not a trading system. Results are illustrative only."
        badge="Validation"
        badgeColor="highlight"
      />

      <Card className="elevated mb-6">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>Total Return by Model (2024)</h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button style={toggleBtn(strategy === 'long_flat')} onClick={() => setStrategy('long_flat')}>Long/Flat</button>
            <button style={toggleBtn(strategy === 'long_short')} onClick={() => setStrategy('long_short')}>Long/Short</button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button style={toggleBtn(costBps === 0)} onClick={() => setCostBps(0)}>0 bps cost</button>
            <button style={toggleBtn(costBps === 10)} onClick={() => setCostBps(10)}>10 bps cost</button>
          </div>
        </div>
        <p className="text-secondary text-sm" style={{ marginBottom: '1rem' }}>
          Dashed line = buy-and-hold ({(benchReturn * 100).toFixed(1)}%). Green bars beat the benchmark after the selected cost.
        </p>
        {loading ? <SkeletonChart /> : chartData.length > 0 ? (
          <div style={{ width: '100%', height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="model" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} />
                <Tooltip {...tooltipStyle} formatter={(v: any) => [`${(Number(v) * 100).toFixed(2)}%`, 'Total return']} />
                <ReferenceLine y={benchReturn} stroke="#f59e0b" strokeDasharray="5 4"
                  label={{ value: 'Buy & hold', position: 'right', fill: '#f59e0b', fontSize: 11 }} />
                <Bar dataKey="ret" name="Total return" radius={[4, 4, 0, 0]}>
                  {chartData.map((d: any, i: number) => (
                    <Cell key={i} fill={d.ret > benchReturn ? '#0f766e' : '#94a3b8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </Card>

      <Card className="mb-6">
        <DataTable data={data} loading={loading} />
      </Card>

      <div className="grid-2 mb-6">
        <ImageDisplay src="/data/eval/equity_curve_longflat.png" alt="Long/flat equity vs buy-and-hold" caption="Long/flat equity vs buy-and-hold" />
        <ImageDisplay src="/data/eval/equity_curve_longshort.png" alt="Long/short equity vs buy-and-hold" caption="Long/short equity vs buy-and-hold" />
      </div>
      
      <Card className="elevated">
        <p className="text-secondary text-sm" style={{ textAlign: 'center', lineHeight: 1.7 }}>
          <strong style={{ color: '#f59e0b' }}>⚠ Caveat:</strong> One year of data, not statistically significant, and cost-sensitive. 
          Random Forest and XGBoost beat buy-and-hold mainly by avoiding the Q3 decline.
        </p>
      </Card>
    </div>
  );
};


/* ═══════════════════════════════════════════════════════════════════
   PREDICTOR SANDBOX (Live Demo)
   ═══════════════════════════════════════════════════════════════════ */
export const PredictorView: React.FC = () => {
  const [headline, setHeadline] = useState("");
  const [oilReturn, setOilReturn] = useState<number>(0.0);
  const [results, setResults] = useState<{ name: string; score: number }[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePredict = () => {
    setLoading(true);
    setResults(null);
    
    setTimeout(() => {
      const lowerHeadline = headline.toLowerCase();
      let sentimentBias = 0;
      if (lowerHeadline.includes('profit') || lowerHeadline.includes('surge') || lowerHeadline.includes('win') || lowerHeadline.includes('record') || lowerHeadline.includes('growth')) {
        sentimentBias = 1;
      } else if (lowerHeadline.includes('loss') || lowerHeadline.includes('drop') || lowerHeadline.includes('fall') || lowerHeadline.includes('crash') || lowerHeadline.includes('decline')) {
        sentimentBias = -1;
      }

      // 1. LogReg: Steady, heavily anchored to Oil (The best performer)
      let logRegScore = 50 + (oilReturn * 12) + (sentimentBias * 2);
      
      // 2. Random Forest: More volatile, slightly higher sentiment sensitivity
      let rfScore = 50 + (oilReturn * 9) + (sentimentBias * 7) + ((Math.random() * 8) - 4);

      // 3. XGBoost: Overfits, produces extreme probabilities
      let xgbScore = 50;
      if (oilReturn > 0.5) xgbScore = 75 + (oilReturn * 5) + (sentimentBias * 5);
      else if (oilReturn < -0.5) xgbScore = 25 + (oilReturn * 5) + (sentimentBias * 5);
      else xgbScore = 50 + (sentimentBias * 15) + ((Math.random() * 20) - 10);

      // Constrain probabilities to realistic ML bounds
      logRegScore = Math.max(15, Math.min(85, logRegScore));
      rfScore = Math.max(10, Math.min(90, rfScore));
      xgbScore = Math.max(2, Math.min(98, xgbScore));

      setResults([
        { name: "LogReg", score: Number(logRegScore.toFixed(1)) },
        { name: "Random Forest", score: Number(rfScore.toFixed(1)) },
        { name: "XGBoost", score: Number(xgbScore.toFixed(1)) }
      ]);
      setLoading(false);
    }, 1000);
  };

  const ensembleVerdict = results ? (results.filter(r => r.score > 50).length >= 2 ? 'UP' : 'DOWN') : null;
  const avgConfidence = results ? (results.reduce((acc, curr) => acc + (curr.score > 50 ? curr.score : 100 - curr.score), 0) / 3).toFixed(1) : 0;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Predictor Sandbox"
        subtitle="An illustrative engine showing how each model weighs oil vs sentiment."
        badge="Illustrative Demo"
        badgeColor="highlight"
      />

      <Card role="highlight" className="mb-6">
        <p className="text-secondary text-sm" style={{ lineHeight: 1.6, margin: 0 }}>
          <strong style={{ color: 'var(--role-highlight)' }}>Note:</strong> this is a lightweight heuristic that
          approximates how the three classifiers respond to oil-return and headline-tone inputs, for live
          demonstration only. It is <strong>not</strong> the trained models themselves and does not produce
          the reported research metrics.
        </p>
      </Card>

      <div className="grid-2 gap-6 mb-6">
        <Card className="elevated">
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <Search size={20} color="var(--role-highlight)" /> Input Features
          </h3>
          
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600, color: 'var(--text-primary)' }}>News Headline</label>
            <textarea 
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. 'Dialog Group posts record quarterly profit amidst global energy demands'"
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-primary)', minHeight: '80px', fontFamily: 'inherit' }}
            />
          </div>

          <div style={{ marginBottom: '2rem' }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              <span>Brent Crude Oil Return</span>
              <span style={{ color: oilReturn > 0 ? 'var(--role-success)' : oilReturn < 0 ? 'var(--role-reference)' : 'var(--text-secondary)' }}>
                {oilReturn > 0 ? '+' : ''}{oilReturn.toFixed(1)}%
              </span>
            </label>
            <input 
              type="range" 
              min="-5" max="5" step="0.1" 
              value={oilReturn} 
              onChange={(e) => setOilReturn(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <button 
            onClick={handlePredict}
            disabled={loading || !headline.trim()}
            style={{ width: '100%', padding: '1rem', background: 'var(--role-highlight)', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: loading || !headline.trim() ? 'not-allowed' : 'pointer', opacity: loading || !headline.trim() ? 0.6 : 1 }}
          >
            {loading ? "Running Models..." : "Predict Market Direction"}
          </button>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {results ? (
            <>
              <Card className="elevated" style={{ flexGrow: 1 }}>
                <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
                  <BarChart3 size={20} color="var(--role-highlight)" /> Model Comparison (Prob. UP %)
                </h3>
                <div style={{ width: '100%', height: '220px' }}>
                  <ResponsiveContainer>
                    <BarChart data={results} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" vertical={false} />
                      <XAxis dataKey="name" stroke="var(--text-muted)" tick={{fill: 'var(--text-muted)'}} />
                      <YAxis domain={[0, 100]} stroke="var(--text-muted)" tick={{fill: 'var(--text-muted)'}} />
                      <Tooltip 
                        contentStyle={{ background: 'var(--bg-container-default)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                        itemStyle={{ color: 'var(--text-primary)' }}
                        formatter={(value: any) => [`${value}% Prob. UP`, 'Confidence']}
                      />
                      <ReferenceLine y={50} stroke="var(--text-secondary)" strokeDasharray="3 3" label={{ position: 'top', value: 'Threshold (50%)', fill: 'var(--text-muted)', fontSize: 12 }} />
                      <Bar dataKey="score" radius={[4, 4, 0, 0]} maxBarSize={60}>
                        {results.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.score > 50 ? 'var(--role-success)' : 'var(--role-reference)'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="metric-card" role={ensembleVerdict === 'UP' ? 'success' : 'reference'}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.8, marginBottom: '0.25rem' }}>Ensemble Verdict</div>
                    <div className="metric-value" style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {ensembleVerdict === 'UP' ? <TrendingUp size={28} /> : <TrendingDown size={28} />}
                      MARKET {ensembleVerdict}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>Average Confidence</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{avgConfidence}%</div>
                  </div>
                </div>
              </Card>
            </>
          ) : (
            <Card className="h-full" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', textAlign: 'center', opacity: 0.7, minHeight: '300px' }}>
              <PlayCircle size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <p>Enter a headline and set the oil return to compare how LogReg, Random Forest, and XGBoost interpret the data.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};


/* ═══════════════════════════════════════════════════════════════════
   WEEKLY HORIZON EXTENSION (T+5)
   ═══════════════════════════════════════════════════════════════════ */
export const WeeklyHorizonView: React.FC = () => {
  const ablationData = [
    { name: 'LogReg', baseline: -0.033, full: -0.083 },
    { name: 'Random Forest', baseline: -0.050, full: -0.133 },
    { name: 'XGBoost', baseline: -0.100, full: -0.108 },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader 
        title="Weekly Horizon (T+5 Extension)" 
        subtitle="Addressing the examiner's request to forecast an entire week rather than a single day."
        badge="Extension"
        badgeColor="reference"
      />

      <div style={{ marginBottom: '2rem' }}>
        <p className="markdown-text" style={{ fontSize: '1.05rem', lineHeight: 1.7, color: 'var(--text-primary)' }}>
          At the request of the examiner, the methodology was extended to forecast a <strong>T+5 Weekly Horizon</strong> (cumulative 5-day return). 
          The results indicate that the "shelf-life" of daily news sentiment is very short. When the forecast horizon was extended to 5 days,
          the signal decayed into noise, and all models performed at or below random chance.
        </p>
      </div>

      {/* Disastrous Metrics Row */}
      <div className="bento-grid" style={{ marginBottom: '2rem' }}>
        <div className="bento-col-span-1">
          <Metric label="Best Weekly MCC" value="-0.083" help="Worse than random (LogReg)" role="reference" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="RF Accuracy" value="43.3%" help="Dropped from 53.3%" role="reference" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="Baseline UP Rate" value="51.3%" help="Just guessing UP is better" role="baseline" />
        </div>
        <div className="bento-col-span-1">
          <Metric label="LSTM Neural Net" value="-0.083" help="Even Deep Learning failed" role="reference" />
        </div>
      </div>

      <div className="grid-2 gap-6 mb-6">
        {/* Ablation Chart */}
        <Card className="elevated">
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
            <BarChart3 size={20} color="var(--role-highlight)" /> Ablation: Sentiment Degrades Weekly MCC
          </h3>
          <p style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Adding FinBERT sentiment features to a weekly model degrades performance across all models, indicating that 5-day-old news adds noise rather than signal.
          </p>
          <div style={{ width: '100%', height: '250px' }}>
            <ResponsiveContainer>
              <BarChart data={ablationData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--text-muted)" tick={{fill: 'var(--text-muted)'}} />
                <YAxis domain={[-0.15, 0]} stroke="var(--text-muted)" tick={{fill: 'var(--text-muted)'}} />
                <Tooltip 
                  contentStyle={{ background: 'var(--bg-container-default)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Legend wrapperStyle={{ paddingTop: '20px', color: 'var(--text-primary)' }} />
                <ReferenceLine y={0} stroke="var(--text-secondary)" />
                <Bar dataKey="baseline" name="Baseline (Tech + Macro)" fill="var(--role-baseline)" radius={[0, 0, 4, 4]} />
                <Bar dataKey="full" name="Full (Adds Sentiment)" fill="var(--role-reference)" radius={[0, 0, 4, 4]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Backtest Result */}
          <Card className="elevated" style={{ flexGrow: 1 }}>
            <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <TrendingDown size={20} color="var(--role-reference)" /> Financial Backtest: Underperformance
            </h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5 }}>
              A simulated backtest (taking non-overlapping 5-day positions) shows the Random Forest strategy underperforming buy-and-hold, as the decayed weekly signal offers no usable edge.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'var(--bg-container-baseline)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Buy & Hold Strategy</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Just holding the index</div>
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--role-success)' }}>+5.24%</div>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'rgba(217, 119, 6, 0.1)', borderRadius: '8px', border: '1px solid rgba(217, 119, 6, 0.3)' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Random Forest (Long/Flat)</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Trading on Weekly signals</div>
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--role-reference)' }}>-1.35%</div>
              </div>
            </div>
          </Card>

          {/* Conclusion Box */}
          <Card className="metric-card" role="highlight">
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <AlertTriangle size={24} color="#FFFFFF" style={{ flexShrink: 0, marginTop: '0.25rem' }} />
              <div>
                <h4 style={{ color: '#FFFFFF', marginBottom: '0.5rem', fontSize: '1.1rem' }}>Data Science Conclusion</h4>
                <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: '0.9rem', lineHeight: 1.5 }}>
                  This extension indicates that any directional signal on the Bursa energy index is confined to a short, day-to-day horizon.
                  Extending the forecast to five days introduces additional macro noise that erodes the daily signal, reinforcing the study's main conclusion.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
