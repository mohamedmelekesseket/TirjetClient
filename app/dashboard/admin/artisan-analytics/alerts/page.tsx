'use client';
import { useEffect, useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface AlertData {
  type: string;
  severity: 'critical' | 'warning' | 'info';
  artisanId: string;
  artisanName: string;
  artisanEmail: string;
  artisanImage: string;
  message: string;
  [key: string]: any;
}

interface AlertsResponse {
  alerts: AlertData[];
  total: number;
  critical: number;
  warning: number;
  info: number;
}

export default function ArtisanAlertsPage() {
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  useEffect(() => {
    const fetchAlerts = async () => {
      if (!apiToken) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/api/artisan-analytics/alerts`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });

        if (!res.ok) {
          throw new Error('Failed to fetch artisan alerts');
        }

        const responseData = await res.json();
        setData(responseData);
      } catch (err) {
        console.error('Artisan alerts fetch error:', err);
        setError('Failed to load artisan alerts');
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();
  }, [apiToken]);

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertTriangle size={18} />;
      case 'warning':
        return <AlertCircle size={18} />;
      case 'info':
        return <Info size={18} />;
      default:
        return <AlertCircle size={18} />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '#DC2626';
      case 'warning':
        return '#F59E0B';
      case 'info':
        return '#3B82F6';
      default:
        return '#6B7280';
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '#FEE2E2';
      case 'warning':
        return '#FEF3C7';
      case 'info':
        return '#DBEAFE';
      default:
        return '#F3F4F6';
    }
  };

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'Critique';
      case 'warning':
        return 'Avertissement';
      case 'info':
        return 'Information';
      default:
        return severity;
    }
  };

  const filteredAlerts = data?.alerts.filter((alert) =>
    filter === 'all' ? true : alert.severity === filter
  ) || [];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement des alertes…</span>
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
          <h1 className="page-title">Alertes Artisans</h1>
          <p className="page-subtitle">Problèmes détectés nécessitant une attention</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="order-stat-mini-grid" style={{ marginBottom: '24px' }}>
        <div className="order-stat-mini anim-fade-up">
          <div className="order-stat-mini-label">Total Alertes</div>
          <div className="order-stat-mini-value" style={{ color: '#0234AB' }}>{data.total}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.07s' }}>
          <div className="order-stat-mini-label">Critiques</div>
          <div className="order-stat-mini-value" style={{ color: '#DC2626' }}>{data.critical}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.14s' }}>
          <div className="order-stat-mini-label">Avertissements</div>
          <div className="order-stat-mini-value" style={{ color: '#F59E0B' }}>{data.warning}</div>
        </div>
        <div className="order-stat-mini anim-fade-up" style={{ animationDelay: '0.21s' }}>
          <div className="order-stat-mini-label">Informations</div>
          <div className="order-stat-mini-value" style={{ color: '#3B82F6' }}>{data.info}</div>
        </div>
      </div>

      {/* Filter */}
      <div className="card anim-fade-up anim-d2" style={{ marginBottom: '24px' }}>
        <div className="card-body">
          <div className="filter-tabs">
            <button
              onClick={() => setFilter('all')}
              className={`filter-tab${filter === 'all' ? ' active' : ''}`}
            >
              Toutes ({data.total})
            </button>
            <button
              onClick={() => setFilter('critical')}
              className={`filter-tab${filter === 'critical' ? ' active critical' : ''}`}
            >
              Critiques ({data.critical})
            </button>
            <button
              onClick={() => setFilter('warning')}
              className={`filter-tab${filter === 'warning' ? ' active warning' : ''}`}
            >
              Avertissements ({data.warning})
            </button>
            <button
              onClick={() => setFilter('info')}
              className={`filter-tab${filter === 'info' ? ' active info' : ''}`}
            >
              Informations ({data.info})
            </button>
          </div>
        </div>
      </div>

      {/* Alerts List */}
      <div className="card anim-fade-up anim-d3" style={{ backgroundColor: "#18203A" }}>
        <div className="card-header">
          <h2 className="card-title" style={{ color: "white" }}>Liste des Alertes</h2>
          <span className="badge badge-primary">{filteredAlerts.length} alertes</span>
        </div>
        <div className="card-body">
          {filteredAlerts.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
              Aucune alerte à afficher
            </div>
          ) : (
            <div className="alerts-list">
              {filteredAlerts.map((alert, index) => (
                <div
                  key={`${alert.artisanId}-${alert.type}-${index}`}
                  className="alert-item"
                  style={{
                    background: getSeverityBg(alert.severity),
                    borderLeft: `4px solid ${getSeverityColor(alert.severity)}`,
                    animationDelay: `${index * 0.05}s`,
                  }}
                >
                  <div style={{ color: getSeverityColor(alert.severity), marginTop: '2px' }}>
                    {getSeverityIcon(alert.severity)}
                  </div>
                  <div className="alert-content">
                    <div className="alert-header">
                      <span
                        className="alert-severity-badge"
                        style={{
                          background: getSeverityColor(alert.severity),
                        }}
                      >
                        {getSeverityLabel(alert.severity)}
                      </span>
                      <span className="alert-type">{alert.type.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="alert-artisan">
                      <a
                        href={`/dashboard/admin/artisan-analytics/performance/${alert.artisanId}`}
                        style={{ textDecoration: 'none', color: 'inherit' }}
                      >
                        <div className="user-cell">
                          <div className="user-row-avatar" style={{
                            width: '32px',
                            height: '32px',
                            fontSize: '0.75rem',
                            background: alert.artisanImage
                              ? `url(${alert.artisanImage}) center/cover`
                              : '#EEF2FF',
                          }}>
                            {alert.artisanImage ? '' : alert.artisanName.charAt(0)}
                          </div>
                          <div>
                            <div className="user-cell-name">{alert.artisanName}</div>
                            <div className="user-cell-email">{alert.artisanEmail}</div>
                          </div>
                        </div>
                      </a>
                    </div>
                    <p className="alert-message">{alert.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
