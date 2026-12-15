"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import {
  ChevronRight, SlidersHorizontal, X, Search,
  Bookmark, Package, Loader2, ArrowLeft,
  Grid3X3, LayoutList, ShoppingBag, Check,
} from "lucide-react";
import { useApiToken } from "@/lib/useApiToken";
import { useCart } from "../../../context/CartContext";
import { showSuccessToast, showErrorToast } from "@/lib/toast";
import { getProductPrice, hasProductDiscount } from "@/lib/productPricing";
import ProductPrice from "@/components/ProductPrice";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const MAX_PRICE = 2000;

interface Level4 { _id: string; name: string; slug: string; productCount?: number; }
interface Level3 { _id: string; name: string; slug: string; subcategories: Level4[]; }
interface Level2 { _id: string; name: string; slug: string; subcategories: Level3[]; }
interface Category {
  _id: string; name: string; description: string;
  mainCategory: string; subcategories: Level2[]; isActive: boolean; slug: string;
}
interface Product {
  _id: string; slug?: string; title: string; description: string; price: number; solde?: number;
  images: string[]; stock: number; isApproved: boolean; createdAt: string;
  subcategoryL2?: { slug: string; name: string };
  subcategoryL3?: { slug: string; name: string };
  subcategoryL4?: { slug: string; name: string };
  location?: string; material?: string; colors?: string[]; tags?: string[];
  isHome?: boolean; views?: number;
}

const SORT_OPTIONS = [
  { value: "newest",     label: "Plus récents" },
  { value: "popular",    label: "Populaires" },
  { value: "price_asc",  label: "Prix croissant" },
  { value: "price_desc", label: "Prix décroissant" },
];

// ─── Confirmation Modal Component ─────────────────────────────────────────────
interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  product: Product | null;
  confirmText?: string;
  cancelText?: string;
}

function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  product,
  confirmText = "Confirmer",
  cancelText = "Annuler"
}: ConfirmModalProps) {
  if (!isOpen || !product) return null;

  return createPortal(
    <div className="confirm-modal-overlay">
      <motion.div
        className="confirm-modal"
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="confirm-modal__header">
          <h3 className="confirm-modal__title">Ajouter au panier</h3>
          <button onClick={onClose} className="confirm-modal__close">
            <X size={18} />
          </button>
        </div>
        <div className="confirm-modal__content">
          <div className="confirm-modal__product">
            <div className="confirm-modal__image">
              {product.images?.[0] ? (
                <img src={product.images[0]} alt={product.title} />
              ) : (
                <div className="confirm-modal__placeholder">
                  <Package size={32} />
                </div>
              )}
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
          <button onClick={onClose} className="confirm-modal__btn confirm-modal__btn--cancel">
            {cancelText}
          </button>
          <button onClick={onConfirm} className="confirm-modal__btn confirm-modal__btn--confirm">
            {confirmText}
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}

export default function CategoryPage() {
  const params = useParams();
  const { apiToken, session } = useApiToken();
  const { addToCart } = useCart();

  // ── Extract all slug segments from the URL ────────────────────────────────
  const slugs = Array.isArray(params?.slug)
    ? params.slug
    : params?.slug
      ? [params.slug]
      : [];

  const l1Slug = slugs[0] ?? "";
  const l2Slug = slugs[1] ?? "";
  const l3Slug = slugs[2] ?? "";
  const l4Slug = slugs[3] ?? "";

  const [categoryTree, setCategoryTree] = useState<Category | null>(null);
  const treeSlugRef = useRef<string | null>(null);

  const [activeL2, setActiveL2] = useState<Level2 | null>(null);
  const [activeL3, setActiveL3] = useState<Level3 | null>(null);
  const [activeL4, setActiveL4] = useState<Level4 | null>(null);

  const [products, setProducts]       = useState<Product[]>([]);
  const [fetching, setFetching]       = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const [wishlist, setWishlist]       = useState<string[]>([]);
  const [wishPending, setWishPending] = useState<Set<string>>(new Set());
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    product: Product | null;
  }>({ isOpen: false, product: null });

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy]           = useState("newest");
  const [priceRange, setPriceRange]   = useState<[number, number]>([0, MAX_PRICE]);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [toolbarFixed, setToolbarFixed] = useState(false);
  const [toolbarTop, setToolbarTop] = useState(0);
  const [toolbarHeight, setToolbarHeight] = useState(76);
  const toolbarShellRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode]       = useState<"grid" | "list">("grid");
  const [sortOpen, setSortOpen]       = useState(false);
  const [filters, setFilters] = useState({
    color:    [] as string[],
    tag:      [] as string[],
    inStock:  false,
    onSale:   false,
    featured: false,
  });

  // ── 1. Fetch category tree + initialize active levels from URL ─────────────
  useEffect(() => {
    if (!l1Slug || treeSlugRef.current === l1Slug) return;
    treeSlugRef.current = l1Slug;

    fetch(`${API}/api/categories?mainCategory=artisanat`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list: Category[] = data?.data ?? [];
        const tree = list.find((c) => c.slug === l1Slug) ?? null;
        setCategoryTree(tree);

        if (tree) {
          // Initialize L2 from URL
          const foundL2 = l2Slug
            ? (tree.subcategories.find((l2) => l2.slug === l2Slug) ?? null)
            : null;
          setActiveL2(foundL2);

          // Initialize L3 from URL
          if (foundL2 && l3Slug) {
            const foundL3 = foundL2.subcategories.find((l3) => l3.slug === l3Slug) ?? null;
            setActiveL3(foundL3);

            // Initialize L4 from URL
            if (foundL3 && l4Slug) {
              const foundL4 = foundL3.subcategories.find((l4) => l4.slug === l4Slug) ?? null;
              setActiveL4(foundL4);
            }
          }
        }
      })
      .catch(() => { treeSlugRef.current = null; });
  }, [l1Slug, l2Slug, l3Slug, l4Slug]);

  // ── 2. Selection helpers ──────────────────────────────────────────────────
  const selectL2 = useCallback((l2: Level2 | null) => {
    setActiveL2(l2);
    setActiveL3(null);
    setActiveL4(null);
  }, []);

  const selectL3 = useCallback((l3: Level3 | null) => {
    setActiveL3(l3);
    setActiveL4(null);
  }, []);

  // ── 3. Fetch products ─────────────────────────────────────────────────────
  const activeCategoryKey = [
    categoryTree?._id,
    activeL4?.slug ?? activeL3?.slug ?? activeL2?.slug ?? "root",
  ].join("|");

  useEffect(() => {
    if (!categoryTree) return;
    const controller = new AbortController();

    const load = async () => {
      setFetching(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ category: categoryTree._id });
        if (activeL4?.slug)      qs.set("subcategoryL4", activeL4.slug);
        else if (activeL3?.slug) qs.set("subcategoryL3", activeL3.slug);
        else if (activeL2?.slug) qs.set("subcategoryL2", activeL2.slug);

        const res  = await fetch(`${API}/api/products?${qs}`, { signal: controller.signal });
        if (!res.ok) throw new Error("Erreur serveur");
        const data = await res.json();
        const list: Product[] = Array.isArray(data) ? data : (data.products ?? data.data ?? []);
        setProducts(list.filter((p) => p.isApproved && p.stock > 0));
      } catch (e: any) {
        if (e.name !== "AbortError") setError(e.message);
      } finally {
        if (!controller.signal.aborted) setFetching(false);
      }
    };

    load();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategoryKey]);

  // ── 4. Wishlist ───────────────────────────────────────────────────────────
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

  // ── Add to cart with confirmation ───────────────────────────────────────────
  const handleAddToCart = useCallback((product: Product) => {
    if (!session) {
      showErrorToast("Vous devez être connecté pour ajouter au panier");
      return;
    }

    setConfirmModal({
      isOpen: true,
      product
    });
  }, [session]);

  const confirmAddToCart = useCallback(async () => {
    if (!confirmModal.product) return;

    try {
      await addToCart(confirmModal.product._id, 1);
      showSuccessToast("Produit ajouté au panier !");
      setConfirmModal({ isOpen: false, product: null });
    } catch (error) {
      console.error("Error adding to cart:", error);
      showErrorToast("Erreur lors de l'ajout au panier");
    }
  }, [confirmModal.product, addToCart]);

  // ── 5. Filter + sort ──────────────────────────────────────────────────────
  const availableColors = Array.from(new Set(products.flatMap((p) => p.colors ?? [])));
  const availableTags = Array.from(new Set(products.flatMap((p) => p.tags ?? []))).slice(0, 8);
  const activeFilterCount =
    filters.color.length +
    filters.tag.length +
    Number(filters.inStock) +
    Number(filters.onSale) +
    Number(filters.featured) +
    Number(priceRange[0] > 0 || priceRange[1] < MAX_PRICE) +
    Number(searchQuery.length > 0);

  const filtered = products
    .filter((p) => {
      const price = getProductPrice(p);
      if (price < priceRange[0] || price > priceRange[1]) return false;
      if (filters.color.length && !filters.color.some((c: string) => p.colors?.includes(c))) return false;
      if (filters.tag.length && !filters.tag.some((t: string) => p.tags?.includes(t))) return false;
      if (filters.inStock && p.stock <= 0) return false;
      if (filters.onSale && !hasProductDiscount(p)) return false;
      if (filters.featured && !p.isHome) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return p.title.toLowerCase().includes(q) || !!p.description?.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "price_asc")  return getProductPrice(a) - getProductPrice(b);
      if (sortBy === "price_desc") return getProductPrice(b) - getProductPrice(a);
      if (sortBy === "popular") return (b.views || 0) - (a.views || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // ── 6. Breadcrumb ─────────────────────────────────────────────────────────
  const breadcrumbs = [
    { label: "Boutique",          onClick: null as null | (() => void), isHome: true },
    categoryTree && { label: categoryTree.name, onClick: () => selectL2(null),    isHome: false },
    activeL2     && { label: activeL2.name,     onClick: () => selectL3(null),    isHome: false },
    activeL3     && { label: activeL3.name,     onClick: () => setActiveL4(null), isHome: false },
    activeL4     && { label: activeL4.name,     onClick: null,                    isHome: false },
  ].filter(Boolean) as { label: string; onClick: (() => void) | null; isHome: boolean }[];

  const activeName = activeL4?.name ?? activeL3?.name ?? activeL2?.name ?? categoryTree?.name ?? "Catégorie";
  const showError  = !fetching && !!error  && products.length === 0;
  const showEmpty  = !fetching && !error   && filtered.length === 0 && !!categoryTree;

  useEffect(() => {
    const shell = toolbarShellRef.current;
    if (!shell) return;

    let frame = 0;
    const updateToolbarPosition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const header = document.querySelector<HTMLElement>(".hdr");
        const toolbar = shell.querySelector<HTMLElement>(".cat__toolbar");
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
      window.removeEventListener("scroll", updateToolbarPosition);
      window.removeEventListener("resize", updateToolbarPosition);
    };
  }, []);

  return (
    <div className="cat__page">

      {/* ── HERO ──────────────────────────────────────────────────────── */}
      <div className="cat__hero">
        <div className="cat__hero-inner">
          <motion.nav className="cat__breadcrumb"
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}>
            {breadcrumbs.map((bc, i) => (
              <span key={i} className="cat__breadcrumb-item">
                {i > 0 && <ChevronRight size={11} className="cat__breadcrumb-sep" />}
                {bc.isHome
                  ? <Link href="/boutique" className="cat__breadcrumb-link">{bc.label}</Link>
                  : bc.onClick
                    ? <a role="button" onClick={bc.onClick} className="cat__breadcrumb-link" style={{ cursor: "pointer" }}>{bc.label}</a>
                    : <span className="cat__breadcrumb-current">{bc.label}</span>}
              </span>
            ))}
          </motion.nav>

          <motion.h1 className="cat__hero-title" key={activeName}
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut", delay: 0.08 }}>
            {activeName}
          </motion.h1>

          {categoryTree?.description && !activeL2 && (
            <motion.p className="cat__hero-desc"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut", delay: 0.16 }}>
              {categoryTree.description}
            </motion.p>
          )}
        </div>
      </div>

      {/* ── TOOLBAR ───────────────────────────────────────────────────── */}
      <div
        ref={toolbarShellRef}
        className="cat__toolbar-shell"
        style={toolbarFixed ? { height: toolbarHeight } : undefined}
      >
        <div
          className={`cat__toolbar${toolbarFixed ? " cat__toolbar--fixed" : ""}`}
          style={toolbarFixed ? { top: toolbarTop } : undefined}
        >
          <div className="cat__toolbar-inner">
          <button
            type="button"
            className={`cat__filter-toggle${filterPanelOpen ? " cat__filter-toggle--open" : ""}`}
            onClick={() => setFilterPanelOpen((open) => !open)}
            aria-expanded={filterPanelOpen}
            aria-controls="cat-filter-panel"
          >
            <SlidersHorizontal size={15} />
            <span>Filtrer</span>
            {activeFilterCount > 0 && <span className="cat__filter-badge">{activeFilterCount}</span>}
          </button>

          <nav className="cat__category-nav" aria-label="Catégories">
            <button
              type="button"
              onClick={() => selectL2(null)}
              aria-pressed={!activeL2}
              className={`cat__category-link${!activeL2 ? " cat__category-link--active" : ""}`}
            >
              Afficher tout
            </button>
            {categoryTree?.subcategories.map((category) => (
              <button
                key={category._id}
                type="button"
                onClick={() => selectL2(category)}
                aria-pressed={activeL2?._id === category._id}
                className={`cat__category-link${activeL2?._id === category._id ? " cat__category-link--active" : ""}`}
              >
                {category.name}
              </button>
            ))}
          </nav>

          <div className="cat__header-price">
            <div className="cat__header-price-top">
              <span className="cat__header-price-title">Prix (TND)</span>
              <span className="cat__header-price-value">
                {priceRange[0].toLocaleString("fr-TN")} – {priceRange[1].toLocaleString("fr-TN")}
              </span>
            </div>
            <div className="cat__range-wrap">
              <div className="cat__range-track" />
              <div className="cat__range-fill" style={{
                left: `${(priceRange[0] / MAX_PRICE) * 100}%`,
                right: `${100 - (priceRange[1] / MAX_PRICE) * 100}%`,
              }} />
              <input
                type="range"
                min={0}
                max={MAX_PRICE}
                step={50}
                value={priceRange[0]}
                aria-label="Prix minimum"
                onChange={(e) => setPriceRange(([, max]) => [Math.min(+e.target.value, max - 50), max])}
                className="cat__range-input"
              />
              <input
                type="range"
                min={0}
                max={MAX_PRICE}
                step={50}
                value={priceRange[1]}
                aria-label="Prix maximum"
                onChange={(e) => setPriceRange(([min]) => [min, Math.max(+e.target.value, min + 50)])}
                className="cat__range-input"
              />
            </div>
            <div className="cat__header-price-bottom">
              <span>0</span>
              <span>{MAX_PRICE.toLocaleString("fr-TN")} TND</span>
              <span>{`${filtered.length} pièce${filtered.length !== 1 ? "s" : ""}`}</span>
            </div>
          </div>
        </div>

        {filterPanelOpen && (
          <div className="cat__filter-popover" id="cat-filter-panel">
            <div className="cat__filter-popover-header">
              <div>
                <h2>Filtres</h2>
                <p>Affinez votre sélection</p>
              </div>
              <button type="button" onClick={() => setFilterPanelOpen(false)} aria-label="Fermer les filtres">
                <X size={18} />
              </button>
            </div>

            <div className="cat__filter-popover-grid">
              <div className="cat__filter-search" role="search">
                <Search size={14} />
                <input
                  type="search"
                  placeholder="Rechercher dans cette catégorie…"
                  aria-label="Rechercher dans cette catégorie"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery("")} aria-label="Effacer la recherche">
                    <X size={14} />
                  </button>
                )}
              </div>

              {availableColors.length > 0 && (
                <section className="cat__filter-group">
                  <h3>Couleur</h3>
                  <div className="cat__filter-options">
                    {availableColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-pressed={filters.color.includes(color)}
                        onClick={() => setFilters((current) => ({
                          ...current,
                          color: current.color.includes(color)
                            ? current.color.filter((value) => value !== color)
                            : [...current.color, color],
                        }))}
                        className={`cat__filter-chip${filters.color.includes(color) ? " cat__filter-chip--active" : ""}`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {availableTags.length > 0 && (
                <section className="cat__filter-group">
                  <h3>Tags</h3>
                  <div className="cat__filter-options">
                    {availableTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={filters.tag.includes(tag)}
                        onClick={() => setFilters((current) => ({
                          ...current,
                          tag: current.tag.includes(tag)
                            ? current.tag.filter((value) => value !== tag)
                            : [...current.tag, tag],
                        }))}
                        className={`cat__filter-chip${filters.tag.includes(tag) ? " cat__filter-chip--active" : ""}`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="cat__filter-group">
                <h3>Disponibilité</h3>
                <div className="cat__availability-options">
                  <button
                    type="button"
                    aria-pressed={filters.inStock}
                    onClick={() => setFilters((current) => ({ ...current, inStock: !current.inStock }))}
                    className={`cat__availability-option${filters.inStock ? " cat__availability-option--active" : ""}`}
                  >
                    <span className="cat__availability-indicator">{filters.inStock && <Check size={12} />}</span>
                    En stock
                  </button>
                  <button
                    type="button"
                    aria-pressed={filters.onSale}
                    onClick={() => setFilters((current) => ({ ...current, onSale: !current.onSale }))}
                    className={`cat__availability-option${filters.onSale ? " cat__availability-option--active" : ""}`}
                  >
                    <span className="cat__availability-indicator">{filters.onSale && <Check size={12} />}</span>
                    En promotion
                  </button>
                  <button
                    type="button"
                    aria-pressed={filters.featured}
                    onClick={() => setFilters((current) => ({ ...current, featured: !current.featured }))}
                    className={`cat__availability-option${filters.featured ? " cat__availability-option--active" : ""}`}
                  >
                    <span className="cat__availability-indicator">{filters.featured && <Check size={12} />}</span>
                    Vedette
                  </button>
                </div>
              </section>
            </div>

            <div className="cat__filter-popover-footer">
              <span>{`${filtered.length} pièce${filtered.length !== 1 ? "s" : ""}`}</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="cat__reset-filters"
                  onClick={() => {
                    setSearchQuery("");
                    setPriceRange([0, MAX_PRICE]);
                    setFilters({ color: [], tag: [], inStock: false, onSale: false, featured: false });
                  }}
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      </div>

      {activeL2 && !activeL3 && (activeL2.subcategories?.length ?? 0) > 0 && (
        <motion.nav
          className="cat__level-pills"
          aria-label="Sous-catégories"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {activeL2.subcategories.map((subcategory) => (
            <button key={subcategory._id} type="button" className="cat__pill" onClick={() => selectL3(subcategory)}>
              {subcategory.name}
              {subcategory.subcategories.length > 0 && (
                <span className="cat__pill-count">{subcategory.subcategories.length} pièces</span>
              )}
              <ChevronRight size={12} />
            </button>
          ))}
        </motion.nav>
      )}

      {activeL3 && !activeL4 && (activeL3.subcategories?.length ?? 0) > 0 && (
        <motion.nav
          className="cat__level-pills"
          aria-label="Sous-catégories"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {activeL3.subcategories.map((subcategory) => (
            <button key={subcategory._id} type="button" className="cat__pill cat__pill--leaf" onClick={() => setActiveL4(subcategory)}>
              {subcategory.name}
              {(subcategory.productCount ?? 0) > 0 && (
                <span className="cat__pill-count">{subcategory.productCount}</span>
              )}
            </button>
          ))}
        </motion.nav>
      )}

      {/* ── BODY ──────────────────────────────────────────────────────── */}
      <div className="cat__body">
        {/* ── PRODUCTS ────────────────────────────────────────────────── */}
        <div className="cat__products" style={{ position: "relative" }}>
          <AnimatePresence>
            {fetching && (
              <motion.div className="cat__center"
                style={{
                  position: "absolute", inset: 0, zIndex: 5,
                  backdropFilter: "blur(2px)",
                  backgroundColor: "rgba(255,255,255,0.55)",
                  pointerEvents: "none",
                }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}>
                <Loader2 size={28} className="cat__spin" />
              </motion.div>
            )}
          </AnimatePresence>

          {showError && (
            <div className="cat__center cat__error">
              <p>{error}</p>
              <button onClick={() => window.location.reload()} className="cat__retry">Réessayer</button>
            </div>
          )}

          {showEmpty && (
            <div className="cat__center cat__empty">
              <Package size={36} />
              <p>Aucun produit dans cette catégorie.</p>
              <button type="button" onClick={() => selectL2(null)} className="cat__back-link">
                <ArrowLeft size={14} /> Retour à la Afficher tout
              </button>
            </div>
          )}

          <div className={viewMode === "grid" ? "cat__grid" : "cat__list"}>
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((p) => {
                const wished  = wishlist.includes(p._id);
                const colorCount = p.colors?.length ?? 0;
                return (
                  <motion.article
                    key={p._id}
                    layout
                    className="cat__card"
                    onClick={() => window.location.href = `/boutique/${p.slug || p._id}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <div className="cat__card-img">
                      {p.images?.[0] ? (
                        <>
                          <motion.img
                            className="cat__card-image cat__card-image--primary"
                            src={p.images[0]}
                            alt={p.title}
                            loading="lazy"
                          />
                          {p.images[1] && (
                            <motion.img
                              className="cat__card-image cat__card-image--secondary"
                              src={p.images[1]}
                              alt=""
                              aria-hidden="true"
                              loading="lazy"
                            />
                          )}
                        </>
                      ) : (
                        <div className="cat__card-placeholder"><Package size={28} /></div>
                      )}

                      <button
                        className="cat__card-wish"
                        onClick={(e) => { e.stopPropagation(); toggleWish(p._id); }}
                        disabled={wishPending.has(p._id)}
                        aria-label={wished ? "Retirer des favoris" : "Ajouter aux favoris"}
                        title={wished ? "Retirer des favoris" : "Ajouter aux favoris"}>
                        <Bookmark size={15} fill={wished ? "currentColor" : "none"} />
                      </button>
                      <button
                        className="cat__card-bag"
                        onClick={(e) => { e.stopPropagation(); handleAddToCart(p); }}
                        aria-label="Ajouter au panier"
                        title="Ajouter au panier">
                        <ShoppingBag size={15} />
                      </button>
                    </div>

                    <div className="cat__card-body">
                      <h3 className="cat__card-title">{p.title}</h3>
                      <div className="cat__card-foot">
                        <span className="cat__card-price">
                          <ProductPrice price={p.price} solde={p.solde} />
                        </span>
                      </div>
                      {colorCount > 0 && (
                        <div className="cat__card-trail">
                          {colorCount} couleur{colorCount !== 1 ? "s" : ""}
                        </div>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
            </div>
          </div>
      </div>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && confirmModal.product && (
          <ConfirmModal
            isOpen={confirmModal.isOpen}
            onClose={() => setConfirmModal({ isOpen: false, product: null })}
            onConfirm={confirmAddToCart}
            product={confirmModal.product}
            confirmText="Oui, ajouter"
            cancelText="Annuler"
          />
        )}
      </AnimatePresence>
    </div>
  );
}