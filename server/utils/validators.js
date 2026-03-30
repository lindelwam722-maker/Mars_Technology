const requiredString = (value, field) => {
  if (typeof value !== "string" || !value.trim()) {
    return `${field} is required`;
  }
  return null;
};

const optionalString = (value) => {
  if (value == null) return null;
  if (typeof value !== "string") return "must be a string";
  return null;
};

// Robust email validation for production use
export const validateEmail = (email) => {
  if (!email || typeof email !== "string") {
    return "Email is required";
  }

  const trimmed = email.trim();
  if (!trimmed) {
    return "Email cannot be empty";
  }

  // Basic email regex pattern
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return "Please enter a valid email address";
  }

  // Check for common disposable email domains (basic check)
  const disposableDomains = [
    '10minutemail.com', 'guerrillamail.com', 'mailinator.com', 'temp-mail.org',
    'throwaway.email', 'yopmail.com', 'maildrop.cc', 'tempail.com'
  ];

  const domain = trimmed.split('@')[1]?.toLowerCase();
  if (disposableDomains.includes(domain)) {
    return "Please use a permanent email address";
  }

  // Check for suspicious patterns
  if (trimmed.includes('..') || trimmed.startsWith('.') || trimmed.endsWith('.')) {
    return "Please enter a valid email address";
  }

  return null; // Valid email
};

export const validateContactPayload = (body = {}) => {
  const errors = [];
  const category = body.category || "service_request";
  const allowedCategories = ["service_request", "fault_report", "general_query"];
  if (!allowedCategories.includes(category)) {
    errors.push({ field: "category", message: "category must be service_request, fault_report, or general_query" });
  }

  const requiredBase = ["name", "email", "phone", "location"];
  const requiredByCategory = {
    service_request: ["service", "timeline", "budget"],
    fault_report: ["service", "issueType", "priority", "incidentStarted", "message"],
    general_query: ["topic", "message"]
  };

  const optionalFields = [
    "message",
    "preferredContactTime",
    "segment",
    "type",
    "category",
    "issueType",
    "priority",
    "incidentStarted",
    "reference",
    "topic"
  ];

  const requiredFields = [
    ...requiredBase,
    ...(requiredByCategory[category] || [])
  ];

  const fields = [
    ...requiredFields.map((field) => [field, true]),
    ...optionalFields.map((field) => [field, false])
  ];

  for (const [field, required] of fields) {
    const value = body[field];
    if (required) {
      const err = requiredString(value, field);
      if (err) errors.push({ field, message: err });
    } else if (value !== undefined) {
      const err = optionalString(value);
      if (err) errors.push({ field, message: `${field} ${err}` });
    }
  }

  if (body.email && typeof body.email === "string") {
    const emailError = validateEmail(body.email);
    if (emailError) {
      errors.push({ field: "email", message: emailError });
    }
  }

  if (body.phone && typeof body.phone === "string") {
    let cleaned = body.phone.trim();
    cleaned = cleaned.replace(/\uFF0B/g, "+");
    cleaned = cleaned.replace(/[^\d+]/g, "");
    if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
    if (cleaned.startsWith("+")) {
      cleaned = `+${cleaned.slice(1).replace(/\+/g, "")}`;
    } else {
      cleaned = cleaned.replace(/\+/g, "");
    }
    if (cleaned.startsWith("268")) cleaned = `+${cleaned}`;
    const eswatiniRe = /^\+268\d{8}$/;
    if (!eswatiniRe.test(cleaned)) {
      errors.push({ field: "phone", message: "phone must be a valid Eswatini number like +26876123456" });
    }
  }

  if (body.name && typeof body.name === "string") {
    if (body.name.trim().length < 2) {
      errors.push({ field: "name", message: "name is too short" });
    }
  }

  if (body.location && typeof body.location === "string") {
    if (body.location.trim().length < 2) {
      errors.push({ field: "location", message: "location is too short" });
    }
  }

  if (body.message && typeof body.message === "string") {
    if (body.message.trim().length < 10) {
      errors.push({ field: "message", message: "message must be at least 10 characters" });
    }
  }

  if (["service_request", "fault_report", "general_query"].includes(category)) {
    if (body.consent !== true && body.consent !== "true") {
      errors.push({ field: "consent", message: "consent must be accepted" });
    }
  }

  if (body.type && !["sales", "support"].includes(body.type)) {
    errors.push({ field: "type", message: "type must be 'sales' or 'support'" });
  }

  return {
    ok: errors.length === 0,
    errors
  };
};

export const validateLoginPayload = (body = {}) => {
  const errors = [];
  if (!body.email || typeof body.email !== "string" || !body.email.trim()) {
    errors.push({ field: "email", message: "email is required" });
  }
  if (!body.password || typeof body.password !== "string" || !body.password) {
    errors.push({ field: "password", message: "password is required" });
  }
  return {
    ok: errors.length === 0,
    errors
  };
};

export const validateAdminPassword = (password) => {
  const errors = [];
  if (!password || typeof password !== "string" || !password.trim()) {
    errors.push("Password is required");
  } else {
    const value = password.trim();
    if (value.length < 10) {
      errors.push("Password must be at least 10 characters long");
    }
    if (!/[A-Z]/.test(value)) {
      errors.push("Password must include at least one uppercase letter");
    }
    if (!/[a-z]/.test(value)) {
      errors.push("Password must include at least one lowercase letter");
    }
    if (!/[0-9]/.test(value)) {
      errors.push("Password must include at least one number");
    }
    if (!/[^A-Za-z0-9]/.test(value)) {
      errors.push("Password must include at least one symbol");
    }
    const lower = value.toLowerCase();
    const common = [
      "password",
      "password123",
      "12345678",
      "123456789",
      "1234567890",
      "qwerty",
      "qwerty123",
      "letmein",
      "welcome",
      "admin",
      "admin123",
      "iloveyou",
      "11111111",
      "abc123",
      "monkey",
      "passw0rd"
    ];
    if (common.includes(lower)) {
      errors.push("Password is too common");
    }
  }

  return {
    ok: errors.length === 0,
    errors
  };
};
