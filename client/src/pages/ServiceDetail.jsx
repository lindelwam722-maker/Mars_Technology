import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { services as defaultServices } from "../data/services.js";
import { apiFetch } from "../lib/api.js";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";
import ServiceIcon from "../components/ServiceIcon.jsx";

export default function ServiceDetail() {
  const { slug } = useParams();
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

  const service = services.find((item) => item.slug === slug);

  if (!service) {
    return (
      <div className="page">
        <section className="section section-light">
          <Breadcrumbs items={[{ label: "Services", to: "/services" }, { label: "Not found" }]} />
          <h2>Service not found</h2>
          <Link className="btn" to="/services">Back to services</Link>
        </section>
      </div>
    );
  }

  const galleryImages = (() => {
    const slug = service.slug || "";
    if (slug.includes("cctv")) {
      return [
        "https://images.unsplash.com/photo-1621905167918-48416bd8575a?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1558008258-3256797b43f3?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?w=900&h=600&fit=crop&q=80"
      ];
    }
    if (slug.includes("wifi") || slug.includes("wi-fi")) {
      return [
        "https://images.unsplash.com/photo-1516321318423-f06f70570ec0?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1517244864778-5ee2fda3db5e?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1518773553398-650c184e0bb3?w=900&h=600&fit=crop&q=80"
      ];
    }
    if (slug.includes("access")) {
      return [
        "https://images.unsplash.com/photo-1557821552-17105176677c?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=900&h=600&fit=crop&q=80"
      ];
    }
    if (slug.includes("solar")) {
      return [
        "https://images.unsplash.com/photo-1513664641685-6655ad8ae931?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=900&h=600&fit=crop&q=80",
        "https://images.unsplash.com/photo-1509395062183-67c5ad6faff9?w=900&h=600&fit=crop&q=80"
      ];
    }
    return [
      "https://images.unsplash.com/photo-1552664730-d307ca884978?w=900&h=600&fit=crop&q=80",
      "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=900&h=600&fit=crop&q=80",
      "https://images.unsplash.com/photo-1558008258-3256797b43f3?w=900&h=600&fit=crop&q=80"
    ];
  })();

  return (
    <div className="page">
      <Helmet>
        <title>{service.title} | Mars Technology Link (Pty)</title>
        <meta name="description" content={service.summary} />
      </Helmet>
      <section className="section section-light">
        <Breadcrumbs items={[{ label: "Services", to: "/services" }, { label: service.title }]} />
        <Reveal className="section-reveal">
          <div className="section-head">
            <p className="eyebrow">{service.tag}</p>
            <h2>{service.title}</h2>
            <p>{service.summary}</p>
            {service.iconKey && <ServiceIcon iconKey={service.iconKey} className="detail-icon" />}
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>What you get</h3>
              <ul>
                {(service.highlights || []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="detail-card">
              <h3>Ideal for</h3>
              <p>Retail, offices, warehouses, and residential estates looking for reliable, documented installations.</p>
              <Link className="btn" to="/contact">Book a site visit</Link>
            </div>
          </div>
        </Reveal>
      </section>
      {galleryImages.length > 0 && (
        <section className="section-white">
          <Reveal className="section-reveal">
            <div className="section-head">
              <h2>Examples of our {service.title.toLowerCase()} work</h2>
              <p>Real‑world installs showing the level of finish and coverage you can expect.</p>
            </div>
            <div className="service-detail-gallery">
              {galleryImages.map((src) => (
                <figure key={src} className="service-detail-photo">
                  <img src={src} alt={`${service.title} example`} loading="lazy" />
                </figure>
              ))}
            </div>
          </Reveal>
        </section>
      )}
    </div>
  );
}
