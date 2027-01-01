import { useEffect, useMemo, useState } from "react";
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
      <button className="menu-toggle" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
      <nav className={menuOpen ? "nav-links open" : "nav-links"}>
        <NavLink to="/" onClick={() => setMenuOpen(false)}>Home</NavLink>
        <NavLink to="/products" onClick={() => setMenuOpen(false)}>Products</NavLink>
        <a href="/#about" onClick={() => setMenuOpen(false)}>Our story</a>
      </nav>
      <Link className="nav-cta" to="/products">Explore products <span>↗</span></Link>
    </div>
  </header>;
}

function ProductCard({ product }: { product: StoreProduct }) {
  return <Link to={`/products/${encodeURIComponent(product.id)}`} className="product-card">
    <div className="product-image">
      {product.images[0] ? <img src={product.images[0]} alt={product.name} loading="lazy" /> : <div className="image-placeholder"><span>W.</span></div>}
      {product.featured && <span className="product-tag">Featured</span>}
    </div>
    <div className="product-info">
      <span className="eyebrow">{product.category || "Selected product"}</span>
      <h3>{product.name}</h3>
      <div className="product-bottom"><strong>{money(product.sellingPrice)}</strong><span>{product.available ? "Available" : "Currently unavailable"}</span></div>
    </div>
  </Link>;
}

function ProductGrid({ products }: { products: StoreProduct[] }) {
  if (!products.length) return <div className="empty-state"><span className="empty-icon">✳</span><h3>Our collection is taking shape.</h3><p>Products published by the warehouse team will appear here soon.</p></div>;
  return <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>;
}

function HomePage({ catalog }: { catalog: StoreCatalog }) {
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
      <div className="container"><div className="section-heading"><div><span className="eyebrow">A closer look</span><h2>Featured discoveries</h2></div><Link className="text-link" to="/products">Discover the full collection ↗</Link></div><ProductGrid products={picks} /></div>
    </section>
    <section className="story-section" id="about"><div className="container story-grid"><div className="story-stamp">OUR<br />PROMISE<span>✳</span></div><div><span className="eyebrow">A little about us</span><h2>We believe the right choice starts with the right details.</h2><p>Our store brings our available collection into one simple place. Browse at your own pace, discover what is available, and get to know the products before making your next choice.</p><Link className="text-link" to="/products">Take a look around ↗</Link></div></div></section>
    <section className="closing-cta"><div className="container closing-inner"><div><span className="eyebrow">Your next discovery</span><h2>Something good is<br />waiting to be found.</h2></div><Link className="button button-dark" to="/products">Browse the collection ↗</Link></div></section>
  </>;
}

function ProductsPage({ catalog }: { catalog: StoreCatalog }) {
  const params = new URLSearchParams(window.location.search);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(params.get("category") || "All");
  const products = useMemo(() => catalog.products.filter(p =>
    (category === "All" || p.category === category) &&
    p.name.toLowerCase().includes(query.toLowerCase())
  ), [catalog.products, category, query]);
  return <main className="page-main"><div className="container">
    <div className="page-intro"><span className="eyebrow">The collection</span><h1>Find something<br /><em>worth discovering.</em></h1><p>Browse our published products and explore the details.</p></div>
    <div className="catalog-toolbar"><label className="search-box"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search products..." /></label><div className="filter-wrap"><label htmlFor="category-filter">Category</label><select id="category-filter" value={category} onChange={e => setCategory(e.target.value)}><option>All</option>{catalog.categories.map(c => <option key={c}>{c}</option>)}</select></div></div>
    <div className="results-line">{products.length} {products.length === 1 ? "product" : "products"}</div><ProductGrid products={products} />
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
    <Route path="/" element={<HomePage catalog={catalog} />} />
    <Route path="/products" element={<ProductsPage catalog={catalog} />} />
    <Route path="/products/:id" element={<ProductPage catalog={catalog} loading={loading} />} />
    <Route path="*" element={<main className="page-main"><div className="container empty-state"><h2>Page not found</h2><Link to="/">Return home</Link></div></main>} />
  </Routes>{error && <div className="catalog-alert" role="status">{error} The store can still be explored, but live products are temporarily unavailable.</div>}<Footer /></>;
}