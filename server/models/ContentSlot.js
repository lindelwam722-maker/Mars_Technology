import mongoose from "mongoose";

const ContentSlotSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ["services", "pricing", "faq", "planTemplates"],
      unique: true
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: () => []
    },
    history: [
      {
        data: { type: mongoose.Schema.Types.Mixed },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

export const ContentSlot = mongoose.model("ContentSlot", ContentSlotSchema);

/** Default data used when no document exists (e.g. first run). */
export const defaults = {
  services: [
    { slug: "cctv-systems", iconKey: "cctv", title: "CCTV Systems", tag: "Security & Visibility", summary: "Design, install, and maintain high-clarity surveillance with remote access and smart alerts.", highlights: ["4K and low-light camera options", "Mobile and desktop remote viewing", "Smart alerts and motion zones", "Clean, labeled cabling and documentation"] },
    { slug: "business-wifi", iconKey: "wifi", title: "Business Wi-Fi", tag: "Coverage & Speed", summary: "Enterprise-grade coverage with heat mapping, load balancing, and secure guest access.", highlights: ["Site surveys and heat maps", "Secure VLAN segmentation", "Guest portals and usage insights", "Controller-based management"] },
    { slug: "access-control", iconKey: "access", title: "Access Control", tag: "Control & Compliance", summary: "Card, keypad, and biometric access with audit trails and remote management.", highlights: ["Multi-site access control", "Biometric or RFID options", "Automated time rules", "Audit logs and compliance reports"] },
    { slug: "solar-solutions", iconKey: "solar", title: "Solar Solutions", tag: "Power & Savings", summary: "Grid-tied and hybrid solar systems with clean installs and monitored performance.", highlights: ["System sizing and ROI analysis", "Hybrid and backup options", "Inverter monitoring", "Battery-ready designs"] }
  ],
  pricing: [
    { id: "starter", name: "Starter", description: "Ideal for small sites: one service, single location.", price: "From R2 499", period: "/month", features: ["One service (CCTV, Wi‑Fi, Access, or Solar)", "Site assessment & installation", "Monthly monitoring & support", "24–48h response"], cta: "Get started", highlighted: false },
    { id: "growth", name: "Growth", description: "For schools and growing businesses. Multiple services, one bill.", price: "From R6 999", period: "/month", features: ["Up to 3 services combined", "Dedicated support contact", "Quarterly health checks", "Priority response"], cta: "View plan", highlighted: true },
    { id: "enterprise", name: "Enterprise", description: "Multi-site, full stack. CCTV, Wi‑Fi, access, solar — fully managed.", price: "Custom", period: "", features: ["All services, multiple sites", "24/7 monitoring & alerts", "SLA-backed uptime", "Account manager"], cta: "Contact us", highlighted: false }
  ],
  faq: [
    { id: "what-included", question: "What's included in my monthly subscription?", answer: "Your subscription covers professional installation (once), hardware as per your plan, ongoing monitoring where applicable, software updates, and support. Maintenance and call-outs are included within the terms of your plan." },
    { id: "how-get-help", question: "How do I get technical support or report an issue?", answer: "Log a request via the Contact page or call us. For existing clients we offer priority support; you can request a callback or email us with your client reference for faster assistance." },
    { id: "response-time", question: "What is your response time for support?", answer: "We aim to respond within 24–48 hours for general enquiries. Priority and Enterprise plans get faster response; critical outages are escalated immediately." },
    { id: "add-services", question: "Can I add more services or upgrade later?", answer: "Yes. You can upgrade your plan or add services (e.g. add solar to an existing CCTV + Wi‑Fi package). We'll do a site visit and adjust your monthly subscription accordingly." },
    { id: "areas", question: "Which areas do you serve?", answer: "We operate in Johannesburg, Pretoria, Cape Town, Durban and surrounding areas. Contact us with your location and we'll confirm coverage and schedule a site visit." },
    { id: "schools-homes", question: "Do you work with schools and homes as well as businesses?", answer: "Yes. We serve schools, businesses, and homes. Each segment has tailored packages — from campus-wide Wi‑Fi and access control to residential solar and security." }
  ],
  planTemplates: [
    {
      key: "home",
      label: "Home Essential",
      planName: "Home Solar + Security",
      services: ["Solar Monitoring", "CCTV", "Wi-Fi"],
      amount: 950,
      interval: "month",
      minimumTermMonths: 24,
      currency: "SZL",
      tagline: "All-in protection and power assurance for modern homes."
    },
    {
      key: "school",
      label: "School Secure+",
      planName: "Campus Secure+ Bundle",
      services: ["Campus Wi-Fi", "CCTV", "Access Control"],
      amount: 1500,
      interval: "month",
      minimumTermMonths: 24,
      currency: "SZL",
      tagline: "Coverage across classrooms, offices, and campus access points."
    },
    {
      key: "company",
      label: "Business Continuity",
      planName: "Business Power + Safety",
      services: ["Solar Monitoring", "CCTV", "Access Control"],
      amount: 1850,
      interval: "month",
      minimumTermMonths: 24,
      currency: "SZL",
      tagline: "Reliable uptime with secure access for teams and visitors."
    },
    {
      key: "ngo",
      label: "NGO Field Support",
      planName: "Community Operations Pack",
      services: ["Wi-Fi", "CCTV"],
      amount: 1200,
      interval: "month",
      minimumTermMonths: 24,
      currency: "SZL",
      tagline: "Essential connectivity and safety for outreach locations."
    },
    {
      key: "other",
      label: "Custom Build",
      planName: "Tailored Service Bundle",
      services: ["CCTV", "Wi-Fi"],
      amount: 1100,
      interval: "month",
      minimumTermMonths: 24,
      currency: "SZL",
      tagline: "A flexible baseline you can refine with the MTL team."
    }
  ]
};
