'use client';
import { useEffect, useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, Trophy, DollarSign, ShoppingBag, Package, Upload, Eye, TrendingUp } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface LeaderboardData {
  rank: number;
  artisanId: string;
  artisanName: string;
  artisanEmail: string;
  artisanImage: string;
  artisanSpecialite: string;
  artisanRegion: string;
  revenue: number;
  orders: number;
  products: number;
  uploads: number;
  views: number;
  conversionRate: number;
}

interface LeaderboardResponse {
  data: LeaderboardData[];
  total: number;
  page: number;
  pages: number;
  metric: string;
  period: string;
}

export default function ArtisanLeaderboardPage() {
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [metric, setMetric] = useState<'revenue' | 'orders' | 'products' | 'uploads' | 'views' | 'conversionRate'>('revenue');
  const [period, setPeriod] = useState<'24h' | '7d' | '30d' | '12m' | 'all'>('7d');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      if (!apiToken) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(
          `${API}/api/artisan-analytics/leaderboard?metric=${metric}&period=${period}&page=${page}&limit=20`,
          {
            headers: { Authorization: `Bearer ${apiToken}` },
          }
        );

        if (!res.ok) {
          throw new Error('Failed to fetch artisan leaderboard');
        }

        const responseData = await res.json();
        setData(responseData);
      } catch (err) {
        console.error('Artisan leaderboard fetch error:', err);
        setError('Failed to load artisan leaderboard');
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [apiToken, metric, period, page]);

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  const formatCurrency = (num: number) => {
    return num.toLocaleString('fr-FR', { style: 'currency', currency: 'TND' });
  };

  const formatPercent = (num: number) => {
    return `${num.toFixed(2)}%`;
  };

  const getMetricIcon = (m: string) => {
    switch (m) {
      case 'revenue':
        return <DollarSign size={16} />;
      case 'orders':
        return <ShoppingBag size={16} />;
      case 'products':
        return <Package size={16} />;
      case 'uploads':
        return <Upload size={16} />;
      case 'views':
        return <Eye size={16} />;
      case 'conversionRate':
        return <TrendingUp size={16} />;
      default:
        return <Trophy size={16} />;
    }
  };

  const getMetricLabel = (m: string) => {
    switch (m) {
      case 'revenue':
        return 'Revenu';
      case 'orders':
        return 'Commandes';
      case 'products':
        return 'Produits';
      case 'uploads':
        return 'Uploads';
      case 'views':
        return 'Vues';
      case 'conversionRate':
        return 'Taux Conversion';
      default:
        return 'Classement';
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement du classement…</span>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <div style={{ color: '#E53E3E', marginBottom: '1rem' }}>{error}</div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div className="page-header anim-fade-up">
        <div>
          <h1 className="page-title">Classement des Artisans</h1>
          <p className="page-subtitle">Top artisans par performance</p>
        </div>
        <div className="header-actions-row" style={{ display: 'flex', gap: '12px' }}>
          <select
            className="form-select"
            style={{ width: 'auto', padding: '9px 36px 9px 14px' }}
            value={metric}
            onChange={(e) => {
              setMetric(e.target.value as typeof metric);
              setPage(1);
            }}
          >
            <option value="revenue">Revenu</option>
            <option value="orders">Commandes</option>
            <option value="products">Produits</option>
            <option value="uploads">Uploads</option>
            <option value="views">Vues</option>
            <option value="conversionRate">Taux Conversion</option>
          </select>
          <select
            className="form-select"
            style={{ width: 'auto', padding: '9px 36px 9px 14px' }}
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as typeof period);
              setPage(1);
            }}
          >
            <option value="24h">24 heures</option>
            <option value="7d">7 derniers jours</option>
            <option value="30d">30 derniers jours</option>
            <option value="12m">12 derniers mois</option>
            <option value="all">Tout le temps</option>
          </select>
        </div>
      </div>

      {/* Leaderboard */}
      <div className="card anim-fade-up anim-d2" style={{ backgroundColor: "#18203A" }}>
        <div className="card-header">
          <h2 className="card-title" style={{ color: "white" }}>Top {getMetricLabel(metric)}</h2>
          <span className="badge badge-primary">{data.total} artisans</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rang</th>
                <th>Artisan</th>
                <th>{getMetricLabel(metric)}</th>
                <th>Revenu</th>
                <th>Commandes</th>
                <th>Produits</th>
                <th>Vues</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((item) => (
                <tr key={item.artisanId}>
                  <td data-label="Rang">
                    <div className="rank-badge" style={{
                      background: item.rank === 1 ? '#F5A623' : item.rank === 2 ? '#C0C0C0' : item.rank === 3 ? '#CD7F32' : '#EEF2FF',
                      color: item.rank <= 3 ? 'white' : '#0234AB',
                    }}>
                      {item.rank}
                    </div>
                  </td>
                  <td data-label="Artisan">
                    <a
                      href={`/dashboard/admin/artisan-analytics/performance/${item.artisanId}`}
                      style={{ textDecoration: 'none', color: 'inherit' }}
                    >
                      <div className="user-cell">
                        <div className="user-row-avatar" style={{
                          background: item.artisanImage
                            ? `url(${item.artisanImage}) center/cover`
                            : '#EEF2FF',
                        }}>
                          {item.artisanImage ? '' : item.artisanName.charAt(0)}
                        </div>
                        <div>
                          <div className="user-cell-name">{item.artisanName}</div>
                          <div className="user-cell-email">{item.artisanSpecialite} • {item.artisanRegion}</div>
                        </div>
                      </div>
                    </a>
                  </td>
                  <td data-label={getMetricLabel(metric)} style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0234AB' }}>
                    {metric === 'revenue' || metric === 'orders' || metric === 'products' || metric === 'uploads' || metric === 'views'
                      ? formatNumber(item[metric])
                      : formatPercent(item.conversionRate)}
                  </td>
                  <td data-label="Revenu" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0B9E5E' }}>
                    {formatCurrency(item.revenue)}
                  </td>
                  <td data-label="Commandes" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0234AB' }}>
                    {formatNumber(item.orders)}
                  </td>
                  <td data-label="Produits" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#F5A623' }}>
                    {formatNumber(item.products)}
                  </td>
                  <td data-label="Vues" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#8B5CF6' }}>
                    {formatNumber(item.views)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {data.pages > 1 && (
            <div className="pagination">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className={`btn btn-secondary${page === 1 ? ' disabled' : ''}`}
              >
                Précédent
              </button>
              <span className="pagination-info">Page {page} sur {data.pages}</span>
              <button
                onClick={() => setPage(Math.min(data.pages, page + 1))}
                disabled={page === data.pages}
                className={`btn btn-secondary${page === data.pages ? ' disabled' : ''}`}
              >
                Suivant
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
