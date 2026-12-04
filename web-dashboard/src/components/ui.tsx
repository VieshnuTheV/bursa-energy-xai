import React, { useState } from 'react';

/* ─── Card ─── */
export const Card: React.FC<{ 
  children: React.ReactNode; 
  className?: string; 
  style?: React.CSSProperties;
  role?: 'success' | 'baseline' | 'reference' | 'highlight' | 'default';
}> = ({ children, className = '', style, role }) => (
  <div className={`glass-panel ${role ? `role-${role}` : ''} ${className}`} style={style}>
    {children}
  </div>
);

/* ─── Metric ─── */
export const Metric: React.FC<{ 
  label: string; 
  value: string | number; 
  help?: string;
  role?: 'success' | 'baseline' | 'reference' | 'highlight' | 'default';
}> = ({ label, value, help, role }) => (
  <Card role={role} className="h-full metric-card">
    <div className="metric-label">{label}</div>
    <div className="metric-value">{value}</div>
    {help && <div className="metric-help">{help}</div>}
  </Card>
);

/* ─── Page Header ─── */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  badgeColor?: 'success' | 'baseline' | 'reference' | 'highlight';
}> = ({ title, subtitle, badge, badgeColor = 'highlight' }) => (
  <div className="page-header">
    <div className="page-header-row">
      <h2>{title}</h2>
      {badge && <span className={`page-badge ${badgeColor}`}>{badge}</span>}
    </div>
    {subtitle && <p className="page-subtitle">{subtitle}</p>}
  </div>
);

/* ─── Skeleton Loader ─── */
export const SkeletonChart: React.FC = () => (
  <div className="skeleton skeleton-chart" />
);

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div style={{ padding: '1rem' }}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="skeleton skeleton-row" />
    ))}
  </div>
);

/* ─── Data Table ─── */
export const DataTable: React.FC<{ data: any[]; columns?: string[]; loading?: boolean }> = ({ data, columns, loading }) => {
  if (loading) return <SkeletonTable />;
  if (!data || data.length === 0) return (
    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
      <span style={{ fontSize: '2rem', opacity: 0.3 }}>📊</span>
      <span>No data available</span>
    </div>
  );

  const cols = columns || Object.keys(data[0]);

  return (
    <div className="table-container">
      <table>
        <thead>
          <tr>
            {cols.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              {cols.map((col) => (
                <td key={col}>{row[col] !== null && row[col] !== undefined ? String(row[col]) : ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ─── Image Display with Lightbox ─── */
export const ImageDisplay: React.FC<{ src: string; alt: string; caption?: string }> = ({ src, alt, caption }) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <>
      <Card className="image-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
        <img src={src} alt={alt} onClick={() => setLightboxOpen(true)} />
        {caption && <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'center' }}>{caption}</div>}
      </Card>
      {lightboxOpen && (
        <div className="lightbox-overlay" onClick={() => setLightboxOpen(false)}>
          <img src={src} alt={alt} />
        </div>
      )}
    </>
  );
};
