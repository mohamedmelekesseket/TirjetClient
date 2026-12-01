'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, ArrowLeft, DollarSign, ShoppingBag, Package, TrendingUp, Eye } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface PerformanceData {
  artisan: {
    id: string;
    name: string;
    email: string;
    image: string;
    specialite: string;
    region: string;
  };
  period: string;
  revenueOverTime: Array<{ _id: string; revenue: number; orders: number }>;
  uploadHistory: Array<{ _id: { year: number; month: number }; count: number }>;
  popularProducts: Array<{
    productId: string;
    title: string;
    views: number;
    price: number;
    category: string;
    image: string;
  }>;
  bestSellingProducts: Array<{
    productId: string;
    title: string;
    totalRevenue: number;
    totalQuantity: number;
    price: number;
    category: string;
    image: string;
  }>;
  monthlyPerformance: Array<{ _id: { year: number; month: number }; revenue: number; orders: number }>;
  conversionRate: number;
  totalViews: number;
  totalOrders: number;
}

export default function ArtisanPerformancePage() {
  const params = useParams();
  const router = useRouter();
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PerformanceData | null>(null);
  const [period, setPeriod] = useState<'24h' | '7d' | '30d' | '12m' | 'all'>('7d');

  useEffect(() => {
    const fetchPerformance = async () => {
      if (!apiToken || !params.artisanId) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(
          `${API}/api/artisan-analytics/performance/${params.artisanId}?period=${period}`,
          {
            headers: { Authorization: `Bearer ${apiToken}` },
          }
        );

        if (!res.ok) {
          throw new Error('Failed to fetch artisan performance');
        }

        const responseData = await res.json();
        setData(responseData);
      } catch (err) {
        console.error('Artisan performance fetch error:', err);
        setError('Failed to load artisan performance data');
      } finally {
        setLoading(false);
      }
    };

    fetchPerformance();
  }, [apiToken, params.artisanId, period]);

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  const formatCurrency = (num: number) => {
    return num.toLocaleString('fr-FR', { style: 'currency', currency: 'TND' });
  };

  const formatPercent = (num: number) => {
    return `${num.toFixed(2)}%`;
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement des performances…</span>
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

  const totalRevenue = data.revenueOverTime.reduce((sum, item) => sum + item.revenue, 0);
  const totalPeriodOrders = data.revenueOverTime.reduce((sum, item) => sum + item.orders, 0);

  return (
    <div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div className="page-header anim-fade-up">
        <div>
          <button
            onClick={() => router.back()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: '#F3F4F6',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              marginBottom: '16px',
              fontSize: '0.9rem',
              fontWeight: 600,
              color: '#6B7280',
            }}
          >
            <ArrowLeft size={16} />
            Retour
          </button>
          <h1 className="page-title">{data.artisan.name}</h1>
          <p className="page-subtitle">
            {data.artisan.specialite} • {data.artisan.region} • {data.artisan.email}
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
            <option value="all">Tout le temps</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="order-stat-mini-grid" style={{ marginBottom: '24px' }}>
        <div className="order-stat-mini anim-fade-up">
          <div className="order-stat-mini-label">Revenu Période</div>
          <div className="order-stat-mini-value" style={{ color: '#0B9E5E' }}>{formatCurrency(totalRevenue)}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.07s' }}>
          <div className="order-stat-mini-label">Commandes</div>
          <div className="order-stat-mini-value" style={{ color: '#0234AB' }}>{formatNumber(totalPeriodOrders)}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.14s' }}>
          <div className="order-stat-mini-label">Vues Produits</div>
          <div className="order-stat-mini-value" style={{ color: '#8B5CF6' }}>{formatNumber(data.totalViews)}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.21s' }}>
          <div className="order-stat-mini-label">Taux Conversion</div>
          <div className="order-stat-mini-value" style={{ color: '#F5A623' }}>{formatPercent(data.conversionRate)}</div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="dash-two-col" style={{ marginBottom: '24px' }}>
        {/* Revenue Over Time */}
        <div className="card anim-fade-up anim-d2">
          <div className="card-header">
            <h2 className="card-title">Revenu dans le temps</h2>
          </div>
          <div className="card-body">
            {data.revenueOverTime.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>
                Aucune donnée pour cette période
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {data.revenueOverTime.map((item) => (
                  <div key={item._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>{item._id}</span>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600, color: '#0B9E5E' }}>
                        {formatCurrency(item.revenue)}
                      </span>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: '#6B7280' }}>
                        {item.orders} cmd
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Popular Products */}
        <div className="card anim-fade-up anim-d3">
          <div className="card-header">
            <h2 className="card-title">Produits Populaires</h2>
            <span className="badge badge-warning">Par vues</span>
          </div>
          <div className="card-body">
            {data.popularProducts.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>
                Aucun produit
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {data.popularProducts.slice(0, 5).map((product) => (
                  <div key={product.productId} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div
                      className="product-thumbnail"
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '6px',
                        background: product.image ? `url(${product.image}) center/cover` : '#EEF2FF',
                      }}
                    >
                      {product.image ? '' : product.title.charAt(0)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0A0F2C', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {product.title}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>{product.category}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600, color: '#8B5CF6' }}>
                        {formatNumber(product.views)} vues
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>{formatCurrency(product.price)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Best Selling Products */}
      <div className="card anim-fade-up anim-d4" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <h2 className="card-title">Meilleures Ventes</h2>
          <span className="badge badge-success">Par revenu</span>
        </div>
        <div className="table-wrap">
          {data.bestSellingProducts.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>
              Aucune vente
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Revenu Total</th>
                  <th>Quantité</th>
                  <th>Prix</th>
                </tr>
              </thead>
              <tbody>
                {data.bestSellingProducts.map((product) => (
                  <tr key={product.productId}>
                    <td data-label="Produit">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div
                          className="product-thumbnail"
                          style={{
                            background: product.image ? `url(${product.image}) center/cover` : '#EEF2FF',
                          }}
                        >
                          {product.image ? '' : product.title.charAt(0)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0A0F2C' }}>{product.title}</div>
                          <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>{product.category}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Revenu Total" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0B9E5E' }}>
                      {formatCurrency(product.totalRevenue)}
                    </td>
                    <td data-label="Quantité" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0234AB' }}>
                      {formatNumber(product.totalQuantity)}
                    </td>
                    <td data-label="Prix" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#F5A623' }}>
                      {formatCurrency(product.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Monthly Performance */}
      <div className="card anim-fade-up anim-d5">
        <div className="card-header">
          <h2 className="card-title">Performance Mensuelle</h2>
        </div>
        <div className="table-wrap">
          {data.monthlyPerformance.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>
              Aucune donnée mensuelle
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Mois</th>
                  <th>Revenu</th>
                  <th>Commandes</th>
                </tr>
              </thead>
              <tbody>
                {data.monthlyPerformance.map((item) => (
                  <tr key={`${item._id.year}-${item._id.month}`}>
                    <td data-label="Mois" style={{ fontSize: '0.85rem', color: '#0A0F2C' }}>
                      {new Date(item._id.year, item._id.month - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                    </td>
                    <td data-label="Revenu" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0B9E5E' }}>
                      {formatCurrency(item.revenue)}
                    </td>
                    <td data-label="Commandes" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0234AB' }}>
                      {formatNumber(item.orders)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
