'use client';
import { useEffect, useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';
import { Loader2, Users, DollarSign, ShoppingBag, Package, TrendingUp, AlertCircle } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface OverviewStats {
  totalArtisans: number;
  activeArtisans: number;
  inactiveArtisans: number;
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  avgRevenuePerArtisan: number;
}

export default function ArtisanAnalyticsOverviewPage() {
  const { apiToken } = useApiToken();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<OverviewStats | null>(null);

  useEffect(() => {
    const fetchOverview = async () => {
      if (!apiToken) return;

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/api/artisan-analytics/overview`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });

        if (!res.ok) {
          throw new Error('Failed to fetch artisan overview');
        }

        const data = await res.json();
        setStats(data);
      } catch (err) {
        console.error('Artisan overview fetch error:', err);
        setError('Failed to load artisan analytics');
      } finally {
        setLoading(false);
      }
    };

    fetchOverview();
  }, [apiToken]);

  const formatNumber = (num: number) => {
    return num.toLocaleString('fr-FR');
  };

  const formatCurrency = (num: number) => {
    return num.toLocaleString('fr-FR', { style: 'currency', currency: 'TND' });
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '5rem', gap: 12 }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: '#0234AB' }} />
        <span style={{ color: '#8B9AB5' }}>Chargement des analytics artisans…</span>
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

  if (!stats) {
    return null;
  }

  const kpiCards = [
    {
      label: 'Total Artisans',
      value: formatNumber(stats.totalArtisans),
      icon: <Users size={20} />,
      color: '#0234AB',
      subtitle: `${stats.activeArtisans} actifs, ${stats.inactiveArtisans} inactifs`,
    },
    {
      label: 'Revenu Total',
      value: formatCurrency(stats.totalRevenue),
      icon: <DollarSign size={20} />,
      color: '#0B9E5E',
      subtitle: `${formatNumber(stats.totalOrders)} commandes livrées`,
    },
    {
      label: 'Total Produits',
      value: formatNumber(stats.totalProducts),
      icon: <Package size={20} />,
      color: '#F5A623',
      subtitle: 'Produits en catalogue',
    },
    {
      label: 'Revenu Moyen/Artisan',
      value: formatCurrency(stats.avgRevenuePerArtisan),
      icon: <TrendingUp size={20} />,
      color: '#8B5CF6',
      subtitle: 'Moyenne par artisan actif',
    },
  ];

  return (
    <div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header */}
      <div className="page-header anim-fade-up">
        <div>
          <h1 className="page-title">Analytics Artisans</h1>
          <p className="page-subtitle">Vue d'ensemble des performances des artisans</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="order-stat-mini-grid anim-fade-up" style={{ marginBottom: '28px' }}>
        {kpiCards.map((kpi, i) => (
          <div key={kpi.label} className="order-stat-mini" style={{ animationDelay: `${i * 0.07}s` }}>
            <div className="order-stat-mini-header">
              <div className="order-stat-mini-label" style={{ color: kpi.color }}>{kpi.label}</div>
              <span style={{ fontSize: '1rem', color: kpi.color }}>{kpi.icon}</span>
            </div>
            <div className="order-stat-mini-value" style={{ color: kpi.color }}>{kpi.value}</div>
            <div className="order-stat-mini-subtitle">{kpi.subtitle}</div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="card anim-fade-up anim-d2">
        <div className="card-header">
          <h2 className="card-title">Navigation Rapide</h2>
        </div>
        <div className="card-body">
          <div className="quick-actions-grid">
            <a
              href="/dashboard/admin/artisan-analytics/revenue"
              className="quick-action-card"
            >
              <DollarSign size={20} className="quick-action-icon" style={{ color: '#0B9E5E' }} />
              <div>
                <div className="quick-action-title">Revenus par Artisan</div>
                <div className="quick-action-subtitle">Analyser les revenus</div>
              </div>
            </a>

            <a
              href="/dashboard/admin/artisan-analytics/activity"
              className="quick-action-card"
            >
              <Package size={20} className="quick-action-icon" style={{ color: '#F5A623' }} />
              <div>
                <div className="quick-action-title">Activité Artisans</div>
                <div className="quick-action-subtitle">Produits et uploads</div>
              </div>
            </a>

            <a
              href="/dashboard/admin/artisan-analytics/leaderboard"
              className="quick-action-card"
            >
              <TrendingUp size={20} className="quick-action-icon" style={{ color: '#8B5CF6' }} />
              <div>
                <div className="quick-action-title">Classement</div>
                <div className="quick-action-subtitle">Top artisans</div>
              </div>
            </a>

            <a
              href="/dashboard/admin/artisan-analytics/alerts"
              className="quick-action-card"
            >
              <AlertCircle size={20} className="quick-action-icon" style={{ color: '#E53E3E' }} />
              <div>
                <div className="quick-action-title">Alertes</div>
                <div className="quick-action-subtitle">Problèmes détectés</div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
