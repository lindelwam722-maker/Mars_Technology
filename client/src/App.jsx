import { useState, useEffect } from "react";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import Analytics from "./components/Analytics.jsx";
import BackToTop from "./components/BackToTop.jsx";
import { ToastProvider } from "./components/Toast.jsx";
import { NotificationProvider } from "./hooks/useWebSocket.jsx";
import "./styles/enhancements.css";
import Home from "./pages/Home.jsx";
import Services from "./pages/Services.jsx";
import ServiceDetail from "./pages/ServiceDetail.jsx";
import Projects from "./pages/Projects.jsx";
import Pricing from "./pages/Pricing.jsx";
import Help from "./pages/Help.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Admin from "./pages/Admin.jsx";
import ClientPortal from "./pages/ClientPortal.jsx";
import ClientDashboard from "./pages/ClientDashboard.jsx";
import NotFound from "./pages/NotFound.jsx";

function Layout({ children }) {
  const [sticky, setSticky] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSticky(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) document.body.classList.add("menu-open");
    else document.body.classList.remove("menu-open");
    return () => document.body.classList.remove("menu-open");
  }, [mobileMenuOpen]);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Helmet>
        <title>Mars Technology Link (Pty)</title>
        <meta
          name="description"
          content="CCTV, Wi-Fi, access control, and solar — monthly subscriptions for schools, business, and homes."
        />
      </Helmet>
      <header className={`nav-wrap ${sticky ? "nav-sticky" : ""}`}>
        <nav className="nav" aria-label="Main">
          <Link className="logo" to="/" onClick={closeMenu}><img src="/uploads/logo.jpg" alt="Mars Technology Link" /></Link>
          <button
            type="button"
            className="nav-toggle"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-expanded={mobileMenuOpen}
            aria-controls="nav-menu"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            <span className="nav-toggle-bar" />
            <span className="nav-toggle-bar" />
            <span className="nav-toggle-bar" />
          </button>
          <div id="nav-menu" className={`nav-links ${mobileMenuOpen ? "nav-open" : ""}`}>
            <Link to="/services" onClick={closeMenu}>Services</Link>
            <Link to="/pricing" onClick={closeMenu}>Pricing</Link>
            <Link to="/help" onClick={closeMenu}>Help</Link>
            <Link to="/projects" onClick={closeMenu}>Projects</Link>
            <Link to="/about" onClick={closeMenu}>About</Link>
            <Link to="/contact" className="btn btn-ghost" onClick={closeMenu}>Book site visit</Link>
            <Link to="/client" onClick={closeMenu}>Client portal</Link>
            <Link to="/admin" onClick={closeMenu}>Admin</Link>
          </div>
        </nav>
      </header>
      <main id="main-content">{children}</main>
      <footer className="footer footer-v2">
        <div className="footer-grid">
          <div className="footer-brand">
            <strong>Mars Technology Link (Pty)</strong>
            <p>Secure. Connected. Powered. Monthly plans for schools, business, and homes.</p>
          </div>
          <div className="footer-links">
            <h4>Services</h4>
            <ul>
              <li><Link to="/services">All services</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
              <li><Link to="/projects">Projects</Link></li>
            </ul>
          </div>
          <div className="footer-links">
            <h4>Support</h4>
            <ul>
              <li><Link to="/help">Help & FAQ</Link></li>
              <li><Link to="/contact">Contact us</Link></li>
              <li><a href="tel:+26876414390">+268 76 414 390</a></li>
            </ul>
          </div>
          <div className="footer-links">
            <h4>Company</h4>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><a href="mailto:marstechnologylink@gmail.com">marstechnologylink@gmail.com</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-social">
            <a href="https://wa.me/26876414390" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.67-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.076 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421-7.403h-.004c-1.325 0-2.639-.324-3.885-.936l-.279-.165-.288.046c-.63.089-1.258.239-1.946.487l.096.311c.744-1.817 2.213-3.354 4.042-4.059 1.829-.705 3.8-.705 5.629 0 1.829.705 3.298 2.242 4.042 4.059l.096-.311c-.688-.248-1.317-.398-1.946-.487l-.288-.046-.279.165c-1.246.612-2.56.936-3.885.936z"/>
              </svg>
            </a>
            <a href="https://www.facebook.com/profile.php?id=61578504189067&sk=followers" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
            </a>
          </div>
          <p>Compliance | Support | Maintenance — Manzini, Mbabane, Piggs Peak</p>
        </div>
      </footer>
      <BackToTop />
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <ToastProvider>
        <NotificationProvider>
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true
            }}
          >
            <Analytics />
            <Layout>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Services />} />
                <Route path="/services/:slug" element={<ServiceDetail />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/help" element={<Help />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/client" element={<ClientPortal />} />
                <Route path="/client/dashboard" element={<ClientDashboard />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </NotificationProvider>
      </ToastProvider>
    </HelmetProvider>
  );
}
