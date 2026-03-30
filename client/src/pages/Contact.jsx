import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { services } from "../data/services.js";
import { plans } from "../data/pricing.js";
import { apiFetch, apiBase } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";
import Breadcrumbs from "../components/Breadcrumbs.jsx";

const PREFERRED_TIMES = [
  { value: "", label: "Any time" },
  { value: "Morning (8am–12pm)", label: "Morning (8am–12pm)" },
  { value: "Afternoon (12pm–5pm)", label: "Afternoon (12pm–5pm)" },
  { value: "Evening (5pm–7pm)", label: "Evening (5pm–7pm)" }
];

const initialForm = (servicesData) => ({
  name: "",
  email: "",
  phone: "",
  service: servicesData[0].title,
  location: "",
  timeline: "Within 30 days",
  budget: "Growth",
  preferredContactTime: "",
  message: "",
  issueType: "CCTV offline",
  priority: "Site down",
  incidentStarted: "Today",
  reference: "",
  topic: "General enquiry",
  consent: false
});

const SEGMENT_LABELS = { schools: "Schools & Education", business: "Business & Companies", home: "Homes & Estates" };
const FORM_TYPES = [
  { id: "service_request", label: "Request service", description: "New installation or upgrade" },
  { id: "fault_report", label: "Report a fault", description: "Existing site support" },
  { id: "general_query", label: "General query", description: "Questions or advice" }
];
const STEP_DEFS = {
  service_request: [
    { id: "contact", title: "Contact details", fields: ["name", "email", "phone", "location"] },
    { id: "plan", title: "Project details", fields: ["service", "timeline", "budget", "preferredContactTime"] },
    { id: "notes", title: "Notes & consent", fields: ["message", "attachment", "consent"] }
  ],
  fault_report: [
    { id: "contact", title: "Contact details", fields: ["name", "email", "phone", "location"] },
    {
      id: "issue",
      title: "Issue details",
      fields: ["service", "issueType", "priority", "incidentStarted", "reference", "preferredContactTime"]
    },
    { id: "notes", title: "Notes & consent", fields: ["message", "attachment", "consent"] }
  ],
  general_query: [
    { id: "contact", title: "Contact details", fields: ["name", "email", "phone", "location"] },
    { id: "message", title: "Your question", fields: ["topic", "message", "preferredContactTime", "consent"] }
  ]
};

export default function Contact() {
  const [searchParams] = useSearchParams();
  const segmentFromUrl = searchParams.get("segment") || "";
  const typeFromUrl = (searchParams.get("type") || "").toLowerCase();
  const formFromUrl = (searchParams.get("form") || "").toLowerCase();
  const inferredType = typeFromUrl === "support" ? "support" : "sales";
  const { addToast } = useToast();
  const [status, setStatus] = useState("idle");
  const [form, setForm] = useState(() => initialForm(services));
  const [attachment, setAttachment] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const segmentLabel = segmentFromUrl && SEGMENT_LABELS[segmentFromUrl] ? SEGMENT_LABELS[segmentFromUrl] : null;
  const segmentKey = segmentLabel ? segmentFromUrl : "";
  const initialFormType = FORM_TYPES.some((f) => f.id === formFromUrl)
    ? formFromUrl
    : inferredType === "support"
      ? "fault_report"
      : "service_request";
  const [activeForm, setActiveForm] = useState(initialFormType);

  const isServiceRequest = activeForm === "service_request";
  const isFaultReport = activeForm === "fault_report";
  const isGeneralQuery = activeForm === "general_query";
  const submitLabel = isServiceRequest ? "Request site visit" : isFaultReport ? "Report fault" : "Send query";

  useEffect(() => {
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setStepIndex(0);
  }, [activeForm]);

  const normalizePhone = (value) => {
    if (!value) return "";
    let cleaned = String(value).trim();
    cleaned = cleaned.replace(/\uFF0B/g, "+");
    cleaned = cleaned.replace(/[^\d+]/g, "");
    if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
    if (cleaned.startsWith("+")) {
      cleaned = `+${cleaned.slice(1).replace(/\+/g, "")}`;
    } else {
      cleaned = cleaned.replace(/\+/g, "");
    }
    if (cleaned.startsWith("268")) cleaned = `+${cleaned}`;
    return cleaned;
  };

  const validateForm = (draft = form) => {
    const nextErrors = {};

    const required = (field, label, minLen = 1) => {
      const value = draft[field] ? String(draft[field]).trim() : "";
      if (!value) {
        nextErrors[field] = `${label} is required`;
      } else if (value.length < minLen) {
        nextErrors[field] = `${label} is too short`;
      }
    };

    required("name", "Full name", 2);
    required("email", "Email", 5);
    required("phone", "Phone", 7);
    required("location", "Location", 2);
    if (!draft.consent) {
      nextErrors.consent = "Consent is required";
    }

    if (draft.email) {
      const email = String(draft.email).trim();
      // Enhanced email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        nextErrors.email = "Please enter a valid email address";
      } else {
        // Check for suspicious patterns
        const domain = email.split('@')[1]?.toLowerCase();
        const disposableDomains = [
          '10minutemail.com', 'guerrillamail.com', 'mailinator.com', 'temp-mail.org',
          'throwaway.email', 'yopmail.com', 'maildrop.cc', 'tempail.com'
        ];
        if (disposableDomains.includes(domain)) {
          nextErrors.email = "Please use a permanent email address";
        } else if (email.includes('..') || email.startsWith('.') || email.endsWith('.')) {
          nextErrors.email = "Please enter a valid email address";
        }
      }
    }

    if (draft.phone) {
      const normalized = normalizePhone(draft.phone);
      const eswatiniRe = /^\+268\d{8}$/;
      if (!eswatiniRe.test(normalized)) {
        nextErrors.phone = "Use a valid Eswatini number, e.g. +26876123456";
      }
    }

    if (isServiceRequest) {
      required("service", "Service");
      required("timeline", "Timeline");
      required("budget", "Package plan");
    }

    if (isFaultReport) {
      required("service", "Service");
      required("issueType", "Issue type");
      required("priority", "Priority");
      required("incidentStarted", "Issue started");
      required("message", "Issue details", 10);
    }

    if (isGeneralQuery) {
      required("topic", "Topic");
      required("message", "Message", 10);
    }

    return nextErrors;
  };

  const getError = (field) => {
    const message = errors[field];
    if (!message) return "";
    if (submitAttempted || touched[field]) return message;
    return "";
  };

  const stepItems = STEP_DEFS[activeForm] || STEP_DEFS.service_request;
  const currentStep = stepItems[stepIndex] || stepItems[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === stepItems.length - 1;

  const markStepTouched = (fields) => {
    setTouched((prev) => {
      const next = { ...prev };
      fields.forEach((field) => {
        next[field] = true;
      });
      return next;
    });
  };

  const hasStepErrors = (nextErrors, fields) => fields.some((field) => nextErrors[field]);

  const goNext = () => {
    if (status === "loading") return;
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    markStepTouched(currentStep.fields);
    if (hasStepErrors(nextErrors, currentStep.fields)) return;
    setStepIndex((prev) => Math.min(prev + 1, stepItems.length - 1));
  };

  const goBack = () => {
    if (status === "loading") return;
    setStepIndex((prev) => Math.max(prev - 1, 0));
  };

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (submitAttempted) setErrors(validateForm(next));
      return next;
    });
  };

  const onBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "phone") {
      setForm((prev) => {
        const normalized = normalizePhone(prev.phone);
        const next = normalized && normalized !== prev.phone ? { ...prev, phone: normalized } : prev;
        setErrors(validateForm(next));
        return next;
      });
      return;
    }
    setErrors(validateForm(form));
  };

  const onFileChange = (e) => {
    const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    if (!file) {
      setAttachment(null);
      setErrors((prev) => ({ ...prev, attachment: undefined }));
      return;
    }
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
    const maxSize = 8 * 1024 * 1024;
    if (!allowed.includes(file.type)) {
      setAttachment(null);
      setErrors((prev) => ({ ...prev, attachment: "Unsupported file type" }));
      return;
    }
    if (file.size > maxSize) {
      setAttachment(null);
      setErrors((prev) => ({ ...prev, attachment: "File must be under 8MB" }));
      return;
    }
    setAttachment(file);
    setErrors((prev) => ({ ...prev, attachment: undefined }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === "loading") return;
    setSubmitAttempted(true);
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstErrorStep = stepItems.findIndex((step) =>
        step.fields.some((field) => nextErrors[field])
      );
      if (firstErrorStep >= 0) setStepIndex(firstErrorStep);
      return;
    }
    setStatus("loading");

    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      location: form.location,
      preferredContactTime: form.preferredContactTime,
      message: form.message,
      type: isServiceRequest ? "sales" : "support",
      category: activeForm,
      consent: form.consent
    };

    if (segmentKey && isServiceRequest) payload.segment = segmentKey;
    if (segmentLabel && isServiceRequest) {
      payload.message = [form.message, `[Inquiry type: ${segmentLabel}]`].filter(Boolean).join(" ");
    }

    if (isServiceRequest) {
      payload.service = form.service;
      payload.timeline = form.timeline;
      payload.budget = form.budget;
    }

    if (isFaultReport) {
      payload.service = form.service;
      payload.issueType = form.issueType;
      payload.priority = form.priority;
      payload.incidentStarted = form.incidentStarted;
      payload.reference = form.reference;
    }

    if (isGeneralQuery) {
      payload.topic = form.topic;
    }

    try {
      if (attachment) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== "") {
            formData.append(key, value);
          }
        });
        formData.append("attachment", attachment);
        const res = await fetch(`${apiBase}/api/contact`, { method: "POST", body: formData });
        if (!res.ok) {
          let message = "Request failed";
          try {
            const data = await res.json();
            message = data?.error || message;
          } catch (err) {
            // ignore parsing errors
          }
          const error = new Error(message);
          error.status = res.status;
          throw error;
        }
      } else {
        await apiFetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }
      setStatus("success");
      setForm(initialForm(services));
      setAttachment(null);
      setFileInputKey((key) => key + 1);
      addToast("Request received. We'll contact you within 24–48 hours. Save our number: +268 76 414 390", "success");
    } catch (err) {
      setStatus("error");
      addToast("Something went wrong. Please try again.", "error");
    }
  };

  return (
    <div className="page">
      <Helmet>
        <title>Contact | Mars Technology Link (Pty)</title>
        <meta name="description" content="Request a site visit for CCTV, Wi-Fi, access control, or solar." />
      </Helmet>
      <section className="section section-contact section-light">
        <Breadcrumbs items={[{ label: "Contact" }]} />
        <div className="contact-grid">
          <div className="contact-intro">
            <p className="contact-kicker">Start a project</p>
            <h2>Book a Site Visit</h2>
            <p className="contact-lede">Tell us what you need and we will schedule a professional assessment within 24-48 hours.</p>
            {segmentLabel && (
              <p className="contact-segment">
                You&apos;re inquiring as: <strong>{segmentLabel}</strong>
              </p>
            )}
            <div className="contact-badges">
              <span className="contact-badge">24–48h response</span>
              <span className="contact-badge">Local engineers</span>
              <span className="contact-badge">No obligation</span>
            </div>
            <div className="contact-steps">
              <div className="contact-step">
                <span className="contact-step-num">1</span>
                <div>
                  <p className="contact-step-title">Share requirements</p>
                  <p className="contact-step-text">We review your needs and location before the visit.</p>
                </div>
              </div>
              <div className="contact-step">
                <span className="contact-step-num">2</span>
                <div>
                  <p className="contact-step-title">On-site assessment</p>
                  <p className="contact-step-text">We inspect coverage, cabling, power, and site layout.</p>
                </div>
              </div>
              <div className="contact-step">
                <span className="contact-step-num">3</span>
                <div>
                  <p className="contact-step-title">Proposal & plan</p>
                  <p className="contact-step-text">You get a clear scope, pricing, and monthly plan.</p>
                </div>
              </div>
            </div>
            <div className="contact-info-card">
              <p className="contact-trust-line">
                <strong>500+ sites</strong> secured — we typically respond within <strong>24–48 hours</strong>.
              </p>
              <div className="contact-coverage">
                <div className="contact-coverage-card">
                  <p className="contact-coverage-title">Coverage map</p>
                  <div className="contact-coverage-map">
                    <span>Eswatini</span>
                  </div>
                </div>
              </div>
              <div className="contact-details">
                <div>
                  <strong>Service Areas</strong>
                  <span>Manzini, Mbabane, Piggs Peak</span>
                </div>
                <div>
                  <strong>Email</strong>
                  <a href="mailto:marstechnologylink@gmail.com">marstechnologylink@gmail.com</a>
                </div>
                <div>
                  <strong>Phone</strong>
                  <a href="tel:+26876414390">+268 76 414 390</a>
                </div>
              </div>
            </div>
          </div>
          <div className="contact-form-wrap">
            <div className="contact-tabs" role="tablist" aria-label="Contact form type">
              {FORM_TYPES.map((formType) => (
                <button
                  key={formType.id}
                  type="button"
                  className={`contact-tab${activeForm === formType.id ? " is-active" : ""}`}
                  onClick={() => setActiveForm(formType.id)}
                  role="tab"
                  aria-selected={activeForm === formType.id}
                >
                  <span>{formType.label}</span>
                  <small>{formType.description}</small>
                </button>
              ))}
            </div>
            <form className="form" onSubmit={onSubmit} noValidate>
              <div className="form-head">
                <h3>Tell us about your site</h3>
                <p>We use this to prepare your assessment and confirm feasibility.</p>
              </div>
              <div className="contact-sla">
                <span className="contact-sla-badge">Response SLA: 24–48h</span>
                <span className="contact-sla-hours">Support hours: Mon–Fri, 08:00–17:00</span>
              </div>
              <div className="form-steps" role="list" aria-label="Form progress">
                {stepItems.map((step, index) => (
                  <div
                    key={step.id}
                    className={`form-step${index === stepIndex ? " is-active" : ""}${index < stepIndex ? " is-complete" : ""}`}
                    role="listitem"
                  >
                    <span className="form-step-num">{index + 1}</span>
                    <span className="form-step-title">{step.title}</span>
                  </div>
                ))}
              </div>
              {isServiceRequest && (
                <a className="form-download" href="/api/forms/service-request.pdf" download>
                  Download service request PDF
                </a>
              )}
              {currentStep.id === "contact" && (
                <>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-name">Full name</label>
                      <input
                        id="contact-name"
                        name="name"
                        placeholder="Full name"
                        value={form.name}
                        onChange={onChange}
                        onBlur={() => onBlur("name")}
                        className={getError("name") ? "input-error" : ""}
                        required
                        aria-required="true"
                        aria-invalid={Boolean(getError("name"))}
                        autoComplete="name"
                      />
                      {getError("name") && <span className="field-error">{getError("name")}</span>}
                      <span className="field-hint">Use the name we should address the quote to.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-email">Email</label>
                      <input
                        id="contact-email"
                        name="email"
                        placeholder="Email"
                        type="email"
                        value={form.email}
                        onChange={onChange}
                        onBlur={() => onBlur("email")}
                        className={getError("email") ? "input-error" : ""}
                        required
                        aria-required="true"
                        aria-invalid={Boolean(getError("email"))}
                        autoComplete="email"
                      />
                      {getError("email") && <span className="field-error">{getError("email")}</span>}
                      <span className="field-hint">We&apos;ll send confirmations here.</span>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-phone">Phone</label>
                      <input
                        id="contact-phone"
                        name="phone"
                        placeholder="Phone"
                        type="tel"
                        value={form.phone}
                        onChange={onChange}
                        onBlur={() => onBlur("phone")}
                        className={getError("phone") ? "input-error" : ""}
                        required
                        aria-required="true"
                        aria-invalid={Boolean(getError("phone"))}
                        autoComplete="tel"
                      />
                      {getError("phone") && <span className="field-error">{getError("phone")}</span>}
                      <span className="field-hint">Use the format +26876123456.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-location">Location</label>
                      <input
                        id="contact-location"
                        name="location"
                        placeholder="Location"
                        value={form.location}
                        onChange={onChange}
                        onBlur={() => onBlur("location")}
                        className={getError("location") ? "input-error" : ""}
                        required
                        aria-required="true"
                        aria-invalid={Boolean(getError("location"))}
                      />
                      {getError("location") && <span className="field-error">{getError("location")}</span>}
                      <span className="field-hint">Town/city and area are enough.</span>
                    </div>
                  </div>
                </>
              )}
              {currentStep.id === "plan" && isServiceRequest && (
                <>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-service">Service</label>
                      <select
                        id="contact-service"
                        name="service"
                        value={form.service}
                        onChange={onChange}
                        onBlur={() => onBlur("service")}
                        aria-label="Service of interest"
                        className={getError("service") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("service"))}
                      >
                        {services.map((s) => (
                          <option key={s.title} value={s.title}>{s.title}</option>
                        ))}
                      </select>
                      {getError("service") && <span className="field-error">{getError("service")}</span>}
                      <span className="field-hint">Choose the primary service to focus on.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-timeline">Timeline</label>
                      <select
                        id="contact-timeline"
                        name="timeline"
                        value={form.timeline}
                        onChange={onChange}
                        onBlur={() => onBlur("timeline")}
                        aria-label="Timeline"
                        className={getError("timeline") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("timeline"))}
                      >
                        <option>Urgent (0-7 days)</option>
                        <option>Within 30 days</option>
                        <option>1-3 months</option>
                        <option>Planning for later</option>
                      </select>
                      {getError("timeline") && <span className="field-error">{getError("timeline")}</span>}
                      <span className="field-hint">Helps us plan the right visit window.</span>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-plan">Package plan</label>
                      <select
                        id="contact-plan"
                        name="budget"
                        value={form.budget}
                        onChange={onChange}
                        onBlur={() => onBlur("budget")}
                        aria-label="Package plan"
                        className={getError("budget") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("budget"))}
                      >
                        {plans.map((plan) => (
                          <option key={plan.id} value={plan.name}>
                            {plan.name} {plan.price ? `— ${plan.price}${plan.period || ""}` : ""}
                          </option>
                        ))}
                      </select>
                      {getError("budget") && <span className="field-error">{getError("budget")}</span>}
                      <span className="field-hint">We can adjust if you need a custom scope.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-time">Preferred contact time</label>
                      <select
                        id="contact-time"
                        name="preferredContactTime"
                        value={form.preferredContactTime}
                        onChange={onChange}
                        aria-label="Preferred contact time"
                      >
                        {PREFERRED_TIMES.map((opt) => (
                          <option key={opt.value || "any"} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      <span className="field-hint">Optional, we can call any time.</span>
                    </div>
                  </div>
                </>
              )}
              {currentStep.id === "issue" && isFaultReport && (
                <>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-service">Service</label>
                      <select
                        id="contact-service"
                        name="service"
                        value={form.service}
                        onChange={onChange}
                        onBlur={() => onBlur("service")}
                        aria-label="Service of interest"
                        className={getError("service") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("service"))}
                      >
                        {services.map((s) => (
                          <option key={s.title} value={s.title}>{s.title}</option>
                        ))}
                      </select>
                      {getError("service") && <span className="field-error">{getError("service")}</span>}
                      <span className="field-hint">Choose the primary service to focus on.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-issue">Issue type</label>
                      <select
                        id="contact-issue"
                        name="issueType"
                        value={form.issueType}
                        onChange={onChange}
                        onBlur={() => onBlur("issueType")}
                        aria-label="Issue type"
                        className={getError("issueType") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("issueType"))}
                      >
                        <option>CCTV offline</option>
                        <option>Wi-Fi down</option>
                        <option>Access control failure</option>
                        <option>Power / solar issue</option>
                        <option>Intermittent faults</option>
                        <option>Other</option>
                      </select>
                      {getError("issueType") && <span className="field-error">{getError("issueType")}</span>}
                      <span className="field-hint">Tell us what is not working.</span>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-priority">Priority</label>
                      <select
                        id="contact-priority"
                        name="priority"
                        value={form.priority}
                        onChange={onChange}
                        onBlur={() => onBlur("priority")}
                        aria-label="Priority"
                        className={getError("priority") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("priority"))}
                      >
                        <option>Site down</option>
                        <option>Major impact</option>
                        <option>Minor impact</option>
                      </select>
                      {getError("priority") && <span className="field-error">{getError("priority")}</span>}
                      <span className="field-hint">Helps us triage quickly.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-incident">Issue started</label>
                      <select
                        id="contact-incident"
                        name="incidentStarted"
                        value={form.incidentStarted}
                        onChange={onChange}
                        onBlur={() => onBlur("incidentStarted")}
                        aria-label="Issue started"
                        className={getError("incidentStarted") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("incidentStarted"))}
                      >
                        <option>Today</option>
                        <option>Yesterday</option>
                        <option>Within 3 days</option>
                        <option>Over a week</option>
                      </select>
                      {getError("incidentStarted") && <span className="field-error">{getError("incidentStarted")}</span>}
                      <span className="field-hint">Approximate start time is fine.</span>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-reference">Site reference (optional)</label>
                      <input
                        id="contact-reference"
                        name="reference"
                        placeholder="Site reference / asset ID (optional)"
                        value={form.reference}
                        onChange={onChange}
                        aria-label="Site reference or asset ID"
                      />
                      <span className="field-hint">If you have a site code or asset ID, add it here.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-time-fault">Preferred contact time</label>
                      <select
                        id="contact-time-fault"
                        name="preferredContactTime"
                        value={form.preferredContactTime}
                        onChange={onChange}
                        aria-label="Preferred contact time"
                      >
                        {PREFERRED_TIMES.map((opt) => (
                          <option key={opt.value || "any"} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      <span className="field-hint">Optional, we can call any time.</span>
                    </div>
                  </div>
                </>
              )}
              {currentStep.id === "message" && isGeneralQuery && (
                <>
                  <div className="form-row">
                    <div className="field">
                      <label className="field-label" htmlFor="contact-topic">Topic</label>
                      <select
                        id="contact-topic"
                        name="topic"
                        value={form.topic}
                        onChange={onChange}
                        onBlur={() => onBlur("topic")}
                        aria-label="Topic"
                        className={getError("topic") ? "input-error" : ""}
                        aria-invalid={Boolean(getError("topic"))}
                      >
                        <option>General enquiry</option>
                        <option>Pricing</option>
                        <option>Service coverage</option>
                        <option>Support question</option>
                        <option>Partnerships</option>
                      </select>
                      {getError("topic") && <span className="field-error">{getError("topic")}</span>}
                      <span className="field-hint">Choose the area you want help with.</span>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="contact-time-query">Preferred contact time</label>
                      <select
                        id="contact-time-query"
                        name="preferredContactTime"
                        value={form.preferredContactTime}
                        onChange={onChange}
                        aria-label="Preferred contact time"
                      >
                        {PREFERRED_TIMES.map((opt) => (
                          <option key={opt.value || "any"} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      <span className="field-hint">Optional, we can call any time.</span>
                    </div>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="contact-message">Your question</label>
                    <textarea
                      id="contact-message"
                      name="message"
                      placeholder="What can we help you with?"
                      value={form.message}
                      onChange={onChange}
                      onBlur={() => onBlur("message")}
                      className={getError("message") ? "input-error" : ""}
                      aria-label="Additional message"
                      aria-invalid={Boolean(getError("message"))}
                      required
                      aria-required="true"
                      rows="3"
                    />
                    {getError("message") && <span className="field-error">{getError("message")}</span>}
                    <span className="field-hint">Add details that help us answer quickly.</span>
                  </div>
                  <div className="form-consent">
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        name="consent"
                        checked={Boolean(form.consent)}
                        onChange={(e) => setForm((prev) => ({ ...prev, consent: e.target.checked }))}
                        onBlur={() => onBlur("consent")}
                      />
                      <span>
                        I agree to be contacted by Mars Technology Link about this request and understand my details will be
                        used for service follow‑up.
                      </span>
                    </label>
                    {getError("consent") && <span className="field-error">{getError("consent")}</span>}
                    <span className="field-hint">
                      We only use your data to respond to this request.
                    </span>
                  </div>
                </>
              )}
              {currentStep.id === "notes" && !isGeneralQuery && (
                <>
                  {(isServiceRequest || isFaultReport) && (
                    <div className="form-row">
                      <div className="field">
                        <label className="file-field" htmlFor="contact-attachment">
                          <span>Attach photos or site plan (optional)</span>
                          <input
                            id="contact-attachment"
                            type="file"
                            name="attachment"
                            onChange={onFileChange}
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            key={fileInputKey}
                          />
                        </label>
                        {getError("attachment") && <span className="field-error">{getError("attachment")}</span>}
                        <span className="field-hint">PDF or image files up to 8MB.</span>
                      </div>
                    </div>
                  )}
                  <div className="field">
                    <label className="field-label" htmlFor="contact-message">
                      {isFaultReport ? "Fault details" : "Project notes"}
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      placeholder={isFaultReport ? "Describe the fault or issue" : "Project notes (optional)"}
                      value={form.message}
                      onChange={onChange}
                      onBlur={() => onBlur("message")}
                      className={getError("message") ? "input-error" : ""}
                      aria-label="Additional message"
                      aria-invalid={Boolean(getError("message"))}
                      required={isFaultReport}
                      aria-required={isFaultReport}
                      rows="3"
                    />
                    {getError("message") && <span className="field-error">{getError("message")}</span>}
                    <span className="field-hint">Add details that help us prepare or resolve faster.</span>
                  </div>
                  <div className="form-consent">
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        name="consent"
                        checked={Boolean(form.consent)}
                        onChange={(e) => setForm((prev) => ({ ...prev, consent: e.target.checked }))}
                        onBlur={() => onBlur("consent")}
                      />
                      <span>
                        I agree to be contacted by Mars Technology Link about this request and understand my details will be
                        used for service follow‑up.
                      </span>
                    </label>
                    {getError("consent") && <span className="field-error">{getError("consent")}</span>}
                    <span className="field-hint">
                      We only use your data to respond to this request.
                    </span>
                  </div>
                </>
              )}
              <div className="form-actions">
                {!isFirstStep && (
                  <button type="button" className="btn btn-outline" onClick={goBack} disabled={status === "loading"}>
                    Back
                  </button>
                )}
                {!isLastStep && (
                  <button type="button" className="btn" onClick={goNext} disabled={status === "loading"}>
                    Next
                  </button>
                )}
                {isLastStep && (
                  <button className="btn" type="submit" disabled={status === "loading"} aria-busy={status === "loading"}>
                    {status === "loading" ? "Sending..." : submitLabel}
                  </button>
                )}
              </div>
              {isLastStep && (
                <div className="contact-cta-row">
                  <a className="btn btn-outline contact-cta" href="tel:+26876414390">Call now</a>
                  <a
                    className="btn btn-ghost contact-cta whatsapp-cta"
                    href="https://wa.me/26876414390"
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                </div>
              )}
              {isLastStep && status === "success" && (
                <p className="form-status success" role="status">
                  Request received. We&apos;ll contact you within 24–48 hours. Save our number: +268 76 414 390
                </p>
              )}
              {isLastStep && status === "error" && (
                <p className="form-status error" role="alert">
                  Something went wrong. Please try again.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}








