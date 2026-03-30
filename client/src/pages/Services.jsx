import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { services as defaultServices } from "../data/services.js";
import { apiFetch } from "../lib/api.js";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";
import ServiceIcon from "../components/ServiceIcon.jsx";

export default function Services() {
  const [services, setServices] = useState(defaultServices);

  useEffect(() => {
    apiFetch("/api/content/services")
      .then((data) => {
        if (Array.isArray(data.services) && data.services.length > 0) {
          setServices(data.services);
        }
      })
      .catch(() => {});
  }, []);

  const getServiceImage = (service) => {
    const slug = service.slug || "";
    if (slug.includes("cctv")) {
      return "https://images.unsplash.com/photo-1621905167918-48416bd8575a?w=800&h=600&fit=crop&q=80";
    }
    if (slug.includes("wifi") || slug.includes("wi-fi")) {
      return "https://images.unsplash.com/photo-1516321318423-f06f70570ec0?w=800&h=600&fit=crop&q=80";
    }
    if (slug.includes("access")) {
      return "https://images.unsplash.com/photo-1557821552-17105176677c?w=800&h=600&fit=crop&q=80";
    }
    if (slug.includes("solar")) {
      return "https://images.unsplash.com/photo-1513664641685-6655ad8ae931?w=800&h=600&fit=crop&q=80";
    }
    return "https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&h=600&fit=crop&q=80";
  };

  return (
    <div className="page">
      <Helmet>
        <title>Services | Mars Technology Link (Pty)</title>
        <meta
          name="description"
          content="CCTV, business Wi‑Fi, access control, and solar solutions for schools, businesses, and homes across Eswatini."
        />
      </Helmet>

      {/* Hero / intro */}
      <section className="section section-light services-hero">
        <Breadcrumbs items={[{ label: "Services" }]} />
        <Reveal className="section-reveal">
          <div className="services-hero-grid">
            <div className="services-hero-copy">
              <p className="eyebrow">CCTV • Wi‑Fi • Access • Solar</p>
              <h1>One partner for secure, connected, powered sites.</h1>
              <p className="services-hero-sub">
                We design, install, and support CCTV, business Wi‑Fi, access control, and solar systems that match how your
                site actually runs — from classrooms and warehouses to gated estates.
              </p>
              <div className="services-hero-cta">
                <Link className="btn" to="/contact">
                  Book a site assessment
                </Link>
                <Link className="btn btn-outline" to="/pricing">
                  View packages
                </Link>
              </div>
              <div className="services-hero-meta">
                <div>
                  <strong>Designed for Eswatini</strong>
                  <span>Manzini, Mbabane, Piggs Peak & nearby</span>
                </div>
                <div>
                  <strong>End‑to‑end installs</strong>
                  <span>Assessment, install, documentation, support</span>
                </div>
              </div>
            </div>
            <div className="services-hero-side">
              <div className="services-hero-card">
                <h3>Where we help most</h3>
                <ul>
                  <li>Schools that need safe classrooms, corridors, and Wi‑Fi everywhere.</li>
                  <li>Shops, offices, and warehouses with blind CCTV spots or patchy Wi‑Fi.</li>
                  <li>Homes and estates that must stay secure and online during load‑shedding.</li>
                </ul>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Service clusters */}
      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>What we install</h2>
            <p>Four service areas that work together so you do not juggle multiple vendors.</p>
          </div>
          <div className="service-grid">
            {services.map((service, i) => (
              <article key={service.slug || service.title || i} className="service-card service-card-hover">
                <div className="service-card-media">
                  <img
                    src={getServiceImage(service)}
                    alt={service.title || "Service"}
                    loading="lazy"
                  />
                </div>
                <ServiceIcon iconKey={service.iconKey} />
                <span className="tag">{service.tag}</span>
                <h3>{service.title}</h3>
                <p>{service.summary}</p>
                <ul>
                  {(service.highlights || []).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <Link className="btn btn-outline" to={`/services/${service.slug}`}>
                  Learn more
                </Link>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Scenarios / use cases */}
      <section className="section section-light">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>How this looks on real sites</h2>
            <p>Three typical setups we design again and again across Eswatini.</p>
          </div>
          <div className="detail-grid services-scenarios">
            <div className="detail-card">
              <div className="services-scenario-media">
                <img
                  src="https://images.unsplash.com/photo-1571260899304-425eee4c7efc?w=900&q=80"
                  alt="High school campus with corridors and classrooms"
                  loading="lazy"
                />
              </div>
              <h3>High school in Manzini</h3>
              <p>
                Cameras on gates, entrances, and key corridors, Wi‑Fi that reaches classrooms and staff rooms, and access
                control on labs and server rooms.
              </p>
              <ul>
                <li>CCTV views for corridors, gates, and admin areas.</li>
                <li>Separate Wi‑Fi for staff, learners, and guests.</li>
                <li>Access control with time rules for gates and labs.</li>
                <li>Solar or backup so bell, Wi‑Fi, and CCTV stay up in outages.</li>
              </ul>
            </div>
            <div className="detail-card">
              <div className="services-scenario-media">
                <img
                  src="https://images.unsplash.com/photo-1578574577315-3fbeb0cecdc2?w=900&q=80"
                  alt="Warehouse with shelves and loading bays"
                  loading="lazy"
                />
              </div>
              <h3>Warehouse in Mbabane</h3>
              <p>
                Focus on stock protection, loading bays, and yard access — with Wi‑Fi for scanners and staff, and power that
                keeps critical systems online.
              </p>
              <ul>
                <li>Cameras on loading bays, aisles, and perimeter.</li>
                <li>Wi‑Fi coverage for handheld scanners and staff devices.</li>
                <li>Gate and door access with audit trails.</li>
                <li>Backup power for CCTV, network, and access control.</li>
              </ul>
            </div>
            <div className="detail-card">
              <div className="services-scenario-media">
                <img
                  src="https://images.unsplash.com/photo-1520256862855-398228c41684?w=900&q=80"
                  alt="Gated residential estate"
                  loading="lazy"
                />
              </div>
              <h3>Gated estate near Piggs Peak</h3>
              <p>
                Clean security that residents actually live with every day — entry control, shared Wi‑Fi options, and solar
                where it makes sense.
              </p>
              <ul>
                <li>Number plate or tag‑based gate access.</li>
                <li>CCTV at entrances, play areas, and shared spaces.</li>
                <li>Wi‑Fi for guard house and common areas.</li>
                <li>Optional solar to keep gates and cameras online.</li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Inclusions overview */}
      <section className="section-white">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>What is included with each service</h2>
            <p>So you know exactly what to expect before we step on site.</p>
          </div>
          <div className="service-inclusions">
            <div className="service-inclusions-row service-inclusions-header">
              <div />
              <div>CCTV</div>
              <div>Wi‑Fi</div>
              <div>Access</div>
              <div>Solar</div>
            </div>
            <div className="service-inclusions-row">
              <div>Site assessment & design</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
            </div>
            <div className="service-inclusions-row">
              <div>Hardware supply & install</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
            </div>
            <div className="service-inclusions-row">
              <div>Clean cabling & labeling</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
            </div>
            <div className="service-inclusions-row">
              <div>Documentation & handover pack</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
            </div>
            <div className="service-inclusions-row">
              <div>Remote access / monitoring options</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>—</div>
            </div>
            <div className="service-inclusions-row">
              <div>Ongoing support on subscription</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
              <div>✓</div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Bundles / starting points */}
      <section className="section section-light">
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Typical service bundles</h2>
            <p>Starting points we can adjust around your site, budget, and timelines.</p>
          </div>
          <div className="pricing-grid services-bundles">
            <div className="pricing-card">
              <h3>School security & Wi‑Fi</h3>
              <p className="pricing-desc">For primary and high schools that need safe campuses and reliable coverage.</p>
              <ul>
                <li>CCTV on gates, corridors, and admin areas.</li>
                <li>Staff, learner, and guest Wi‑Fi networks.</li>
                <li>Access control on labs, IT rooms, and stores.</li>
                <li>Monthly support and changes as your campus grows.</li>
              </ul>
              <Link className="btn btn-outline" to="/contact">
                Discuss a school bundle
              </Link>
            </div>
            <div className="pricing-card highlighted">
              <h3>Business CCTV + access</h3>
              <p className="pricing-desc">For shops, offices, and warehouses with stock or cash on site.</p>
              <ul>
                <li>Perimeter and internal CCTV with remote viewing.</li>
                <li>Door and gate access with time rules and logs.</li>
                <li>Integration with your existing network where possible.</li>
                <li>Priority support on a monthly subscription.</li>
              </ul>
              <Link className="btn" to="/contact">
                Book a site walk‑through
              </Link>
            </div>
            <div className="pricing-card">
              <h3>Home / estate solar + security</h3>
              <p className="pricing-desc">For homes and estates that must stay secure and online in outages.</p>
              <ul>
                <li>Solar or backup for CCTV, Wi‑Fi, and gates.</li>
                <li>Cameras at entrances, driveways, and common areas.</li>
                <li>Clean, documented installs that future installers can follow.</li>
                <li>Flexible options for single homes or shared systems.</li>
              </ul>
              <Link className="btn btn-outline" to="/contact">
                Talk about your home / estate
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Service‑focused FAQ + CTA */}
      <section className="section section-light">
        <Reveal className="section-reveal">
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Common questions about installs</h3>
              <ul>
                <li>Can you reuse some of our existing cameras, Wi‑Fi, or solar hardware?</li>
                <li>Do you work with multi‑site businesses and franchises?</li>
                <li>What happens if something fails after installation?</li>
                <li>How do monthly subscriptions work compared to once‑off jobs?</li>
              </ul>
              <p style={{ marginTop: "12px" }}>
                We answer these on your first call or site visit, with a simple plan and clear pricing so there are no
                surprises.
              </p>
            </div>
            <div className="detail-card">
              <h3>Tell us about your site</h3>
              <p>
                In a short call we can usually tell you what is realistic for your building, budget, and timelines — and what we
                would do first.
              </p>
              <ul>
                <li>School, business, or home / estate?</li>
                <li>Your location in Eswatini.</li>
                <li>Which services you are interested in (CCTV, Wi‑Fi, access, solar).</li>
              </ul>
              <Link className="btn" to="/contact" style={{ marginTop: "12px" }}>
                Book a call or site visit
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
