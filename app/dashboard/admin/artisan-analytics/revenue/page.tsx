'use client';
import { useEffect, useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, DollarSign, ShoppingBag, TrendingUp, ArrowUp, ArrowDown } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface RevenueData {
  artisanId: string;
  artisanName: string;
  artisanEmail: string;
  artisanImage: string;
  grossSales: number;
  refunds: number;
  netSales: number;
  orders: number;
  avgOrderValue: number;
  revenueGrowth: number;
}

interface RevenueResponse {
  data: RevenueData[];
  total: number;
  page: number;
  pages: number;
  period: string;
}

export default function ArtisanRevenuePage() {
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<RevenueResponse | null>(null);
  const [period, setPeriod] = useState<'24h' | '7d' | '30d' | '12m' | 'all'>('7d');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchRevenue = async () => {
      if (!apiToken) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/api/artisan-analytics/revenue?period=${period}&page=${page}&limit=20`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });

        if (!res.ok) {
          throw new Error('Failed to fetch artisan revenue');
        }

        const responseData = await res.json();
        setData(responseData);
      } catch (err) {
        console.error('Artisan revenue fetch error:', err);
        setError('Failed to load artisan revenue data');
      } finally {
        setLoading(false);
      }
    };

    fetchRevenue();
  }, [apiToken, period, page]);

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  const formatCurrency = (num: number) => {
    return num.toLocaleString('fr-FR', { style: 'currency', currency: 'TND' });
  };

  const formatPercent = (num: number) => {
    return `${num.toFixed(1)}%`;
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement des revenus artisans…</span>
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
          <h1 className="page-title">Revenus par Artisan</h1>
          <p className="page-subtitle">Analyse des revenus et performances de vente</p>
        </div>
        <div className="header-actions-row">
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

      {/* Summary Stats */}
      <div className="order-stat-mini-grid" style={{ marginBottom: '24px' }}>
        <div className="order-stat-mini anim-fade-up">
          <div className="order-stat-mini-label">Revenu Total</div>
          <div className="order-stat-mini-value" style={{ color: '#0B9E5E' }}>
            {formatCurrency(data.data.reduce((sum, item) => sum + item.grossSales, 0))}
          </div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.07s' }}>
          <div className="order-stat-mini-label">Total Commandes</div>
          <div className="order-stat-mini-value" style={{ color: '#0234AB' }}>
            {formatNumber(data.data.reduce((sum, item) => sum + item.orders, 0))}
          </div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.14s' }}>
          <div className="order-stat-mini-label">Panier Moyen</div>
          <div className="order-stat-mini-value" style={{ color: '#F5A623' }}>
            {formatCurrency(
              data.data.length > 0
                ? data.data.reduce((sum, item) => sum + item.avgOrderValue, 0) / data.data.length
                : 0
            )}
          </div>
        </div>
      </div>

      {/* Revenue Table */}
      <div className="card anim-fade-up anim-d2" style={{ backgroundColor: "#18203A" }}>
        <div className="card-header">
          <h2 className="card-title" style={{ color: "white" }}>Détail par Artisan</h2>
          <span style={{ fontSize: "0.8rem", color: "#8B9AB5" }}>{data.total} artisans</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Artisan</th>
                <th>Ventes Brutes</th>
                <th>Ventes Nettes</th>
                <th>Commandes</th>
                <th>Panier Moyen</th>
                <th>Croissance</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((item, index) => (
                <tr key={item.artisanId}>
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
                          <div className="user-cell-email">{item.artisanEmail}</div>
                        </div>
                      </div>
                    </a>
                  </td>
                  <td data-label="Ventes Brutes" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0B9E5E' }}>
                    {formatCurrency(item.grossSales)}
                  </td>
                  <td data-label="Ventes Nettes" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0B9E5E' }}>
                    {formatCurrency(item.netSales)}
                  </td>
                  <td data-label="Commandes" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0234AB' }}>
                    {formatNumber(item.orders)}
                  </td>
                  <td data-label="Panier Moyen" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#F5A623' }}>
                    {formatCurrency(item.avgOrderValue)}
                  </td>
                  <td data-label="Croissance">
                    <div className="growth-badge" style={{
                      background: item.revenueGrowth >= 0 ? '#DCFCE7' : '#FEE2E2',
                      color: item.revenueGrowth >= 0 ? '#166534' : '#991B1B',
                    }}>
                      {item.revenueGrowth >= 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      {formatPercent(Math.abs(item.revenueGrowth))}
                    </div>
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
