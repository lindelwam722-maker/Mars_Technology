import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { services } from "../data/services.js";
import { audiences } from "../data/audiences.js";
import { apiFetch } from "../lib/api.js";
import Reveal from "../components/Reveal.jsx";
import ServiceIcon from "../components/ServiceIcon.jsx";
import AudienceIcon from "../components/AudienceIcon.jsx";
import { SkeletonProjectGrid } from "../components/Skeleton.jsx";

const steps = [
  { num: 1, title: "Choose your plan", text: "Pick a monthly subscription that fits your site — schools, business, or home." },
  { num: 2, title: "We install", text: "Professional site visit, design, and installation with clean documentation." },
  { num: 3, title: "Stay supported", text: "Ongoing monitoring, updates, and support included in your subscription." }
];

const testimonials = [
  {
    name: "Operations Manager, Retail Group",
    quote: "Our CCTV and Wi‑Fi used to be separate contractors. Mars Technology Link gave us one team, one bill, and far fewer outages.",
    segment: "Business & Companies"
  },
  {
    name: "Principal, Independent School",
    quote: "They handled access control, Wi‑Fi and surveillance across multiple blocks. The monthly plan makes budgeting predictable.",
    segment: "Schools & Education"
  },
  {
    name: "Estate Trustee, Residential Complex",
    quote: "Clean solar install and upgraded cameras in one project. Support tickets are handled within a day or two.",
    segment: "Homes & Estates"
  }
];

const clientSegments = ["Schools", "Retail", "Estates", "Warehouses", "Offices", "Campuses"];

const getInitials = (name) => {
  if (!name) return "";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
};

export default function Home() {
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState("loading");
  const [heroStats, setHeroStats] = useState({
    connected: false,
    projectsTotal: 0,
    projectsFeatured: 0,
    openLeads: 0,
    totalLeads: 0
  });

  useEffect(() => {
    apiFetch("/api/projects?featured=true&limit=3")
      .then((data) => {
        const items = data.projects || [];
        setProjects(items.slice(0, 3));
        setStatus("ready");
      })
      .catch(() => {
        setProjects([]);
        setStatus("ready");
      });
  }, []);

  useEffect(() => {
    apiFetch("/api/hero")
      .then((data) => {
        const metrics = data?.metrics || {};
        setHeroStats({
          connected: Boolean(data?.connected),
          projectsTotal: metrics.projectsTotal ?? 0,
          projectsFeatured: metrics.projectsFeatured ?? 0,
          openLeads: metrics.openLeads ?? 0,
          totalLeads: metrics.totalLeads ?? 0
        });
      })
      .catch(() => {
        setHeroStats((prev) => ({ ...prev, connected: false }));
      });
  }, []);

  const formatStat = (value) => (heroStats.connected ? Number(value || 0).toLocaleString() : "—");

  return (
    <div className="page">
      <Helmet>
        <title>Mars Technology Link (Pty) | Security, Wi-Fi, Access & Solar — Monthly Plans</title>
        <meta
          name="description"
          content="Subscribe to CCTV, Wi-Fi, access control, and solar. For schools, businesses, and homes. One monthly bill, full support included."
        />
      </Helmet>

      {/* Hero - subscription-focused */}
      <header className="hero hero-v2">
        <div className="hero-grid" style={{ maxWidth: "var(--max)", margin: "0 auto" }}>
          <div className="hero-copy">
            <p className="eyebrow">Subscribe. We install. You stay covered.</p>
            <h1>Security, Wi‑Fi, access control & solar — one monthly plan.</h1>
            <p className="subhead">
              For schools, companies, and homes across Eswatini. We install and maintain; you pay monthly and get support when you need it.
            </p>
            <div className="hero-cta">
              <Link className="btn" to="/pricing">View plans</Link>
              <Link className="btn btn-outline" to="/contact">Book a site visit</Link>
            </div>
            <div className="trust">
              <div>
                <strong>10+ years</strong>
                <span>Installation experience</span>
              </div>
              <div>
                <strong>500+ sites</strong>
                <span>Secured & connected</span>
              </div>
              <div>
                <strong>24–48h</strong>
                <span>Support response</span>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-card hero-card-dark">
              <div className="hero-card-top">
                <span>Last 30 days overview</span>
                <span className="hero-pill">{heroStats.connected ? "Live data" : "Offline"}</span>
              </div>
              <div className="hero-card-body">
                <h3>Integrated security stack</h3>
                <p>Unified CCTV, Wi‑Fi, access control, and solar with proactive monitoring.</p>
              </div>
              <div className="hero-status">
                <div className="hero-status-row">
                  <span className={`hero-status-dot${heroStats.connected ? " is-live" : ""}`} />
                  <span>Monitoring</span>
                  <strong>{heroStats.connected ? "Online" : "Offline"}</strong>
                </div>
                <div className="hero-status-row">
                  <span className="hero-status-dot" />
                  <span>Open requests (30d)</span>
                  <strong>{heroStats.connected ? `${formatStat(heroStats.openLeads)} open` : "—"}</strong>
                </div>
              </div>
              <div className="hero-device">
                <div className="hero-device-screen" />
                <div className="hero-device-meta">
                  <span className="hero-device-title">Ops dashboard</span>
                  <span className="hero-device-sub">
                    {heroStats.connected ? `${formatStat(heroStats.openLeads)} open requests (30d)` : "Syncing data"}
                  </span>
                </div>
              </div>
              <div className="hero-metrics hero-metrics-hero">
                <div>
                  <strong>{formatStat(heroStats.projectsTotal)}</strong>
                  <p>Sites added (30d)</p>
                </div>
                <div>
                  <strong>{formatStat(heroStats.projectsFeatured)}</strong>
                  <p>Featured installs (30d)</p>
                </div>
                <div>
                  <strong>{formatStat(heroStats.totalLeads)}</strong>
                  <p>Service requests (30d)</p>
                </div>
              </div>
              <div className="hero-card-foot">
                <span>Support SLA</span>
                <strong>24–48h</strong>
              </div>
            </div>
            <div className="hero-chips">
              <span className="hero-chip">CCTV</span>
              <span className="hero-chip">Wi‑Fi</span>
              <span className="hero-chip">Access Control</span>
              <span className="hero-chip">Solar</span>
              <span className="hero-chip">Monitoring</span>
            </div>
          </div>
        </div>
      </header>

      {/* Who we serve */}
      <section className="section-light" id="who-we-serve">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Who we serve</h2>
            <p>Same expertise, tailored for schools, business, and homes. All on a simple monthly subscription.</p>
          </div>
          <div className="audience-grid">
            {audiences.map((aud) => (
              <Link key={aud.id} to={aud.to} className="audience-card">
                <div className="audience-icon">
                  <AudienceIcon name={aud.icon} />
                </div>
                <h3>{aud.title}</h3>
                <p>{aud.summary}</p>
                <span className="tag">{aud.cta} →</span>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Services strip */}
      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>What we install</h2>
            <p>CCTV, Wi‑Fi, access control, and solar — alone or combined in one subscription.</p>
          </div>
          <div className="service-strip">
            {services.map((s) => (
              <Link key={s.slug} to={`/services/${s.slug}`}>
                <ServiceIcon iconKey={s.iconKey} />
                {s.title}
              </Link>
            ))}
          </div>
          <p style={{ textAlign: "center", marginTop: "20px" }}>
            <Link to="/services" className="btn btn-outline">See all services</Link>
          </p>
        </Reveal>
      </section>

      {/* How it works */}
      <section className="section-light">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>How it works</h2>
            <p>From sign-up to ongoing support — straightforward and predictable.</p>
          </div>
          <div className="steps-grid">
            {steps.map((step) => (
              <div key={step.num} className="step-card">
                <div className="step-num">{step.num}</div>
                <h4>{step.title}</h4>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Testimonials */}
      <section className="section-white section-clients">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>What clients say</h2>
            <p>Trusted by schools, businesses, and residential estates across Eswatini.</p>
          </div>
          <div className="client-strip">
            {clientSegments.map((segment) => (
              <span key={segment} className="client-pill">{segment}</span>
            ))}
          </div>
          <div className="service-grid testimonials-grid">
            {testimonials.map((t) => {
              const initials = getInitials(t.name);
              return (
                <article key={t.name} className="service-card service-card-hover testimonial-card">
                  <div className="testimonial-head">
                    <div className="testimonial-avatar">{initials}</div>
                    <div>
                      <p className="testimonial-name">{t.name}</p>
                      <p className="testimonial-segment">{t.segment}</p>
                    </div>
                  </div>
                  <p className="testimonial-quote">"{t.quote}"</p>
                  <div className="testimonial-meta">
                    <span>Verified client</span>
                    <span className="testimonial-dot" />
                    <span>Eswatini</span>
                  </div>
                </article>
              );
            })}
          </div>
        </Reveal>
      </section>

      {/* Pricing CTA */}
      <section className="section-dark">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Simple monthly plans</h2>
            <p>Starter for single sites, Growth for schools and growing businesses, Enterprise for multi-site. No hidden fees.</p>
          </div>
          <p style={{ textAlign: "center" }}>
            <Link className="btn" to="/pricing" style={{ background: "var(--primary)", color: "#fff" }}>View pricing</Link>
          </p>
        </Reveal>
      </section>

      {/* Featured projects */}
      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Featured projects</h2>
            <p>Real outcomes across security, connectivity, and solar.</p>
          </div>
          {status === "loading" && <SkeletonProjectGrid count={3} />}
          {status === "ready" && (
            <div className="project-grid">
              {projects.length === 0 && (
                <div className="project-card empty">
                  <h3>Projects will appear here</h3>
                  <p>Add your first project in the admin dashboard to showcase recent work.</p>
                </div>
              )}
              {projects.map((project) => (
                <article key={project._id} className="project-card project-card-hover">
                  {project.imageUrl && <img src={project.imageUrl} alt={project.title} loading="lazy" />}
                  <div>
                    <h3>{project.title}</h3>
                    <p>{project.summary}</p>
                    {project.outcome && <p className="project-outcome">{project.outcome}</p>}
                    <span>{project.metrics?.[0] || project.location}</span>
                    {project.services?.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        {project.services.map((svc) => (
                          <span key={svc} className="badge">{svc}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          <p style={{ textAlign: "center", marginTop: "24px" }}>
            <Link to="/projects" className="btn btn-outline">View all projects</Link>
          </p>
        </Reveal>
      </section>

      {/* Help CTA */}
      <section className="section-light">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Need assistance?</h2>
            <p>Existing clients and prospects: get answers, request a callback, or contact support.</p>
          </div>
          <div className="help-cta-grid">
            <Link to="/help" className="help-cta-card">
              <h3>FAQ & support</h3>
              <p>Common questions and how to get help</p>
              <span className="btn">Go to Help</span>
            </Link>
            <Link to="/contact" className="help-cta-card" style={{ background: "linear-gradient(135deg, #059669, #0d9488)" }}>
              <h3>Request a callback</h3>
              <p>We’ll call you within 24–48 hours</p>
              <span className="btn">Contact us</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
