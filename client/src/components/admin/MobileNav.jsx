import { useState } from "react";

export default function MobileNav({ view, setView, onLogout, allowedViews }) {
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { id: "overview", label: "Overview", icon: "O" },
    { id: "leads", label: "Leads", icon: "L" },
    { id: "projects", label: "Projects", icon: "P" },
    { id: "subscriptions", label: "Subscriptions", icon: "S" },
    { id: "payments", label: "Payments", icon: "$" },
    { id: "service-requests", label: "Service Requests", icon: "R" },
    { id: "analytics", label: "Analytics", icon: "A" },
    { id: "notifications", label: "Notifications", icon: "N" },
    { id: "services", label: "Services", icon: "V" },
    { id: "pricing", label: "Pricing", icon: "$" },
    { id: "planTemplates", label: "Plan Templates", icon: "T" },
    { id: "faq", label: "FAQ & Help", icon: "?" },
    { id: "users", label: "Team", icon: "U" }
  ];

  const visibleItems = allowedViews
    ? navItems.filter((item) => allowedViews.has(item.id))
    : navItems;

  const handleNavigate = (newView) => {
    setView(newView);
    setIsOpen(false);
  };

  return (
    <>
      {/* Mobile Header */}
      <div className="mobile-admin-header">
        <button
          className="mobile-menu-toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none">
            {isOpen ? (
              <path d="M18 6L6 18M6 6l12 12" />
            ) : (
              <path d="M3 12h18M3 6h18M3 18h18" />
            )}
          </svg>
        </button>
        <span className="mobile-title">Mars Technology</span>
        <div className="mobile-actions">
          <button className="btn btn-sm btn-ghost" onClick={onLogout}>
            Log out
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isOpen && (
        <div className="mobile-nav-overlay" onClick={() => setIsOpen(false)}>
          <nav className="mobile-nav-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-nav-header">
              <h3>Admin Portal</h3>
              <button className="mobile-nav-close" onClick={() => setIsOpen(false)}>
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mobile-nav-items">
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  className={`mobile-nav-item ${view === item.id ? "active" : ""}`}
                  onClick={() => handleNavigate(item.id)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="mobile-nav-footer">
              <button className="btn btn-outline btn-full" onClick={onLogout}>
                Log out
              </button>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}



