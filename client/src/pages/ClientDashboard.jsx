import { Helmet } from "react-helmet-async";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";
import { getPlanTemplate, normalizePlanTemplates } from "../lib/planTemplates.js";
import ServiceRequestForm from "../components/ServiceRequestForm.jsx";
import PaymentHistory from "../components/PaymentHistory.jsx";

export default function ClientDashboard() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [profile, setProfile] = useState({ name: "", email: "", clientType: "home" });
  const [loading, setLoading] = useState(true);
  const [subscriptions, setSubscriptions] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [templateMap, setTemplateMap] = useState(null);
  const [showServiceRequest, setShowServiceRequest] = useState(false);
  const [serviceRequests, setServiceRequests] = useState([]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    apiFetch("/api/auth/me")
      .then((data) => {
        if (!isMounted) return null;
        if (data?.user) {
          setProfile({
            name: data.user.name || "",
            email: data.user.email || "",
            clientType: data.user.clientType || "home"
          });
        }
        return apiFetch("/api/client/subscriptions");
      })
      .then((data) => {
        if (!isMounted) return;
        setSubscriptions(Array.isArray(data?.subscriptions) ? data.subscriptions : []);
        return apiFetch("/api/client/service-requests");
      })
      .then((data) => {
        if (!isMounted) return;
        setServiceRequests(Array.isArray(data?.serviceRequests) ? data.serviceRequests : []);
      })
      .catch(() => {
        if (!isMounted) return;
        addToast("Session expired. Please sign in again.", "error");
        navigate("/client");
      })
      .finally(() => {
        if (!isMounted) return;
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    apiFetch("/api/content/planTemplates")
      .then((data) => {
        if (!isMounted) return;
        setTemplateMap(normalizePlanTemplates(data?.templates));
      })
      .catch(() => null);
    return () => {
      isMounted = false;
    };
  }, []);

  // Auto-logout on page leave and inactivity timeout (20 minutes)
  useEffect(() => {
    const timeoutMinutes = 20;
    const timeoutMs = timeoutMinutes * 60 * 1000;
    let lastActivity = Date.now();

    const markActivity = () => {
      lastActivity = Date.now();
    };

    // Inactivity check interval
    const interval = setInterval(() => {
      if (Date.now() - lastActivity > timeoutMs) {
        onLogout();
        addToast("You were signed out due to inactivity.", "info");
      }
    }, 60 * 1000);

    // Auto-logout when page visibility changes (user leaves tab/window)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // User left the tab - logout
        onLogout();
        addToast("You were logged out because you left the client portal.", "info");
      }
    };

    // Auto-logout when page is being unloaded/closed
    const handleBeforeUnload = () => {
      apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    };

    window.addEventListener("mousemove", markActivity);
    window.addEventListener("keydown", markActivity);
    window.addEventListener("click", markActivity);
    window.addEventListener("scroll", markActivity);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener("mousemove", markActivity);
      window.removeEventListener("keydown", markActivity);
      window.removeEventListener("click", markActivity);
      window.removeEventListener("scroll", markActivity);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  const summary = useMemo(() => {
    const active = subscriptions.filter((s) => (s.status || "active") === "active");
    const totalMonthly = active.reduce((sum, sub) => {
      const gross = Number(sub.amount) || 0;
      const fuel = Number(sub.fuelDeduction) || 0;
      const net = Math.max(gross - fuel, 0);
      return sum + net;
    }, 0);
    const totalFuel = active.reduce((sum, sub) => sum + Math.max(Number(sub.fuelDeduction) || 0, 0), 0);
    const totalPaid = subscriptions.reduce((sum, sub) => sum + Math.max(Number(sub.totalPaid) || 0, 0), 0);
    const nextBilling = [...active]
      .filter((s) => s.nextBillingDate)
      .sort((a, b) => new Date(a.nextBillingDate) - new Date(b.nextBillingDate))[0];
    return {
      activeCount: active.length,
      totalMonthly,
      totalFuel,
      totalPaid,
      nextBilling
    };
  }, [subscriptions]);

  const template = useMemo(
    () => getPlanTemplate(profile.clientType, templateMap || undefined),
    [profile.clientType, templateMap]
  );

  const coverageRows = useMemo(() => {
    const rows = [];
    subscriptions.forEach((sub) => {
      const effectiveType = sub.clientType || profile.clientType || "home";
      if (effectiveType !== "school") return;
      const students = Array.isArray(sub.coveredStudents) ? sub.coveredStudents : [];
      students.forEach((student, idx) => {
        const name = student?.name || String(student || "").trim();
        if (!name) return;
        rows.push({
          id: `${sub._id || "sub"}-${idx}-${name}`,
          name,
          grade: student?.grade || "",
          studentId: student?.studentId || "",
          planName: sub.planName || "Subscription",
          serviceAddress: sub.serviceAddress || ""
        });
      });
    });
    return rows;
  }, [subscriptions, profile.clientType]);

  const hasCoverage = profile.clientType === "school" || coverageRows.length > 0;

  const formatDate = (value) => {
    if (!value) return "Not scheduled";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not scheduled";
    return date.toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" });
  };

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
  };

  const onLogout = () => {
    apiFetch("/api/auth/logout", { method: "POST" })
      .catch(() => null)
      .finally(() => navigate("/client"));
  };

  const formatClientType = (value) => {
    const key = String(value || "").toLowerCase();
    if (!key) return "General";
    const labels = {
      school: "School",
      home: "Home",
      company: "Company",
      ngo: "NGO",
      other: "Other"
    };
    return labels[key] || "General";
  };

  const getLockInDetails = (sub) => {
    const startValue = sub.startDate || sub.createdAt;
    const termMonths = Number(sub.minimumTermMonths) || 24;
    if (!startValue) return null;
    const start = new Date(startValue);
    if (Number.isNaN(start.getTime())) return null;
    const lockEnd = new Date(start);
    lockEnd.setMonth(lockEnd.getMonth() + termMonths);
    const now = new Date();
    if (Number.isNaN(lockEnd.getTime())) return null;
    const monthsRemainingRaw =
      (lockEnd.getFullYear() - now.getFullYear()) * 12 + (lockEnd.getMonth() - now.getMonth());
    const monthsRemaining =
      lockEnd <= now ? 0 : Math.max(0, lockEnd.getDate() < now.getDate() ? monthsRemainingRaw - 1 : monthsRemainingRaw);
    return { lockEnd, monthsRemaining };
  };

  return (
    <div className="page client-dashboard-page">
      <Helmet>
        <title>Client Dashboard | Mars Technology Link (Pty)</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <section className="client-dashboard-hero">
        <div>
          <p className="client-dashboard-eyebrow">Client dashboard</p>
          <h1>{profile.name ? `Welcome back, ${profile.name}.` : "Welcome back."}</h1>
          <p>Review subscriptions, service status, and upcoming maintenance in one place.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={onLogout}>
          Sign out
        </button>
      </section>

      {loading ? (
        <div className="client-dashboard-loading">Loading your workspace...</div>
      ) : (
        <>
          <div className="client-dashboard-tabs" role="tablist" aria-label="Dashboard sections">
            <button
              type="button"
              className={activeTab === "overview" ? "client-dashboard-tab active" : "client-dashboard-tab"}
              onClick={() => setActiveTab("overview")}
              aria-selected={activeTab === "overview"}
              role="tab"
            >
              Overview
            </button>
            {hasCoverage && (
              <button
                type="button"
                className={activeTab === "coverage" ? "client-dashboard-tab active" : "client-dashboard-tab"}
                onClick={() => setActiveTab("coverage")}
                aria-selected={activeTab === "coverage"}
                role="tab"
              >
                Coverage
              </button>
            )}
            <button
              type="button"
              className={activeTab === "service" ? "client-dashboard-tab active" : "client-dashboard-tab"}
              onClick={() => setActiveTab("service")}
              aria-selected={activeTab === "service"}
              role="tab"
            >
              Service Requests
            </button>
            <button
              type="button"
              className={activeTab === "payments" ? "client-dashboard-tab active" : "client-dashboard-tab"}
              onClick={() => setActiveTab("payments")}
              aria-selected={activeTab === "payments"}
              role="tab"
            >
              Payment History
            </button>
          </div>

          {activeTab === "overview" && (
            <div className="client-dashboard-grid">
              <div className="client-dashboard-card highlight">
                <h3>Active subscriptions</h3>
                <p className="value">{summary.activeCount}</p>
                <p className="hint">
                  {summary.activeCount === 0 ? "No active subscriptions yet." : "Live service plans and bundles."}
                </p>
              </div>
              <div className="client-dashboard-card">
                <h3>Next billing date</h3>
                <p className="value">
                  {summary.nextBilling ? formatDate(summary.nextBilling.nextBillingDate) : "Not scheduled"}
                </p>
                <p className="hint">
                  {summary.nextBilling ? summary.nextBilling.planName : "We will notify you when scheduled."}
                </p>
              </div>
              <div className="client-dashboard-card">
                <h3>Fuel deductions</h3>
                <p className="value">
                  {formatMoney(summary.totalFuel, summary.nextBilling?.currency || "SZL")}
                </p>
                <p className="hint">Across active subscriptions</p>
              </div>
              <div className="client-dashboard-card">
                <h3>Monthly total</h3>
                <p className="value">
                  {formatMoney(summary.totalMonthly, summary.nextBilling?.currency || "SZL")}
                </p>
                <p className="hint">After fuel deductions</p>
              </div>
              <div className="client-dashboard-card">
                <h3>Paid to date</h3>
                <p className="value">
                  {summary.totalPaid > 0
                    ? formatMoney(summary.totalPaid, summary.nextBilling?.currency || "SZL")
                    : "Not reported"}
                </p>
                <p className="hint">Across all subscriptions</p>
              </div>
              <div className="client-dashboard-card">
                <h3>Service Requests</h3>
                <p className="value">{serviceRequests.length}</p>
                <p className="hint">Active and recent requests</p>
              </div>
              {subscriptions.length === 0 && (
                <div className="client-dashboard-card">
                  <h3>Suggested plan</h3>
                  <p className="value">
                    {formatMoney(template.amount, template.currency)}
                  </p>
                  <p className="hint">{template.planName}</p>
                  <p className="meta">{template.tagline}</p>
                  <p className="meta">Services: {template.services.join(", ")}</p>
                  <p className="meta">
                    Minimum term: {template.minimumTermMonths} months
                  </p>
                </div>
              )}
              <div className="client-dashboard-card wide">
                <h3>Subscription overview</h3>
                {subscriptions.length === 0 ? (
                  <p className="hint">No subscriptions found for this account yet.</p>
                ) : (
                  <div className="client-subscription-list">
                    {subscriptions.map((sub) => {
                      const effectiveType = sub.clientType || profile.clientType || "home";
                      return (
                        <div key={sub._id} className="client-subscription-item">
                          <div>
                            <p className="title">{sub.planName}</p>
                            <p className="meta">
                              {sub.serviceAddress || "Service location on file"}
                            </p>
                            <p className="meta">Client type: {formatClientType(effectiveType)}</p>
                            {Array.isArray(sub.services) && sub.services.length > 0 && (
                              <p className="meta">Services: {sub.services.join(", ")}</p>
                            )}
                            {effectiveType === "school" && Array.isArray(sub.coveredStudents) && sub.coveredStudents.length > 0 && (
                              <div className="client-student-list">
                                <p className="meta">Students covered ({sub.coveredStudents.length})</p>
                                <div className="client-student-chips">
                                  {sub.coveredStudents.map((student, idx) => (
                                    <span key={`${sub._id}-student-${idx}`} className="client-student-chip">
                                      {student?.name || String(student)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="client-subscription-aside">
                            {(() => {
                              const lockIn = getLockInDetails(sub);
                              if (!lockIn) return null;
                              const label = lockIn.monthsRemaining > 0
                                ? `Contract lock-in: ${lockIn.monthsRemaining} month${lockIn.monthsRemaining === 1 ? "" : "s"} remaining (until ${formatDate(lockIn.lockEnd)})`
                                : `Contract lock-in complete (since ${formatDate(lockIn.lockEnd)})`;
                              return <span className="meta">{label}</span>;
                            })()}
                            <span className={`status status-${sub.status || "active"}`}>{sub.status || "active"}</span>
                            {Number(sub.fuelDeduction) > Number(sub.amount) && (
                              <span className="status status-warning">Fuel exceeds amount</span>
                            )}
                            <span className="amount">
                              {formatMoney(sub.amount, sub.currency || "SZL")} / {sub.interval || "month"}
                            </span>
                            <span className="meta">
                              Fuel deduction: {formatMoney(sub.fuelDeduction || 0, sub.currency || "SZL")}
                            </span>
                            <span className="meta">
                              Net: {formatMoney(Math.max((Number(sub.amount) || 0) - (Number(sub.fuelDeduction) || 0), 0), sub.currency || "SZL")}
                            </span>
                            {Number(sub.totalPaid) > 0 && (
                              <span className="meta">Paid to date: {formatMoney(sub.totalPaid, sub.currency || "SZL")}</span>
                            )}
                            {sub.lastPaymentDate && (
                              <span className="meta">Last payment: {formatDate(sub.lastPaymentDate)}</span>
                            )}
                            <span className="meta">Next billing: {formatDate(sub.nextBillingDate)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button type="button" className="btn btn-ghost">Request billing update</button>
                <button 
                  type="button" 
                  className="btn" 
                  onClick={() => setShowServiceRequest(true)}
                >
                  New Service Request
                </button>
              </div>
            </div>
          )}

          {activeTab === "coverage" && (
            <div className="client-coverage">
              <div className="client-coverage-header">
                <div>
                  <h3>Coverage roster</h3>
                  <p className="hint">Students included under your school subscriptions.</p>
                </div>
                <div className="client-coverage-summary">
                  <div>
                    <span className="label">Students</span>
                    <span className="value">{coverageRows.length}</span>
                  </div>
                  <div>
                    <span className="label">Plans</span>
                    <span className="value">
                      {new Set(coverageRows.map((row) => row.planName)).size}
                    </span>
                  </div>
                </div>
              </div>
              {coverageRows.length === 0 ? (
                <p className="hint">No student coverage has been added yet. Ask MTL to load your roster.</p>
              ) : (
                <div className="client-coverage-table">
                  <div className="client-coverage-row header">
                    <span>Student</span>
                    <span>Grade</span>
                    <span>ID</span>
                    <span>Plan</span>
                    <span>Location</span>
                  </div>
                  {coverageRows.map((row) => (
                    <div key={row.id} className="client-coverage-row">
                      <span>{row.name}</span>
                      <span>{row.grade || "N/A"}</span>
                      <span>{row.studentId || "N/A"}</span>
                      <span>{row.planName}</span>
                      <span>{row.serviceAddress || "Service location on file"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "service" && (
            <div className="client-service-requests">
              <div className="client-service-header">
                <div>
                  <h3>Service Requests</h3>
                  <p className="hint">Your maintenance, repair, and upgrade requests.</p>
                </div>
                <button 
                  type="button" 
                  className="btn" 
                  onClick={() => setShowServiceRequest(true)}
                >
                  New Request
                </button>
              </div>
              {serviceRequests.length === 0 ? (
                <div className="empty-state">
                  <p>No service requests yet. Submit your first request to get started.</p>
                </div>
              ) : (
                <div className="service-requests-list">
                  {serviceRequests.map((request) => (
                    <div key={request._id} className="service-request-card">
                      <div className="service-request-header">
                        <div className="service-request-info">
                          <h4>{request.subject}</h4>
                          <p className="type">{request.type}</p>
                        </div>
                        <div className="service-request-meta">
                          <span className={`priority priority-${request.priority}`}>
                            {request.priority}
                          </span>
                          <span className={`status status-${request.status}`}>
                            {request.status}
                          </span>
                          <span className="date">{formatDate(request.createdAt)}</span>
                        </div>
                      </div>
                      <div className="service-request-content">
                        <p>{request.description}</p>
                        {request.location && (
                          <p className="location">📍 {request.location}</p>
                        )}
                        {request.preferredDate && (
                          <p className="preferred-date">
                            📅 Preferred: {formatDate(request.preferredDate)}
                            {request.preferredTime && ` at ${request.preferredTime}`}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "payments" && (
            <PaymentHistory clientId={profile.email} />
          )}
        </>
      )}
      {showServiceRequest && (
        <ServiceRequestForm 
          onClose={() => setShowServiceRequest(false)}
          onSubmit={(response) => {
            setServiceRequests(prev => [response.serviceRequest, ...prev]);
            addToast("Service request submitted successfully.", "success");
          }}
        />
      )}
    </div>
  );
}
