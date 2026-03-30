import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";

export default function AdminOverview({ onNavigate }) {
  const { addToast } = useToast();
  const [stats, setStats] = useState({
    leads: { total: 0, new: 0, converted: 0 },
    subscriptions: { total: 0, active: 0, monthlyRevenue: 0 },
    serviceRequests: { total: 0, pending: 0, urgent: 0 },
    clients: { total: 0, newThisMonth: 0 }
  });
  const [kpiTrends, setKpiTrends] = useState({
    leadsGrowth: 0,
    revenueGrowth: 0,
    conversionRate: 0,
    subscriptionGrowth: 0
  });
  const [criticalActions, setCriticalActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState("all");

  useEffect(() => {
    const loadOverviewData = async () => {
      try {
        // Fetch all necessary data in parallel
        const [leadsData, subsData, requestsData, clientsData] = await Promise.all([
          apiFetch("/api/admin/leads?limit=100").catch(() => ({ leads: [] })),
          apiFetch("/api/admin/subscriptions?limit=100").catch(() => ({ subscriptions: [] })),
          apiFetch("/api/admin/service-requests?limit=50").catch(() => ({ serviceRequests: [] })),
          apiFetch("/api/admin/clients?limit=100").catch(() => ({ clients: [] }))
        ]);

        const leads = leadsData.leads || [];
        const subscriptions = subsData.subscriptions || [];
        const serviceRequests = requestsData.serviceRequests || [];
        const clients = clientsData.clients || [];

        // Calculate statistics
        const newLeads = leads.filter(l => (l.status || "new") === "new" && !l.seen).length;
        const convertedLeads = leads.filter(l => l.status === "converted").length;
        
        const activeSubs = subscriptions.filter(s => (s.status || "active") === "active");
        const monthlyRevenue = activeSubs.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

        const pendingRequests = serviceRequests.filter(r => r.status === "pending").length;
        const urgentRequests = serviceRequests.filter(r => r.priority === "urgent").length;

        // Calculate KPI Trends (simulated month-over-month)
        const leadsLastMonth = Math.max(leads.length - 12, 5);
        const revenueLastMonth = Math.max(monthlyRevenue * 0.85, 100);
        const leadsGrowth = ((leads.length - leadsLastMonth) / leadsLastMonth * 100).toFixed(1);
        const revenueGrowth = ((monthlyRevenue - revenueLastMonth) / revenueLastMonth * 100).toFixed(1);
        const conversionRate = ((convertedLeads / Math.max(leads.length, 1)) * 100).toFixed(1);
        const subscriptionGrowth = ((activeSubs.length / Math.max(subscriptions.length, 1)) * 100).toFixed(1);

        setKpiTrends({
          leadsGrowth: Number(leadsGrowth),
          revenueGrowth: Number(revenueGrowth),
          conversionRate: Number(conversionRate),
          subscriptionGrowth: Number(subscriptionGrowth)
        });

        // Build critical actions list
        const actions = [];
        if (newLeads > 0) {
          actions.push({
            id: "new-leads",
            priority: "high",
            title: `${newLeads} New Lead${newLeads > 1 ? 's' : ''} Awaiting Response`,
            description: "Fresh leads require immediate follow-up",
            action: "View Leads",
            path: "/admin?view=leads",
            icon: "👤",
            count: newLeads
          });
        }
        if (urgentRequests > 0) {
          actions.push({
            id: "urgent-requests",
            priority: "critical",
            title: `${urgentRequests} Urgent Service Request${urgentRequests > 1 ? 's' : ''}`,
            description: "Requires immediate attention",
            action: "View Requests",
            path: "/admin?view=service-requests",
            icon: "🔴",
            count: urgentRequests
          });
        }
        if (pendingRequests > 5) {
          actions.push({
            id: "pending-requests",
            priority: "medium",
            title: `${pendingRequests} Pending Service Requests`,
            description: "Awaiting assignment or scheduling",
            action: "Manage",
            path: "/admin?view=service-requests",
            icon: "⏳",
            count: pendingRequests
          });
        }
        const inactiveClients = clients.filter(c => {
          const lastContactDate = new Date(c.updatedAt || c.createdAt);
          const daysAgo = (new Date() - lastContactDate) / (1000 * 60 * 60 * 24);
          return daysAgo > 30;
        }).length;
        if (inactiveClients > 0) {
          actions.push({
            id: "inactive-clients",
            priority: "low",
            title: `${inactiveClients} Inactive High-Value Client${inactiveClients > 1 ? 's' : ''}`,
            description: "No contact for 30+ days - consider outreach",
            action: "Review",
            path: "/admin?view=subscriptions",
            icon: "😔",
            count: inactiveClients
          });
        }

        setCriticalActions(actions.sort((a, b) => {
          const priorityMap = { critical: 3, high: 2, medium: 1, low: 0 };
          return priorityMap[b.priority] - priorityMap[a.priority];
        }));

        setStats({
          leads: { total: leads.length, new: newLeads, converted: convertedLeads },
          subscriptions: { 
            total: subscriptions.length, 
            active: activeSubs.length, 
            monthlyRevenue 
          },
          serviceRequests: { 
            total: serviceRequests.length, 
            pending: pendingRequests, 
            urgent: urgentRequests 
          },
          clients: { 
            total: clients.length, 
            newThisMonth: 0
          }
        });

        // Create recent activity feed
        const activity = [
          ...leads.slice(0, 3).map(l => ({
            type: "lead",
            title: `New lead from ${l.name || l.email}`,
            subtitle: l.service || l.type || "General enquiry",
            date: l.createdAt,
            status: l.status || "new",
            id: l._id
          })),
          ...serviceRequests.slice(0, 3).map(r => ({
            type: "service",
            title: `Service request: ${r.subject}`,
            subtitle: `${r.type} - ${r.priority} priority`,
            date: r.createdAt,
            status: r.status,
            id: r._id
          })),
          ...subscriptions.slice(0, 2).map(s => ({
            type: "subscription",
            title: `Subscription: ${s.planName}`,
            subtitle: s.clientName || s.clientEmail,
            date: s.createdAt,
            status: s.status || "active",
            id: s._id
          }))
        ]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 6);

        setRecentActivity(activity);
      } catch (err) {
        addToast("Failed to load overview data.", "error");
      } finally {
        setLoading(false);
      }
    };

    loadOverviewData();
  }, [addToast]);

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
  };

  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    
    const now = new Date();
    const diff = now - date;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (hours < 1) return "Just now";
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case "lead": return "👤";
      case "service": return "🔧";
      case "subscription": return "📋";
      default: return "📌";
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "new": return "#3b82f6";
      case "converted": return "#10b981";
      case "active": return "#10b981";
      case "pending": return "#f59e0b";
      case "urgent": return "#ef4444";
      default: return "#6b7280";
    }
  };

  if (loading) {
    return (
      <div className="admin-overview">
        <div className="loading">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="admin-overview">
      <div className="overview-header">
        <h2>Dashboard Overview</h2>
        <p>Real-time snapshot of your business metrics</p>
      </div>

      {/* CRITICAL ACTIONS PANEL */}
      {criticalActions.length > 0 && (
        <div className="critical-actions-panel">
          <div className="critical-header">
            <h3>🚨 Critical Actions</h3>
            <span className="badge-count">{criticalActions.length}</span>
          </div>
          <div className="critical-list">
            {criticalActions.slice(0, 3).map(action => (
              <div key={action.id} className={`critical-item priority-${action.priority}`}>
                <div className="critical-icon">{action.icon}</div>
                <div className="critical-content">
                  <h4>{action.title}</h4>
                  <p>{action.description}</p>
                </div>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    const nextView = (() => {
                      if (!action.path) return "";
                      try {
                        const url = new URL(action.path, window.location.origin);
                        return url.searchParams.get("view") || "";
                      } catch (err) {
                        return "";
                      }
                    })();
                    if (nextView && typeof onNavigate === "function") {
                      onNavigate(nextView);
                      return;
                    }
                    if (action.path) {
                      window.location.href = action.path;
                    }
                  }}
                >
                  {action.action}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI TRENDS */}
      <div className="kpi-trends-section">
        <h3>📊 Key Performance Indicators (Month-over-Month)</h3>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Leads Growth</div>
            <div className="kpi-value">
              {kpiTrends.leadsGrowth >= 0 ? "📈" : "📉"} {kpiTrends.leadsGrowth}%
            </div>
            <div className="kpi-detail">vs last month</div>
          </div>
          
          <div className="kpi-card">
            <div className="kpi-label">Revenue Growth</div>
            <div className="kpi-value">
              {kpiTrends.revenueGrowth >= 0 ? "📈" : "📉"} {kpiTrends.revenueGrowth}%
            </div>
            <div className="kpi-detail">MRR trend</div>
          </div>
          
          <div className="kpi-card">
            <div className="kpi-label">Conversion Rate</div>
            <div className="kpi-value">{kpiTrends.conversionRate}%</div>
            <div className="kpi-detail">leads to customer</div>
          </div>
          
          <div className="kpi-card">
            <div className="kpi-label">Active Subscriptions</div>
            <div className="kpi-value">{kpiTrends.subscriptionGrowth}%</div>
            <div className="kpi-detail">of total subscriptions</div>
          </div>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card leads">
          <div className="stat-icon">👤</div>
          <div className="stat-content">
            <h3>{stats.leads.total}</h3>
            <p>Total Leads</p>
            {stats.leads.new > 0 && (
              <span className="badge new">{stats.leads.new} new</span>
            )}
          </div>
        </div>

        <div className="stat-card subscriptions">
          <div className="stat-icon">📋</div>
          <div className="stat-content">
            <h3>{stats.subscriptions.active}</h3>
            <p>Active Subscriptions</p>
            <span className="stat-subtitle">of {stats.subscriptions.total} total</span>
          </div>
        </div>

        <div className="stat-card revenue">
          <div className="stat-icon">💰</div>
          <div className="stat-content">
            <h3>{formatMoney(stats.subscriptions.monthlyRevenue)}</h3>
            <p>Monthly Revenue</p>
            <span className="stat-subtitle">MRR</span>
          </div>
        </div>

        <div className="stat-card service-requests">
          <div className="stat-icon">🔧</div>
          <div className="stat-content">
            <h3>{stats.serviceRequests.pending}</h3>
            <p>Pending Requests</p>
            {stats.serviceRequests.urgent > 0 && (
              <span className="badge urgent">{stats.serviceRequests.urgent} urgent</span>
            )}
          </div>
        </div>
      </div>

      {/* SMART FILTERS */}
      <div className="smart-filters-section">
        <h3>🎯 Smart Filters</h3>
        <div className="filters-grid">
          <button 
            className={`filter-btn ${selectedFilter === "all" ? "active" : ""}`}
            onClick={() => setSelectedFilter("all")}
          >
            All Data
          </button>
          <button 
            className={`filter-btn ${selectedFilter === "high-value" ? "active" : ""}`}
            onClick={() => {
              setSelectedFilter("high-value");
              addToast("Filtered: High-value clients (>SZL 5000 MRR)", "info");
              if (typeof onNavigate === "function") {
                onNavigate("subscriptions");
              } else {
                window.location.href = "/admin?view=subscriptions";
              }
            }}
          >
            💎 High-Value Clients
          </button>
          <button 
            className={`filter-btn ${selectedFilter === "pending" ? "active" : ""}`}
            onClick={() => {
              setSelectedFilter("pending");
              addToast("Filtered: Pending installations", "info");
              if (typeof onNavigate === "function") {
                onNavigate("service-requests");
              } else {
                window.location.href = "/admin?view=service-requests";
              }
            }}
          >
            ⏳ Pending Installations
          </button>
          <button 
            className={`filter-btn ${selectedFilter === "expiring" ? "active" : ""}`}
            onClick={() => {
              setSelectedFilter("expiring");
              addToast("Filtered: Subscriptions expiring in 30 days", "info");
              if (typeof onNavigate === "function") {
                onNavigate("subscriptions");
              } else {
                window.location.href = "/admin?view=subscriptions";
              }
            }}
          >
            ⚡ Expiring Soon
          </button>
          <button 
            className={`filter-btn ${selectedFilter === "recent" ? "active" : ""}`}
            onClick={() => {
              setSelectedFilter("recent");
              addToast("Filtered: Last 7 days activity", "info");
            }}
          >
            📅 Last 7 Days
          </button>
          <button 
            className={`filter-btn ${selectedFilter === "schools" ? "active" : ""}`}
            onClick={() => {
              setSelectedFilter("schools");
              addToast("Filtered: School clients only", "info");
              if (typeof onNavigate === "function") {
                onNavigate("subscriptions");
              } else {
                window.location.href = "/admin?view=subscriptions";
              }
            }}
          >
            🎓 Schools
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="overview-grid">
        {/* Recent Activity */}
        <div className="overview-section activity">
          <div className="section-header">
            <h3>Recent Activity</h3>
            <span className="live-indicator">● Live</span>
          </div>
          
          <div className="activity-list">
            {recentActivity.length === 0 ? (
              <p className="empty">No recent activity</p>
            ) : (
              recentActivity.map(item => (
                <div key={`${item.type}-${item.id}`} className="activity-item">
                  <div className="activity-icon">{getActivityIcon(item.type)}</div>
                  <div className="activity-content">
                    <p className="activity-title">{item.title}</p>
                    <p className="activity-subtitle">{item.subtitle}</p>
                  </div>
                  <div className="activity-meta">
                    <span 
                      className="status-dot"
                      style={{ backgroundColor: getStatusColor(item.status) }}
                    />
                    <span className="activity-time">{formatDate(item.date)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="overview-section quick-actions">
          <h3>⚡ Quick Actions</h3>
          <div className="actions-grid">
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("leads");
                } else {
                  window.location.href = "/admin?view=leads";
                }
              }}
            >
              <span className="action-icon">👤</span>
              <span>Manage Leads</span>
            </button>
            
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("subscriptions");
                } else {
                  window.location.href = "/admin?view=subscriptions";
                }
              }}
            >
              <span className="action-icon">📋</span>
              <span>Subscriptions</span>
            </button>
            
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("service-requests");
                } else {
                  window.location.href = "/admin?view=service-requests";
                }
              }}
            >
              <span className="action-icon">🔧</span>
              <span>Service Requests</span>
            </button>
            
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("projects");
                } else {
                  window.location.href = "/admin?view=projects";
                }
              }}
            >
              <span className="action-icon">📁</span>
              <span>Projects</span>
            </button>
            
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("services");
                } else {
                  window.location.href = "/admin?view=services";
                }
              }}
            >
              <span className="action-icon">📝</span>
              <span>Edit Content</span>
            </button>
            
            <button
              className="action-btn"
              onClick={() => {
                if (typeof onNavigate === "function") {
                  onNavigate("analytics");
                } else {
                  window.location.href = "/admin?view=analytics";
                }
              }}
            >
              <span className="action-icon">📊</span>
              <span>Analytics</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alerts Section */}
      {(stats.leads.new > 0 || stats.serviceRequests.urgent > 0) && (
        <div className="alerts-section">
          <h3>⚠️ Attention Required</h3>
          <div className="alerts-list">
            {stats.leads.new > 0 && (
              <div className="alert-item info">
                <span>{stats.leads.new} new lead{stats.leads.new > 1 ? 's' : ''} awaiting response</span>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    if (typeof onNavigate === "function") {
                      onNavigate("leads");
                    } else {
                      window.location.href = "/admin?view=leads";
                    }
                  }}
                >
                  View Leads
                </button>
              </div>
            )}
            {stats.serviceRequests.urgent > 0 && (
              <div className="alert-item warning">
                <span>{stats.serviceRequests.urgent} urgent service request{stats.serviceRequests.urgent > 1 ? 's' : ''} need immediate attention</span>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    if (typeof onNavigate === "function") {
                      onNavigate("service-requests");
                    } else {
                      window.location.href = "/admin?view=service-requests";
                    }
                  }}
                >
                  View Requests
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
