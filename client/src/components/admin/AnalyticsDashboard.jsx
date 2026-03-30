import { useState, useEffect, useMemo } from "react";
import { apiFetch } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";

export default function AnalyticsDashboard() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState("30d");
  const [data, setData] = useState({
    series: {
      leads: [],
      subscriptions: [],
      revenue: []
    },
    metrics: {},
    recent: {
      leads: [],
      subscriptions: [],
      payments: []
    }
  });

  useEffect(() => {
    const loadAnalytics = async () => {
      setLoading(true);
      try {
        const response = await apiFetch(`/api/admin/analytics?range=${timeRange}`);
        setData({
          series: response.series || { leads: [], subscriptions: [], revenue: [] },
          metrics: response.metrics || {},
          recent: response.recent || { leads: [], subscriptions: [], payments: [] }
        });
      } catch (err) {
        addToast("Failed to load analytics data.", "error");
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, [timeRange, addToast]);

  const formatMoney = (value, currency = "SZL") => {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value) || 0);
    } catch (err) {
      return `${Number(value) || 0} ${currency || ""}`.trim();
    }
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "2-digit"
    });
  };

  const analytics = useMemo(() => {
    const metrics = data.metrics || {};
    const leadTrends = data.series?.leads || [];
    const revenueTrends = data.series?.revenue || [];
    return {
      totalLeads: Number(metrics.totalLeads || 0),
      newLeads: Number(metrics.newLeads || 0),
      convertedLeads: Number(metrics.convertedLeads || 0),
      leadConversionRate: Number(metrics.leadConversionRate || 0),
      totalSubscriptions: Number(metrics.totalSubscriptions || 0),
      activeSubscriptions: Number(metrics.activeSubscriptions || 0),
      monthlyRecurringRevenue: Number(metrics.monthlyRecurringRevenue || 0),
      totalRevenue: Number(
        metrics.netRevenue !== undefined ? metrics.netRevenue : metrics.totalRevenue || 0
      ),
      averageRevenuePerUser: Number(metrics.averageRevenuePerUser || 0),
      leadTrends,
      revenueTrends
    };
  }, [data]);

  if (loading) {
    return <div className="loading">Loading analytics...</div>;
  }

  return (
    <div className="analytics-dashboard">
      <div className="analytics-header">
        <h2>Analytics Dashboard</h2>
        <div className="analytics-controls">
          <select 
            value={timeRange} 
            onChange={(e) => setTimeRange(e.target.value)}
            className="time-range-select"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="metrics-grid">
        <div className="metric-card">
          <h3>Total Leads</h3>
          <span className="metric-value">{analytics.totalLeads}</span>
          <span className="metric-change positive">+{analytics.newLeads} new</span>
        </div>
        
        <div className="metric-card">
          <h3>Conversion Rate</h3>
          <span className="metric-value">{analytics.leadConversionRate}%</span>
          <span className="metric-change">{analytics.convertedLeads} converted</span>
        </div>

        <div className="metric-card">
          <h3>Active Subscriptions</h3>
          <span className="metric-value">{analytics.activeSubscriptions}</span>
          <span className="metric-change">of {analytics.totalSubscriptions} total</span>
        </div>

        <div className="metric-card">
          <h3>MRR</h3>
          <span className="metric-value">{formatMoney(analytics.monthlyRecurringRevenue)}</span>
          <span className="metric-change">Monthly recurring</span>
        </div>

        <div className="metric-card">
          <h3>ARPU</h3>
          <span className="metric-value">{formatMoney(analytics.averageRevenuePerUser)}</span>
          <span className="metric-change">Avg revenue per user</span>
        </div>

        <div className="metric-card">
          <h3>Total Revenue</h3>
          <span className="metric-value">{formatMoney(analytics.totalRevenue)}</span>
          <span className="metric-change">Selected period</span>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-grid">
        <div className="chart-card">
          <h3>Lead Trends</h3>
          <div className="chart-container">
            {analytics.leadTrends.length > 0 ? (
              <div className="simple-chart">
                {analytics.leadTrends.map((day) => {
                  const max = Math.max(...analytics.leadTrends.map(d => d.total || 0), 1);
                  return (
                    <div key={day.date} className="chart-bar-group">
                      <div className="chart-bar" style={{ height: `${((day.total || 0) / max) * 100}%` }} />
                      <span className="chart-label">{formatDate(day.date)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="no-data">No lead data available</p>
            )}
          </div>
        </div>

        <div className="chart-card">
          <h3>Revenue Trends</h3>
          <div className="chart-container">
            {analytics.revenueTrends.length > 0 ? (
              <div className="simple-chart">
                {analytics.revenueTrends.map((day) => {
                  const max = Math.max(
                    ...analytics.revenueTrends.map(d => (d.netAmount ?? d.amount) || 0),
                    1
                  );
                  return (
                    <div key={day.date} className="chart-bar-group">
                      <div
                        className="chart-bar revenue"
                        style={{ height: `${(((day.netAmount ?? day.amount) || 0) / max) * 100}%` }}
                      />
                      <span className="chart-label">{formatDate(day.date)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="no-data">No revenue data available</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="activity-grid">
        <div className="activity-card">
          <h3>Recent Leads</h3>
          <div className="activity-list">
            {data.recent.leads.slice(0, 5).map(lead => (
              <div key={lead._id} className="activity-item">
                <div className="activity-info">
                  <span className="activity-name">{lead.name || lead.email}</span>
                  <span className="activity-date">{formatDate(lead.createdAt)}</span>
                </div>
                <span className={`status status-${lead.status || "new"}`}>
                  {lead.status || "new"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="activity-card">
          <h3>Recent Subscriptions</h3>
          <div className="activity-list">
            {data.recent.subscriptions.slice(0, 5).map(sub => (
              <div key={sub._id} className="activity-item">
                <div className="activity-info">
                  <span className="activity-name">{sub.planName}</span>
                  <span className="activity-date">{formatDate(sub.createdAt)}</span>
                </div>
                <span className={`status status-${sub.status || "active"}`}>
                  {sub.status || "active"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="activity-card">
          <h3>Recent Payments</h3>
          <div className="activity-list">
            {data.recent.payments.length === 0 && (
              <p className="no-data">No payments in this period</p>
            )}
            {data.recent.payments.slice(0, 5).map(payment => (
              <div key={payment._id} className="activity-item">
                <div className="activity-info">
                  <span className="activity-name">{payment.clientName || payment.clientEmail || "Payment"}</span>
                  <span className="activity-date">{formatDate(payment.paidAt)}</span>
                </div>
                <span className={`status status-${payment.status || "paid"}`}>
                  {formatMoney(payment.amount, payment.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
