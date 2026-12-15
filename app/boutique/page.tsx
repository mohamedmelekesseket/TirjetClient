"use client";

import { motion, AnimatePresence } from "framer-motion";
import { use, useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { Bookmark, Loader2, Package, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useApiToken } from "@/lib/useApiToken";
import { useCart } from "../context/CartContext";
import { showErrorToast, showSuccessToast } from "@/lib/toast";
import { getProductPrice, hasProductDiscount } from "@/lib/productPricing";
import ProductPrice from "@/components/ProductPrice";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const MAX_PRICE = 2000;

const REGIONS = ["Kairouan", "Nabeul", "Djerba", "Sfax", "Tunis", "Sejnane"];
const MATS    = ["Laine", "Argent", "Céramique", "Cuir", "Alfa", "Cuivre"];

const values = [
  { n: "01", t: "Paiement simple et rassurant, sécurisé à chaque étape." },
  { n: "02", t: "Livraison suivie en Tunisie et à l'international." },
  { n: "03", t: "Pièces sourcées directement auprès des artisans." },
  { n: "04", t: "Interface pensée pour mobile et desktop, en toute fluidité." },
];

interface Category {
  _id: string;
  name: string;
  isActive: boolean;
}

interface Product {
  _id: string;
  slug?: string;
  title: string;
  description: string;
  price: number;
  solde?: number;
  images: string[];
  category: { _id: string; name: string } | string;
  stock: number;
  location?: string;
  material?: string;
  dimensions?: string;
  colors?: string[];
  tags?: string[];
  isApproved: boolean;
  isHome?: boolean;
  views?: number;
  createdAt: string;
}

type FilterGroup = "cat" | "region" | "mat" | "color" | "tag";

function CartConfirmModal({
  product,
  onClose,
  onConfirm,
}: {
  product: Product;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return createPortal(
    <div className="confirm-modal-overlay" onClick={onClose}>
      <motion.div
        className="confirm-modal"
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={event => event.stopPropagation()}
      >
        <div className="confirm-modal__header">
          <h3 className="confirm-modal__title">Ajouter au panier</h3>
          <button onClick={onClose} className="confirm-modal__close" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div className="confirm-modal__content">
          <div className="confirm-modal__product">
            <div className="confirm-modal__image">
              {product.images?.[0]
                ? <motion.img src={product.images[0]} alt={product.title} />
                : <div className="confirm-modal__placeholder"><Package size={32} /></div>}
            </div>
            <div className="confirm-modal__details">
              <h4 className="confirm-modal__product-title">{product.title}</h4>
              <p className="confirm-modal__product-price">
                <ProductPrice price={product.price} solde={product.solde} />
              </p>
            </div>
          </div>
          <p className="confirm-modal__message">Êtes-vous sûr de vouloir ajouter ce produit au panier ?</p>
        </div>
        <div className="confirm-modal__actions">
          <button onClick={onClose} className="confirm-modal__btn confirm-modal__btn--cancel">Annuler</button>
          <button onClick={onConfirm} className="confirm-modal__btn confirm-modal__btn--confirm">Oui, ajouter</button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}

export default function Boutique({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const searchParam = use(searchParams).search;
  const initialSearch = typeof searchParam === "string" ? searchParam : "";
  const { apiToken, session } = useApiToken();
  const { addToCart } = useCart();
  const router = useRouter();

  const [products, setProducts]   = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);

  const [wishlist, setWishlist]   = useState<string[]>([]);
  const [wishPending, setWishPending] = useState<string[]>([]);

  const [confirmProduct, setConfirmProduct] = useState<Product | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState<"newest" | "popular" | "price-asc" | "price-desc">("newest");
  const [filters, setFilters] = useState({
    cat:      [] as string[],
    region:   [] as string[],
    mat:      [] as string[],
    color:    [] as string[],
    tag:      [] as string[],
    minPrice: 0,
    maxPrice: MAX_PRICE,
    inStock:  false,
    onSale:   false,
    featured: false,
  });
  const [toolbarFixed, setToolbarFixed] = useState(false);
  const [toolbarTop, setToolbarTop] = useState(0);
  const [toolbarHeight, setToolbarHeight] = useState(76);
  const toolbarShellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSearchQuery(initialSearch);
  }, [initialSearch]);

  // ── Resolve category name from either a populated object or a raw ID ────────
  const getCategoryName = useCallback((category: Product["category"]): string => {
    if (!category) return "";
    if (typeof category === "object") return category.name;
    return categories.find(c => c._id === category)?.name ?? "";
  }, [categories]);

  // ── Resolve category ID for consistent filter matching ──────────────────────
  const getCategoryId = (category: Product["category"]): string => {
    if (!category) return "";
    if (typeof category === "object") return category._id;
    return category;
  };

  // ── Fetch categories ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch(`${API}/api/categories`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.data) setCategories(data.data.filter((c: Category) => c.isActive));
        else if (Array.isArray(data)) setCategories(data);
      })
      .catch(() => {});
  }, []);

  // ── Fetch products ────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${API}/api/products?limit=100`);
        if (!res.ok) throw new Error(`Erreur ${res.status}`);
        const data = await res.json();
        const list: Product[] = Array.isArray(data)
          ? data
          : data.products ?? data.data ?? [];
        setProducts(list.filter(p => p.isApproved && p.stock > 0));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Une erreur est survenue.");
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  // ── Fetch favourite IDs ───────────────────────────────────────────────────
  useEffect(() => {
    if (!apiToken) return;
    const fetchIds = async () => {
      try {
        const res = await fetch(`${API}/api/favourites/ids`, {
          headers: { Authorization: `Bearer ${apiToken}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        setWishlist(data.ids ?? []);
      } catch {}
    };
    fetchIds();
  }, [apiToken]);

  // ── Toggle wishlist (optimistic) ──────────────────────────────────────────
  const toggleWish = useCallback(async (id: string) => {
    if (!apiToken) return;
    if (wishPending.includes(id)) return;

    const isInWish = wishlist.includes(id);

    setWishlist(prev =>
      isInWish ? prev.filter(i => i !== id) : [...prev, id]
    );
    setWishPending(prev => [...prev, id]);

    try {
      const res = await fetch(`${API}/api/favourites/${id}`, {
        method: isInWish ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!res.ok) throw new Error();
    } catch {
      setWishlist(prev =>
        isInWish ? [...prev, id] : prev.filter(i => i !== id)
      );
    } finally {
      setWishPending(prev => prev.filter(i => i !== id));
    }
  }, [apiToken, wishlist, wishPending]);

  const handleAddToCart = useCallback((product: Product) => {
    if (!session) {
      showErrorToast("Vous devez être connecté pour ajouter au panier");
      return;
    }
    setConfirmProduct(product);
  }, [session]);

  const confirmAddToCart = useCallback(async () => {
    if (!confirmProduct) return;
    try {
      await addToCart(confirmProduct._id, 1);
      showSuccessToast("Produit ajouté au panier !");
      setConfirmProduct(null);
    } catch (error) {
      console.error("Error adding to cart:", error);
      showErrorToast("Erreur lors de l'ajout au panier");
    }
  }, [confirmProduct, addToCart]);

  // ── Filter helpers ────────────────────────────────────────────────────────
  const toggleChip = (group: FilterGroup, val: string) =>
    setFilters(p => ({
      ...p,
      [group]: (p[group as keyof typeof p] as string[]).includes(val)
        ? (p[group as keyof typeof p] as string[]).filter((v: string) => v !== val)
        : [...(p[group as keyof typeof p] as string[]), val],
    }));

  const clearAll = () => {
    setFilters({
      cat: [], region: [], mat: [], color: [], tag: [],
      minPrice: 0, maxPrice: MAX_PRICE, inStock: false, onSale: false, featured: false
    });
    setSearchQuery("");
    setSortBy("newest");
  };

  const activeCount =
    filters.cat.length + filters.region.length + filters.mat.length +
    filters.color.length + filters.tag.length +
    (filters.minPrice > 0 || filters.maxPrice < MAX_PRICE ? 1 : 0) +
    (filters.inStock ? 1 : 0) + (filters.onSale ? 1 : 0) + (filters.featured ? 1 : 0) +
    Number(searchQuery.length > 0);

  const filteredProducts = products.filter(p => {
    if (filters.cat.length && !filters.cat.includes(getCategoryId(p.category))) return false;
    if (filters.region.length && !filters.region.includes(p.location ?? ""))   return false;
    if (filters.mat.length    && !filters.mat.includes(p.material ?? ""))      return false;
    if (filters.color.length && !filters.color.some((c: string) => p.colors?.includes(c))) return false;
    if (filters.tag.length   && !filters.tag.some((t: string) => p.tags?.includes(t))) return false;
    const price = getProductPrice(p);
    if (price < filters.minPrice || price > filters.maxPrice)                   return false;
    if (filters.inStock && p.stock <= 0) return false;
    if (filters.onSale && !hasProductDiscount(p)) return false;
    if (filters.featured && !p.isHome) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !p.title.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) return false;
    }
    return true;
  }).sort((a, b) => {
    switch (sortBy) {
      case "newest":
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case "popular":
        return (b.views || 0) - (a.views || 0);
      case "price-asc":
        return getProductPrice(a) - getProductPrice(b);
      case "price-desc":
        return getProductPrice(b) - getProductPrice(a);
      default:
        return 0;
    }
  });

  useEffect(() => {
    const shell = toolbarShellRef.current;
    if (!shell) return;

    let frame = 0;
    const toolbar = shell.querySelector<HTMLElement>(".boutique__toolbar");
    const resizeObserver = toolbar ? new ResizeObserver(() => {
      setToolbarHeight(toolbar.offsetHeight);
    }) : null;
    if (toolbar) resizeObserver?.observe(toolbar);
    const updateToolbarPosition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const header = document.querySelector<HTMLElement>(".hdr");
        const headerBottom = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
        setToolbarTop(headerBottom);
        if (toolbar) setToolbarHeight(toolbar.offsetHeight);
        setToolbarFixed(shell.getBoundingClientRect().top <= headerBottom);
      });
    };

    updateToolbarPosition();
    window.addEventListener("scroll", updateToolbarPosition, { passive: true });
    window.addEventListener("resize", updateToolbarPosition);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", updateToolbarPosition);
      window.removeEventListener("resize", updateToolbarPosition);
    };
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="boutique__page">

      {/* HERO */}
      <header className="boutique__hero">
        <motion.p className="boutique__hero-eyebrow"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}>
          ARTISANAT TUNISIEN
        </motion.p>
        <motion.h1 className="boutique__hero-title"
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}>
          Boutique
        </motion.h1>
        <div className="boutique__hero-line" />
        <p className="boutique__hero-description">
          Des pièces uniques, façonnées à la main par les artisans de Tunisie.
        </p>
      </header>

      <div
        ref={toolbarShellRef}
        className="boutique__toolbar-shell"
        style={{ height: toolbarFixed ? toolbarHeight : undefined }}
      >
        <motion.div
          className={`boutique__toolbar${toolbarFixed ? " boutique__toolbar--fixed" : ""}`}
          style={toolbarFixed ? { top: toolbarTop } : undefined}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35 }}
        >
          <div className="boutique__toolbar-row">
            <button
              className={`boutique__filter-btn${panelOpen ? " boutique__filter-btn--open" : ""}`}
              onClick={() => setPanelOpen(open => !open)}
              aria-expanded={panelOpen}
            >
              <SlidersHorizontal size={15} />
              Filtrer
              {activeCount > 0 && <span className="boutique__filter-badge">{activeCount}</span>}
            </button>

            <nav className="boutique__category-nav" aria-label="Catégories">
              <button
                className={`boutique__category-link${filters.cat.length === 0 ? " is-active" : ""}`}
                onClick={() => setFilters(current => ({ ...current, cat: [] }))}
              >
                Tout
              </button>
              {categories.map(category => (
                <button
                  key={category._id}
                  className={`boutique__category-link${filters.cat.length === 1 && filters.cat[0] === category._id ? " is-active" : ""}`}
                  onClick={() => setFilters(current => ({
                    ...current,
                    cat: current.cat.length === 1 && current.cat[0] === category._id ? [] : [category._id],
                  }))}
                >
                  {category.name}
                </button>
              ))}
            </nav>

            <div className="boutique__toolbar-price">
              <div className="boutique__toolbar-price-values">
                <span>{filters.minPrice.toLocaleString("fr-TN")} TND</span>
                <span>{filters.maxPrice.toLocaleString("fr-TN")} TND</span>
              </div>
              <div className="boutique__slider-wrap">
                <div className="boutique__slider-track" />
                <div className="boutique__slider-fill" style={{
                  left: `${(filters.minPrice / MAX_PRICE) * 100}%`,
                  width: `${((filters.maxPrice - filters.minPrice) / MAX_PRICE) * 100}%`,
                }} />
                <input type="range" className="boutique__price-slider"
                  aria-label="Prix minimum"
                  min={0} max={MAX_PRICE} step={50} value={filters.minPrice}
                  onChange={event => {
                    const value = Math.min(Number(event.target.value), filters.maxPrice - 50);
                    setFilters(current => ({ ...current, minPrice: Math.max(0, value) }));
                  }} />
                <input type="range" className="boutique__price-slider"
                  aria-label="Prix maximum"
                  min={0} max={MAX_PRICE} step={50} value={filters.maxPrice}
                  onChange={event => {
                    const value = Math.max(Number(event.target.value), filters.minPrice + 50);
                    setFilters(current => ({ ...current, maxPrice: Math.min(MAX_PRICE, value) }));
                  }} />
              </div>
              <span className="boutique__toolbar-price-limit">0 — 2 000 TND</span>
            </div>
          </div>

          <motion.div
            className="boutique__filter-popover-wrap"
            initial={false}
            animate={{ height: panelOpen ? "auto" : 0, opacity: panelOpen ? 1 : 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] as const }}
            style={{ overflow: "hidden" }}
          >
            <div className="boutique__filter-panel">
              <div className="boutique__filter-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Rechercher une pièce, une région ou une technique…"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                />
              </div>

              {categories.length > 0 && <div className="boutique__filter-group">
                <div className="boutique__filter-label">Catégorie</div>
                <div className="boutique__chips">
                  {categories.map(category => (
                    <button key={category._id}
                      className={`boutique__chip${filters.cat.includes(category._id) ? " boutique__chip--active" : ""}`}
                      onClick={() => toggleChip("cat", category._id)}>
                      {category.name}
                    </button>
                  ))}
                </div>
              </div>}

              <div className="boutique__filter-group">
                <div className="boutique__filter-label">Région</div>
                <div className="boutique__chips">
                  {REGIONS.map(value => (
                    <button key={value}
                      className={`boutique__chip${filters.region.includes(value) ? " boutique__chip--active" : ""}`}
                      onClick={() => toggleChip("region", value)}>{value}
                    </button>
                  ))}
                </div>
              </div>

              <div className="boutique__filter-group">
                <div className="boutique__filter-label">Matière</div>
                <div className="boutique__chips">
                  {MATS.map(value => (
                    <button key={value}
                      className={`boutique__chip${filters.mat.includes(value) ? " boutique__chip--active" : ""}`}
                      onClick={() => toggleChip("mat", value)}>{value}
                    </button>
                  ))}
                </div>
              </div>

              {Array.from(new Set(products.flatMap(product => product.colors || []))).length > 0 && (
                <div className="boutique__filter-group">
                  <div className="boutique__filter-label">Couleur</div>
                  <div className="boutique__chips">
                    {Array.from(new Set(products.flatMap(product => product.colors || []))).map(value => (
                      <button key={value}
                        className={`boutique__chip${filters.color.includes(value) ? " boutique__chip--active" : ""}`}
                        onClick={() => toggleChip("color", value)}>{value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {Array.from(new Set(products.flatMap(product => product.tags || []))).length > 0 && (
                <div className="boutique__filter-group">
                  <div className="boutique__filter-label">Tags</div>
                  <div className="boutique__chips">
                    {Array.from(new Set(products.flatMap(product => product.tags || []))).map(value => (
                      <button key={value}
                        className={`boutique__chip${filters.tag.includes(value) ? " boutique__chip--active" : ""}`}
                        onClick={() => toggleChip("tag", value)}>{value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="boutique__filter-group">
                <div className="boutique__filter-label">Disponibilité</div>
                <div className="boutique__chips">
                  <button className={`boutique__chip${filters.inStock ? " boutique__chip--active" : ""}`}
                    onClick={() => setFilters(current => ({ ...current, inStock: !current.inStock }))}>En stock</button>
                  <button className={`boutique__chip${filters.onSale ? " boutique__chip--active" : ""}`}
                    onClick={() => setFilters(current => ({ ...current, onSale: !current.onSale }))}>En promotion</button>
                  <button className={`boutique__chip${filters.featured ? " boutique__chip--active" : ""}`}
                    onClick={() => setFilters(current => ({ ...current, featured: !current.featured }))}>Vedette</button>
                </div>
              </div>

              <div className="boutique__filter-group boutique__sort-group">
                <label className="boutique__filter-label" htmlFor="boutique-sort">Trier par</label>
                <select id="boutique-sort" value={sortBy}
                  onChange={event => setSortBy(event.target.value as typeof sortBy)}>
                  <option value="newest">Nouveautés</option>
                  <option value="popular">Populaires</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <AnimatePresence>
        {activeCount > 0 && (
          <motion.div className="boutique__active-tags"
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            {searchQuery && <button className="boutique__tag" onClick={() => setSearchQuery("")}>
              Recherche : {searchQuery} <span aria-hidden="true"><X size={14} /></span>
            </button>}
            {filters.cat.map(id => (
              <button key={`cat-${id}`} className="boutique__tag" onClick={() => toggleChip("cat", id)}>
                {categories.find(category => category._id === id)?.name ?? id}
                <span aria-hidden="true"><X size={14} /></span>
              </button>
            ))}
            {(["region", "mat", "color", "tag"] as FilterGroup[]).flatMap(group =>
              (filters[group] as string[]).map(value => (
                <button key={`${group}-${value}`} className="boutique__tag" onClick={() => toggleChip(group, value)}>
                  {value} <span aria-hidden="true"><X size={14} /></span>
                </button>
              ))
            )}
            {filters.inStock && <button className="boutique__tag" onClick={() => setFilters(current => ({ ...current, inStock: false }))}>En stock <X size={14} /></button>}
            {filters.onSale && <button className="boutique__tag" onClick={() => setFilters(current => ({ ...current, onSale: false }))}>En promotion <X size={14} /></button>}
            {filters.featured && <button className="boutique__tag" onClick={() => setFilters(current => ({ ...current, featured: false }))}>Vedette <X size={14} /></button>}
            {(filters.minPrice > 0 || filters.maxPrice < MAX_PRICE) && (
              <button className="boutique__tag" onClick={() => setFilters(current => ({ ...current, minPrice: 0, maxPrice: MAX_PRICE }))}>
                {filters.minPrice.toLocaleString("fr-TN")} – {filters.maxPrice.toLocaleString("fr-TN")} TND
                <X size={14} />
              </button>
            )}
            <button className="boutique__clear-btn" onClick={clearAll}>Tout effacer</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN */}
      <main className="boutique__main">
        <motion.div className="boutique__section-label"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}>
          <span>
            {loading
              ? "Chargement…"
              : `Sélection du moment — ${filteredProducts.length} pièce${filteredProducts.length !== 1 ? "s" : ""}`
            }
          </span>
        </motion.div>

        {/* Loading */}
        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: "4rem" }}>
            <Loader2 size={32} style={{ animation: "spin 1s linear infinite", opacity: 0.5 }} />
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{ textAlign: "center", padding: "3rem", opacity: 0.7 }}>
            <p style={{ marginBottom: "1rem" }}>{error}</p>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              Réessayer
            </button>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && filteredProducts.length === 0 && (
          <div style={{ textAlign: "center", padding: "4rem", opacity: 0.5 }}>
            <Package size={40} style={{ margin: "0 auto 1rem" }} />
            <p>Aucun produit trouvé.</p>
            {activeCount > 0 && (
              <button className="boutique__clear-btn" style={{ marginTop: "1rem" }} onClick={clearAll}>
                Effacer les filtres
              </button>
            )}
          </div>
        )}

        {/* Product grid */}
        {!loading && !error && filteredProducts.length > 0 && (
          <div className="boutique__grid">
            {filteredProducts.map((p, index) => {
              const isWished  = wishlist.includes(p._id);
              const isPending = wishPending.includes(p._id);
              const catName   = getCategoryName(p.category);

              return (
                <motion.div
                  key={p._id}
                  className="boutique__card"
                  onClick={() => router.push(`/boutique/${p.slug || p._id}`)}
                  style={{ cursor: "pointer" }}
                  initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.8 + index * 0.1, ease: [0.16, 1, 0.3, 1] as const }}
                  whileHover={{ y: -6 }}>

                  {/* Image */}
                  <div className="boutique__card-img">
                    {p.images?.[0] ? (
                      <>
                        <motion.img
                          className="boutique__card-image boutique__card-image--primary"
                          src={p.images[0]}
                          alt={p.title}
                          loading="lazy"
                        />
                        {p.images[1] && (
                          <motion.img
                            className="boutique__card-image boutique__card-image--secondary"
                            src={p.images[1]}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                          />
                        )}
                      </>
                    ) : (
                      <div style={{
                        width: "100%", height: "100%",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "#f0ebe3", opacity: 0.6,
                      }}>
                        <Package size={36} />
                      </div>
                    )}
                    <div className="boutique__card-actions">
                      <button
                        className="boutique__card-action"
                        onClick={event => { event.preventDefault(); event.stopPropagation(); toggleWish(p._id); }}
                        disabled={isPending}
                        aria-label={isWished ? "Retirer des favoris" : "Ajouter aux favoris"}
                        title={isWished ? "Retirer des favoris" : "Ajouter aux favoris"}
                      >
                        <Bookmark size={16} fill={isWished ? "currentColor" : "none"} />
                      </button>
                      <button
                        className="boutique__card-action"
                        onClick={event => { event.preventDefault(); event.stopPropagation(); handleAddToCart(p); }}
                        aria-label="Ajouter au panier"
                        title="Ajouter au panier"
                      >
                        <ShoppingBag size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="boutique__card-body">
                    <h3 className="boutique__card-title">{p.title}</h3>
                    <div className="boutique__card-bottom">
                      <ProductPrice price={p.price} solde={p.solde} className="boutique__card-price" />
                      <span className="boutique__card-meta">
                        {p.colors?.length ? `${p.colors.length} couleur${p.colors.length > 1 ? "s" : ""}` : (p.location || catName)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Values */}
        <motion.div className="boutique__values"
          initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}>
          <div className="boutique__section-label"><span>Nos engagements</span></div>
          <div className="boutique__values-grid">
            {values.map(v => (
              <motion.div key={v.n} className="boutique__value-item"
                whileHover={{ backgroundColor: "#1a1410" }}>
                <span className="boutique__value-num">{v.n}</span>
                <p className="boutique__value-text">{v.t}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </main>

      <AnimatePresence>
        {confirmProduct && (
          <CartConfirmModal
            product={confirmProduct}
            onClose={() => setConfirmProduct(null)}
            onConfirm={confirmAddToCart}
          />
        )}
      </AnimatePresence>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}