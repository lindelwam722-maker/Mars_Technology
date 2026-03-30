export const clientTypeOptions = [
  { value: "home", label: "Home" },
  { value: "school", label: "School" },
  { value: "company", label: "Company" },
  { value: "ngo", label: "NGO" },
  { value: "other", label: "Other" }
];

export const defaultPlanTemplates = {
  home: {
    label: "Home Essential",
    planName: "Home Solar + Security",
    services: ["Solar Monitoring", "CCTV", "Wi-Fi"],
    amount: 950,
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL",
    tagline: "All-in protection and power assurance for modern homes."
  },
  school: {
    label: "School Secure+",
    planName: "Campus Secure+ Bundle",
    services: ["Campus Wi-Fi", "CCTV", "Access Control"],
    amount: 1500,
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL",
    tagline: "Coverage across classrooms, offices, and campus access points."
  },
  company: {
    label: "Business Continuity",
    planName: "Business Power + Safety",
    services: ["Solar Monitoring", "CCTV", "Access Control"],
    amount: 1850,
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL",
    tagline: "Reliable uptime with secure access for teams and visitors."
  },
  ngo: {
    label: "NGO Field Support",
    planName: "Community Operations Pack",
    services: ["Wi-Fi", "CCTV"],
    amount: 1200,
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL",
    tagline: "Essential connectivity and safety for outreach locations."
  },
  other: {
    label: "Custom Build",
    planName: "Tailored Service Bundle",
    services: ["CCTV", "Wi-Fi"],
    amount: 1100,
    interval: "month",
    minimumTermMonths: 24,
    currency: "SZL",
    tagline: "A flexible baseline you can refine with the MTL team."
  }
};

export const normalizePlanTemplates = (list, fallback = defaultPlanTemplates) => {
  const normalized = { ...fallback };
  if (!Array.isArray(list)) return normalized;
  list.forEach((entry) => {
    if (!entry) return;
    const key = String(entry.key || entry.clientType || entry.type || "").toLowerCase();
    if (!key) return;
    normalized[key] = {
      label: String(entry.label || normalized[key]?.label || "").trim() || normalized[key]?.label,
      planName: String(entry.planName || normalized[key]?.planName || "").trim() || normalized[key]?.planName,
      services: Array.isArray(entry.services)
        ? entry.services.filter(Boolean)
        : String(entry.services || "")
            .split(/\r?\n|,/)
            .map((s) => s.trim())
            .filter(Boolean),
      amount: Number(entry.amount) || 0,
      interval: String(entry.interval || normalized[key]?.interval || "month").trim() || "month",
      minimumTermMonths: Number(entry.minimumTermMonths) || normalized[key]?.minimumTermMonths || 24,
      currency: String(entry.currency || normalized[key]?.currency || "SZL").trim() || "SZL",
      tagline: String(entry.tagline || normalized[key]?.tagline || "").trim() || normalized[key]?.tagline
    };
  });
  return normalized;
};

export const getPlanTemplate = (type, templates = defaultPlanTemplates) => {
  const key = String(type || "").toLowerCase();
  return templates[key] || templates.home || defaultPlanTemplates.home;
};
