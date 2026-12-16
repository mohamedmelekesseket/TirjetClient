'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  User,
  Palette,
  GraduationCap,
  Tags,
  BarChart3,
  Home,
  Landmark,
  Mail,
  Compass,
} from 'lucide-react';

interface NavItem { label: string; href: string; icon: LucideIcon; }

const artisanNav: NavItem[] = [
  { label: 'Tableau de bord', href: '/dashboard/artisan', icon: LayoutDashboard },
  { label: 'Mes Produits', href: '/dashboard/artisan/products', icon: Package },
  { label: 'Commandes', href: '/dashboard/artisan/orders', icon: ShoppingBag },
  { label: 'Mon Profil', href: '/dashboard/artisan/profile', icon: User },
];


const adminNav: NavItem[] = [
  { label: 'Tableau de bord', href: '/dashboard/admin', icon: LayoutDashboard },
  { label: 'Artisans', href: '/dashboard/admin/artisans', icon: Palette },
  { label: 'Utilisateurs', href: '/dashboard/admin/users', icon: User },
  { label: 'Produits',  href: '/dashboard/admin/products', icon: Package },
  { label: 'Commandes', href: '/dashboard/admin/orders', icon: ShoppingBag },
  { label: 'Messages clients', href: '/dashboard/admin/messages', icon: Mail },
  { label: 'Catégories', href: '/dashboard/admin/categories', icon: Tags },
  { label: 'Analytics Artisans', href: '/dashboard/admin/artisan-analytics', icon: BarChart3 },
  { label: 'Analytics', href: '/dashboard/admin/analytics', icon: BarChart3 },
  { label: 'Formations', href: '/dashboard/admin/formationFromulaire', icon: GraduationCap },
  { label: "Maisons d'Hôtes", href: '/dashboard/admin/maisonsdhotes', icon: Home },
  { label: 'Culture Amazigh', href: '/dashboard/admin/cultureamazigh', icon: Landmark },
  // { label: 'Excursions', href: '/dashboard/admin/excursions', icon: Compass },
];

export default function Sidebar({ role }: { role: 'artisan' | 'admin' }) {
  const pathname = usePathname();
  const nav = role === 'artisan' ? artisanNav : adminNav;

  return (
    <aside className="sidebar">
      <div className="sidebar-bg" />
      <div className="sidebar-glow" />

      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-logo">✦</div>
        <div>
          <div className="sidebar-brand-name">Tirjet</div>
          <div className="sidebar-brand-role">{role === 'artisan' ? 'Artisan' : 'Admin'}</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        <div className="sidebar-nav-section">Navigation</div>
        {nav.map((item, i) => {
          const isActive =
            pathname === item.href ||
            (item.href !== `/dashboard/${role}` && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-nav-item${isActive ? ' active' : ''}`}
            >
              <span className="sidebar-nav-icon"><Icon size={18} /></span>
              <span className="sidebar-nav-label">{item.label}</span>
              {isActive && <span className="sidebar-nav-indicator" />}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-footer-card">
          <div className="sidebar-footer-icon">✦</div>
          <div>
            <div className="sidebar-footer-title">Tirjet v1.0</div>
            <div className="sidebar-footer-sub">Plateforme Tirjetle</div>
          </div>
        </div>
        <button className="sidebar-logout">
          <span>⇠</span>
          <span>Déconnexion</span>
        </button>
      </div>
    </aside>
  );
}
