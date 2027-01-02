import { useEffect, useMemo, useState } from "react";
import type { MouseEvent } from "react";
import { Link, NavLink, Route, Routes, useParams } from "react-router-dom";
import { loadCatalog } from "./catalog";
import type { StoreCatalog, StoreProduct } from "./types";

const emptyCatalog: StoreCatalog = { products: [], categories: [] };
const STORE_NAME = import.meta.env.VITE_STORE_NAME?.trim() || "Warehouse Store";
const CURRENCY_CODE = import.meta.env.VITE_CURRENCY_CODE?.trim() || "EGP";
const money = (value: number) => new Intl.NumberFormat("en-EG", {
  style: "currency", currency: CURRENCY_CODE, maximumFractionDigits: 2,
}).format(value);

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  return <header className="site-header">
    <div className="container nav-wrap">
      <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
        <span className="brand-mark">{STORE_NAME.charAt(0).toUpperCase()}</span><span>{STORE_NAME.toUpperCase()}</span>
      </Link>
      <button className={menuOpen ? "menu-toggle is-open" : "menu-toggle"} aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>☰</button>
      <nav className={menuOpen ? "nav-links open" : "nav-links"}>
        <NavLink to="/" onClick={() => setMenuOpen(false)}>Home</NavLink>
        <NavLink to="/products" onClick={() => setMenuOpen(false)}>Products</NavLink>
        <a href="/#about" onClick={() => setMenuOpen(false)}>Our story</a>
      </nav>
      <Link className="nav-cta magnetic-button" to="/products">Explore products <span>↗</span></Link>
    </div>
  </header>;
}

function ProductCard({ product }: { product: StoreProduct }) {
  const [liked, setLiked] = useState(() => {
    try { const stored: unknown = JSON.parse(localStorage.getItem("warehouse-store-favorites") || "[]"); return Array.isArray(stored) && stored.includes(product.id); }
    catch { return false; }
  });
  const toggleFavorite = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const key = "warehouse-store-favorites";
    let ids: string[] = [];
    try { ids = JSON.parse(localStorage.getItem(key) || "[]"); } catch { ids = []; }
    const next = liked ? ids.filter(id => id !== product.id) : [...ids.filter(id => id !== product.id), product.id];
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Favorites remain usable for this render. */ }
    setLiked(value => !value);
  };
  const tiltCard = (event: MouseEvent<HTMLElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    event.currentTarget.style.setProperty("--tilt-x", `${-y * 4}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${x * 5}deg`);
  };
  return <article className="product-card" onMouseMove={tiltCard} onMouseLeave={event => {
    event.currentTarget.style.setProperty("--tilt-x", "0deg");
    event.currentTarget.style.setProperty("--tilt-y", "0deg");
  }}>
    <div className="product-image">
      <Link to={`/products/${encodeURIComponent(product.id)}`} aria-label={`View ${product.name}`}>
        {product.images[0] ? <img src={product.images[0]} alt={product.name} loading="lazy" /> : <div className="image-placeholder"><span>W.</span></div>}
      </Link>
      {product.featured && <span className="product-tag">Featured</span>}
      <button className={liked ? "favorite-button is-liked" : "favorite-button"} type="button" aria-label={liked ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`} aria-pressed={liked} onClick={toggleFavorite}><span aria-hidden="true">♥</span></button>
    </div>
    <Link to={`/products/${encodeURIComponent(product.id)}`} className="product-info">
      <span className="eyebrow">{product.category || "Selected product"}</span>
      <h3>{product.name}</h3>
      <div className="product-bottom"><strong>{money(product.sellingPrice)}</strong><span>{product.available ? "Available" : "Currently unavailable"}</span></div>
    </Link>
  </article>;
}

function ProductGrid({ products, loading = false }: { products: StoreProduct[]; loading?: boolean }) {
  if (loading) return <div className="product-grid" aria-label="Loading products">{Array.from({ length: 4 }, (_, index) => <div className="product-skeleton" key={index}><div className="skeleton-image" /><div className="skeleton-line short" /><div className="skeleton-line" /><div className="skeleton-line medium" /></div>)}</div>;
  if (!products.length) return <div className="empty-state"><span className="empty-icon">✳</span><h3>Our collection is taking shape.</h3><p>Products published by the warehouse team will appear here soon.</p></div>;
  return <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>;
}

function HomePage({ catalog, loading }: { catalog: StoreCatalog; loading: boolean }) {
  const featured = catalog.products.filter(p => p.featured).slice(0, 4);
  const picks = featured.length ? featured : catalog.products.slice(0, 4);
  return <>
    <section className="hero">
      <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
      <div className="container hero-inner">
        <div className="hero-copy">
          <span className="hero-kicker"><i /> A considered collection</span>
          <h1>Good finds.<br /><em>Made to matter.</em></h1>
          <p>Explore a thoughtful selection of products, chosen with care and presented with the details that help you choose well.</p>
          <div className="hero-actions"><Link className="button button-light" to="/products">Explore the collection <span>↗</span></Link><a className="text-link light-link" href="#about">Get to know us <span>↓</span></a></div>
          <div className="hero-note"><span className="note-line" /> Discover quality. Shop with confidence.</div>
        </div>
        <div className="hero-art" aria-label="Decorative product showcase">
          <div className="art-frame"><div className="art-sun" /><div className="art-arch"><div className="art-object object-a" /><div className="art-object object-b" /><div className="art-object object-c" /></div><span className="art-caption">CURATED FOR YOU · EST. WITH CARE</span></div>
          <div className="floating-note"><span>01 /</span> Explore<br />something new</div>
        </div>
      </div>
      <div className="hero-bottom container"><span>THOUGHTFULLY SELECTED</span><span>QUALITY FIRST</span><span>ALWAYS DISCOVERING</span></div>
    </section>
    <section className="section categories-section">
      <div className="container">
        <div className="section-heading"><div><span className="eyebrow">Find your focus</span><h2>Explore by category</h2></div><Link className="text-link" to="/products">View all products ↗</Link></div>
        {catalog.categories.length ? <div className="category-list">{catalog.categories.slice(0, 4).map((category, i) => <Link key={category} to={`/products?category=${encodeURIComponent(category)}`} className="category-tile"><span>0{i + 1}</span><strong>{category}</strong><b>↗</b></Link>)}</div> : <p className="muted-copy">Our categories will appear here as the collection is published.</p>}
      </div>
    </section>
    <section className="section featured-section">
      <div className="container"><div className="section-heading"><div><span className="eyebrow">A closer look</span><h2>Featured discoveries</h2></div><Link className="text-link" to="/products">Discover the full collection ↗</Link></div><ProductGrid products={picks} loading={loading} /></div>
    </section>
    <section className="story-section" id="about"><div className="container story-grid"><div className="story-stamp">OUR<br />PROMISE<span>✳</span></div><div><span className="eyebrow">A little about us</span><h2>We believe the right choice starts with the right details.</h2><p>Our store brings our available collection into one simple place. Browse at your own pace, discover what is available, and get to know the products before making your next choice.</p><Link className="text-link" to="/products">Take a look around ↗</Link></div></div></section>
    <section className="closing-cta"><div className="container closing-inner"><div><span className="eyebrow">Your next discovery</span><h2>Something good is<br />waiting to be found.</h2></div><Link className="button button-dark" to="/products">Browse the collection ↗</Link></div></section>
  </>;
}

function ProductsPage({ catalog, loading }: { catalog: StoreCatalog; loading: boolean }) {
  const params = new URLSearchParams(window.location.search);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState(params.get("category") || "All");
  const products = useMemo(() => catalog.products.filter(p =>
    (category === "All" || p.category === category) &&
    p.name.toLowerCase().includes(query.toLowerCase())
  ), [catalog.products, category, query]);
  return <main className="page-main"><div className="container">
    <div className="page-intro"><span className="eyebrow">The collection</span><h1>Find something<br /><em>worth discovering.</em></h1><p>Browse our published products and explore the details.</p></div>
    <div className="catalog-toolbar">
      <div className={searchOpen || query ? "search-box expanded" : "search-box"}>
        <button type="button" className="search-trigger" aria-label="Open product search" aria-expanded={searchOpen} onClick={() => setSearchOpen(true)}>⌕</button>
        <input aria-label="Search products" tabIndex={searchOpen || query ? 0 : -1} value={query} onFocus={() => setSearchOpen(true)} onChange={e => setQuery(e.target.value)} placeholder="Search products..." />
        {(searchOpen || query) && <button type="button" className="search-close" aria-label="Close search" onClick={() => { setQuery(""); setSearchOpen(false); }}>×</button>}
      </div>
      <div className="filter-wrap"><span className="filter-label">Category</span><div className="category-pills" role="group" aria-label="Filter by category">
        {["All", ...catalog.categories].map(item => <button type="button" key={item} className={category === item ? "category-pill active" : "category-pill"} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
      </div></div>
    </div>
    <div className="results-line">{loading ? "Updating collection…" : `${products.length} ${products.length === 1 ? "product" : "products"}`}</div><ProductGrid products={products} loading={loading} />
  </div></main>;
}

function ProductPage({ catalog, loading }: { catalog: StoreCatalog; loading: boolean }) {
  const { id = "" } = useParams();
  const product = catalog.products.find(p => p.id === id);
  if (!product && loading) return <main className="page-main"><div className="container"><div className="loading-bar" /></div></main>;
  if (!product) return <main className="page-main"><div className="container empty-state"><h2>Product not found</h2><p>This product may no longer be published.</p><Link className="text-link" to="/products">Back to products ↗</Link></div></main>;
  return <main className="page-main"><div className="container detail-layout"><div className="detail-image">{product.images[0] ? <img src={product.images[0]} alt={product.name} /> : <div className="image-placeholder"><span>W.</span></div>}</div><div className="detail-copy"><span className="eyebrow">{product.category || "Collection"}</span><h1>{product.name}</h1><strong className="detail-price">{money(product.sellingPrice)}</strong><p>{product.description || "A selected product from our current collection."}</p><div className="availability">{product.available ? "● Available" : "○ Currently unavailable"}</div><Link className="button button-dark" to="/products">Continue exploring ↗</Link></div></div></main>;
}

function Footer() {
  return <footer className="site-footer"><div className="container footer-main"><Link to="/" className="brand footer-brand"><span className="brand-mark">{STORE_NAME.charAt(0).toUpperCase()}</span><span>{STORE_NAME.toUpperCase()}</span></Link><p>A considered collection.<br />A better way to discover.</p><div className="footer-links"><Link to="/products">Products</Link><a href="/#about">Our story</a><a href="/#about">About the store</a></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} {STORE_NAME}</span><span>Made for discovery.</span></div></footer>;
}

export default function App() {
  const [catalog, setCatalog] = useState<StoreCatalog>(emptyCatalog);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    document.title = `${STORE_NAME} — Discover Something Good`;
    loadCatalog().then(setCatalog).catch(e => setError(e instanceof Error ? e.message : "Catalog unavailable.")).finally(() => setLoading(false));
  }, []);
  return <><Header />{loading && <div className="loading-bar" />}<Routes>
    <Route path="/" element={<HomePage catalog={catalog} loading={loading} />} />
    <Route path="/products" element={<ProductsPage catalog={catalog} loading={loading} />} />
    <Route path="/products/:id" element={<ProductPage catalog={catalog} loading={loading} />} />
    <Route path="*" element={<main className="page-main"><div className="container empty-state"><h2>Page not found</h2><Link to="/">Return home</Link></div></main>} />
  </Routes>{error && <div className="catalog-alert" role="status">{error} The store can still be explored, but live products are temporarily unavailable.</div>}<Footer /></>;
}