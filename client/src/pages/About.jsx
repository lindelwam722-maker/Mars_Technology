import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";

const ABOUT_HERO_IMAGES = [
  "https://images.unsplash.com/photo-1557597774-9d273605dfa9?w=1920&q=80",
  "https://images.unsplash.com/photo-1558603668-6570496b66c0?w=1920&q=80",
  "https://images.unsplash.com/photo-1517244864778-5ee2fda3db5e?w=1920&q=80",
  "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=1920&q=80",
];

export default function About() {
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    if (ABOUT_HERO_IMAGES.length <= 1) return;

    const interval = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % ABOUT_HERO_IMAGES.length);
    }, 8000);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="page">
      <Helmet>
        <title>About | Mars Technology Link (Pty)</title>
        <meta
          name="description"
          content="Mars Technology Link — Eswatini-based partner for CCTV, Wi‑Fi, access control, and solar. One monthly plan, end-to-end support."
        />
      </Helmet>

      <header className="about-hero">
        <div className="about-hero-slides">
          {ABOUT_HERO_IMAGES.map((src, index) => (
            <div
              key={src}
              className={`about-hero-slide${index === heroIndex ? " is-active" : ""}`}
              style={{ backgroundImage: `url(${src})` }}
            />
          ))}
        </div>
        <div className="about-hero-overlay" />
        <div className="about-hero-inner">
          <div className="about-hero-copy">
            <p className="about-hero-eyebrow">About us</p>
            <h1>Built for Eswatini sites</h1>
            <p className="about-hero-subhead">
              Mars Technology Link is a local team focused on keeping Eswatini&apos;s schools, businesses, and homes secure,
              connected, and powered — with predictable monthly subscriptions.
            </p>
            <Link to="/contact" className="btn about-hero-cta">
              Book a site assessment
            </Link>
          </div>
        </div>
      </header>

      <section className="section section-light">
        <Breadcrumbs items={[{ label: "About" }]} />
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Our story &amp; difference</h2>
            <p>
              We combine security, connectivity, and clean power into one reliable partner across Manzini, Mbabane, and Piggs Peak.
            </p>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Our story</h3>
              <p>
                We started by solving real problems in Manzini and Mbabane — unreliable power, patchy Wi‑Fi, and gaps in CCTV
                coverage. Today, we design and maintain integrated CCTV, Wi‑Fi, access control, and solar systems across
                Eswatini, so you don&apos;t have to juggle multiple vendors.
              </p>
            </div>
            <div className="detail-card">
              <h3>What makes us different</h3>
              <ul>
                <li>One partner for security, connectivity, and clean power.</li>
                <li>Documented installs with labeled cabling, diagrams, and handover packs.</li>
                <li>Monthly subscription and support — not once‑off &quot;install and disappear&quot; work.</li>
                <li>Local team that can be onsite in Manzini, Mbabane, or Piggs Peak when you need us.</li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Who we serve in Eswatini</h2>
            <p>Same engineering standards, tailored to each type of site.</p>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Schools & campuses</h3>
              <p>
                CCTV for classrooms and corridors, perimeter protection, secure Wi‑Fi for staff and students, and access control
                for gates and labs. We help school teams keep learners safe without adding complexity.
              </p>
            </div>
            <div className="detail-card">
              <h3>Businesses & industry</h3>
              <p>
                Retail, offices, factories, and warehouses in Manzini, Mbabane, and Piggs Peak. We design CCTV, Wi‑Fi, access,
                and solar that support your operations and compliance requirements.
              </p>
            </div>
            <div className="detail-card">
              <h3>Homes & estates</h3>
              <p>
                From townhouses to gated estates, we install clean CCTV, reliable Wi‑Fi, access control, and backup power that
                fit residential life — without over-complicating the setup.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section section-light">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>How we work</h2>
            <p>Simple process, clear communication, and long-term support.</p>
        </div>
        <div className="detail-grid">
          <div className="detail-card">
              <h3>1. Assess</h3>
              <p>
                We start with a site visit in Manzini, Mbabane, or Piggs Peak — mapping risks, existing infrastructure, and
                constraints. You get recommendations in plain language, not just part numbers.
              </p>
            </div>
            <div className="detail-card">
              <h3>2. Design & install</h3>
              <p>
                Our team designs CCTV views, Wi‑Fi coverage, access control points, and solar sizing. Installs are scheduled
                around your timetable to minimise downtime.
              </p>
            </div>
            <div className="detail-card">
              <h3>3. Document & hand over</h3>
              <p>
                We leave you with labeled cabling, diagrams, asset lists, and admin access where appropriate — so future changes
                are predictable and auditable.
              </p>
            </div>
            <div className="detail-card">
              <h3>4. Support & evolve</h3>
              <p>
                Your monthly plan covers monitoring where applicable, configuration changes, and call‑outs within agreed SLAs.
                As your site changes, we adjust your setup and subscription with you.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>The team behind the work</h2>
            <p>Real people on the ground in Eswatini, not a remote call centre.</p>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>CCTV & access control lead</h3>
              <p>
                Designs camera layouts, recording retention, and access rules that match how your site actually runs — from
                schools to busy warehouses.
              </p>
            </div>
            <div className="detail-card">
              <h3>Network & Wi‑Fi engineer</h3>
              <p>
                Plans secure Wi‑Fi, VLANs, and routing so cameras, staff devices, and guest networks don&apos;t interfere with
                each other.
              </p>
          </div>
          <div className="detail-card">
              <h3>Solar & power specialist</h3>
              <p>
                Sizes inverters, batteries, and panels for Eswatini conditions — balancing uptime, budget, and roof space.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section section-dark">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Let&apos;s look at your site</h2>
            <p>
              Whether you&apos;re in Manzini, Mbabane, Piggs Peak, or nearby, we&apos;ll assess your current setup and propose a
              clear, monthly plan.
            </p>
        </div>
          <p style={{ textAlign: "center" }}>
            <a href="/contact" className="btn" style={{ background: "var(--primary)", color: "#fff" }}>
              Book a site assessment
            </a>
          </p>
        </Reveal>
      </section>
    </div>
  );
}