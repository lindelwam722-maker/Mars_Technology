import { Helmet } from "react-helmet-async";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";
import { SkeletonLeadList } from "../components/Skeleton.jsx";
import { clientTypeOptions, getPlanTemplate, normalizePlanTemplates } from "../lib/planTemplates.js";
import AdminOverview from "../components/admin/AdminOverview.jsx";
import AdminServiceRequests from "../components/admin/AdminServiceRequests.jsx";
import AnalyticsDashboard from "../components/admin/AnalyticsDashboard.jsx";
import AdminPayments from "../components/admin/AdminPayments.jsx";
import BulkOperations from "../components/admin/BulkOperations.jsx";
import NotificationManagement from "../components/admin/NotificationManagement.jsx";
import MobileNav from "../components/admin/MobileNav.jsx";
import { exportSubscriptionsToCSV, exportLeadsToCSV, exportClientsToCSV, exportServiceRequestsToCSV } from "../lib/exportUtils.js";

const emptyProject = {
  title: "",
  location: "",
  summary: "",
  services: "",
  metrics: "",
  imageUrl: "",
  outcome: "",
  featured: false,
  imageFile: null
};

const emptyAdmin = { name: "", email: "", password: "", role: "operations" };
const emptyBootstrap = { token: "", name: "", email: "", password: "" };
const ADMIN_ROLE_OPTIONS = [
  { value: "super", label: "Super Admin" },
  { value: "operations", label: "Operations" },
  { value: "finance", label: "Finance" }
];
const emptySubscription = {
  clientName: "",
  clientEmail: "",
  externalId: "",
  planName: "",
  clientType: "home",
  status: "active",
  amount: "",
  fuelDeduction: "",
  totalPaid: "",
  lastPaymentDate: "",
  minimumTermMonths: 24,
  currency: "SZL",
  interval: "month",
  nextBillingDate: "",
  startDate: "",
  serviceAddress: "",
  coveredStudents: "",
  services: ""
};

export default function Admin() {
  const { addToast } = useToast();
  const [authState, setAuthState] = useState("checking");
  const [creds, setCreds] = useState({ email: "", password: "" });
  const [status, setStatus] = useState("idle");
  const [leads, setLeads] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(emptyProject);
  const [projectStatus, setProjectStatus] = useState("idle");
  const [editingId, setEditingId] = useState(null);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [subscriptions, setSubscriptions] = useState([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsPage, setSubsPage] = useState(1);
  const [subsTotalPages, setSubsTotalPages] = useState(1);
  const [subsSearchInput, setSubsSearchInput] = useState("");
  const [subsSearch, setSubsSearch] = useState("");
  const [subsForm, setSubsForm] = useState(emptySubscription);
  const [subsEditingId, setSubsEditingId] = useState(null);
  const [subsSaving, setSubsSaving] = useState(false);
  const [subsImportText, setSubsImportText] = useState("");
  const [subsImportRecords, setSubsImportRecords] = useState(null);
  const [subsImportStatus, setSubsImportStatus] = useState("idle");
  const [subsImportResult, setSubsImportResult] = useState(null);
  const [clients, setClients] = useState([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsPage, setClientsPage] = useState(1);
  const [clientsTotalPages, setClientsTotalPages] = useState(1);
  const [clientsSearchInput, setClientsSearchInput] = useState("");
  const [clientsSearch, setClientsSearch] = useState("");
  const [clientForm, setClientForm] = useState({
    name: "",
    email: "",
    clientType: "home",
    emailVerified: false
  });
  const [clientEditingId, setClientEditingId] = useState(null);
  const [clientSaving, setClientSaving] = useState(false);
  const subsFormRef = useRef(null);
  const clientFormRef = useRef(null);
  const logoutInProgressRef = useRef(false);
  const isAuthedRef = useRef(false);
  const onLogoutRef = useRef(null);
  const [newAdmin, setNewAdmin] = useState(emptyAdmin);
  const [adminStatus, setAdminStatus] = useState("idle");
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState("");
  const [adminRoleUpdating, setAdminRoleUpdating] = useState({});
  const [bootstrap, setBootstrap] = useState(emptyBootstrap);
  const [bootstrapStatus, setBootstrapStatus] = useState("idle");
  const [bootstrapError, setBootstrapError] = useState("");
  const [mode, setMode] = useState("login");
  const [allowBootstrap, setAllowBootstrap] = useState(true);
  const [bootstrapChecked, setBootstrapChecked] = useState(false);
  const [view, setView] = useState("overview");
  const [leadTypeFilter, setLeadTypeFilter] = useState("all");
  const [leadStatusFilter, setLeadStatusFilter] = useState("all");
  const [content, setContent] = useState({ services: [], plans: [], faqItems: [], planTemplates: [] });
  const [contentHistory, setContentHistory] = useState({ services: [], pricing: [], faq: [], planTemplates: [] });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, projectId: null, projectTitle: "" });
  const [restoreDialog, setRestoreDialog] = useState({ open: false, type: null });
  const [contentLoaded, setContentLoaded] = useState({ services: false, pricing: false, faq: false, planTemplates: false });
  const [contentLoading, setContentLoading] = useState({ services: false, pricing: false, faq: false, planTemplates: false });
  const [contentSaving, setContentSaving] = useState({ services: false, pricing: false, faq: false, planTemplates: false });
  const [contentEditIndex, setContentEditIndex] = useState(null);
  const [contentEditForm, setContentEditForm] = useState(null);
  const [leadNotesEditId, setLeadNotesEditId] = useState(null);
  const [leadNotesDraft, setLeadNotesDraft] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showBootstrapPassword, setShowBootstrapPassword] = useState(false);
  const [loginEmailError, setLoginEmailError] = useState("");
  const [bootstrapEmailError, setBootstrapEmailError] = useState("");
  const urlSyncRef = useRef(false);

  const newLeadsList = leads.filter((l) => (l.status || "new") === "new" && !l.seen);
  const newLeadCount = newLeadsList.length;
  const [profile, setProfile] = useState({ id: "", name: "", email: "", role: "super" });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("admin-dark-mode");
      return saved ? JSON.parse(saved) : false;
    }
    return false;
  });

  const toggleDarkMode = () => {
    setIsDarkMode(prev => {
      const newMode = !prev;
      localStorage.setItem("admin-dark-mode", JSON.stringify(newMode));
      document.documentElement.setAttribute("data-admin-theme", newMode ? "dark" : "light");
      return newMode;
    });
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", isDarkMode ? "dark" : "light");
  }, [isDarkMode]);
  const [focusedLeadId, setFocusedLeadId] = useState(null);
  const [replyLeadId, setReplyLeadId] = useState(null);
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replySending, setReplySending] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthed = authState === "authenticated";
  const isCheckingAuth = authState === "checking";

  const viewTitles = {
    overview: "Overview",
    leads: "Leads",
    projects: "Projects",
    subscriptions: "Subscriptions",
    payments: "Payments",
    "service-requests": "Service Requests",
    analytics: "Analytics",
    notifications: "Notifications",
    users: "Team",
    services: "Services",
    pricing: "Pricing",
    faq: "FAQ & Help",
    planTemplates: "Plan Templates"
  };
  const adminRole = profile.role || "super";
  const isSuperAdmin = adminRole === "super";
  const canManageSubscriptions = adminRole === "super" || adminRole === "finance";
  const canEditClients = adminRole === "super" || adminRole === "operations";
  const roleViewMap = {
    super: [
      "overview",
      "leads",
      "projects",
      "subscriptions",
      "payments",
      "service-requests",
      "analytics",
      "notifications",
      "users",
      "services",
      "pricing",
      "faq",
      "planTemplates"
    ],
    operations: ["overview", "leads", "service-requests", "subscriptions", "notifications"],
    finance: ["overview", "subscriptions", "payments", "analytics"]
  };
  const viewAliases = {
    content: "services",
    clients: "subscriptions",
    plantemplates: "planTemplates"
  };
  const allViews = new Set([
    "overview",
    "leads",
    "projects",
    "subscriptions",
    "payments",
    "service-requests",
    "analytics",
    "notifications",
    "users",
    "services",
    "pricing",
    "faq",
    "planTemplates"
  ]);
  const allowedViews = new Set(roleViewMap[adminRole] || roleViewMap.super);
  const normalizeView = (value) => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "overview";
    const alias = viewAliases[trimmed.toLowerCase()] || trimmed;
    return allViews.has(alias) ? alias : "overview";
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const queryView = normalizeView(params.get("view"));
    const nextView = allowedViews.has(queryView) ? queryView : "overview";
    if (nextView !== view) {
      urlSyncRef.current = true;
      setView(nextView);
    }
  }, [location.search, allowedViews, view]);

  useEffect(() => {
    if (!allowedViews.has(view)) {
      setView("overview");
    }
  }, [adminRole, allowedViews, view]);

  useEffect(() => {
    if (urlSyncRef.current) {
      urlSyncRef.current = false;
      return;
    }
    const params = new URLSearchParams(location.search);
    const currentRaw = params.get("view");
    const currentNormalized = normalizeView(currentRaw);
    const desired = view === "overview" ? "" : view;

    if (currentNormalized === view) {
      if ((desired === "" && !currentRaw) || (desired !== "" && currentRaw === desired)) {
        return;
      }
    }

    if (desired) {
      params.set("view", desired);
    } else {
      params.delete("view");
    }
    const nextSearch = params.toString();
    const nextUrl = nextSearch ? `/admin?${nextSearch}` : "/admin";
    navigate(nextUrl, { replace: false });
  }, [view, location.search, navigate]);

  const envLabel = import.meta.env.MODE === "production" ? "Production" : "Development";
  const templateMap = useMemo(() => normalizePlanTemplates(content.planTemplates), [content.planTemplates]);
  const activeTemplate = getPlanTemplate(subsForm.clientType, templateMap);
  const isValidEmail = (value) => {
    if (!value) return false;
    return /\S+@\S+\.\S+/.test(value);
  };

  useEffect(() => {
    let isMounted = true;
    apiFetch("/api/admin/bootstrap/status")
      .then((data) => {
        if (!isMounted) return;
        setAllowBootstrap(Boolean(data?.allowBootstrap));
      })
      .catch(() => {
        if (!isMounted) return;
        setAllowBootstrap(false);
      })
      .finally(() => {
        if (!isMounted) return;
        setBootstrapChecked(true);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!bootstrapChecked) return; // Wait for bootstrap check to complete
    
    let isMounted = true;
    
    // Check if user is already authenticated
    apiFetch("/api/admin/me")
      .then((data) => {
        if (!isMounted) return;
        if (data?.admin) {
          updateProfile(data.admin);
          setAuthState("authenticated");
        } else {
          setAuthState("unauthenticated");
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        // Any error means not authenticated
        setAuthState("unauthenticated");
      });
    
    return () => {
      isMounted = false;
    };
  }, [bootstrapChecked]);

  const updateProfile = (admin) => {
    if (!admin) {
      setProfile({ id: "", name: "", email: "", role: "super" });
      return;
    }
    setProfile({
      id: admin.id || admin._id || "",
      name: admin.name || "",
      email: admin.email || "",
      role: admin.role || "super"
    });
  };

  const adminFetch = async (path, options = {}) => {
    const opts = {
      ...options,
      headers: { ...options.headers }
    };
    try {
      return await apiFetch(path, opts);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        addToast("Session expired. Please sign in again.", "error");
      }
      throw err;
    }
  };

  const [loginAttempts, setLoginAttempts] = useState(0);

  const onLogin = async (e) => {
    e.preventDefault();
    setStatus("loading");

    try {
      const data = await apiFetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds)
      });
      if (data?.admin) {
        updateProfile(data.admin);
      }
      setAuthState("authenticated");
      setStatus("success");
      setLoginAttempts(0);
      setView("overview");
      setNotificationsOpen(false);
      setFocusedLeadId(null);
      addToast("Signed in successfully.", "success");
      try {
        const me = await apiFetch("/api/admin/me");
        if (me?.admin) {
          updateProfile(me.admin);
        }
      } catch {
        // ignore profile errors
      }
    } catch (err) {
      setStatus("error");
      setLoginAttempts((prev) => prev + 1);
      addToast("Sign in failed. Check credentials.", "error");
    }
  };

  const loadLeads = async ({ type = leadTypeFilter, status = leadStatusFilter } = {}) => {
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (type && type !== "all") params.set("type", type);
    if (status && status !== "all") params.set("status", status);

    try {
      const data = await adminFetch(`/api/admin/leads?${params.toString()}`);
      setLeads(data.leads || []);
    } catch (err) {
      if (err?.status !== 401) setLeads([]);
      throw err;
    }
  };

  const loadProjects = async () => {
    const data = await adminFetch("/api/admin/projects");
    setProjects(data.projects || []);
  };

  const loadSubscriptions = async ({ page = subsPage, search = subsSearch } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "20");
    if (search) params.set("search", search);
    const data = await adminFetch(`/api/admin/subscriptions?${params.toString()}`);
    setSubscriptions(data.subscriptions || []);
    setSubsTotalPages(data.totalPages || 1);
  };

  const loadClients = async ({ page = clientsPage, search = clientsSearch } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "20");
    if (search) params.set("search", search);
    const data = await adminFetch(`/api/admin/clients?${params.toString()}`);
    setClients(data.clients || []);
    setClientsTotalPages(data.totalPages || 1);
  };

  const getInitials = (nameOrEmail) => {
    if (!nameOrEmail) return "A";
    const name = nameOrEmail.trim();
    if (!name) return "A";
    const parts = name.split(" ");
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  // Sync isAuthed to ref so event handlers can access current value
  useEffect(() => {
    isAuthedRef.current = isAuthed;
  }, [isAuthed]);

  // Auto-logout on page leave and inactivity timeout (20 minutes) - same as client portal
  useEffect(() => {
    const timeoutMinutes = 20;
    const timeoutMs = timeoutMinutes * 60 * 1000;
    let lastActivity = Date.now();

    const markActivity = () => {
      lastActivity = Date.now();
    };

    // Inactivity check interval
    const interval = setInterval(() => {
      if (Date.now() - lastActivity > timeoutMs && isAuthedRef.current && onLogoutRef.current) {
        onLogoutRef.current();
        addToast("You were signed out due to inactivity.", "info");
      }
    }, 60 * 1000);

    // Auto-logout when page visibility changes (user leaves tab/window)
    const handleVisibilityChange = () => {
      if (document.hidden && isAuthedRef.current && onLogoutRef.current) {
        // User left the tab - logout
        onLogoutRef.current();
        addToast("You were logged out because you left the admin portal.", "info");
      }
    };

    // Auto-logout when page is being unloaded/closed
    const handleBeforeUnload = () => {
      if (isAuthedRef.current) {
        apiFetch("/api/admin/logout", { method: "POST" }).catch(() => null);
      }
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
  }, [addToast]);

  useEffect(() => {
    if (!isAuthed) return;
    setLeadsLoading(true);
    loadLeads()
      .then(() => setLeadsLoading(false))
      .catch((err) => {
        if (err?.status !== 401) {
          setLeads([]);
          setLeadsLoading(false);
        }
      });
    loadProjects().catch(() => setProjects([]));
  }, [isAuthed]);

  useEffect(() => {
    if (!isAuthed || view !== "subscriptions" || !canManageSubscriptions) return;
    setSubsLoading(true);
    loadSubscriptions({ page: subsPage, search: subsSearch })
      .catch(() => setSubscriptions([]))
      .finally(() => setSubsLoading(false));
  }, [isAuthed, view, subsPage, subsSearch, canManageSubscriptions]);

  useEffect(() => {
    if (!isAuthed || view !== "subscriptions") return;
    if (!canManageSubscriptions) {
      setSubsLoading(false);
      setSubscriptions([]);
    }
  }, [isAuthed, view, canManageSubscriptions]);

  useEffect(() => {
    if (!isAuthed || view !== "subscriptions") return;
    setClientsLoading(true);
    loadClients({ page: clientsPage, search: clientsSearch })
      .catch(() => setClients([]))
      .finally(() => setClientsLoading(false));
  }, [isAuthed, view, clientsPage, clientsSearch]);

  useEffect(() => {
    if (!isAuthed || view !== "users") return;
    loadAdminUsers();
  }, [isAuthed, view, isSuperAdmin]);

  const loadContent = async (type) => {
    const key =
      type === "services"
        ? "services"
        : type === "pricing"
          ? "pricing"
          : type === "faq"
            ? "faq"
            : "planTemplates";
    if (contentLoading[key]) return;
    setContentLoading((prev) => ({ ...prev, [key]: true }));
    try {
      const data = await adminFetch(`/api/admin/content/${type}`);
      const list =
        type === "services"
          ? data.services
          : type === "pricing"
            ? data.plans
            : type === "faq"
              ? data.faqItems
              : data.templates;
      setContent((prev) => ({
        ...prev,
        ...(type === "services" && { services: Array.isArray(list) ? list : [] }),
        ...(type === "pricing" && { plans: Array.isArray(list) ? list : [] }),
        ...(type === "faq" && { faqItems: Array.isArray(list) ? list : [] }),
        ...(type === "planTemplates" && { planTemplates: Array.isArray(list) ? list : [] })
      }));
      const history = Array.isArray(data.history) ? data.history : [];
      setContentHistory((prev) => ({
        ...prev,
        ...(type === "services" && { services: history }),
        ...(type === "pricing" && { pricing: history }),
        ...(type === "faq" && { faq: history }),
        ...(type === "planTemplates" && { planTemplates: history })
      }));
      setContentLoaded((prev) => ({ ...prev, [key]: true }));
    } catch (err) {
      if (err?.status !== 401) addToast("Failed to load content.", "error");
    } finally {
      setContentLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  useEffect(() => {
    if (!isAuthed) return;
    if (view === "services" && !contentLoaded.services) loadContent("services");
    if (view === "pricing" && !contentLoaded.pricing) loadContent("pricing");
    if (view === "faq" && !contentLoaded.faq) loadContent("faq");
    if (view === "planTemplates" && !contentLoaded.planTemplates) loadContent("planTemplates");
    if (view === "subscriptions" && !contentLoaded.planTemplates) loadContent("planTemplates");
  }, [
    isAuthed,
    view,
    contentLoaded.services,
    contentLoaded.pricing,
    contentLoaded.faq,
    contentLoaded.planTemplates
  ]);

  useEffect(() => {
    setContentEditIndex(null);
    setContentEditForm(null);
    setLeadNotesEditId(null);
    setLeadNotesDraft("");
    setSubsEditingId(null);
    setSubsForm(emptySubscription);
    setSubsImportStatus("idle");
    setSubsImportResult(null);
    setSubsImportRecords(null);
    setClientEditingId(null);
    setClientForm({ name: "", email: "", clientType: "home", emailVerified: false });
  }, [view]);

  useEffect(() => {
    if (!focusedLeadId || view !== "leads") return;
    const el = document.querySelector(`.lead-card-focus-anchor-${focusedLeadId}`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const timeout = setTimeout(() => setFocusedLeadId(null), 2000);
    return () => clearTimeout(timeout);
  }, [focusedLeadId, view]);

  const saveContent = async (type) => {
    const key =
      type === "services"
        ? "services"
        : type === "pricing"
          ? "pricing"
          : type === "faq"
            ? "faq"
            : "planTemplates";

    // If there's an in-progress edit for this view, merge it into the list before saving.
    let services = content.services;
    let plans = content.plans;
    let faqItems = content.faqItems;
    let templates = content.planTemplates;
    if (contentEditIndex !== null && contentEditForm) {
      if (type === "services" && view === "services") {
        const next = [...services];
        next[contentEditIndex] = contentEditForm;
        services = next;
      } else if (type === "pricing" && view === "pricing") {
        const next = [...plans];
        next[contentEditIndex] = contentEditForm;
        plans = next;
      } else if (type === "faq" && view === "faq") {
        const next = [...faqItems];
        next[contentEditIndex] = contentEditForm;
        faqItems = next;
      } else if (type === "planTemplates" && view === "planTemplates") {
        const next = [...templates];
        next[contentEditIndex] = contentEditForm;
        templates = next;
      }
    }

    const body =
      type === "services"
        ? { services }
        : type === "pricing"
          ? { plans }
          : type === "faq"
            ? { faqItems }
            : { templates };
    setContentSaving((prev) => ({ ...prev, [key]: true }));
    try {
      const data = await adminFetch(`/api/admin/content/${type}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      addToast("Content saved.", "success");
      const history = Array.isArray(data.history) ? data.history : [];
      setContentHistory((prev) => ({
        ...prev,
        ...(type === "services" && { services: history }),
        ...(type === "pricing" && { pricing: history }),
        ...(type === "faq" && { faq: history }),
        ...(type === "planTemplates" && { planTemplates: history })
      }));
    } catch (err) {
      if (err?.status !== 401) addToast("Failed to save content.", "error");
    } finally {
      setContentSaving((prev) => ({ ...prev, [key]: false }));
    }
  };

  const resetProjectForm = () => {
    setProject(emptyProject);
    setEditingId(null);
    setShowProjectForm(false);
  };

  const restoreLastContentVersion = (type) => {
    const key =
      type === "services"
        ? "services"
        : type === "pricing"
          ? "pricing"
          : type === "faq"
            ? "faq"
            : "planTemplates";
    const historyList = contentHistory[key] || [];
    if (!historyList.length) return;
    const latest = historyList[0];
    if (!latest?.data) return;

    setRestoreDialog({ open: true, type });
  };

  const confirmRestoreContent = async () => {
    if (!restoreDialog.type) return;
    const type = restoreDialog.type;
    const key =
      type === "services"
        ? "services"
        : type === "pricing"
          ? "pricing"
          : type === "faq"
            ? "faq"
            : "planTemplates";
    const historyList = contentHistory[key] || [];
    if (!historyList.length) {
      setRestoreDialog({ open: false, type: null });
      return;
    }
    const latest = historyList[0];
    if (!latest?.data) {
      setRestoreDialog({ open: false, type: null });
      return;
    }

    if (type === "services") {
      setContent((prev) => ({ ...prev, services: latest.data }));
    } else if (type === "pricing") {
      setContent((prev) => ({ ...prev, plans: latest.data }));
    } else if (type === "faq") {
      setContent((prev) => ({ ...prev, faqItems: latest.data }));
    } else {
      setContent((prev) => ({ ...prev, planTemplates: latest.data }));
    }

    await saveContent(type);
    setRestoreDialog({ open: false, type: null });
  };

  const onProjectSubmit = async (e) => {
    e.preventDefault();
    setProjectStatus("loading");

    const formData = new FormData();
    formData.append("title", project.title);
    formData.append("location", project.location);
    formData.append("summary", project.summary);
    formData.append("services", project.services);
    formData.append("metrics", project.metrics);
    formData.append("imageUrl", project.imageUrl);
    formData.append("outcome", project.outcome);
    formData.append("featured", project.featured);
    if (project.imageFile) {
      formData.append("image", project.imageFile);
    }

    try {
      if (editingId) {
        await adminFetch(`/api/projects/${editingId}`, { method: "PUT", body: formData });
      } else {
        await adminFetch("/api/projects", { method: "POST", body: formData });
      }
      setProjectStatus("success");
      resetProjectForm();
      await loadProjects();
      addToast("Project saved.", "success");
    } catch (err) {
      setProjectStatus("error");
      addToast("Unable to save project.", "error");
    }
  };

  const onEdit = (item) => {
    setEditingId(item._id);
    setShowProjectForm(true);
    setProject({
      title: item.title || "",
      location: item.location || "",
      summary: item.summary || "",
      services: (item.services || []).join(", "),
      metrics: (item.metrics || []).join(", "),
      imageUrl: item.imageUrl || "",
      outcome: item.outcome || "",
      featured: Boolean(item.featured),
      imageFile: null
    });
  };

  const requestDeleteProject = (project) => {
    setDeleteDialog({
      open: true,
      projectId: project._id,
      projectTitle: project.title || ""
    });
  };

  const cancelDeleteProject = () => {
    setDeleteDialog({ open: false, projectId: null, projectTitle: "" });
  };

  const confirmDeleteProject = async () => {
    if (!deleteDialog.projectId) return;
    try {
      await adminFetch(`/api/projects/${deleteDialog.projectId}`, { method: "DELETE" });
      await loadProjects();
      addToast("Project moved to deleted. You can restore it from this list.", "success");
    } catch (err) {
      addToast("Unable to delete project.", "error");
    } finally {
      setDeleteDialog({ open: false, projectId: null, projectTitle: "" });
    }
  };

  const onRestoreProject = async (id) => {
    try {
      await adminFetch(`/api/projects/${id}/restore`, { method: "POST" });
      await loadProjects();
      addToast("Project restored.", "success");
    } catch (err) {
      addToast("Unable to restore project.", "error");
    }
  };

  const loadAdminUsers = async () => {
    if (!isSuperAdmin) {
      setAdminUsers([]);
      setAdminUsersError("Only super admins can manage team roles.");
      return;
    }
    setAdminUsersLoading(true);
    setAdminUsersError("");
    try {
      const data = await adminFetch("/api/admin/users");
      setAdminUsers(Array.isArray(data.admins) ? data.admins : []);
    } catch (err) {
      if (err?.status !== 401) {
        setAdminUsersError(err?.message || "Unable to load admin users.");
      }
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const onCreateAdmin = async (e) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      addToast("Only super admins can create admin accounts.", "error");
      return;
    }
    setAdminStatus("loading");

    try {
      await adminFetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAdmin)
      });
      setNewAdmin(emptyAdmin);
      setAdminStatus("success");
      addToast("Admin created.", "success");
      await loadAdminUsers();
    } catch (err) {
      setAdminStatus("error");
      addToast("Unable to create admin.", "error");
    }
  };

  const onUpdateAdminRole = async (adminId, nextRole) => {
    if (!adminId || !nextRole) return;
    if (!isSuperAdmin) {
      addToast("Only super admins can update roles.", "error");
      return;
    }
    setAdminRoleUpdating((prev) => ({ ...prev, [adminId]: true }));
    try {
      const data = await adminFetch(`/api/admin/users/${adminId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole })
      });
      const updated = data?.admin;
      if (updated?.id || updated?._id) {
        const updatedId = String(updated.id || updated._id);
        setAdminUsers((prev) =>
          prev.map((admin) =>
            String(admin._id) === updatedId
              ? { ...admin, role: updated.role || admin.role }
              : admin
          )
        );
        if (String(profile.id) === updatedId) {
          updateProfile({ ...profile, role: updated.role || profile.role });
        }
      }
      addToast("Role updated. The user will need to sign in again for changes to apply.", "success");
    } catch (err) {
      addToast(err?.message || "Unable to update role.", "error");
    } finally {
      setAdminRoleUpdating((prev) => {
        const next = { ...prev };
        delete next[adminId];
        return next;
      });
    }
  };

  const onBootstrap = async (e) => {
    e.preventDefault();
    if (bootstrapChecked && !allowBootstrap) {
      const message = "Sign up is disabled on this environment.";
      setBootstrapStatus("error");
      setBootstrapError(message);
      addToast(message, "error");
      return;
    }
    setBootstrapStatus("loading");
    setBootstrapError("");

    try {
      await apiFetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bootstrap)
      });
      setBootstrapStatus("success");
      setBootstrapError("");
      setBootstrap(emptyBootstrap);
      setMode("login");
      addToast("Admin created. You can sign in now.", "success");
    } catch (err) {
      setBootstrapStatus("error");
      const message = err?.message || "Unable to create admin.";
      setBootstrapError(message);
      addToast(message, "error");
    }
  };

  const onLogout = () => {
    // Prevent multiple simultaneous logout calls
    if (logoutInProgressRef.current) {
      return;
    }
    logoutInProgressRef.current = true;
    
    apiFetch("/api/admin/logout", { method: "POST" }).catch(() => null).finally(() => {
      logoutInProgressRef.current = false;
    });
    setLeads([]);
    setProjects([]);
    setLeadTypeFilter("all");
    setLeadStatusFilter("all");
    setAdminUsers([]);
    setAdminUsersError("");
    setAdminStatus("idle");
    setNewAdmin(emptyAdmin);
    setView("overview");
    setMode("login");
    setStatus("idle");
    setNotificationsOpen(false);
    setFocusedLeadId(null);
    setAuthState("unauthenticated");
    addToast("Logged out.", "success");
  };

  // Keep ref updated with latest onLogout function
  useEffect(() => {
    onLogoutRef.current = onLogout;
  }, [onLogout]);

  const onLeadStatusChange = async (leadId, nextStatus) => {
    try {
      await adminFetch(`/api/admin/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      await loadLeads();
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to update lead status.", "error");
    }
  };

  const onLeadNotesSave = async (leadId) => {
    try {
      await adminFetch(`/api/admin/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: leadNotesDraft })
      });
      setLeadNotesEditId(null);
      setLeadNotesDraft("");
      await loadLeads();
      addToast("Notes saved.", "success");
    } catch (err) {
      if (err?.status !== 401) addToast("Unable to save notes.", "error");
    }
  };

  const onLeadFiltersChange = async (nextType, nextStatus) => {
    const type = nextType ?? leadTypeFilter;
    const status = nextStatus ?? leadStatusFilter;
    setLeadTypeFilter(type);
    setLeadStatusFilter(status);
    setLeadsLoading(true);
    try {
      await loadLeads({ type, status });
    } finally {
      setLeadsLoading(false);
    }
  };

  const onStartLeadReply = (lead) => {
    setReplyLeadId(lead._id);
    setReplySubject(`Re: ${lead.service || lead.topic || "your enquiry"}`);
    setReplyBody(
      `Hi ${lead.name || ""},\n\nThank you for reaching out. We have received your request and will follow up with you shortly.\n\nBest regards,\nMars Technology Link team`
    );
  };

  const onCancelLeadReply = () => {
    setReplyLeadId(null);
    setReplySubject("");
    setReplyBody("");
  };

  const onSendLeadReply = async (lead) => {
    if (!replySubject.trim() || !replyBody.trim()) {
      addToast("Reply subject and message cannot be empty.", "error");
      return;
    }

    setReplySending(true);
    try {
      await adminFetch(`/api/admin/leads/${lead._id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: replySubject.trim(), message: replyBody.trim() })
      });

      await onLeadStatusChange(lead._id, "in_progress");
      setReplyLeadId(null);
      setReplySubject("");
      setReplyBody("");
      addToast("Reply sent to lead via email.", "success");
      await loadLeads();
    } catch (err) {
      addToast(err?.message || "Failed to send reply.", "error");
    } finally {
      setReplySending(false);
    }
  };

  const formatInputDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 10);
  };

  const formatShortDate = (value) => {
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

  const formatStudentLine = (student) => {
    if (!student) return "";
    if (typeof student === "string") return student;
    const name = String(student.name || "").trim();
    if (!name) return "";
    const grade = String(student.grade || "").trim();
    const studentId = String(student.studentId || "").trim();
    const parts = [name];
    if (grade) parts.push(grade);
    if (studentId) parts.push(studentId);
    return parts.join(" | ");
  };

  const parseStudentLines = (value) => {
    if (!value) return [];
    return String(value)
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, grade, studentId] = line.split("|").map((part) => part.trim());
        if (!name) return null;
        const entry = { name };
        if (grade) entry.grade = grade;
        if (studentId) entry.studentId = studentId;
        return entry;
      })
      .filter(Boolean);
  };

  const getLockInDetails = (sub) => {
    const startValue = sub.startDate || sub.createdAt;
    const termMonths = Number(sub.minimumTermMonths) || 24;
    if (!startValue) return null;
    const start = new Date(startValue);
    if (Number.isNaN(start.getTime())) return null;
    const lockEnd = new Date(start);
    lockEnd.setMonth(lockEnd.getMonth() + termMonths);
    if (Number.isNaN(lockEnd.getTime())) return null;
    const now = new Date();
    const monthsRemainingRaw =
      (lockEnd.getFullYear() - now.getFullYear()) * 12 + (lockEnd.getMonth() - now.getMonth());
    const monthsRemaining =
      lockEnd <= now ? 0 : Math.max(0, lockEnd.getDate() < now.getDate() ? monthsRemainingRaw - 1 : monthsRemainingRaw);
    return { lockEnd, monthsRemaining };
  };

  const parseCsv = (text) => {
    const lines = String(text || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      const record = {};
      headers.forEach((header, idx) => {
        record[header] = values[idx] ?? "";
      });
      if (record.services) {
        record.services = String(record.services)
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (!record.coveredStudents && record.students) {
        record.coveredStudents = record.students;
      }
      if (record.coveredStudents) {
        record.coveredStudents = String(record.coveredStudents)
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name) => ({ name }));
      }
      if (record.clientType) {
        record.clientType = String(record.clientType).toLowerCase();
      }
      if (record.amount) {
        record.amount = Number(record.amount) || 0;
      }
      if (record.fuelDeduction) {
        record.fuelDeduction = Number(record.fuelDeduction) || 0;
      }
      if (record.totalPaid) {
        record.totalPaid = Number(record.totalPaid) || 0;
      }
      if (record.minimumTermMonths) {
        record.minimumTermMonths = Number(record.minimumTermMonths) || 24;
      }
      return record;
    });
  };

  const onSubsCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const records = parseCsv(text);
      setSubsImportRecords(records);
      setSubsImportText(JSON.stringify(records, null, 2));
    };
    reader.readAsText(file);
  };

  const onSubsSearch = (e) => {
    e.preventDefault();
    setSubsPage(1);
    setSubsSearch(subsSearchInput.trim());
  };

  const onClientsSearch = (e) => {
    e.preventDefault();
    setClientsPage(1);
    setClientsSearch(clientsSearchInput.trim());
  };

  const onClientEdit = (client) => {
    setClientEditingId(client._id);
    setClientForm({
      name: client.name || "",
      email: client.email || "",
      clientType: client.clientType || "home",
      emailVerified: Boolean(client.emailVerified)
    });
    setTimeout(() => {
      clientFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const onClientSave = async (e) => {
    e.preventDefault();
    if (!canEditClients) {
      addToast("Only operations or super admins can update clients.", "error");
      return;
    }
    if (!clientEditingId) return;
    if (!clientForm.email) {
      addToast("Client email is required.", "error");
      return;
    }
    setClientSaving(true);
    try {
      await adminFetch(`/api/admin/clients/${clientEditingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailVerified: clientForm.emailVerified,
          clientType: clientForm.clientType || "home"
        })
      });
      addToast("Client updated.", "success");
      setClientEditingId(null);
      setClientForm({ name: "", email: "", clientType: "home", emailVerified: false });
      await loadClients({ page: clientsPage, search: clientsSearch });
    } catch (err) {
      addToast(err?.message || "Unable to update client.", "error");
    } finally {
      setClientSaving(false);
    }
  };

  const resetSubsForm = () => {
    setSubsForm(emptySubscription);
    setSubsEditingId(null);
  };

  const applyPlanTemplate = () => {
    const template = getPlanTemplate(subsForm.clientType, templateMap);
    setSubsForm((prev) => ({
      ...prev,
      planName: template.planName,
      services: template.services.join(", "),
      amount: template.amount,
      interval: template.interval,
      minimumTermMonths: template.minimumTermMonths,
      currency: template.currency
    }));
    addToast("Plan defaults applied.", "success");
  };

  const onSubsEdit = (sub) => {
    setSubsEditingId(sub._id);
    setSubsForm({
      clientName: sub.clientName || "",
      clientEmail: sub.clientEmail || "",
      externalId: sub.externalId || "",
      planName: sub.planName || "",
      clientType: sub.clientType || "home",
      status: sub.status || "active",
      amount: sub.amount ?? "",
      fuelDeduction: sub.fuelDeduction ?? "",
      totalPaid: sub.totalPaid ?? "",
      lastPaymentDate: formatInputDate(sub.lastPaymentDate),
      minimumTermMonths: sub.minimumTermMonths ?? 24,
      currency: sub.currency || "SZL",
      interval: sub.interval || "month",
      nextBillingDate: formatInputDate(sub.nextBillingDate),
      startDate: formatInputDate(sub.startDate),
      serviceAddress: sub.serviceAddress || "",
      coveredStudents: Array.isArray(sub.coveredStudents)
        ? sub.coveredStudents.map(formatStudentLine).filter(Boolean).join("\n")
        : "",
      services: Array.isArray(sub.services) ? sub.services.join(", ") : ""
    });
    setView("subscriptions");
    setTimeout(() => {
      subsFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const onSubsSubmit = async (e) => {
    e.preventDefault();
    if (!subsForm.clientEmail || !subsForm.planName) {
      addToast("Client email and plan name are required.", "error");
      return;
    }
    setSubsSaving(true);
    const payload = {
      clientName: subsForm.clientName,
      clientEmail: subsForm.clientEmail,
      externalId: subsForm.externalId,
      planName: subsForm.planName,
      clientType: subsForm.clientType || "home",
      status: subsForm.status || "active",
      amount: subsForm.amount === "" ? 0 : Math.max(Number(subsForm.amount) || 0, 0),
      fuelDeduction: subsForm.fuelDeduction === "" ? 0 : Math.max(Number(subsForm.fuelDeduction) || 0, 0),
      totalPaid: subsForm.totalPaid === "" ? 0 : Math.max(Number(subsForm.totalPaid) || 0, 0),
      lastPaymentDate: subsForm.lastPaymentDate || null,
      minimumTermMonths: subsForm.minimumTermMonths === "" ? 24 : Math.max(Number(subsForm.minimumTermMonths) || 24, 0),
      currency: subsForm.currency || "SZL",
      interval: subsForm.interval || "month",
      nextBillingDate: subsForm.nextBillingDate || null,
      startDate: subsForm.startDate || null,
      serviceAddress: subsForm.serviceAddress,
      coveredStudents: subsForm.clientType === "school" && subsForm.coveredStudents
        ? parseStudentLines(subsForm.coveredStudents)
        : [],
      services: subsForm.services
        ? subsForm.services.split(",").map((s) => s.trim()).filter(Boolean)
        : []
    };
    try {
      if (subsEditingId) {
        await adminFetch(`/api/admin/subscriptions/${subsEditingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        addToast("Subscription updated.", "success");
      } else {
        await adminFetch("/api/admin/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        addToast("Subscription added.", "success");
      }
      resetSubsForm();
      await loadSubscriptions({ page: subsPage, search: subsSearch });
    } catch (err) {
      addToast(err?.message || "Unable to save subscription.", "error");
    } finally {
      setSubsSaving(false);
    }
  };

  const onSubsDelete = async (id) => {
    if (!window.confirm("Delete this subscription record?")) return;
    try {
      await adminFetch(`/api/admin/subscriptions/${id}`, { method: "DELETE" });
      addToast("Subscription deleted.", "success");
      await loadSubscriptions({ page: subsPage, search: subsSearch });
    } catch (err) {
      addToast(err?.message || "Unable to delete subscription.", "error");
    }
  };

  const onSubsImport = async (e) => {
    e.preventDefault();
    const payloadRecords = subsImportRecords ?? subsImportText;
    if (!payloadRecords || (Array.isArray(payloadRecords) && payloadRecords.length === 0)) {
      addToast("Paste JSON records to import.", "error");
      return;
    }
    setSubsImportStatus("loading");
    setSubsImportResult(null);
    try {
      const data = await adminFetch("/api/admin/subscriptions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: payloadRecords })
      });
      setSubsImportStatus("success");
      setSubsImportResult(data);
      addToast("Import completed.", "success");
      await loadSubscriptions({ page: subsPage, search: subsSearch });
    } catch (err) {
      setSubsImportStatus("error");
      addToast(err?.message || "Import failed.", "error");
    }
  };

  if (!isAuthed && !isCheckingAuth) {
    return (
      <div className="page admin-auth-page">
        <Helmet>
          <title>Admin Access | Mars Technology Link (Pty)</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <section className="admin-auth-shell">
          <div className="admin-auth-card admin-auth-card--split">
            <aside className="admin-auth-side">
              <div className="admin-auth-brand">
                <span className="brand-mark">MTL</span>
                <div>
                  <p className="admin-auth-eyebrow">Admin console</p>
                  <h2>Control the full customer lifecycle.</h2>
                  <p>
                    Monitor leads, manage subscriptions, and keep service delivery on track.
                  </p>
                </div>
              </div>
              <ul className="admin-auth-benefits">
                <li>Track new leads and support requests</li>
                <li>Manage client subscriptions and billing signals</li>
                <li>Publish projects and site content updates</li>
              </ul>
            </aside>

            <div className="admin-auth-main">
              <header className="admin-auth-header">
                <div>
                  <h2>Admin access</h2>
                  <p>
                    {mode === "login"
                      ? "Sign in to manage leads, projects, and site content."
                      : bootstrapChecked && !allowBootstrap
                        ? "Sign up is currently disabled on this environment."
                        : "Create the first admin account to get started."}
                  </p>
                  <span className="env-badge">{envLabel}</span>
                </div>
              </header>
              <div className="admin-auth-toggle">
                <button
                  className={mode === "login" ? "toggle active" : "toggle"}
                  type="button"
                  onClick={() => setMode("login")}
                >
                  Sign in
                </button>
                <button
                  className={mode === "bootstrap" ? "toggle active" : "toggle"}
                  type="button"
                  onClick={() => setMode("bootstrap")}
                >
                  Sign up
                </button>
              </div>
              {mode === "login" && (
                <form className="form admin-auth-form" onSubmit={onLogin}>
                  <label>
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                    placeholder="admin@yourdomain.co.za"
                    value={creds.email}
                    onChange={(e) => {
                      const value = e.target.value;
                      setCreds({ ...creds, email: value });
                      setLoginEmailError(value && !isValidEmail(value) ? "Enter a valid email address." : "");
                    }}
                    required
                    aria-invalid={loginEmailError ? "true" : "false"}
                  />
                </label>
                {loginEmailError && <p className="form-status error" style={{ fontSize: "0.8rem" }}>{loginEmailError}</p>}
                <label>
                  <span>Password</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={showLoginPassword ? "text" : "password"}
                      placeholder="********"
                      value={creds.password}
                      onChange={(e) => setCreds({ ...creds, password: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowLoginPassword((v) => !v)}
                    >
                      {showLoginPassword ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8 0-1.12.19-2.2.54-3.21" />
                          <path d="M4.21 4.21A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a10.55 10.55 0 0 1-2.09 3.18" />
                          <path d="M9.88 9.88a3 3 0 0 0 4.24 4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </label>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" && <span className="btn-spinner" aria-hidden="true" />}
                  <span>{status === "loading" ? "Signing in..." : "Sign in"}</span>
                </button>
                {status === "error" && <p className="form-status error">Sign in failed. Check your email and password.</p>}
                {loginAttempts >= 3 && (
                  <p className="admin-auth-hint">
                    Having trouble signing in? Contact a Mars Technology Link admin to reset your access.
                  </p>
                )}
                <p className="admin-auth-hint">For security, this area is restricted to Mars Technology Link staff.</p>
                </form>
              )}
              {mode === "bootstrap" && (
                <form className="form admin-auth-form" onSubmit={onBootstrap}>
                  {bootstrapChecked && !allowBootstrap && (
                    <p className="form-status error">
                      Sign up is disabled. Set a server `BOOTSTRAP_TOKEN` (and optionally `ALLOW_BOOTSTRAP=true`) to enable it.
                    </p>
                  )}
                <p className="admin-auth-hint">
                  Use your one-time bootstrap token to create the first admin account. Disable or rotate the token after setup.
                </p>
                <label>
                  <span>Signup token</span>
                  <input
                    name="token"
                    placeholder="Paste signup token"
                    value={bootstrap.token}
                    onChange={(e) => setBootstrap({ ...bootstrap, token: e.target.value })}
                    required
                  />
                </label>
                <label>
                  <span>Name (optional)</span>
                  <input
                    name="name"
                    placeholder="Full name"
                    value={bootstrap.name}
                    onChange={(e) => setBootstrap({ ...bootstrap, name: e.target.value })}
                  />
                </label>
                <label>
                  <span>Admin email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="admin@yourdomain.co.za"
                    value={bootstrap.email}
                    onChange={(e) => {
                      const value = e.target.value;
                      setBootstrap({ ...bootstrap, email: value });
                      setBootstrapEmailError(value && !isValidEmail(value) ? "Enter a valid email address." : "");
                    }}
                    required
                    aria-invalid={bootstrapEmailError ? "true" : "false"}
                  />
                </label>
                {bootstrapEmailError && <p className="form-status error" style={{ fontSize: "0.8rem" }}>{bootstrapEmailError}</p>}
                <label>
                  <span>Password</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={showBootstrapPassword ? "text" : "password"}
                      placeholder="Create a strong password"
                      value={bootstrap.password}
                      onChange={(e) => setBootstrap({ ...bootstrap, password: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowBootstrapPassword((v) => !v)}
                    >
                      {showBootstrapPassword ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8 0-1.12.19-2.2.54-3.21" />
                          <path d="M4.21 4.21A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a10.55 10.55 0 0 1-2.09 3.18" />
                          <path d="M9.88 9.88a3 3 0 0 0 4.24 4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </label>
                <p className="admin-auth-hint">
                  Password must be at least 10 characters and include upper/lowercase letters, a number, and a symbol.
                </p>
                  <button
                    className="btn"
                    type="submit"
                    disabled={bootstrapStatus === "loading" || (bootstrapChecked && !allowBootstrap)}
                  >
                    {bootstrapStatus === "loading" && <span className="btn-spinner" aria-hidden="true" />}
                    <span>{bootstrapStatus === "loading" ? "Creating..." : "Sign up"}</span>
                  </button>
                  {bootstrapStatus === "success" && <p className="form-status success">Admin created. You can sign in now.</p>}
                  {bootstrapStatus === "error" && (
                    <p className="form-status error">
                      {bootstrapError || "Unable to create admin. Check the token and try again."}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (isCheckingAuth) {
    return (
      <div className="page admin-auth-page">
        <Helmet>
          <title>Loading Admin | Mars Technology Link (Pty)</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <section className="admin-auth-shell">
          <div className="admin-auth-card admin-auth-card--split">
            <aside className="admin-auth-side">
              <div className="admin-auth-brand">
                <span className="brand-mark">MTL</span>
                <div>
                  <p className="admin-auth-eyebrow">Admin console</p>
                  <h2>Control the full customer lifecycle.</h2>
                  <p>Monitor leads, manage subscriptions, and keep service delivery on track.</p>
                </div>
              </div>
              <ul className="admin-auth-benefits">
                <li>Track new leads and support requests</li>
                <li>Manage client subscriptions and billing signals</li>
                <li>Publish projects and site content updates</li>
              </ul>
            </aside>
            <div className="admin-auth-main">
              <header className="admin-auth-header">
                <div>
                  <h2>Loading dashboard</h2>
                  <p>Securing your session and loading data...</p>
                </div>
              </header>
              <div className="form-status">Please wait a moment.</div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const renderOverview = () => {
    const leadCount = leads.length;
    const projectCount = projects.length;
    const newLeads = leads.filter((l) => (l.status || "new") === "new").length;
    const inProgressLeads = leads.filter((l) => l.status === "in_progress").length;
    const recentLeads = leads.slice(0, 3);
    const recentProjects = projects.slice(0, 3);

    return (
      <>
        <div className="admin-overview-cards">
          <div className="admin-overview-card">
            <h3>Total leads</h3>
            <p className="value">{leadCount}</p>
            <p className="hint">Across sales and support channels</p>
          </div>
          <div className="admin-overview-card">
            <h3>New leads</h3>
            <p className="value">{newLeads}</p>
            <p className="hint">Uncontacted enquiries</p>
          </div>
          <div className="admin-overview-card">
            <h3>In progress</h3>
            <p className="value">{inProgressLeads}</p>
            <p className="hint">Active conversations</p>
          </div>
          <div className="admin-overview-card">
            <h3>Published projects</h3>
            <p className="value">{projectCount}</p>
            <p className="hint">Live on the public site</p>
          </div>
        </div>
        <p className="admin-overview-copy">
          Use the sidebar to review new enquiries, keep projects up to date, adjust site content, and manage admin access.
        </p>
        <div className="admin-overview-activity">
          <div className="activity-column">
            <h3>Recent leads</h3>
            {recentLeads.length === 0 && <p className="activity-empty">New enquiries will appear here.</p>}
            {recentLeads.length > 0 && (
              <ul>
                {recentLeads.map((lead) => (
                  <li key={lead._id}>
                    <span className="primary">{lead.name}</span>
                    <span>{lead.service || lead.topic || "Enquiry"}</span>
                    <span className={`badge badge-${lead.type || "sales"}`}>{lead.type || "sales"}</span>
                    <span className={`badge badge-status-${lead.status || "new"}`}>{lead.status || "new"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="activity-column">
            <h3>Recent projects</h3>
            {recentProjects.length === 0 && <p className="activity-empty">Published projects will appear here.</p>}
            {recentProjects.length > 0 && (
              <ul>
                {recentProjects.map((proj) => (
                  <li key={proj._id}>
                    <span className="primary">{proj.title}</span>
                    {proj.location && <span>{proj.location}</span>}
                    {proj.featured && <span className="badge">Featured</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </>
    );
  };

  const renderLeads = () => (
    <div className="panel">
      <h3>Leads</h3>
      <p className="panel-subtitle">
        Website enquiries and support requests. Notes are internal and never visible to clients.
      </p>
      <div className="lead-filters">
        <label>
          Type
          <select
            value={leadTypeFilter}
            onChange={(e) => onLeadFiltersChange(e.target.value, null)}
          >
            <option value="all">All</option>
            <option value="sales">Sales</option>
            <option value="support">Support</option>
          </select>
        </label>
        <label>
          Status
          <select
            value={leadStatusFilter}
            onChange={(e) => onLeadFiltersChange(null, e.target.value)}
          >
            <option value="all">All</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="closed">Closed</option>
          </select>
        </label>
      </div>
      {leadsLoading && <SkeletonLeadList count={5} />}
      {!leadsLoading && leads.length === 0 && <p>No leads yet.</p>}
      {!leadsLoading && leads.length > 0 && (
        <div className="lead-list">
          {leads.map((lead) => (
            <div
              key={lead._id}
              className={`lead-card lead-card-focus-anchor-${lead._id}${focusedLeadId === lead._id ? " lead-card-focused" : ""}`}
            >
              <strong>{lead.name}</strong>
              <span>{lead.service || lead.topic || "Enquiry"}</span>
              <span>{lead.email} | {lead.phone}</span>
              <span>{lead.location}</span>
              {lead.category === "service_request" && (
                <span>{lead.timeline} | {lead.budget}</span>
              )}
              {lead.category === "fault_report" && (
                <span>{lead.issueType} | {lead.priority} | {lead.incidentStarted}</span>
              )}
              {lead.category === "general_query" && (
                <span>Topic: {lead.topic}</span>
              )}
              <span>
                {lead.category && `Category: ${lead.category.replace("_", " ")} | `}
                {lead.segment && `Segment: ${lead.segment} | `}
                <span className={`badge badge-${lead.type || "sales"}`}>Type: {lead.type || "sales"}</span>
                <span className={`badge badge-status-${lead.status || "new"}`}>Status: {lead.status || "new"}</span>
              </span>
              {lead.preferredContactTime && <span>Preferred: {lead.preferredContactTime}</span>}
              {lead.reference && <span>Reference: {lead.reference}</span>}
              {lead.attachmentUrl && (
                <a href={lead.attachmentUrl} target="_blank" rel="noreferrer">
                  View attachment
                </a>
              )}
              {lead.message && <p>{lead.message}</p>}
              {leadNotesEditId === lead._id ? (
                <div className="lead-notes-edit">
                  <label>Notes</label>
                <textarea value={leadNotesDraft} onChange={(e) => setLeadNotesDraft(e.target.value)} rows={3} placeholder="Internal notes..." />
                  <div className="form-actions">
                    <button type="button" className="btn" onClick={() => onLeadNotesSave(lead._id)}>Save notes</button>
                    <button type="button" className="btn btn-outline" onClick={() => { setLeadNotesEditId(null); setLeadNotesDraft(""); }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  {lead.notes && <p className="lead-notes">{lead.notes}</p>}
                  {replyLeadId === lead._id ? (
                    <div className="lead-reply-form">
                      <label>Subject</label>
                      <input
                        type="text"
                        placeholder="Email subject"
                        value={replySubject}
                        onChange={(e) => setReplySubject(e.target.value)}
                      />
                      <label>Message</label>
                      <textarea
                        placeholder="Reply message..."
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        rows={4}
                      />
                      <div className="form-actions">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => onSendLeadReply(lead)}
                          disabled={replySending}
                        >
                          {replySending ? "Sending..." : "Send reply"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={onCancelLeadReply}
                          disabled={replySending}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {lead.email && (
                        <button
                          type="button"
                          className="btn btn-reply btn-sm"
                          onClick={() => onStartLeadReply(lead)}
                        >
                          Reply via email
                        </button>
                      )}
                      <button 
                        type="button" 
                        className="btn btn-ghost btn-sm" 
                        onClick={() => { setLeadNotesEditId(lead._id); setLeadNotesDraft(lead.notes || ""); }}
                      >
                        {lead.notes ? "Edit notes" : "Add notes"}
                      </button>
                    </>
                  )}
                </>
              )}
              <div className="lead-status-controls">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onLeadStatusChange(lead._id, "new")}
                  disabled={lead.status === "new"}
                >
                  Mark new
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onLeadStatusChange(lead._id, "in_progress")}
                  disabled={lead.status === "in_progress"}
                >
                  In progress
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onLeadStatusChange(lead._id, "closed")}
                  disabled={lead.status === "closed"}
                >
                  Closed
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderProjects = () => {
    const formOpen = showProjectForm || Boolean(editingId);

    const handleToggleForm = () => {
      if (formOpen && !editingId) {
        // Closing a blank/new form
        setShowProjectForm(false);
        setProject(emptyProject);
        return;
      }
      // Opening for a new project
      setEditingId(null);
      setProject(emptyProject);
      setShowProjectForm(true);
    };

    return (
      <div className="panel">
        <div className="panel-header">
          <h3>Projects</h3>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleToggleForm}
          >
            {formOpen ? (editingId ? "Close editor" : "Hide form") : "Add new project"}
          </button>
        </div>
        {formOpen && (
          <form className="form" onSubmit={onProjectSubmit}>
        <input
          name="title"
          placeholder="Project title"
          value={project.title}
          onChange={(e) => setProject({ ...project, title: e.target.value })}
          required
        />
        <input
          name="location"
          placeholder="Location"
          value={project.location}
          onChange={(e) => setProject({ ...project, location: e.target.value })}
        />
        <input
          name="summary"
          placeholder="Summary"
          value={project.summary}
          onChange={(e) => setProject({ ...project, summary: e.target.value })}
          required
        />
        <input
          name="outcome"
          placeholder="Outcome / result (optional)"
          value={project.outcome}
          onChange={(e) => setProject({ ...project, outcome: e.target.value })}
        />
        <input
          name="services"
          placeholder="Services (comma separated)"
          value={project.services}
          onChange={(e) => setProject({ ...project, services: e.target.value })}
        />
        <input
          name="metrics"
          placeholder="Metrics (comma separated)"
          value={project.metrics}
          onChange={(e) => setProject({ ...project, metrics: e.target.value })}
        />
        <input
          name="imageUrl"
          placeholder="Image URL (optional)"
          value={project.imageUrl}
          onChange={(e) => setProject({ ...project, imageUrl: e.target.value })}
        />
        <div className="upload">
          <label>
            Upload image
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setProject({ ...project, imageFile: e.target.files?.[0] || null })}
            />
          </label>
          {project.imageFile && <span>{project.imageFile.name}</span>}
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={project.featured}
            onChange={(e) => setProject({ ...project, featured: e.target.checked })}
          />
          Feature on homepage
        </label>
          <div className="form-actions">
            <button className="btn" type="submit" disabled={projectStatus === "loading"}>
              {projectStatus === "loading" ? "Saving..." : editingId ? "Update project" : "Publish project"}
            </button>
            {editingId && (
              <button className="btn btn-outline" type="button" onClick={resetProjectForm}>
                Cancel edit
              </button>
            )}
          </div>
          {projectStatus === "success" && <p className="form-status success">Project saved.</p>}
          {projectStatus === "error" && <p className="form-status error">Unable to save project.</p>}
        </form>
        )}
        <div className="project-admin-list">
        {projects.map((item) => {
          const isDeleted = Boolean(item.deletedAt);
          return (
            <div key={item._id} className="admin-project">
              <div>
                <strong>{item.title}</strong>
                <span>{item.location}</span>
                {item.outcome && <span className="admin-project-outcome">{item.outcome}</span>}
                {isDeleted && <span className="admin-project-status">Deleted</span>}
              </div>
              <div className="admin-actions">
                {!isDeleted && (
                  <>
                    <button className="btn btn-outline" type="button" onClick={() => onEdit(item)}>Edit</button>
                    <button className="btn btn-ghost-danger" type="button" onClick={() => requestDeleteProject(item)}>Delete</button>
                  </>
                )}
                {isDeleted && (
                  <button className="btn btn-outline" type="button" onClick={() => onRestoreProject(item._id)}>
                    Restore
                  </button>
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>
    );
  };

  const renderSubscriptions = () => {
    const hasPrev = subsPage > 1;
    const hasNext = subsPage < subsTotalPages;
    const hasClientPrev = clientsPage > 1;
    const hasClientNext = clientsPage < clientsTotalPages;
    const showSubscriptions = canManageSubscriptions;

    return (
      <div className="panel">
        <h3>{showSubscriptions ? "Client subscriptions" : "Client accounts"}</h3>
        <p className="panel-subtitle">
          {showSubscriptions
            ? "Add, edit, or import subscription records. Clients see their subscriptions in the portal."
            : "Manage client accounts and verification status. Subscription management is restricted to finance teams."}
        </p>

        {showSubscriptions && (
          <>
            <form className="admin-search" onSubmit={onSubsSearch}>
              <input
                value={subsSearchInput}
                onChange={(e) => setSubsSearchInput(e.target.value)}
                placeholder="Search by client, email, plan, or address"
              />
              <button type="submit" className="btn btn-outline">Search</button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setSubsSearchInput("");
                  setSubsSearch("");
                  setSubsPage(1);
                }}
              >
                Clear
              </button>
            </form>

            {subsLoading && <p className="admin-loading">Loading subscriptions...</p>}
            {!subsLoading && subscriptions.length === 0 && (
              <p className="admin-empty">No subscriptions found.</p>
            )}
            {!subsLoading && subscriptions.length > 0 && (
              <div className="admin-subscription-list">
                {subscriptions.map((sub) => (
                  <div key={sub._id} className="admin-subscription-item">
                    <div>
                      <h4>{sub.planName}</h4>
                      <p className="meta">
                        {(sub.clientName || "Client")} - {sub.clientEmail}
                      </p>
                      {sub.externalId && <p className="meta">External ID: {sub.externalId}</p>}
                      <p className="meta">Client type: {sub.clientType || "home"}</p>
                      <p className="meta">{sub.serviceAddress || "Service address not set."}</p>
                      {Array.isArray(sub.services) && sub.services.length > 0 && (
                        <p className="meta">Services: {sub.services.join(", ")}</p>
                      )}
                      {sub.clientType === "school" && Array.isArray(sub.coveredStudents) && sub.coveredStudents.length > 0 && (
                        <p className="meta">Students covered: {sub.coveredStudents.length}</p>
                      )}
                    </div>
                    <div className="admin-subscription-side">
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
                        <span className="meta">Last payment: {formatShortDate(sub.lastPaymentDate)}</span>
                      )}
                      <span className="meta">Next billing: {formatShortDate(sub.nextBillingDate)}</span>
                      {(() => {
                        const lockIn = getLockInDetails(sub);
                        if (!lockIn) return null;
                        const label = lockIn.monthsRemaining > 0
                          ? `Contract lock-in: ${lockIn.monthsRemaining} month${lockIn.monthsRemaining === 1 ? "" : "s"} remaining (until ${formatShortDate(lockIn.lockEnd)})`
                          : `Contract lock-in complete (since ${formatShortDate(lockIn.lockEnd)})`;
                        return <span className="meta">{label}</span>;
                      })()}
                      <div className="admin-actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => onSubsEdit(sub)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => onSubsDelete(sub._id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="admin-pagination">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSubsPage((p) => Math.max(1, p - 1))}
                disabled={!hasPrev}
              >
                Prev
              </button>
              <span>Page {subsPage} of {subsTotalPages}</span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSubsPage((p) => Math.min(subsTotalPages, p + 1))}
                disabled={!hasNext}
              >
                Next
              </button>
            </div>

            <div className="admin-split">
              <div className="admin-subscription-form" ref={subsFormRef}>
                <h4>{subsEditingId ? "Edit subscription" : "Add subscription"}</h4>
                <form className="form" onSubmit={onSubsSubmit}>
                  <input
                    placeholder="Client name"
                    value={subsForm.clientName}
                    onChange={(e) => setSubsForm({ ...subsForm, clientName: e.target.value })}
                  />
                  <input
                    placeholder="Client email *"
                    type="email"
                    value={subsForm.clientEmail}
                    onChange={(e) => setSubsForm({ ...subsForm, clientEmail: e.target.value })}
                    required
                  />
                  <input
                    placeholder="Plan name *"
                    value={subsForm.planName}
                    onChange={(e) => setSubsForm({ ...subsForm, planName: e.target.value })}
                    required
                  />
                  <div className="admin-grid-2">
                    <input
                      placeholder="External ID"
                      value={subsForm.externalId}
                      onChange={(e) => setSubsForm({ ...subsForm, externalId: e.target.value })}
                    />
                    <select
                      value={subsForm.clientType}
                      onChange={(e) => {
                        const value = e.target.value;
                        setSubsForm((prev) => ({
                          ...prev,
                          clientType: value,
                          coveredStudents: value === "school" ? prev.coveredStudents : ""
                        }));
                      }}
                    >
                      {clientTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-template-actions">
                    <button type="button" className="btn btn-outline btn-sm" onClick={applyPlanTemplate}>
                      Apply plan defaults
                    </button>
                    <span className="admin-hint">
                      Using {activeTemplate.label}: {activeTemplate.planName}
                    </span>
                  </div>
                  <div className="admin-grid-2">
                    <input
                      placeholder="Amount"
                      type="number"
                      step="0.01"
                      value={subsForm.amount}
                      onChange={(e) => setSubsForm({ ...subsForm, amount: e.target.value })}
                    />
                    <input
                      placeholder="Fuel deduction"
                      type="number"
                      step="0.01"
                      value={subsForm.fuelDeduction}
                      onChange={(e) => setSubsForm({ ...subsForm, fuelDeduction: e.target.value })}
                    />
                  </div>
                  <div className="admin-grid-2">
                    <input
                      placeholder="Total paid to date"
                      type="number"
                      step="0.01"
                      value={subsForm.totalPaid}
                      onChange={(e) => setSubsForm({ ...subsForm, totalPaid: e.target.value })}
                    />
                    <label>
                      <span>Last payment</span>
                      <input
                        type="date"
                        value={subsForm.lastPaymentDate}
                        onChange={(e) => setSubsForm({ ...subsForm, lastPaymentDate: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="admin-grid-2">
                    <input
                      placeholder="Currency"
                      value={subsForm.currency}
                      onChange={(e) => setSubsForm({ ...subsForm, currency: e.target.value })}
                    />
                    <select
                      value={subsForm.status}
                      onChange={(e) => setSubsForm({ ...subsForm, status: e.target.value })}
                    >
                      <option value="active">Active</option>
                      <option value="past_due">Past due</option>
                      <option value="canceled">Canceled</option>
                    </select>
                  </div>
                  <div className="admin-grid-2">
                    <input
                      placeholder="Interval (month)"
                      value={subsForm.interval}
                      onChange={(e) => setSubsForm({ ...subsForm, interval: e.target.value })}
                    />
                    <input
                      placeholder="Minimum term (months)"
                      type="number"
                      min="0"
                      step="1"
                      value={subsForm.minimumTermMonths}
                      onChange={(e) => setSubsForm({ ...subsForm, minimumTermMonths: e.target.value })}
                    />
                  </div>
                  <div className="admin-grid-2">
                    <label>
                      <span>Start date</span>
                      <input
                        type="date"
                        value={subsForm.startDate}
                        onChange={(e) => setSubsForm({ ...subsForm, startDate: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>Next billing</span>
                      <input
                        type="date"
                        value={subsForm.nextBillingDate}
                        onChange={(e) => setSubsForm({ ...subsForm, nextBillingDate: e.target.value })}
                      />
                    </label>
                  </div>
                  <input
                    placeholder="Service address"
                    value={subsForm.serviceAddress}
                    onChange={(e) => setSubsForm({ ...subsForm, serviceAddress: e.target.value })}
                  />
                  {subsForm.clientType === "school" && (
                    <label>
                      <span>Covered students (one per line: Name | Grade | ID)</span>
                      <textarea
                        rows={4}
                        placeholder="Nomsa Mthethwa | Grade 5 | STU-001"
                        value={subsForm.coveredStudents}
                        onChange={(e) => setSubsForm({ ...subsForm, coveredStudents: e.target.value })}
                      />
                    </label>
                  )}
                  <input
                    placeholder="Services (comma separated)"
                    value={subsForm.services}
                    onChange={(e) => setSubsForm({ ...subsForm, services: e.target.value })}
                  />
                  <div className="form-actions">
                    <button className="btn" type="submit" disabled={subsSaving}>
                      {subsSaving ? "Saving..." : subsEditingId ? "Update subscription" : "Add subscription"}
                    </button>
                    <button
                      className="btn btn-outline"
                      type="button"
                      onClick={resetSubsForm}
                      disabled={subsSaving}
                    >
                      Clear
                    </button>
                  </div>
                </form>
              </div>
              <div className="admin-import">
                <h4>Bulk import</h4>
                <p className="panel-subtitle">Paste a JSON array to import multiple records at once.</p>
                <form className="form" onSubmit={onSubsImport}>
                  <label>
                    <span>CSV upload (optional)</span>
                    <input type="file" accept=".csv" onChange={onSubsCsvUpload} />
                    <p className="admin-hint">
                      CSV headers: clientEmail, clientName, externalId, planName, clientType, status, amount, fuelDeduction, totalPaid, lastPaymentDate, minimumTermMonths, currency, interval, nextBillingDate, startDate, serviceAddress, coveredStudents (pipe-separated), services (pipe-separated). Avoid commas inside values.
                    </p>
                  </label>
                  <textarea
                    rows={8}
                    placeholder='[{"clientEmail":"client@example.com","planName":"SecureConnect Pro","clientType":"school","amount":1250,"fuelDeduction":120,"totalPaid":3800,"minimumTermMonths":24,"coveredStudents":[{"name":"Nomsa Mthethwa","grade":"Grade 5","studentId":"STU-001"}]}]'
                    value={subsImportText}
                    onChange={(e) => setSubsImportText(e.target.value)}
                  />
                  <button className="btn" type="submit" disabled={subsImportStatus === "loading"}>
                    {subsImportStatus === "loading" ? "Importing..." : "Import records"}
                  </button>
                </form>
                {subsImportResult && (
                  <p className="form-status success">
                    Imported {subsImportResult.inserted || 0} record(s). Skipped {subsImportResult.skipped || 0}. Failed {subsImportResult.failed || 0}.
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        <div className="admin-subsection">
          <h4>Client accounts</h4>
          {!canEditClients && (
            <p className="admin-hint">
              Client updates are restricted to operations or super admins.
            </p>
          )}
          <form className="admin-client-form" onSubmit={onClientSave} ref={clientFormRef}>
            <div className="admin-grid-2">
              <input
                placeholder="Client name"
                value={clientForm.name}
                onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                disabled
              />
              <input
                placeholder="Client email"
                type="email"
                value={clientForm.email}
                onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                required
                disabled
              />
            </div>
            <label>
              <span>Client type</span>
              <select
                value={clientForm.clientType}
                onChange={(e) => setClientForm({ ...clientForm, clientType: e.target.value })}
                disabled={!canEditClients}
              >
                {clientTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="admin-hint">Client name and email are read-only for admins.</p>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={clientForm.emailVerified}
                onChange={(e) => setClientForm({ ...clientForm, emailVerified: e.target.checked })}
                disabled={!canEditClients}
              />
              Email verified
            </label>
            <div className="form-actions">
              <button className="btn" type="submit" disabled={!clientEditingId || clientSaving || !canEditClients}>
                {clientSaving ? "Saving..." : "Update client"}
              </button>
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => {
                  setClientEditingId(null);
                  setClientForm({ name: "", email: "", clientType: "home", emailVerified: false });
                }}
                disabled={clientSaving}
              >
                Clear
              </button>
            </div>
          </form>
          <form className="admin-search" onSubmit={onClientsSearch}>
            <input
              value={clientsSearchInput}
              onChange={(e) => setClientsSearchInput(e.target.value)}
              placeholder="Search clients by name or email"
            />
            <button type="submit" className="btn btn-outline">Search</button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setClientsSearchInput("");
                setClientsSearch("");
                setClientsPage(1);
              }}
            >
              Clear
            </button>
          </form>
          {clientsLoading && <p className="admin-loading">Loading clients...</p>}
          {!clientsLoading && clients.length === 0 && (
            <p className="admin-empty">No client accounts found.</p>
          )}
          {!clientsLoading && clients.length > 0 && (
            <div className="admin-client-list">
              {clients.map((client) => (
                <div key={client._id} className="admin-client-item">
                  <div>
                    <p className="title">{client.name || "Client"}</p>
                    <p className="meta">{client.email}</p>
                    <p className="meta">Type: {client.clientType || "home"}</p>
                  </div>
                  <div className="admin-client-actions">
                    <span className={`status ${client.emailVerified ? "status-active" : "status-past_due"}`}>
                      {client.emailVerified ? "Verified" : "Unverified"}
                    </span>
                    <span className="meta">Joined {formatShortDate(client.createdAt)}</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onClientEdit(client)}
                      disabled={!canEditClients}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="admin-pagination">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setClientsPage((p) => Math.max(1, p - 1))}
              disabled={!hasClientPrev}
            >
              Prev
            </button>
            <span>Page {clientsPage} of {clientsTotalPages}</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setClientsPage((p) => Math.min(clientsTotalPages, p + 1))}
              disabled={!hasClientNext}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderUsers = () => (
    <div className="panel">
      <h3>Team / Admin users</h3>
      <p className="panel-subtitle">
        Manage admin accounts, assign roles, and keep the right people on the right tools.
      </p>

      <div className="profile-grid">
        <div className="profile-card">
          <h4>My profile</h4>
          <p className="profile-name">{profile.name || "Current admin"}</p>
          <p className="profile-email">{profile.email || "-"}</p>
          <p className="profile-hint">Role: {ADMIN_ROLE_OPTIONS.find((r) => r.value === adminRole)?.label || "Admin"}</p>
          <p className="profile-hint">These details are tied to your login.</p>
        </div>

        <div className="profile-card">
          <h4>Add another admin</h4>
          {!isSuperAdmin && (
            <p className="form-status error">Only super admins can create new admin accounts.</p>
          )}
          <form className="form" onSubmit={onCreateAdmin}>
            <input
              name="name"
              placeholder="Name"
              value={newAdmin.name}
              onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
              disabled={!isSuperAdmin}
            />
            <input
              name="email"
              placeholder="Email"
              value={newAdmin.email}
              onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
              required
              disabled={!isSuperAdmin}
            />
            <input
              name="password"
              type="password"
              placeholder="Temp password"
              value={newAdmin.password}
              onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
              required
              disabled={!isSuperAdmin}
            />
            <label>
              <span>Role</span>
              <select
                value={newAdmin.role}
                onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })}
                disabled={!isSuperAdmin}
              >
                {ADMIN_ROLE_OPTIONS.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit" disabled={adminStatus === "loading" || !isSuperAdmin}>
              {adminStatus === "loading" ? "Creating..." : "Create admin"}
            </button>
            {adminStatus === "success" && <p className="form-status success">Admin created.</p>}
            {adminStatus === "error" && <p className="form-status error">Unable to create admin.</p>}
          </form>
        </div>
      </div>

      <div className="admin-subsection">
        <h4>Team roster</h4>
        {adminUsersLoading && <p className="admin-loading">Loading admins...</p>}
        {!adminUsersLoading && adminUsersError && (
          <p className="form-status error">{adminUsersError}</p>
        )}
        {!adminUsersLoading && !adminUsersError && adminUsers.length === 0 && (
          <p className="admin-empty">No additional admins found.</p>
        )}
        {!adminUsersLoading && !adminUsersError && adminUsers.length > 0 && (
          <div className="admin-client-list">
            {adminUsers.map((admin) => {
              const isSelf = String(admin._id) === String(profile.id);
              const roleLabel = ADMIN_ROLE_OPTIONS.find((r) => r.value === admin.role)?.label || admin.role;
              return (
                <div key={admin._id} className="admin-client-item">
                  <div>
                    <p className="title">
                      {admin.name || "Admin"}
                      {isSelf && " (You)"}
                    </p>
                    <p className="meta">{admin.email}</p>
                    <p className="meta">Role: {roleLabel}</p>
                    {admin.createdAt && (
                      <p className="meta">Joined {formatShortDate(admin.createdAt)}</p>
                    )}
                  </div>
                  <div className="admin-client-actions">
                    <label className="admin-inline-select">
                      <span className="meta">Update role</span>
                      <select
                        value={admin.role || "operations"}
                        onChange={(e) => onUpdateAdminRole(admin._id, e.target.value)}
                        disabled={Boolean(adminRoleUpdating[admin._id])}
                      >
                        {ADMIN_ROLE_OPTIONS.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {adminRoleUpdating[admin._id] && <span className="meta">Saving...</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const emptyService = () => ({ slug: "", iconKey: "cctv", title: "", tag: "", summary: "", highlights: [] });
  const emptyPlan = () => ({ id: "", name: "", description: "", price: "", period: "", features: [], cta: "Get started", highlighted: false });
  const emptyFaqItem = () => ({ id: "", question: "", answer: "" });
  const emptyPlanTemplate = () => ({
    key: "home",
    label: "",
    planName: "",
    tagline: "",
    services: [],
    amount: "",
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL"
  });

  const renderServicesEditor = () => {
    const list = content.services;
    const loading = contentLoading.services;
    const saving = contentSaving.services;
    const editing = contentEditIndex !== null && view === "services";
    const form = contentEditForm || emptyService();

    const saveEdit = () => {
      if (contentEditIndex === null) return;
      const trimmedSlug = (form.slug || "").trim();
      const trimmedTitle = (form.title || "").trim();
      if (!trimmedSlug || !trimmedTitle) {
        addToast("Service needs a slug and title.", "error");
        return;
      }
      const duplicateIndex = list.findIndex(
        (item, idx) => idx !== contentEditIndex && item.slug === trimmedSlug
      );
      if (duplicateIndex !== -1) {
        addToast("Slug is already used by another service.", "error");
        return;
      }
      const next = [...list];
      next[contentEditIndex] = {
        ...form,
        slug: trimmedSlug,
        title: trimmedTitle,
        highlights: Array.isArray(form.highlights)
          ? form.highlights
          : String(form.highlights || "")
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean)
      };
      setContent((prev) => ({ ...prev, services: next }));
      setContentEditIndex(null);
      setContentEditForm(null);
    };

    const removeAt = (i) => {
      const next = list.filter((_, idx) => idx !== i);
      setContent((prev) => ({ ...prev, services: next }));
      if (contentEditIndex === i) {
        setContentEditIndex(null);
        setContentEditForm(null);
      } else if (contentEditIndex !== null && contentEditIndex > i) {
        setContentEditIndex(contentEditIndex - 1);
      }
    };

    const addNew = () => {
      const next = [...list, emptyService()];
      setContent((prev) => ({ ...prev, services: next }));
      setContentEditIndex(next.length - 1);
      setContentEditForm(emptyService());
    };

    if (loading) {
      return (
        <div className="panel">
          <p>Loading services...</p>
        </div>
      );
    }

    return (
      <div className="panel">
        <h3>Services</h3>
        <p className="panel-subtitle">
          Edit the services shown on the public Services page. Slugs must be unique and URL-friendly. Icon keys: cctv, wifi, access, solar.
        </p>
        {editing && (
          <div className="admin-content-form">
            <h4>{contentEditIndex >= list.length ? "New service" : "Edit service"}</h4>
            <input placeholder="Slug (e.g. cctv-systems)" value={form.slug} onChange={(e) => setContentEditForm({ ...form, slug: e.target.value })} />
            <select value={form.iconKey} onChange={(e) => setContentEditForm({ ...form, iconKey: e.target.value })}>
              <option value="cctv">CCTV</option>
              <option value="wifi">Wi-Fi</option>
              <option value="access">Access</option>
              <option value="solar">Solar</option>
            </select>
            <input placeholder="Title" value={form.title} onChange={(e) => setContentEditForm({ ...form, title: e.target.value })} />
            <input placeholder="Tag" value={form.tag} onChange={(e) => setContentEditForm({ ...form, tag: e.target.value })} />
            <textarea placeholder="Summary" value={form.summary} onChange={(e) => setContentEditForm({ ...form, summary: e.target.value })} rows={2} />
            <textarea placeholder="Highlights (one per line)" value={Array.isArray(form.highlights) ? form.highlights.join("\n") : form.highlights} onChange={(e) => setContentEditForm({ ...form, highlights: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} rows={4} />
            <div className="form-actions">
              <button type="button" className="btn" onClick={saveEdit}>Done</button>
              <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(null); setContentEditForm(null); }}>Cancel</button>
            </div>
          </div>
        )}
        <ul className="admin-content-list">
          {list.map((item, i) => (
            <li key={i} className="admin-content-item">
              <span>{item.title || item.slug || "Untitled"}</span>
              <div className="admin-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(i); setContentEditForm({ ...item, highlights: item.highlights || [] }); }}>Edit</button>
                <button type="button" className="btn btn-ghost-danger" onClick={() => removeAt(i)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={addNew}>Add service</button>
          <button
            type="button"
            className="btn"
            onClick={() => saveContent("services")}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => restoreLastContentVersion("services")}
            disabled={saving || !(contentHistory.services || []).length}
          >
            Restore last version
          </button>
        </div>
      </div>
    );
  };

  const renderPricingEditor = () => {
    const list = content.plans;
    const loading = contentLoading.pricing;
    const saving = contentSaving.pricing;
    const editing = contentEditIndex !== null && view === "pricing";
    const form = contentEditForm || emptyPlan();

    const saveEdit = () => {
      if (contentEditIndex === null) return;
      const trimmedId = (form.id || "").trim();
      const trimmedName = (form.name || "").trim();
      if (!trimmedId || !trimmedName) {
        addToast("Plan needs an ID and name.", "error");
        return;
      }
      const duplicateIndex = list.findIndex(
        (item, idx) => idx !== contentEditIndex && item.id === trimmedId
      );
      if (duplicateIndex !== -1) {
        addToast("ID is already used by another plan.", "error");
        return;
      }
      const next = [...list];
      next[contentEditIndex] = {
        ...form,
        id: trimmedId,
        name: trimmedName,
        features: Array.isArray(form.features)
          ? form.features
          : String(form.features || "")
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean)
      };
      setContent((prev) => ({ ...prev, plans: next }));
      setContentEditIndex(null);
      setContentEditForm(null);
    };

    const removeAt = (i) => {
      const next = list.filter((_, idx) => idx !== i);
      setContent((prev) => ({ ...prev, plans: next }));
      if (contentEditIndex === i) {
        setContentEditIndex(null);
        setContentEditForm(null);
      } else if (contentEditIndex !== null && contentEditIndex > i) {
        setContentEditIndex(contentEditIndex - 1);
      }
    };

    const addNew = () => {
      const next = [...list, emptyPlan()];
      setContent((prev) => ({ ...prev, plans: next }));
      setContentEditIndex(next.length - 1);
      setContentEditForm(emptyPlan());
    };

    if (loading) {
      return (
        <div className="panel">
          <p>Loading pricing...</p>
        </div>
      );
    }

    return (
      <div className="panel">
        <h3>Pricing plans</h3>
        <p className="panel-subtitle">
          Edit the plans shown on the public Pricing page. IDs must be unique (e.g. starter, growth, enterprise).
        </p>
        {editing && (
          <div className="admin-content-form">
            <h4>{contentEditIndex >= list.length ? "New plan" : "Edit plan"}</h4>
            <input placeholder="ID (e.g. starter)" value={form.id} onChange={(e) => setContentEditForm({ ...form, id: e.target.value })} />
            <input placeholder="Name" value={form.name} onChange={(e) => setContentEditForm({ ...form, name: e.target.value })} />
            <textarea placeholder="Description" value={form.description} onChange={(e) => setContentEditForm({ ...form, description: e.target.value })} rows={2} />
            <input placeholder="Price (e.g. From R2 499)" value={form.price} onChange={(e) => setContentEditForm({ ...form, price: e.target.value })} />
            <input placeholder="Period (e.g. /month)" value={form.period} onChange={(e) => setContentEditForm({ ...form, period: e.target.value })} />
            <textarea placeholder="Features (one per line)" value={Array.isArray(form.features) ? form.features.join("\n") : form.features} onChange={(e) => setContentEditForm({ ...form, features: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} rows={4} />
            <input placeholder="CTA (e.g. Get started)" value={form.cta} onChange={(e) => setContentEditForm({ ...form, cta: e.target.value })} />
            <label className="checkbox">
              <input type="checkbox" checked={Boolean(form.highlighted)} onChange={(e) => setContentEditForm({ ...form, highlighted: e.target.checked })} />
              Highlighted
            </label>
            <div className="form-actions">
              <button type="button" className="btn" onClick={saveEdit}>Done</button>
              <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(null); setContentEditForm(null); }}>Cancel</button>
            </div>
          </div>
        )}
        <ul className="admin-content-list">
          {list.map((item, i) => (
            <li key={i} className="admin-content-item">
              <span>{item.name || item.id || "Untitled"}</span>
              <div className="admin-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(i); setContentEditForm({ ...item, features: item.features || [] }); }}>Edit</button>
                <button type="button" className="btn btn-ghost-danger" onClick={() => removeAt(i)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={addNew}>Add plan</button>
          <button
            type="button"
            className="btn"
            onClick={() => saveContent("pricing")}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => restoreLastContentVersion("pricing")}
            disabled={saving || !(contentHistory.pricing || []).length}
          >
            Restore last version
          </button>
        </div>
      </div>
    );
  };

  const renderPlanTemplatesEditor = () => {
    const list = content.planTemplates;
    const loading = contentLoading.planTemplates;
    const saving = contentSaving.planTemplates;
    const editing = contentEditIndex !== null && view === "planTemplates";
    const form = contentEditForm || emptyPlanTemplate();

    const saveEdit = () => {
      if (contentEditIndex === null) return;
      const trimmedKey = String(form.key || "").trim().toLowerCase();
      const trimmedPlanName = String(form.planName || "").trim();
      if (!trimmedKey || !trimmedPlanName) {
        addToast("Template needs a client type and plan name.", "error");
        return;
      }
      const duplicateIndex = list.findIndex(
        (item, idx) => idx !== contentEditIndex && String(item.key || "").toLowerCase() === trimmedKey
      );
      if (duplicateIndex !== -1) {
        addToast("Client type already has a template.", "error");
        return;
      }
      const next = [...list];
      next[contentEditIndex] = {
        ...form,
        key: trimmedKey,
        planName: trimmedPlanName,
        services: Array.isArray(form.services)
          ? form.services
          : String(form.services || "")
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean)
      };
      setContent((prev) => ({ ...prev, planTemplates: next }));
      setContentEditIndex(null);
      setContentEditForm(null);
    };

    const removeAt = (i) => {
      const next = list.filter((_, idx) => idx !== i);
      setContent((prev) => ({ ...prev, planTemplates: next }));
      if (contentEditIndex === i) {
        setContentEditIndex(null);
        setContentEditForm(null);
      } else if (contentEditIndex !== null && contentEditIndex > i) {
        setContentEditIndex(contentEditIndex - 1);
      }
    };

    const addNew = () => {
      const next = [...list, emptyPlanTemplate()];
      setContent((prev) => ({ ...prev, planTemplates: next }));
      setContentEditIndex(next.length - 1);
      setContentEditForm(emptyPlanTemplate());
    };

    if (loading) {
      return (
        <div className="panel">
          <p>Loading plan templates...</p>
        </div>
      );
    }

    return (
      <div className="panel">
        <h3>Plan templates</h3>
        <p className="panel-subtitle">
          Default subscription presets used across client signups and dashboards.
        </p>
        {editing && (
          <div className="admin-content-form">
            <h4>{contentEditIndex >= list.length ? "New template" : "Edit template"}</h4>
            <div className="admin-grid-2">
              <select
                value={form.key}
                onChange={(e) => setContentEditForm({ ...form, key: e.target.value })}
              >
                {clientTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <input
                placeholder="Label (e.g. School Secure+)"
                value={form.label}
                onChange={(e) => setContentEditForm({ ...form, label: e.target.value })}
              />
            </div>
            <input
              placeholder="Plan name"
              value={form.planName}
              onChange={(e) => setContentEditForm({ ...form, planName: e.target.value })}
            />
            <textarea
              placeholder="Tagline"
              value={form.tagline}
              onChange={(e) => setContentEditForm({ ...form, tagline: e.target.value })}
              rows={2}
            />
            <textarea
              placeholder="Services (one per line)"
              value={Array.isArray(form.services) ? form.services.join("\n") : form.services}
              onChange={(e) =>
                setContentEditForm({
                  ...form,
                  services: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean)
                })}
              rows={4}
            />
            <div className="admin-grid-2">
              <input
                placeholder="Amount"
                type="number"
                step="0.01"
                value={form.amount}
                onChange={(e) => setContentEditForm({ ...form, amount: e.target.value })}
              />
              <input
                placeholder="Currency"
                value={form.currency}
                onChange={(e) => setContentEditForm({ ...form, currency: e.target.value })}
              />
            </div>
            <div className="admin-grid-2">
              <input
                placeholder="Interval (month)"
                value={form.interval}
                onChange={(e) => setContentEditForm({ ...form, interval: e.target.value })}
              />
              <input
                placeholder="Minimum term (months)"
                type="number"
                min="0"
                step="1"
                value={form.minimumTermMonths}
                onChange={(e) => setContentEditForm({ ...form, minimumTermMonths: e.target.value })}
              />
            </div>
            <div className="form-actions">
              <button type="button" className="btn" onClick={saveEdit}>Done</button>
              <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(null); setContentEditForm(null); }}>Cancel</button>
            </div>
          </div>
        )}
        <ul className="admin-content-list">
          {list.map((item, i) => (
            <li key={i} className="admin-content-item">
              <span>
                {(item.label || item.planName || "Untitled")} - {item.key || "type"}
              </span>
              <div className="admin-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setContentEditIndex(i);
                    setContentEditForm({ ...item, services: item.services || [] });
                  }}
                >
                  Edit
                </button>
                <button type="button" className="btn btn-ghost-danger" onClick={() => removeAt(i)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={addNew}>Add template</button>
          <button
            type="button"
            className="btn"
            onClick={() => saveContent("planTemplates")}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => restoreLastContentVersion("planTemplates")}
            disabled={saving || !(contentHistory.planTemplates || []).length}
          >
            Restore last version
          </button>
        </div>
      </div>
    );
  };

  const renderFaqEditor = () => {
    const list = content.faqItems;
    const loading = contentLoading.faq;
    const saving = contentSaving.faq;
    const editing = contentEditIndex !== null && view === "faq";
    const form = contentEditForm || emptyFaqItem();

    const saveEdit = () => {
      if (contentEditIndex === null) return;
      const trimmedId = (form.id || "").trim();
      const trimmedQuestion = (form.question || "").trim();
      const trimmedAnswer = (form.answer || "").trim();
      if (!trimmedId || !trimmedQuestion || !trimmedAnswer) {
        addToast("FAQ needs an ID, question, and answer.", "error");
        return;
      }
      const duplicateIndex = list.findIndex(
        (item, idx) => idx !== contentEditIndex && item.id === trimmedId
      );
      if (duplicateIndex !== -1) {
        addToast("ID is already used by another FAQ item.", "error");
        return;
      }
      const next = [...list];
      next[contentEditIndex] = { ...form, id: trimmedId, question: trimmedQuestion, answer: trimmedAnswer };
      setContent((prev) => ({ ...prev, faqItems: next }));
      setContentEditIndex(null);
      setContentEditForm(null);
    };

    const removeAt = (i) => {
      const next = list.filter((_, idx) => idx !== i);
      setContent((prev) => ({ ...prev, faqItems: next }));
      if (contentEditIndex === i) {
        setContentEditIndex(null);
        setContentEditForm(null);
      } else if (contentEditIndex !== null && contentEditIndex > i) {
        setContentEditIndex(contentEditIndex - 1);
      }
    };

    const addNew = () => {
      const next = [...list, emptyFaqItem()];
      setContent((prev) => ({ ...prev, faqItems: next }));
      setContentEditIndex(next.length - 1);
      setContentEditForm(emptyFaqItem());
    };

    if (loading) {
      return (
        <div className="panel">
          <p>Loading FAQ...</p>
        </div>
      );
    }

    return (
      <div className="panel">
        <h3>FAQ & Help</h3>
        <p className="panel-subtitle">Edit the FAQ items shown on the Help & FAQ page.</p>
        {editing && (
          <div className="admin-content-form">
            <h4>{contentEditIndex >= list.length ? "New FAQ" : "Edit FAQ"}</h4>
            <input placeholder="ID (e.g. what-included)" value={form.id} onChange={(e) => setContentEditForm({ ...form, id: e.target.value })} />
            <input placeholder="Question" value={form.question} onChange={(e) => setContentEditForm({ ...form, question: e.target.value })} />
            <textarea placeholder="Answer" value={form.answer} onChange={(e) => setContentEditForm({ ...form, answer: e.target.value })} rows={4} />
            <div className="form-actions">
              <button type="button" className="btn" onClick={saveEdit}>Done</button>
              <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(null); setContentEditForm(null); }}>Cancel</button>
            </div>
          </div>
        )}
        <ul className="admin-content-list">
          {list.map((item, i) => (
            <li key={i} className="admin-content-item">
              <span>{item.question || item.id || "Untitled"}</span>
              <div className="admin-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setContentEditIndex(i); setContentEditForm({ ...item }); }}>Edit</button>
                <button type="button" className="btn btn-ghost-danger" onClick={() => removeAt(i)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={addNew}>Add FAQ</button>
          <button
            type="button"
            className="btn"
            onClick={() => saveContent("faq")}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => restoreLastContentVersion("faq")}
            disabled={saving || !(contentHistory.faq || []).length}
          >
            Restore last version
          </button>
        </div>
      </div>
    );
  };

  const effectiveView = allowedViews.has(view) ? view : "overview";
  const displayTitle =
    effectiveView === "subscriptions" && !canManageSubscriptions
      ? "Clients"
      : viewTitles[effectiveView] || "Admin Dashboard";
  const canView = (key) => allowedViews.has(key);
  let viewContent;
  if (effectiveView === "overview") viewContent = <AdminOverview onNavigate={setView} />;
  else if (effectiveView === "leads") viewContent = renderLeads();
  else if (effectiveView === "projects") viewContent = renderProjects();
  else if (effectiveView === "subscriptions") viewContent = renderSubscriptions();
  else if (effectiveView === "payments") viewContent = <AdminPayments onLogout={onLogout} />;
  else if (effectiveView === "service-requests") viewContent = <AdminServiceRequests />;
  else if (effectiveView === "analytics") viewContent = <AnalyticsDashboard />;
  else if (effectiveView === "notifications") viewContent = <NotificationManagement />;
  else if (effectiveView === "users") viewContent = renderUsers();
  else if (effectiveView === "services") viewContent = renderServicesEditor();
  else if (effectiveView === "pricing") viewContent = renderPricingEditor();
  else if (effectiveView === "faq") viewContent = renderFaqEditor();
  else if (effectiveView === "planTemplates") viewContent = renderPlanTemplatesEditor();

  return (
    <div className="admin-dashboard admin-layout">
      <Helmet>
        <title>Admin Dashboard | Mars Technology Link (Pty)</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      
      <MobileNav 
        view={view} 
        setView={setView} 
        onLogout={onLogout} 
        allowedViews={allowedViews}
      />
      
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <span className="brand-mark">MTL</span>
          <div className="brand-copy">
            <span className="brand-title">Mars Technology Link</span>
            <span className="brand-subtitle">Admin</span>
          </div>
        </div>
        <nav className="admin-sidebar-nav">
          {canView("overview") && (
            <button
              type="button"
              className={view === "overview" ? "active" : ""}
              onClick={() => setView("overview")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 11L12 3l9 8" />
                  <path d="M5 10v10h5V14h4v6h5V10" />
                </svg>
              </span>
              <span>Overview</span>
            </button>
          )}
          {canView("leads") && (
            <button
              type="button"
              className={view === "leads" ? "active" : ""}
              onClick={() => setView("leads")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M7 8h10M7 12h6" />
                </svg>
              </span>
              <span>
                Leads
                {newLeadCount > 0 && (
                  <span className="admin-nav-badge">{newLeadCount}</span>
                )}
              </span>
            </button>
          )}
          {canView("projects") && (
            <button
              type="button"
              className={view === "projects" ? "active" : ""}
              onClick={() => setView("projects")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 9h18" />
                </svg>
              </span>
              <span>Projects</span>
            </button>
          )}
          {canView("subscriptions") && (
            <button
              type="button"
              className={view === "subscriptions" ? "active" : ""}
              onClick={() => setView("subscriptions")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v20M2 12h20" />
                </svg>
              </span>
              <span>Subscriptions</span>
            </button>
          )}
          {canView("payments") && (
            <button
              type="button"
              className={view === "payments" ? "active" : ""}
              onClick={() => setView("payments")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 5h18v14H3z" />
                  <path d="M7 9h10M7 13h6" />
                </svg>
              </span>
              <span>Payments</span>
            </button>
          )}
          {canView("service-requests") && (
            <button
              type="button"
              className={view === "service-requests" ? "active" : ""}
              onClick={() => setView("service-requests")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </span>
              <span>Service Requests</span>
            </button>
          )}
          {canView("analytics") && (
            <button
              type="button"
              className={view === "analytics" ? "active" : ""}
              onClick={() => setView("analytics")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v18h18" />
                  <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                </svg>
              </span>
              <span>Analytics</span>
            </button>
          )}
          {canView("notifications") && (
            <button
              type="button"
              className={view === "notifications" ? "active" : ""}
              onClick={() => setView("notifications")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </span>
              <span>Notifications</span>
            </button>
          )}
          {canView("services") && (
            <button
              type="button"
              className={view === "services" ? "active" : ""}
              onClick={() => setView("services")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4a2 2 0 1 1 2 2l-1 4 4 6-2 2-6-4-4 1a2 2 0 1 1 0-4" />
                </svg>
              </span>
              <span>Services</span>
            </button>
          )}
          {canView("pricing") && (
            <button
              type="button"
              className={view === "pricing" ? "active" : ""}
              onClick={() => setView("pricing")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 5h10l4 5-9 9-9-9z" />
                  <path d="M12 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3" />
                </svg>
              </span>
              <span>Pricing</span>
            </button>
          )}
          {canView("planTemplates") && (
            <button
              type="button"
              className={view === "planTemplates" ? "active" : ""}
              onClick={() => setView("planTemplates")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="3" width="16" height="18" rx="2" />
                  <path d="M8 7h8M8 11h8M8 15h6" />
                </svg>
              </span>
              <span>Plan templates</span>
            </button>
          )}
          {canView("faq") && (
            <button
              type="button"
              className={view === "faq" ? "active" : ""}
              onClick={() => setView("faq")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-1.5 2-2.5 2" />
                  <path d="M12 16h.01" />
                </svg>
              </span>
              <span>FAQ &amp; Help</span>
            </button>
          )}
          {canView("users") && (
            <button
              type="button"
              className={view === "users" ? "active" : ""}
              onClick={() => setView("users")}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="8" r="3" />
                  <circle cx="17" cy="9" r="2.5" />
                  <path d="M4 18a5 5 0 0 1 10 0" />
                  <path d="M15 18h5a3 3 0 0 0-3-3" />
                </svg>
              </span>
              <span>Team</span>
            </button>
          )}
        </nav>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <h2>{displayTitle}</h2>
            <p>Lead intake, project publishing, and admin management.</p>
          </div>
          <div className="admin-topbar-right">
            <button 
              type="button" 
              className="btn btn-outline btn-sm" 
              onClick={toggleDarkMode}
              title={isDarkMode ? "Light mode" : "Dark mode"}
            >
              {isDarkMode ? "☀️ Light" : "🌙 Dark"}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onLogout}>
              Log out
            </button>
            <div
              className="admin-profile-wrapper"
              onMouseEnter={() => setNotificationsOpen(true)}
              onMouseLeave={() => setNotificationsOpen(false)}
            >
              <div className="admin-profile-chip" title={profile.email || "Signed in admin"}>
                <div className={`admin-avatar${isAuthed ? " admin-avatar-online" : ""}`}>
                  <span>{getInitials(profile.name || profile.email)}</span>
                  {newLeadCount > 0 && (
                    <span className="admin-avatar-badge">{newLeadCount}</span>
                  )}
                </div>
              </div>
              {notificationsOpen && (
                <div className="admin-notifications-popover">
                  <div className="admin-notifications-header">
                    <span>New enquiries</span>
                  </div>
                  {newLeadsList.length === 0 && (
                    <p className="admin-notifications-empty">No new leads.</p>
                  )}
                  {newLeadsList.length > 0 && (
                    <ul className="admin-notifications-list">
                      {newLeadsList.slice(0, 6).map((lead) => (
                        <li
                          key={lead._id}
                          onClick={() => {
                            setView("leads");
                            setFocusedLeadId(lead._id);
                            setNotificationsOpen(false);
                            adminFetch(`/api/admin/leads/${lead._id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ seen: true })
                            }).catch(() => {});
                          }}
                        >
                          <strong>{lead.name || "New enquiry"}</strong>
                          <span>{lead.service || "Service enquiry"}</span>
                          {lead.createdAt && (
                            <span>
                              {new Date(lead.createdAt).toLocaleString(undefined, {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>
        <section className="admin-content">
          {viewContent}
        </section>
        {deleteDialog.open && (
          <div className="admin-dialog-backdrop">
            <div className="admin-dialog">
              <h4>Move project to deleted?</h4>
              <p>
                This will remove{" "}
                <strong>{deleteDialog.projectTitle || "this project"}</strong>{" "}
                from the public site. You can restore it later from the Projects list.
              </p>
              <div className="admin-dialog-actions">
                <button type="button" className="btn btn-outline" onClick={cancelDeleteProject}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" onClick={confirmDeleteProject}>
                  Move to deleted
                </button>
              </div>
            </div>
          </div>
        )}
        {restoreDialog.open && (
          <div className="admin-dialog-backdrop">
            <div className="admin-dialog">
              <h4>Restore previous version?</h4>
              <p>
                This will replace the current draft with the last saved version for{" "}
                <strong>
                  {restoreDialog.type === "services"
                    ? "Services"
                    : restoreDialog.type === "pricing"
                      ? "Pricing"
                      : "FAQ"}
                </strong>
                .
              </p>
              <div className="admin-dialog-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setRestoreDialog({ open: false, type: null })}
                >
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" onClick={confirmRestoreContent}>
                  Restore version
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

