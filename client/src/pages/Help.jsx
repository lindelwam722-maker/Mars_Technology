import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import FAQ from "../components/FAQ.jsx";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";

export default function Help() {
  return (
    <div className="page">
      <Helmet>
        <title>Help & Support | Mars Technology Link (Pty)</title>
        <meta name="description" content="FAQ and how to get assistance for your Mars Technology Link subscription and installations." />
      </Helmet>
      <section className="section section-light">
        <Breadcrumbs items={[{ label: "Help" }]} />
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Help & support</h2>
            <p>Answers to common questions and how to get assistance — whether you are an existing client or considering a new installation.</p>
          </div>
          <div className="help-cta-grid">
            <Link to="/contact?type=support" className="help-cta-card">
              <h3>Contact support</h3>
              <p>Email or request a callback for technical or account questions</p>
              <span className="btn">Contact us</span>
            </Link>
            <a href="tel:+26876414390" className="help-cta-card" style={{ background: "linear-gradient(135deg, #059669, #0d9488)" }}>
              <h3>Call us</h3>
              <p>+268 76 414 390 — for urgent issues</p>
              <span className="btn">Call now</span>
            </a>
          </div>
          <div className="section-head">
            <h2>Frequently asked questions</h2>
          </div>
          <FAQ />
        </Reveal>
      </section>
    </div>
  );
}
