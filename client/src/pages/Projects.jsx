import { Helmet } from "react-helmet-async";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api.js";
import Breadcrumbs from "../components/Breadcrumbs.jsx";
import Reveal from "../components/Reveal.jsx";
import { SkeletonProjectGrid } from "../components/Skeleton.jsx";

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState("loading");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("featured");

  useEffect(() => {
    apiFetch("/api/projects")
      .then((data) => {
        const items = Array.isArray(data.projects) ? [...data.projects] : [];
        items.sort((a, b) => {
          const af = a.featured ? 1 : 0;
          const bf = b.featured ? 1 : 0;
          return bf - af;
        });
        setProjects(items);
        setStatus("ready");
      })
      .catch(() => {
        setProjects([]);
        setStatus("error");
      });
  }, []);

  const availableServices = useMemo(() => {
    const set = new Set();
    projects.forEach((p) => {
      (p.services || []).forEach((s) => {
        if (s) set.add(s);
      });
    });
    return Array.from(set).sort();
  }, [projects]);

  const visibleProjects = useMemo(() => {
    if (serviceFilter === "all") return projects;
    return projects.filter((p) => (p.services || []).includes(serviceFilter));
  }, [projects, serviceFilter]);

  const sortedProjects = useMemo(() => {
    const items = [...visibleProjects];
    const getDateScore = (project) => {
      const raw = project.completedAt || project.createdAt || project.updatedAt;
      const time = raw ? Date.parse(raw) : 0;
      return Number.isNaN(time) ? 0 : time;
    };
    const getImpactScore = (project) => {
      const metricsScore = project.metrics?.length ? project.metrics.length : 0;
      const outcomeScore = project.outcome ? 2 : 0;
      const featuredScore = project.featured ? 1 : 0;
      return metricsScore + outcomeScore + featuredScore;
    };
    items.sort((a, b) => {
      if (sortBy === "newest") return getDateScore(b) - getDateScore(a);
      if (sortBy === "impact") return getImpactScore(b) - getImpactScore(a);
      if (sortBy === "featured") {
        const af = a.featured ? 1 : 0;
        const bf = b.featured ? 1 : 0;
        if (bf !== af) return bf - af;
        return getDateScore(b) - getDateScore(a);
      }
      return 0;
    });
    return items;
  }, [visibleProjects, sortBy]);

  const featuredProject = useMemo(
    () => projects.find((p) => p.featured) || projects[0],
    [projects]
  );

  const featuredCount = useMemo(
    () => projects.filter((p) => p.featured).length,
    [projects]
  );

  return (
    <div className="page">
      <Helmet>
        <title>Projects | Mars Technology Link (Pty)</title>
        <meta name="description" content="Explore recent CCTV, Wi-Fi, access control, and solar installations." />
      </Helmet>

      <section className="section projects-hero">
        <Breadcrumbs items={[{ label: "Projects" }]} />
        <div className="projects-hero-grid">
          <Reveal className="projects-hero-copy">
            <p className="eyebrow">Proof in the installs</p>
            <h1>Projects that secure, connect, and power real sites.</h1>
            <p>
              From schools and estates to multi-site businesses, we deploy integrated systems that
              reduce downtime and deliver measurable outcomes.
            </p>
            <div className="projects-hero-stats">
              <div>
                <strong>{status === "ready" ? projects.length : "—"}</strong>
                <span>Installs delivered</span>
              </div>
              <div>
                <strong>{status === "ready" ? availableServices.length : "—"}</strong>
                <span>Services covered</span>
              </div>
              <div>
                <strong>{status === "ready" ? featuredCount : "—"}</strong>
                <span>Featured outcomes</span>
              </div>
            </div>
            <div className="projects-hero-actions">
              <a className="btn" href="#projects-gallery">Explore projects</a>
              <a className="btn btn-outline" href="/contact">Book a site visit</a>
            </div>
          </Reveal>
          <Reveal className="projects-hero-visual">
            <div className="project-spotlight">
              {featuredProject ? (
                <>
                  <div className="project-spotlight-media">
                    {featuredProject.imageUrl ? (
                      <img src={featuredProject.imageUrl} alt={featuredProject.title} loading="lazy" />
                    ) : (
                      <div className="project-spotlight-placeholder" />
                    )}
                  </div>
                  <div className="project-spotlight-body">
                    <p className="spotlight-label">Featured project</p>
                    <h3>{featuredProject.title}</h3>
                    <p>{featuredProject.summary}</p>
                    <div className="spotlight-meta">
                      <span>{featuredProject.location || "Eswatini"}</span>
                      <span>{featuredProject.metrics?.[0] || "Integrated deployment"}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="project-spotlight-body">
                  <p className="spotlight-label">Featured project</p>
                  <h3>New installs coming soon</h3>
                  <p>Once your team publishes projects, they will appear here with imagery and outcomes.</p>
                </div>
              )}
            </div>
            <div className="project-spotlight-strip">
              {projects.slice(0, 3).map((project) => (
                <div key={project._id} className="spotlight-pill">
                  <span>{project.title}</span>
                  <small>{project.services?.[0] || "Integrated"}</small>
                </div>
              ))}
              {projects.length === 0 && (
                <div className="spotlight-pill">
                  <span>Multi-site security refresh</span>
                  <small>Featured soon</small>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section section-light projects-body" id="projects-gallery">
        <Reveal className="projects-toolbar">
          <div>
            <h2>Project gallery</h2>
            <p>Filter by service and browse the latest installs.</p>
          </div>
          {status === "ready" && projects.length > 0 && (
            <div className="project-filters project-filters-modern">
              <label>
                Service
                <select
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                >
                  <option value="all">All services</option>
                  {availableServices.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Sort by
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="featured">Featured first</option>
                  <option value="newest">Newest</option>
                  <option value="impact">Highest impact</option>
                </select>
              </label>
              <div className="project-chips" role="list">
                <button
                  type="button"
                  className={`chip${serviceFilter === "all" ? " is-active" : ""}`}
                  onClick={() => setServiceFilter("all")}
                >
                  All
                </button>
                {availableServices.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={`chip${serviceFilter === name ? " is-active" : ""}`}
                    onClick={() => setServiceFilter(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Reveal>

        {status === "loading" && <SkeletonProjectGrid count={6} />}
        {status === "error" && (
          <div className="project-grid">
            <div className="project-card empty">
              <h3>Unable to load projects</h3>
              <p>Please try again later.</p>
            </div>
          </div>
        )}
        {status === "ready" && projects.length === 0 && (
          <div className="project-grid">
            <div className="project-card empty">
              <h3>No projects yet</h3>
              <p>Add your first project from the admin dashboard.</p>
            </div>
          </div>
        )}
        {status === "ready" && projects.length > 0 && visibleProjects.length === 0 && (
          <div className="project-grid">
            <div className="project-card empty">
              <h3>No projects for this service yet</h3>
              <p>Try another filter or add more projects from the admin dashboard.</p>
            </div>
          </div>
        )}
        {status === "ready" && visibleProjects.length > 0 && (
          <Reveal className="projects-grid-reveal">
            <div className="project-grid project-grid-immersive">
              {sortedProjects.map((project, index) => {
                const impactLine = project.outcome || project.metrics?.[1];
                return (
                <article
                  key={project._id}
                  className={`project-card project-card-hover project-card-immersive${project.featured ? " is-featured" : ""}`}
                  style={{ "--delay": `${index * 80}ms` }}
                >
                  {project.imageUrl && (
                    <div className="project-media">
                      <img src={project.imageUrl} alt={project.title} loading="lazy" />
                    </div>
                  )}
                  <div className="project-content">
                    <div className="project-header">
                      <h3>{project.title}</h3>
                      {project.featured && <span className="project-tag">Featured</span>}
                    </div>
                    <p>{project.summary}</p>
                    {impactLine && <p className="project-impact">{impactLine}</p>}
                    <div className="project-meta">
                      <span>{project.metrics?.[0] || project.location}</span>
                      <span>{project.services?.[0] || "Integrated systems"}</span>
                    </div>
                    {project.services?.length > 0 && (
                      <div className="project-badges">
                        {project.services.map((svc) => (
                          <span key={svc} className="badge">{svc}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  {project.metrics?.length > 1 && (
                    <ul className="metric-list">
                      {project.metrics.slice(1).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </article>
              )})}
            </div>
          </Reveal>
        )}
      </section>
    </div>
  );
}
