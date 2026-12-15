"use client";

import { use, useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Plus, Loader2, Package,ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showSuccessToast } from "@/lib/toast";
import { useApiToken } from "@/lib/useApiToken";
import ProductPrice from "@/components/ProductPrice";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface User {
  _id: string;
  name: string;
  email: string;
  image?: string;
  role: "user" | "vendor" | "admin";
  isVerified: boolean;
  status: "active" | "pending" | "blocked";
  createdAt: string;
}

interface ArtisanProfile {
 _id: string;
 slug?: string;
  user: User;
  profilePhoto?: string;  // ← add this
  phone?: string;
  region?: string;
  specialite?: string;
  description?: string;
  instagram?: string;
  website?: string;
  images: string[];
  isApproved: boolean;
  createdAt: string;
  products?: Product[];
}

interface Product {
  _id: string;
  slug?: string;
  title: string;
  description: string;
  price: number;
  solde?: number;
  images: string[];
  // category can be a populated object OR a raw _id string
  category: { _id: string; name: string; slug?: string } | string;
  stock: number;
}

// ─── Category helpers ──────────────────────────────────────────────────────────

/** Returns true if the string looks like a MongoDB ObjectId */
function isObjectId(str: string): boolean {
  return /^[a-f\d]{24}$/i.test(str);
}

/**
 * Returns a human-readable category name.
 * - Populated object  → use object.name directly
 * - Raw string in map → resolved name from categoryMap
 * - Raw ObjectId not in map yet → "" (blank while resolving, never shows an ID)
 * - Raw non-ObjectId string → display as-is (it's already a slug/name)
 */
function getCategoryName(
  category: Product["category"],
  map: Record<string, string> = {}
): string {
  if (!category) return "";
  if (typeof category === "object") return category.name || category.slug || "";
  if (map[category]) return map[category];
  if (isObjectId(category)) return ""; // still resolving — show nothing
  return category; // it's already a readable string
}

/**
 * Returns the stable key used for filter comparison.
 * Uses _id for populated objects, raw string for everything else.
 */
function getCategoryFilterKey(category: Product["category"]): string {
  if (!category) return "";
  if (typeof category === "object") return category._id;
  return category;
}

// ─── Resolve category IDs → names (2-strategy) ────────────────────────────────
// Strategy 1: GET /api/categories?ids=id1,id2,id3   (batch — preferred)
// Strategy 2: GET /api/categories/:id               (per-ID fallback)
// If both fail for an ID, it simply stays blank rather than showing a raw ID.

async function resolveCategoryIds(
  ids: string[]
): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const map: Record<string, string> = {};

  // ── Strategy 1: batch ──────────────────────────────────────────────────────
  try {
    const res = await fetch(`${API}/api/categories?ids=${ids.join(",")}`);
    if (res.ok) {
      const data = await res.json();
      // Support { categories: [...] }, { data: [...] }, or plain [...]
      const list: any[] = Array.isArray(data)
        ? data
        : data.categories ?? data.data ?? [];
      list.forEach((c: any) => {
        if (c._id && c.name) map[c._id] = c.name;
      });
      if (ids.every((id) => map[id])) return map; // all resolved ✓
    }
  } catch {
    // fall through
  }

  // ── Strategy 2: per-ID fallback ───────────────────────────────────────────
  const missing = ids.filter((id) => !map[id]);
  await Promise.allSettled(
    missing.map(async (id) => {
      try {
        const res = await fetch(`${API}/api/categories/${id}`);
        if (!res.ok) return;
        const data = await res.json();
        // Support { category: {...} } or plain {...}
        const cat = data.category ?? data;
        if (cat?._id && cat?.name) map[cat._id] = cat.name;
      } catch {
        // silently skip — ID stays blank, never shows as raw hex
      }
    })
  );

  return map;
}

// ─── Motion presets ────────────────────────────────────────────────────────────

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.65,
      delay: i * 0.09,
      ease: [0.16, 1, 0.3, 1] as any,
    },
  }),
};

// ─── useInView hook ────────────────────────────────────────────────────────────

function useInView(threshold = 0.1) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) { setVisible(true); obs.disconnect(); }
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

// ─── HeartIcon ─────────────────────────────────────────────────────────────────

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

// ─── WorksGallery ──────────────────────────────────────────────────────────────

function WorksGallery({ images }: { images: string[] }) {
  const [active, setActive] = useState(0);

  if (!images.length)
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "#f0ebe3", borderRadius: 12, aspectRatio: "4/3", opacity: 0.5,
      }}>
        <Package size={40} />
      </div>
    );

  return (
    <div className="artp-works-gallery">
      <AnimatePresence mode="wait">
        <motion.div
          className="artp-works-gallery__main"
          key={active}
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <img src={images[active]} alt="" />
        </motion.div>
      </AnimatePresence>
      <div className="artp-works-gallery__thumbs">
        {images.map((img, i) => (
          <motion.button
            key={i}
            className={`artp-works-gallery__thumb${active === i ? " artp-works-gallery__thumb--on" : ""}`}
            onClick={() => setActive(i)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
          >
            <img src={img} alt="" />
          </motion.button>
        ))}
      </div>
    </div>
  );
}

// ─── ProductCard ───────────────────────────────────────────────────────────────

function ProductCard({
  p, index, wishlist, cartAdded, categoryMap, onWishToggle, onCart, wishPending,
}: {
  p: Product;
  index: number;
  wishlist: string[];
  cartAdded: string[];
  categoryMap: Record<string, string>;
  onWishToggle: (id: string) => void;
  onCart: (id: string) => void;
  wishPending: Set<string>;
}) {
  const router = useRouter();
  const isWished = wishlist.includes(p._id);
  const isAdded = cartAdded.includes(p._id);
  const catLabel = getCategoryName(p.category, categoryMap);

  return (
    <motion.article
      className="artp-prod-card"
      onClick={() => router.push(`/boutique/${p.slug || p._id}`)}
      style={{ cursor: "pointer" }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.6 + index * 0.09, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -6 }}
    >
      <div className="artp-prod-card__media">
        {p.images?.[0] ? (
          <motion.img
            src={p.images[0]}
            alt={p.title}
            whileHover={{ scale: 1.07 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : (
          <div style={{
            width: "100%", height: "100%", background: "#f0ebe3",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Package size={28} style={{ opacity: 0.4 }} />
          </div>
        )}
        <div className="artp-prod-card__shade" />

        {/* Only render the badge if the name resolved — never shows a raw ID */}
        {/* {catLabel && <span className="artp-prod-card__cat">{catLabel}</span>} */}

        <motion.button
          className={`artp-prod-card__wish${isWished ? " artp-prod-card__wish--on" : ""}`}
          onClick={(e) => { e.stopPropagation(); onWishToggle(p._id); }}
          disabled={wishPending.has(p._id)}
          whileTap={{ scale: 0.82 }}
        >
          <HeartIcon filled={isWished} />
        </motion.button>

        {p.stock === 1 && <span className="artp-prod-card__last">Dernière pièce</span>}
      </div>

      <div className="artp-prod-card__body">
        <div className="artp-prod-card__top">
          <h3 className="artp-prod-card__title">{p.title}</h3>
          <ProductPrice price={p.price} solde={p.solde} className="artp-prod-card__price" />
        </div>
        <p className="artp-prod-card__desc">{p.description}</p>
        <div className="artp-prod-card__foot">
          <Link href={`/boutique/${p.slug || p._id}`} className="artp-prod-card__cta"
            onClick={(e) => e.stopPropagation()}>
            Voir la pièce
            <ArrowRight size={14}/>
          </Link>
          <motion.button
            className={`artp-prod-card__cart${isAdded ? " artp-prod-card__cart--added" : ""}`}
            onClick={(e) => { e.stopPropagation(); onCart(p._id); }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
          >
            {isAdded ? <Check size={16} /> : <Plus size={16} />}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}

// ─── InfoCard sidebar ──────────────────────────────────────────────────────────

function InfoCard({ artisan, joinDate, totalProducts, isFixed, isStopped, cardRef }: {
  artisan: ArtisanProfile;
  joinDate: string;
  totalProducts: number;
  isFixed: boolean;
  isStopped: boolean;
  cardRef: (node: HTMLElement | null) => void;
}) {
  return (
    <motion.aside
      ref={cardRef}
      className={`artp-info-card${isFixed ? " artp-info-card--fixed" : ""}${isStopped ? " artp-info-card--stopped" : ""}`}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.35, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <h3 className="artp-info-card__title">Informations</h3>

      <ul className="artp-info-card__list">
        {artisan.phone && (
          <li className="artp-info-card__item">
            <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.18 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6.29 6.29l.95-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </span>
            <div>
              <span className="artp-info-card__label">Téléphone</span>
              <span className="artp-info-card__val">{artisan.phone}</span>
            </div>
          </li>
        )}

        <li className="artp-info-card__item">
          <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </span>
          <div>
            <span className="artp-info-card__label">Email</span>
            <span className="artp-info-card__val">{artisan.user.email}</span>
          </div>
        </li>

        {artisan.region && (
          <li className="artp-info-card__item">
            <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <div>
              <span className="artp-info-card__label">Région</span>
              <span className="artp-info-card__val">{artisan.region}</span>
            </div>
          </li>
        )}

        <li className="artp-info-card__item">
          <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </span>
          <div>
            <span className="artp-info-card__label">Disponibilité</span>
            <span className="artp-info-card__val">Lun - Sam, 9h - 18h</span>
          </div>
        </li>

        {artisan.instagram && (
          <li className="artp-info-card__item">
            <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
              </svg>
            </span>
            <div>
              <span className="artp-info-card__label">Instagram</span>
              <a href={artisan.instagram} target="_blank" rel="noopener noreferrer"
                className="artp-info-card__val" style={{ color: "inherit" }}>
                {artisan.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@")}
              </a>
            </div>
          </li>
        )}

        {artisan.website && (
          <li className="artp-info-card__item">
            <span className="artp-info-card__icon-wrap artp-info-card__icon-wrap--orange">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </span>
            <div>
              <span className="artp-info-card__label">Site web</span>
              <a href={artisan.website} target="_blank" rel="noopener noreferrer"
                className="artp-info-card__val" style={{ color: "inherit" }}>
                {artisan.website.replace(/^https?:\/\//, "")}
              </a>
            </div>
          </li>
        )}
      </ul>

      <div className="artp-info-card__divider" />

      {/* <div className="artp-info-card__stats">
        <div className="artp-info-card__stat">
          <span className="artp-info-card__stat-n">4.6</span>
          <span className="artp-info-card__stat-l">Note</span>
        </div>
        <div className="artp-info-card__stat">
          <span className="artp-info-card__stat-n">{totalProducts}</span>
          <span className="artp-info-card__stat-l">Produits</span>
        </div>
        <div className="artp-info-card__stat">
          <span className="artp-info-card__stat-n">20+</span>
          <span className="artp-info-card__stat-l">Ans</span>
        </div>
      </div> */}


      <div className="artp-info-card__badges">
        {artisan.user.isVerified && (
          <div className="artp-info-card__badge">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2d6a4f" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <polyline points="9 12 11 14 15 10" />
            </svg>
            <span>Profil vérifié</span>
          </div>
        )}
        {artisan.isApproved && (
          <div className="artp-info-card__badge">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#C9A055" strokeWidth="2">
              <circle cx="12" cy="8" r="4" />
              <path d="M12 12v10M8 22h8" />
            </svg>
            <span>Artisan certifié</span>
          </div>
        )}
      </div>
    </motion.aside>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function ArtisanProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { apiToken } = useApiToken();
  const router = useRouter();

  // Guard against invalid slugs (e.g., "undefined")
  useEffect(() => {
    if (!slug || slug === "undefined" || slug === "null") {
      router.replace("/Artisans");
    }
  }, [slug, router]);

  const [artisan, setArtisan] = useState<ArtisanProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});

  const [wishlist, setWishlist] = useState<string[]>([]);
  const [wishPending, setWishPending] = useState<Set<string>>(new Set());
  const [cartAdded, setCartAdded] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  const [tab, setTab] = useState<"creations" | "about">("creations");
  const profileRowRef = useRef<HTMLDivElement>(null);
  const [profileRowVisible, setProfileRowVisible] = useState(true);
  const ctaBannerRef = useRef<HTMLElement>(null);
  const infoCardRef = useRef<HTMLElement | null>(null);
  const [infoCardStopped, setInfoCardStopped] = useState(false);

  const { ref: statsRef, visible: statsVisible } = useInView(0.3);

  useEffect(() => {
    const profileRow = profileRowRef.current;
    if (!profileRow) return;

    const observer = new IntersectionObserver(([entry]) => {
      setProfileRowVisible(entry.isIntersecting);
    });
    observer.observe(profileRow);

    return () => observer.disconnect();
  }, [artisan]);

  useEffect(() => {
    const updateCardPosition = () => {
      const ctaBanner = ctaBannerRef.current;
      const infoCard = infoCardRef.current;
      if (!ctaBanner || !infoCard) return;

      setInfoCardStopped(
        ctaBanner.getBoundingClientRect().top <= infoCard.offsetHeight + 24
      );
    };

    updateCardPosition();
    window.addEventListener("scroll", updateCardPosition, { passive: true });
    window.addEventListener("resize", updateCardPosition);

    return () => {
      window.removeEventListener("scroll", updateCardPosition);
      window.removeEventListener("resize", updateCardPosition);
    };
  }, [artisan]);

  useEffect(() => {
    const fetchArtisan = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/api/artisans/${slug}`);
        if (res.status === 404) throw new Error("Artisan introuvable.");
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);

        const data: ArtisanProfile = await res.json();
        setArtisan(data);

        const prods = data.products ?? [];
        setProducts(prods);

        // Collect only raw ObjectId strings — ignore already-populated objects
        const rawIds = prods
          .map((p) => p.category)
          .filter((c): c is string => typeof c === "string" && isObjectId(c));
        const uniqueIds = [...new Set(rawIds)];

        if (uniqueIds.length > 0) {
          const map = await resolveCategoryIds(uniqueIds);
          setCategoryMap(map);
        }
      } catch (err: any) {
        setError(err.message ?? "Une erreur est survenue.");
      } finally {
        setLoading(false);
      }
    };

    fetchArtisan();
  }, [slug]);

  // ── Wishlist ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!apiToken) return;
    fetch(`${API}/api/favourites/ids`, { headers: { Authorization: `Bearer ${apiToken}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.ids && setWishlist(d.ids))
      .catch(() => {});
  }, [apiToken]);

  const toggleWish = useCallback(async (id: string) => {
    if (!apiToken || wishPending.has(id)) return;
    let wasIn = false;
    setWishlist((prev) => { wasIn = prev.includes(id); return wasIn ? prev.filter((i) => i !== id) : [...prev, id]; });
    setWishPending((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`${API}/api/favourites/${id}`, {
        method: wasIn ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!res.ok) throw new Error();
    } catch {
      setWishlist((prev) => wasIn ? [...prev, id] : prev.filter((i) => i !== id));
    } finally {
      setWishPending((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  }, [apiToken, wishPending]);

  function handleCart(productId: string) {
    if (cartAdded.includes(productId)) return;
    setCartAdded((c) => [...c, productId]);
    const prod = products.find((p) => p._id === productId);
    if (prod) showSuccessToast(`${prod.title} ajouté au panier`);
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading)
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <Loader2 size={36} style={{ animation: "spin 1s linear infinite", opacity: 0.4 }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );

  // ── Error state ────────────────────────────────────────────────────────────
  if (error || !artisan)
    return (
      <div style={{ textAlign: "center", padding: "4rem", opacity: 0.6 }}>
        <Package size={40} style={{ margin: "0 auto 1rem" }} />
        <p style={{ marginBottom: "1rem" }}>{error ?? "Artisan introuvable."}</p>
        <Link href="/Artisans" className="artp-prod-card__cta">← Retour aux artisans</Link>
      </div>
    );

  // Unique filter keys (stable, won't change as categoryMap resolves)
  const categoryKeys = Array.from(
    new Set(products.map((p) => getCategoryFilterKey(p.category)))
  );

  const filtered =
    filter === "all"
      ? products
      : products.filter((p) => getCategoryFilterKey(p.category) === filter);

  const joinDate = new Date(artisan.createdAt).toLocaleDateString("fr-FR", {
    month: "long", year: "numeric",
  });
  const joinYear = new Date(artisan.createdAt).getFullYear();

  return (
    <div className="artp-root">
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="artp-hero">
        <div className="artp-hero__bg-gradient" />
        <div className="artp-hero__inner">

          

          <motion.div
            className="artp-hero__profile-row"
            ref={profileRowRef}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Avatar */}
            <div className="artp-hero__avatar-wrap">
              {(artisan.profilePhoto || artisan.user.image) ? (
                <img
                  src={artisan.profilePhoto || artisan.user.image}
                  alt={artisan.user.name}
                  className="artp-hero__avatar-img"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <div className="artp-hero__avatar-fallback">{artisan.user.name[0]}</div>
              )}
              {artisan.isApproved && (
                <div className="artp-hero__avatar-badge" title="Artisan vérifié">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
              )}
            </div>

            {/* Meta */}
            <div className="artp-hero__meta">
              <div className="artp-hero__name-row">
                <h1 className="artp-hero__name">{artisan.user.name}</h1>
                {artisan.specialite && (
                  <span className="artp-hero__specialty-pill">{artisan.specialite}</span>
                )}
              </div>
              <div className="artp-hero__sub-row">
                {artisan.region && (
                  <span className="artp-hero__sub-item">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    {artisan.region}
                  </span>
                )}
                <span className="artp-hero__sub-item">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="#f5a623" strokeWidth="0">
                    <path d="M12 2l2 7h7l-5.5 4 2 7L12 16l-5.5 4 2-7L3 9h7z" />
                  </svg>
                  4.6 (82 avis)
                </span>
                <span className="artp-hero__sub-item">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  Membre depuis {joinDate}
                </span>
              </div>
            </div>

            {/* CTAs */}
            {/* <div className="artp-hero__ctas">
              <motion.button className="artp-hero__btn-contact" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Contacter
              </motion.button>
              {artisan.phone && (
                <motion.a href={`tel:${artisan.phone}`} className="artp-hero__btn-call"
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.18 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6.29 6.29l.95-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  Appeler
                </motion.a>
              )}
            </div> */}
          </motion.div>
        </div>
      </section>

      {/* ── MAIN LAYOUT ──────────────────────────────────────────────────── */}
      <div className="artp-layout">
        <div className="artp-layout__main">

          {/* Tabs */}
          <div className="artp-tabs">
            {(["creations", "about"] as const).map((t) => (
              <motion.button
                key={t}
                className={`artp-tabs__tab${tab === t ? " artp-tabs__tab--active" : ""}`}
                onClick={() => setTab(t)}
                whileHover={{ y: -1 }}
              >
                {{ creations: `Créations (${products.length})`, about: "À propos" }[t]}
              </motion.button>
            ))}
          </div>

          <AnimatePresence mode="wait">

            {/* ── CREATIONS TAB ─────────────────────────────────────────── */}
            {tab === "creations" && (
              <motion.div
                key="creations"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.38 }}
              >
                {/* Filter chips — show "…" while names are resolving, never raw IDs */}
                <div className="artp-filters">
                  {["all", ...categoryKeys].map((key) => {
                    const resolvedLabel =
                      key === "all"
                        ? "Tout voir"
                        : getCategoryName(
                            products.find((p) => getCategoryFilterKey(p.category) === key)?.category ?? key,
                            categoryMap
                          );
                    const label = resolvedLabel || "…";

                    return (
                      <motion.button
                        key={key}
                        className={`artp-filter-btn${filter === key ? " artp-filter-btn--active" : ""}`}
                        onClick={() => setFilter(key)}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.96 }}
                      >
                        {label}
                      </motion.button>
                    );
                  })}
                </div>

                {filtered.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "3rem", opacity: 0.5 }}>
                    <Package size={36} style={{ margin: "0 auto 1rem" }} />
                    <p>Aucun produit dans cette catégorie.</p>
                  </div>
                ) : (
                  <div className="artp-prod-grid">
                    <AnimatePresence>
                      {filtered.map((p, i) => (
                        <ProductCard
                          key={p._id}
                          p={p}
                          index={i}
                          wishlist={wishlist}
                          cartAdded={cartAdded}
                          categoryMap={categoryMap}
                          onWishToggle={toggleWish}
                          onCart={handleCart}
                          wishPending={wishPending}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            )}

            {/* ── ABOUT TAB ─────────────────────────────────────────────── */}
            {tab === "about" && (
              <motion.div
                key="about"
                className="artp-about"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.38 }}
              >
                <div className="artp-about__split">
                  <div className="artp-about__text">
                    <motion.p className="artp-section-eyebrow"
                      variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                      Son histoire
                    </motion.p>
                    <motion.h2 className="artp-about__heading"
                      variants={fadeUp} custom={1} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                      Un savoir-faire<br /><em>millénaire</em>
                    </motion.h2>
                    <motion.p className="artp-about__bio"
                      variants={fadeUp} custom={2} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                      {artisan.description ?? "Aucune description disponible."}
                    </motion.p>
                    <motion.div className="artp-about__details"
                      variants={fadeUp} custom={3} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                      {(
                        [
                          ["Région",            artisan.region ?? "—"],
                          ["Spécialité",        artisan.specialite ?? "—"],
                          ["Sur Tirjet depuis", String(joinYear)],
                          ["Statut",            artisan.isApproved ? "Artisan vérifié ✓" : "En attente"],
                        ] as [string, string][]
                      ).map(([k, v]) => (
                        <div key={k} className="artp-about__detail-row">
                          <span className="artp-about__detail-key">{k}</span>
                          <span className="artp-about__detail-val">{v}</span>
                        </div>
                      ))}
                    </motion.div>
                  </div>

                  <motion.div
                    className="artp-about__gallery-col"
                    initial={{ opacity: 0, x: 40 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <WorksGallery images={artisan.images} />
                  </motion.div>
                </div>

                <div className="artp-about__stats" ref={statsRef}>
                  {[
                    { n: "5",     lbl: "Générations de savoir" },
                    { n: "40h",   lbl: "Par création" },
                    { n: "100%",  lbl: "Fait main" },
                    { n: "4.6 ★", lbl: "Note clients" },
                  ].map(({ n, lbl }, i) => (
                    <motion.div
                      key={lbl}
                      className="artp-about__stat"
                      initial={{ opacity: 0, y: 20 }}
                      animate={statsVisible ? { opacity: 1, y: 0 } : {}}
                      transition={{ delay: i * 0.1, duration: 0.65 }}
                    >
                      <span className="artp-about__stat-n">{n}</span>
                      <span className="artp-about__stat-l">{lbl}</span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <InfoCard
          artisan={artisan}
          joinDate={joinDate}
          totalProducts={products.length}
          isFixed={!profileRowVisible && !infoCardStopped}
          isStopped={!profileRowVisible && infoCardStopped}
          cardRef={(node) => { infoCardRef.current = node; }}
        />
      </div>

      {/* ── CTA Banner ───────────────────────────────────────────────────── */}
      <motion.section
        ref={ctaBannerRef}
        className="artp-cta-banner"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7 }}
      >
        <div className="artp-cta-banner__pattern" aria-hidden />
        <p className="artp-cta-banner__eyebrow">Rejoindre Tirjet</p>
        <h2 className="artp-cta-banner__title">Vous êtes artisan ?</h2>
        <p className="artp-cta-banner__sub">
          Partagez votre savoir-faire avec le monde. Rejoignez notre communauté
          et donnez une vitrine internationale à vos créations.
        </p>
        <motion.div className="artp-cta-banner__btn" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
          <Link href="/Rejoigneznous">Rejoindre la communauté →</Link>
        </motion.div>
      </motion.section>
    </div>
  );
}