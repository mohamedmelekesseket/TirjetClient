"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { useApiToken } from "@/lib/useApiToken";
import ProductPrice from "@/components/ProductPrice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  ChevronRight,
  CircleHelp,
  HeartOff,
  Heart,
  Loader2,
  Mail,
  Package,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ApiUser = {
  _id: string;
  name: string;
  email: string;
  image?: string;
  provider?: "credentials" | "google" | "facebook";
  role?: "user" | "vendor" | "admin";
  isVerified?: boolean;
  status?: "active" | "pending" | "blocked";
  createdAt?: string;
};

type FavProduct = {
  _id: string;
  slug?: string;
  favouriteId: string;
  title: string;
  description: string;
  price: number;
  solde?: number;
  images: string[];
  category: string | { _id: string; name: string; slug?: string };
  location?: string;
  material?: string;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

function formatDate(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });
}

function getInitials(name?: string) {
  return (
    name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}

function getRoleLabel(role?: ApiUser["role"]) {
  if (role === "admin") return "Administrateur";
  if (role === "vendor") return "Artisan";
  if (role === "user") return "Client";
  return "Compte";
}

function getCategoryLabel(
  category: FavProduct["category"],
  map: Record<string, string> = {}
): string {
  if (!category) return "";
  if (typeof category === "object") return category.name || category.slug || "";
  return map[category] || category;
}

function safePrice(price: any): number {
  if (typeof price === "number") return price;
  if (typeof price === "object" && price !== null) return 0;
  return Number(price) || 0;
}

// ─── Heart SVG ────────────────────────────────────────────────────────────────

function HeartFilled() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

// ─── FavCard ─────────────────────────────────────────────────────────────────

function FavCard({
  item,
  apiToken,
  categoryMap,
  onRemoved,
}: {
  item: FavProduct;
  apiToken?: string;
  categoryMap: Record<string, string>;
  onRemoved: (id: string) => void;
}) {
  const [removing, setRemoving] = useState(false);

  const categoryLabel = getCategoryLabel(item.category, categoryMap);
  const price = safePrice(item.price);

  const handleRemove = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!apiToken || removing) return;
    setRemoving(true);
    try {
      const res = await fetch(`${API}/api/favourites/${item._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (res.ok) onRemoved(item._id);
    } catch {
      // silently fail
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Link href={`/boutique/${item.slug || item._id}`}>
      <motion.article
        className="profile-fav-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92 }}
        whileHover={{ y: -6 }}
        layout
      >
        {/* Media */}
        <div className="profile-fav-card__media">
          {item.images?.[0] ? (
            <motion.img
              src={item.images[0]}
              alt={item.title}
              loading="lazy"
              whileHover={{ scale: 1.07 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: "#f0ebe3",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Package size={28} style={{ opacity: 0.4 }} />
            </div>
          )}
          <div className="profile-fav-card__shade" />
          <span className="profile-fav-card__cat">{categoryLabel}</span>

          <motion.button
            className={`profile-fav-card__wish profile-fav-card__wish--on`}
            onClick={handleRemove}
            disabled={removing}
            whileTap={{ scale: 0.82 }}
            aria-label="Retirer des favoris"
            style={{ opacity: removing ? 0.5 : 1, cursor: removing ? "wait" : "pointer" }}
          >
            {removing ? (
              <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
            ) : (
              <HeartFilled />
            )}
          </motion.button>
        </div>

        {/* Body */}
        <div className="profile-fav-card__body">
          <h3 className="profile-fav-card__name">{item.title}</h3>
          <div className="profile-fav-card__row">
            <span className="profile-fav-card__loc">
              {item.location ?? categoryLabel}
            </span>
            <ProductPrice price={price} solde={item.solde} className="profile-fav-card__price" />
          </div>
          <span className="profile-fav-card__cta">Voir la pièce →</span>
        </div>
      </motion.article>
    </Link>
  );
}

// ─── UserProfile ──────────────────────────────────────────────────────────────

export default function UserProfile() {
  const router = useRouter();
  const { apiToken, session, status, update } = useApiToken();
  const sessionUser = session?.user
    ? {
        name: session.user.name ?? undefined,
        email: session.user.email ?? undefined,
        image: session.user.image ?? undefined,
      }
    : undefined;

  const [user, setUser] = useState<ApiUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const [favourites, setFavourites] = useState<FavProduct[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(false);
  const [favError, setFavError] = useState<string | null>(null);

  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});

  // ── Redirect if unauthenticated ────────────────────────────────────────────
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/connexion");
  }, [status, router]);

  // ── Step 1: fetch /api/auth/me ────────────────────────────────────────────
  useEffect(() => {
    if (!apiToken) return;
    let cancelled = false;
    (async () => {
      try {
        setLoadingUser(true);
        setLoadError(null);
        const resp = await fetch(`${API}/api/auth/me`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });
        if (!resp.ok) throw new Error(`/api/auth/me returned ${resp.status}`);
        const me = (await resp.json()) as ApiUser;
        if (!cancelled) setUser(me);
      } catch {
        if (!cancelled) setLoadError("Impossible de charger votre profil.");
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiToken]);

  // ── Step 3: fetch favourites ──────────────────────────────────────────────
  useEffect(() => {
    if (!apiToken) return;
    let cancelled = false;
    (async () => {
      try {
        setLoadingFavs(true);
        setFavError(null);
        const resp = await fetch(`${API}/api/favourites`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });
        if (!resp.ok) throw new Error(`/api/favourites returned ${resp.status}`);
        const data = await resp.json();
        const items: FavProduct[] = (data.favourites ?? []).filter(
          (f: any) => f != null && f._id != null
        );
        if (!cancelled) setFavourites(items);

        // Resolve raw category IDs → names
        const rawIds = items
          .map((f) => f.category)
          .filter((c): c is string => typeof c === "string");
        const uniqueIds = [...new Set(rawIds)];

        if (uniqueIds.length > 0) {
          try {
            const catRes = await fetch(`${API}/api/categories?ids=${uniqueIds.join(",")}`);
            if (catRes.ok) {
              const catData = await catRes.json();
              const map: Record<string, string> = {};
              (catData.categories ?? catData ?? []).forEach((c: any) => {
                map[c._id] = c.name;
              });
              if (!cancelled) setCategoryMap(map);
            }
          } catch { /* silently fail */ }
        }
      } catch {
        if (!cancelled) setFavError("Impossible de charger vos favoris.");
      } finally {
        if (!cancelled) setLoadingFavs(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiToken]);

  useEffect(() => { setImgError(false); }, [user?.image]);

  const handleRemoved = (productId: string) => {
    setFavourites((prev) => prev.filter((f) => f._id !== productId));
  };

  const memberSince = formatDate(user?.createdAt);
  const isActive = user?.status === "active";
  const accountStatus = user?.status === "active"
    ? "Actif"
    : user?.status === "pending"
    ? "En attente"
    : user?.status === "blocked"
    ? "Bloqué"
    : loadingUser
    ? "…"
    : "Inactif";

  return (
    <div className="profile-page">
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <div className="profile-warm-topbar">
        <div className="profile-warm-topbar__inner">
          <div className="profile-warm-topbar__brand">
            <UserRound size={17} aria-hidden="true" />
            <span>Mon espace</span>
          </div>
          <div className="profile-warm-topbar__welcome">
            <span>Un espace rien qu’à vous</span>
            <span className="profile-warm-topbar__avatar">
              {getInitials(user?.name || sessionUser?.name).toLowerCase()}
            </span>
          </div>
        </div>
      </div>

      {/* ── ERROR BANNER ── */}
      {loadError && (
        <div className="profile-error-wrap">
          <div className="profile-error-box">
            {loadError}
            <button className="profile-error-retry" onClick={() => window.location.reload()}>
              Réessayer
            </button>
          </div>
        </div>
      )}

      <main className="profile-warm-main">
        <nav className="profile-warm-breadcrumb" aria-label="Fil d’Ariane">
          <Link href="/">Mon espace</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span>Mon profil</span>
        </nav>

        <div className="profile-warm-heading">
          <div>
            <div className="profile-warm-eyebrow">Votre espace personnel</div>
            <h1>Mon profil.</h1>
            <p>Votre petit coin à vous, et tout ce que vous aimez.</p>
          </div>
          <div className="profile-warm-personal">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Espace personnel</span>
          </div>
        </div>

        <motion.section
          className="profile-warm-hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="profile-warm-hero__banner">
            <span><Sparkles size={14} aria-hidden="true" /> Heureux de vous retrouver</span>
            <span>Faites de la place à vos coups de cœur.</span>
          </div>
          <div className="profile-warm-hero__body">
            <motion.div
              className="profile-warm-avatar-wrap"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.12 }}
            >
              {user?.image && !imgError ? (
                <img
                  src={user.image}
                  alt={user.name || "Photo de profil"}
                  className="profile-warm-avatar"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="profile-warm-avatar profile-warm-avatar--fallback">
                  {loadingUser ? "…" : getInitials(user?.name || sessionUser?.name)}
                </div>
              )}
              {user?.isVerified && (
                <span className="profile-warm-verified" title="Compte vérifié">
                  <BadgeCheck size={17} aria-hidden="true" />
                </span>
              )}
            </motion.div>

            <div className="profile-warm-identity">
              <div className="profile-warm-name-row">
                <h2>
                  {loadingUser
                    ? "Chargement..."
                    : user?.name || sessionUser?.name || "Profil"}
                </h2>
                <span className="profile-warm-role">
                  <Sparkles size={12} aria-hidden="true" />
                  {getRoleLabel(user?.role)}
                </span>
              </div>
              <div className="profile-warm-meta">
                <span><Mail size={14} aria-hidden="true" /> {user?.email || sessionUser?.email || "—"}</span>
                {memberSince && (
                  <span><Calendar size={14} aria-hidden="true" /> Membre depuis {memberSince}</span>
                )}
                <span className={isActive ? "is-active" : "is-inactive"}>
                  <i /> {accountStatus}
                </span>
              </div>
            </div>

            <div className="profile-warm-favorite-stat">
              <strong>{loadingFavs ? "…" : favourites.length}</strong>
              <span>coups de cœur</span>
              <Heart size={17} aria-hidden="true" />
            </div>
          </div>
          <div className="profile-warm-hero__footer">
            <span><ShieldCheck size={14} aria-hidden="true" /> Votre espace, votre collection</span>
            {user?.provider && (
              <span className="profile-warm-provider">
                <b>{user.provider === "google" ? "G" : user.provider === "facebook" ? "f" : "•"}</b>
                Connexion avec {user.provider.charAt(0).toUpperCase() + user.provider.slice(1)}
              </span>
            )}
          </div>
        </motion.section>

        <div className="profile-warm-content">
          <motion.section
            className="profile-warm-collection"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.45 }}
          >
            <div className="profile-warm-collection__heading">
              <div>
                <div className="profile-warm-eyebrow">Collection personnelle</div>
                <h2>
                  Mes favoris
                  <span>{loadingFavs ? "…" : favourites.length}</span>
                </h2>
              </div>
              <Heart size={21} aria-hidden="true" />
            </div>

        <AnimatePresence mode="wait">
          {loadingFavs && (
            <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
              <Loader2 size={28} style={{ animation: "spin 1s linear infinite", opacity: 0.45 }} />
            </div>
          )}

          {!loadingFavs && favError && (
            <div className="profile-warm-empty profile-warm-empty--error">
              <p>{favError}</p>
            </div>
          )}

          {!loadingFavs && !favError && favourites.length === 0 && (
            <div className="profile-warm-empty">
              <div className="profile-warm-empty__icon">
                <HeartOff size={40} aria-hidden="true" />
                <Sparkles className="sparkle sparkle--one" size={15} aria-hidden="true" />
                <Sparkles className="sparkle sparkle--two" size={12} aria-hidden="true" />
                <span><Heart size={13} aria-hidden="true" /></span>
              </div>
              <div className="profile-warm-eyebrow">Les belles découvertes commencent ici</div>
              <h3>Vos prochains coups de cœur<br />vous attendent.</h3>
              <p>
                Vous n’avez pas encore de favoris. Enregistrez ce qui vous plaît pour le retrouver
                facilement, juste ici.
              </p>
              <Link className="profile-warm-empty__button" href="/boutique">
                Comment ajouter un favori <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <span className="profile-warm-empty__note">
                <Heart size={12} aria-hidden="true" /> Un clic, et c’est gardé pour plus tard.
              </span>
            </div>
          )}

          {!loadingFavs && !favError && favourites.length > 0 && (
            <motion.div className="profile-warm-fav-grid" layout>
              <AnimatePresence>
                {favourites.map((item) => (
                  <FavCard
                    key={item._id}
                    item={item}
                    apiToken={apiToken}
                    categoryMap={categoryMap}
                    onRemoved={handleRemoved}
                  />
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
          </motion.section>

          <aside className="profile-warm-sidebar">
            <section className="profile-warm-account-card">
              <div className="profile-warm-sidebar__icon"><UserRound size={19} aria-hidden="true" /></div>
              <h2>Votre compte</h2>
              <p>Les essentiels de votre profil,<br />en un coup d’œil.</p>
              <div className="profile-warm-account-rows">
                <div><span>Rôle</span><strong>{getRoleLabel(user?.role)}</strong></div>
                <div>
                  <span>Connexion</span>
                  <strong className="profile-warm-account-provider">
                    <b>{user?.provider === "google" ? "G" : user?.provider === "facebook" ? "f" : "•"}</b>
                    {user?.provider ? user.provider.charAt(0).toUpperCase() + user.provider.slice(1) : "—"}
                  </strong>
                </div>
                <div>
                  <span>Statut</span>
                  <strong className={isActive ? "is-active" : "is-inactive"}>
                    <i /> {accountStatus}
                  </strong>
                </div>
              </div>
            </section>

            <section className="profile-warm-tip-card">
              <div className="profile-warm-tip-card__label">
                <Sparkles size={15} aria-hidden="true" /> Le petit conseil
              </div>
              <h3>Gardez ce qui vous inspire.</h3>
              <p>Vos favoris rassemblent vos découvertes préférées dans une seule collection.</p>
              <Heart size={27} aria-hidden="true" />
            </section>
            <div className="profile-warm-sidebar-note">
              <CircleHelp size={13} aria-hidden="true" />
              <span>Un espace qui grandit avec vos envies.</span>
            </div>
          </aside>
        </div>
      </main>

    </div>
  );
}