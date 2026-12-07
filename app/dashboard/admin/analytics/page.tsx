'use client';
import { useEffect, useState, useCallback } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, Users, Eye, TrendingUp, FileText } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface TimeSeriesData {
  date: string;
  uniqueVisitors: number;
  totalVisits: number;
  pageViews: number;
}

interface AnalyticsStats {
  period: string;
  uniqueVisitors: number;
  totalVisits: number;
  pageViews: number;
  timeSeries: TimeSeriesData[];
  startDate: Date;
  endDate: Date;
}

interface PageData {
  path: string;
  views: number;
  uniqueVisitors: number;
}

interface TopPagesData {
  period: string;
  pages: PageData[];
}

const MONTH_NAMES = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export default function AnalyticsPage() {
  const { apiToken } = useApiToken();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<'24h' | '7d' | '30d' | '12m'>('7d');
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [topPages, setTopPages] = useState<TopPagesData | null>(null);

  const headers = useCallback(() => ({
    Authorization: `Bearer ${apiToken}`,
    'Content-Type': 'application/json',
  }), [apiToken]);

  const fetchAnalytics = useCallback(async () => {
    if (!apiToken) {
      // Don't set error if token is not available yet - just wait
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const [statsRes, pagesRes] = await Promise.all([
        fetch(`${API}/api/analytics/stats?period=${period}`, { headers: headers() }),
        fetch(`${API}/api/analytics/pages?period=${period}&limit=10`, { headers: headers() }),
      ]);

      if (!statsRes.ok) {
        const errorData = await statsRes.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to fetch analytics stats');
      }
      if (!pagesRes.ok) {
        const errorData = await pagesRes.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to fetch top pages');
      }

      const statsData = await statsRes.json();
      const pagesData = await pagesRes.json();

      setStats(statsData);
      setTopPages(pagesData);
    } catch (err) {
      console.error('Analytics fetch error:', err);
      setError('Failed to load analytics data from database');
    } finally {
      setLoading(false);
    }
  }, [apiToken, period, headers]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const formatDate = (date: Date) => {
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement des analytics…</span>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <div style={{ color: '#E53E3E', marginBottom: '1rem' }}>{error}</div>
        <button
          onClick={fetchAnalytics}
          style={{
            padding: '10px 20px',
            background: '#0234AB',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
          }}
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!stats || !topPages) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>
        Aucune donnée disponible dans la base de données
      </div>
    );
  }

  const displayStats = stats;
  const displayPages = topPages;

  const maxPageViews = Math.max(...displayStats.timeSeries.map((d) => d.pageViews), 1);
  const maxUniqueVisitors = Math.max(...displayStats.timeSeries.map((d) => d.uniqueVisitors), 1);

  return (
    <div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div className="page-header anim-fade-up">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">
            Statistiques de visite et d'engagement
          </p>
        </div>
        <div className="header-actions-row">
          <select
            className="form-select"
            style={{ width: 'auto', padding: '9px 36px 9px 14px' }}
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
          >
            <option value="24h">24 heures</option>
            <option value="7d">7 derniers jours</option>
            <option value="30d">30 derniers jours</option>
            <option value="12m">12 derniers mois</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="dash-kpi-4" style={{ marginBottom: '28px' }}>
        {[
          {
            label: 'Visiteurs Uniques',
            val: formatNumber(displayStats.uniqueVisitors),
            color: '#0234AB',
            icon: <Users size={16} />,
          },
          {
            label: 'Visites Totales',
            val: formatNumber(displayStats.totalVisits),
            color: '#0B9E5E',
            icon: <Eye size={16} />,
          },
          {
            label: 'Vues de Pages',
            val: formatNumber(displayStats.pageViews),
            color: '#F5A623',
            icon: <FileText size={16} />,
          },
          {
            label: 'Pages/Visite',
            val: displayStats.totalVisits > 0 ? (displayStats.pageViews / displayStats.totalVisits).toFixed(2) : '0',
            color: '#8B5CF6',
            icon: <TrendingUp size={16} />,
          },
        ].map((k, i) => (
          <div key={k.label} className="stat-card anim-fade-up" style={{ animationDelay: `${i * 0.07}s` }}>
            <div className="stat-card-top">
              <div className="stat-card-label" style={{ alignSelf: 'flex-start', color: 'white', marginBottom: 0 }}>
                {k.label}
              </div>
            </div>
            <div className="stat-card-value" style={{ color: k.color, fontSize: '1.5rem', marginTop: '8px' }}>
              {k.val}
            </div>
            <div className="stat-card-bar" style={{ background: `linear-gradient(90deg, ${k.color}, ${k.color}88)` }} />
          </div>
        ))}
      </div>

      <div className="dash-two-col" style={{ marginBottom: '24px' }}>
        {/* Page Views Chart */}
        <div className="card anim-fade-up anim-d2" style={{ background: '#232C47' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ color: 'white' }}>Vues de Pages</h2>
            <span className="badge badge-primary">
              {formatDate(displayStats.startDate)} — {formatDate(displayStats.endDate)}
            </span>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', height: '180px', padding: '0 8px' }}>
              {displayStats.timeSeries.map((d, i) => {
                const h = Math.round((d.pageViews / maxPageViews) * 140);
                const isLast = i === displayStats.timeSeries.length - 1;
                return (
                  <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{
                      fontFamily: "'Space Mono', monospace",
                      fontSize: '0.65rem',
                      color: isLast ? '#F5A623' : '#0234AB',
                      fontWeight: 700,
                      opacity: 0,
                      animation: `fadeIn 0.4s ease both ${0.3 + i * 0.07}s`,
                      animationFillMode: 'both',
                    }}>
                      {d.pageViews > 0 ? d.pageViews : '—'}
                    </span>
                    <div style={{
                      width: '100%',
                      height: `${Math.max(h, 4)}px`,
                      borderRadius: '6px 6px 0 0',
                      background: isLast
                        ? 'linear-gradient(180deg, #F5A623, #E8891A)'
                        : 'linear-gradient(180deg, #0234AB, #1a4fd4)',
                      animation: `fadeInUp 0.6s cubic-bezier(0.4,0,0.2,1) both ${0.2 + i * 0.07}s`,
                      boxShadow: isLast
                        ? '0 4px 16px rgba(245,166,35,0.4)'
                        : '0 4px 12px rgba(2,52,171,0.2)',
                      transition: 'all 0.3s ease',
                      cursor: 'default',
                    }} />
                    <span style={{ fontSize: '0.68rem', color: '#8B9AB5', fontWeight: 600 }}>
                      {period === '24h' ? d.date.split(' ')[1] : MONTH_NAMES[new Date(d.date).getMonth()]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Unique Visitors Chart */}
        <div className="card anim-fade-up anim-d3" style={{ background: '#232C47' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ color: 'white' }}>Visiteurs Uniques</h2>
            <span className="badge badge-success">
              {formatNumber(displayStats.uniqueVisitors)} total
            </span>
          </div>
          <div className="card-body">
            <div style={{ marginBottom: '16px' }}>
              {displayStats.timeSeries.map((d, i) => {
                const pct = Math.round((d.uniqueVisitors / maxUniqueVisitors) * 100);
                const isLast = i === displayStats.timeSeries.length - 1;
                return (
                  <div key={`uv-${d.date}`} style={{ marginBottom: '10px', animation: `fadeInLeft 0.5s ease both ${0.1 + i * 0.07}s` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#ffffff' }}>
                        {period === '24h' ? d.date.split(' ')[1] : MONTH_NAMES[new Date(d.date).getMonth()]}
                      </span>
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.75rem', fontWeight: 700, color: '#0c4ee7' }}>
                        {d.uniqueVisitors > 0 ? d.uniqueVisitors : '—'}
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.max(pct, d.uniqueVisitors > 0 ? 2 : 0)}%`,
                          background: isLast
                            ? 'linear-gradient(90deg, #0B9E5E, #08804a)'
                            : 'linear-gradient(90deg, #0234AB, #1a4fd4)',
                          animationDelay: `${0.2 + i * 0.07}s`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Most Visited Pages */}
      <div className="card anim-fade-up anim-d4" style={{backgroundColor:"#232C47"}}>
        <div className="card-header">
          <h2 className="card-title" style={{color:"white"}}>Pages les Plus Visitées</h2>
          <span className="badge badge-warning">Top 10</span>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {displayPages.pages.map((page, i) => (
              <div key={page.path} style={{ animation: `fadeInUp 0.5s ease both ${0.1 + i * 0.08}s` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                    <span style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '6px',
                      background: i === 0 ? '#F5A623' : i === 1 ? '#8B9AB5' : i === 2 ? '#CD853F' : '#EEF2FF',
                      color: i < 3 ? 'white' : '#8B9AB5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}>
                      {i + 1}
                    </span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#f6f6f8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {page.path}
                    </span>
                  </div>
                  <div style={{ textAlign: 'right', marginLeft: '12px' }}>
                    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.78rem', fontWeight: 700, color: '#0B9E5E' }}>
                      {page.views} vues
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#8B9AB5' }}>{page.uniqueVisitors} visiteurs</div>
                  </div>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${(page.views / displayPages.pages[0].views) * 100}%`,
                      animationDelay: `${0.3 + i * 0.08}s`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
