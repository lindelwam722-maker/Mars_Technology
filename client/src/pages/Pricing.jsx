import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { plans as defaultPlans } from "../data/pricing.js";
import { apiFetch } from "../lib/api.js";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";

export default function Pricing() {
  const [plans, setPlans] = useState(defaultPlans);

  useEffect(() => {
    apiFetch("/api/content/pricing")
      .then((data) => {
        if (Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="page">
      <Helmet>
        <title>Pricing & Plans | Mars Technology Link (Pty)</title>
        <meta name="description" content="Monthly subscription plans for CCTV, Wi-Fi, access control, and solar. For schools, business, and homes." />
      </Helmet>
      <section className="section section-light">
        <Breadcrumbs items={[{ label: "Pricing" }]} />
        <Reveal className="section-reveal">
          <div className="section-head">
            <h2>Monthly plans</h2>
            <p>One subscription covers installation (once), hardware as per plan, and ongoing support. Choose what fits your site and segment.</p>
          </div>
          <div className="pricing-grid">
            {plans.map((plan) => (
              <article key={plan.id} className={`pricing-card ${plan.highlighted ? "highlighted" : ""}`}>
                <h3>{plan.name}</h3>
                <p className="pricing-desc">{plan.description}</p>
                <div>
                  <span className="price">{plan.price}</span>
                  <span>{plan.period}</span>
                </div>
                <ul>
                  {(plan.features || []).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link to="/contact" className="btn">{plan.cta}</Link>
              </article>
            ))}
          </div>
          <p style={{ textAlign: "center", marginTop: "32px", color: "var(--text-muted)" }}>
            All plans include site assessment. Need a custom quote? <Link to="/contact" style={{ color: "var(--primary)", fontWeight: 600 }}>Contact us</Link>.
          </p>
        </Reveal>
      </section>
    </div>
  );
}
