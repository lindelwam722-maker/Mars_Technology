import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="page">
      <Helmet>
        <title>Page not found | Mars Technology Link (Pty)</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <section className="section section-light">
        <div className="section-head">
          <h2>Page not found</h2>
          <p>The page you are looking for doesn&apos;t exist or has moved.</p>
        </div>
        <div className="service-grid">
          <article className="service-card service-card-hover">
            <h3>Back to the site</h3>
            <p>Return home or go straight to contact if you need assistance.</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
              <Link className="btn" to="/">Go to homepage</Link>
              <Link className="btn btn-outline" to="/contact">Book a site visit</Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}

