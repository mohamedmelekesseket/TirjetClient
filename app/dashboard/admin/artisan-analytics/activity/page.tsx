'use client';
import { useEffect, useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, Package, Upload, Eye, Calendar } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface ActivityData {
  artisanId: string;
  artisanName: string;
  artisanEmail: string;
  artisanImage: string;
  totalProducts: number;
  approvedProducts: number;
  pendingProducts: number;
  rejectedProducts: number;
  activeProducts: number;
  productsThisMonth: number;
  lastUploadDate: string | null;
  monthlyUploadFrequency: number;
  totalProductViews: number;
}

export default function ArtisanActivityPage() {
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ActivityData[] | null>(null);

  useEffect(() => {
    const fetchActivity = async () => {
      if (!apiToken) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/api/artisan-analytics/activity`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });

        if (!res.ok) {
          throw new Error('Failed to fetch artisan activity');
        }

        const responseData = await res.json();
        setData(responseData.data);
      } catch (err) {
        console.error('Artisan activity fetch error:', err);
        setError('Failed to load artisan activity data');
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [apiToken]);

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Jamais';
    return new Date(dateStr).toLocaleDateString('fr-FR');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement de l'activité artisans…</span>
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

  // Sort by total products descending
  const sortedData = [...data].sort((a, b) => b.totalProducts - a.totalProducts);

  return (
    <div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div className="page-header anim-fade-up">
        <div>
          <h1 className="page-title">Activité des Artisans</h1>
          <p className="page-subtitle">Produits, uploads et engagement</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="order-stat-mini-grid" style={{ marginBottom: '24px' }}>
        <div className="order-stat-mini anim-fade-up">
          <div className="order-stat-mini-label">Total Produits</div>
          <div className="order-stat-mini-value" style={{ color: '#0234AB' }}>
            {formatNumber(data.reduce((sum, item) => sum + item.totalProducts, 0))}
          </div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.07s' }}>
          <div className="order-stat-mini-label">Produits Approuvés</div>
          <div className="order-stat-mini-value" style={{ color: '#0B9E5E' }}>
            {formatNumber(data.reduce((sum, item) => sum + item.approvedProducts, 0))}
          </div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.14s' }}>
          <div className="order-stat-mini-label">Produits en Attente</div>
          <div className="order-stat-mini-value" style={{ color: '#F5A623' }}>
            {formatNumber(data.reduce((sum, item) => sum + item.pendingProducts, 0))}
          </div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.21s' }}>
          <div className="order-stat-mini-label">Total Vues</div>
          <div className="order-stat-mini-value" style={{ color: '#8B5CF6' }}>
            {formatNumber(data.reduce((sum, item) => sum + item.totalProductViews, 0))}
          </div>
        </div>
      </div>

      {/* Activity Table */}
      <div className="card anim-fade-up anim-d2" style={{ backgroundColor: "#18203A" }}>
        <div className="card-header">
          <h2 className="card-title" style={{ color: "white" }}>Détail par Artisan</h2>
          <span className="badge badge-primary">{data.length} artisans</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Artisan</th>
                <th>Total</th>
                <th>Approuvés</th>
                <th>En Attente</th>
                <th>Ce Mois</th>
                <th>Vues</th>
                <th>Dernier Upload</th>
              </tr>
            </thead>
            <tbody>
              {sortedData.map((item) => (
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
                  <td data-label="Total" style={{ color: 'white', fontSize: '0.875rem', fontWeight: 600 }}>
                    {formatNumber(item.totalProducts)}
                  </td>
                  <td data-label="Approuvés" style={{ color: '#0B9E5E', fontSize: '0.875rem', fontWeight: 600 }}>
                    {formatNumber(item.approvedProducts)}
                  </td>
                  <td data-label="En Attente" style={{ color: '#F5A623', fontSize: '0.875rem', fontWeight: 600 }}>
                    {formatNumber(item.pendingProducts)}
                  </td>
                  <td data-label="Ce Mois" style={{ color: '#8B5CF6', fontSize: '0.875rem', fontWeight: 600 }}>
                    {formatNumber(item.productsThisMonth)}
                  </td>
                  <td data-label="Vues" style={{ color: '#6366F1', fontSize: '0.875rem', fontWeight: 600 }}>
                    {formatNumber(item.totalProductViews)}
                  </td>
                  <td data-label="Dernier Upload" style={{ color: 'white', fontSize: '0.875rem' }}>
                    {formatDate(item.lastUploadDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
