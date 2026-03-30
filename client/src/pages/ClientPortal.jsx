import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";
import { clientTypeOptions, getPlanTemplate, normalizePlanTemplates } from "../lib/planTemplates.js";

const emptySignin = { email: "", password: "" };
const emptySignup = { name: "", email: "", password: "", confirm: "", clientType: "home" };
const emptyVerify = { email: "", token: "" };
const emptyForgot = { email: "" };
const emptyReset = { email: "", token: "", password: "", confirm: "" };

export default function ClientPortal() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [mode, setMode] = useState("signin");
  const [status, setStatus] = useState("idle");
  const [notice, setNotice] = useState({ type: "", message: "" });
  const [verifiedReady, setVerifiedReady] = useState(false);
  const [lastSignup, setLastSignup] = useState({ email: "", password: "" });
  const [signin, setSignin] = useState(emptySignin);
  const [signup, setSignup] = useState(emptySignup);
  const [verify, setVerify] = useState(emptyVerify);
  const [forgot, setForgot] = useState(emptyForgot);
  const [reset, setReset] = useState(emptyReset);
  const [showPassword, setShowPassword] = useState({
    signin: false,
    signup: false,
    reset: false
  });
  const [templateMap, setTemplateMap] = useState(null);

  const setMessage = (type, message) => setNotice({ type, message });
  const normalizeEmail = (value) => String(value || "").trim().toLowerCase();
  const isValidEmail = (value) => /\S+@\S+\.\S+/.test(String(value || "").trim());
  const getPasswordIssues = (value) => {
    const issues = [];
    const password = String(value || "");
    if (password.trim().length < 10) issues.push("At least 10 characters");
    if (!/[A-Z]/.test(password)) issues.push("One uppercase letter");
    if (!/[a-z]/.test(password)) issues.push("One lowercase letter");
    if (!/[0-9]/.test(password)) issues.push("One number");
    if (!/[^A-Za-z0-9]/.test(password)) issues.push("One symbol");
    const common = new Set([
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
    ]);
    if (common.has(password.trim().toLowerCase())) issues.push("Not a common password");
    return issues;
  };

  const signupPasswordIssues = getPasswordIssues(signup.password);
  const resetPasswordIssues = getPasswordIssues(reset.password);
  const templatePreview = getPlanTemplate(signup.clientType, templateMap || undefined);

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
  const scorePassword = (value) => {
    const password = String(value || "");
    let score = 0;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    if (password.length >= 16) score += 1;
    const common = new Set([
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
    ]);
    if (common.has(password.trim().toLowerCase())) score = Math.min(score, 1);
    return Math.max(0, Math.min(score, 6));
  };
  const signupScore = scorePassword(signup.password);
  const resetScore = scorePassword(reset.password);

  const onSignin = async (e) => {
    e.preventDefault();
    if (!isValidEmail(signin.email) || !signin.password) {
      setMessage("error", "Enter a valid email and password.");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizeEmail(signin.email),
          password: signin.password
        })
      });
      addToast("Welcome back!", "success");
      navigate("/client/dashboard");
    } catch (err) {
      if (err?.message === "Email not verified") {
        setVerify({ email: signin.email, token: "" });
        setMode("verify");
      }
      if (err?.message?.toLowerCase().includes("too many login attempts")) {
        setMessage("error", "Too many attempts. Please wait 15 minutes and try again.");
      } else {
        setMessage("error", err?.message || "Sign in failed.");
      }
      addToast(err?.message || "Sign in failed.", "error");
    } finally {
      setStatus("idle");
    }
  };

  const attemptAutoLogin = async () => {
    if (!lastSignup.email || !lastSignup.password) {
      setMode("signin");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: lastSignup.email,
          password: lastSignup.password
        })
      });
      addToast("Welcome! Your email is verified.", "success");
      navigate("/client/dashboard");
    } catch (err) {
      setMessage("error", err?.message || "Sign in failed.");
      setMode("signin");
    } finally {
      setStatus("idle");
    }
  };

  const onSignup = async (e) => {
    e.preventDefault();
    const normalizedEmail = normalizeEmail(signup.email);
    if (!isValidEmail(normalizedEmail)) {
      setMessage("error", "Enter a valid email address.");
      return;
    }
    if (signupPasswordIssues.length) {
      setMessage("error", "Password does not meet the requirements.");
      return;
    }
    if (signup.password !== signup.confirm) {
      setMessage("error", "Passwords do not match.");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      const data = await apiFetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: signup.name,
          email: normalizedEmail,
          password: signup.password,
          clientType: signup.clientType
        })
      });
      setLastSignup({ email: normalizedEmail, password: signup.password });
      setVerifiedReady(false);
      setVerify({ email: normalizedEmail, token: data?.verificationToken || "" });
      setMode("verify");
      setMessage("info", data?.verificationToken
        ? "Verification token generated. Use it below to verify your email."
        : "Check your email for the verification link.");
    } catch (err) {
      if (err?.message?.toLowerCase().includes("too many login attempts")) {
        setMessage("error", "Too many attempts. Please wait 15 minutes and try again.");
      } else {
        setMessage("error", err?.message || "Sign up failed.");
      }
    } finally {
      setStatus("idle");
    }
  };

  const onVerify = async (e) => {
    e.preventDefault();
    if (!isValidEmail(verify.email) || !verify.token) {
      setMessage("error", "Enter a valid email and verification token.");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      await apiFetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizeEmail(verify.email),
          token: verify.token
        })
      });
      setMode("signin");
      setMessage("success", "Email verified! You can sign in now.");
      setVerifiedReady(true);
    } catch (err) {
      if (err?.message?.toLowerCase().includes("too many login attempts")) {
        setMessage("error", "Too many attempts. Please wait 15 minutes and try again.");
      } else {
        setMessage("error", err?.message || "Verification failed.");
      }
      setVerifiedReady(false);
    } finally {
      setStatus("idle");
    }
  };

  const onForgot = async (e) => {
    e.preventDefault();
    if (!isValidEmail(forgot.email)) {
      setMessage("error", "Enter a valid email address.");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      const data = await apiFetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizeEmail(forgot.email) })
      });
      setReset({
        email: forgot.email,
        token: data?.resetToken || "",
        password: "",
        confirm: ""
      });
      setMode("reset");
      setMessage("info", data?.resetToken
        ? "Reset token generated. Use it below to set a new password."
        : "If the email exists, a reset link was sent.");
    } catch (err) {
      if (err?.message?.toLowerCase().includes("too many login attempts")) {
        setMessage("error", "Too many attempts. Please wait 15 minutes and try again.");
      } else {
        setMessage("error", err?.message || "Unable to request a reset.");
      }
    } finally {
      setStatus("idle");
    }
  };

  const onReset = async (e) => {
    e.preventDefault();
    if (!isValidEmail(reset.email) || !reset.token) {
      setMessage("error", "Enter a valid email and reset token.");
      return;
    }
    if (resetPasswordIssues.length) {
      setMessage("error", "Password does not meet the requirements.");
      return;
    }
    if (reset.password !== reset.confirm) {
      setMessage("error", "Passwords do not match.");
      return;
    }
    setStatus("loading");
    setMessage("", "");
    try {
      await apiFetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizeEmail(reset.email),
          token: reset.token,
          password: reset.password
        })
      });
      setMode("signin");
      setMessage("success", "Password reset. Sign in with your new password.");
    } catch (err) {
      if (err?.message?.toLowerCase().includes("too many login attempts")) {
        setMessage("error", "Too many attempts. Please wait 15 minutes and try again.");
      } else {
        setMessage("error", err?.message || "Reset failed.");
      }
    } finally {
      setStatus("idle");
    }
  };

  return (
    <div className="page client-auth-page">
      <Helmet>
        <title>Client Portal | Mars Technology Link (Pty)</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <section className="client-auth-shell">
        <div className="client-auth-card">
          <aside className="client-auth-side">
            <div className="client-auth-brand">
              <span className="brand-mark">MTL</span>
              <div>
                <p className="client-auth-eyebrow">Client portal</p>
                <h2>Keep your subscription in view.</h2>
                <p>
                  Track services, invoices, and support in one secure place.
                </p>
              </div>
            </div>
            <ul className="client-auth-benefits">
              <li>Subscription snapshots and service status</li>
              <li>Priority support and maintenance updates</li>
              <li>One login across all service locations</li>
            </ul>
            <div className="client-auth-note">
              <span>Need help?</span>
              <Link to="/contact">Contact support</Link>
            </div>
          </aside>

          <div className="client-auth-main">
            <div className="client-auth-toggle" role="tablist" aria-label="Client authentication">
              <button
                type="button"
                className={mode === "signin" ? "toggle active" : "toggle"}
                onClick={() => setMode("signin")}
                aria-selected={mode === "signin"}
                role="tab"
              >
                Sign in
              </button>
              <button
                type="button"
                className={mode === "signup" ? "toggle active" : "toggle"}
                onClick={() => setMode("signup")}
                aria-selected={mode === "signup"}
                role="tab"
              >
                Create account
              </button>
              <button
                type="button"
                className={mode === "verify" ? "toggle active" : "toggle"}
                onClick={() => setMode("verify")}
                aria-selected={mode === "verify"}
                role="tab"
              >
                Verify email
              </button>
            </div>

            {notice.message && (
              <p className={`form-status ${notice.type}`} role="status" aria-live="polite">
                {notice.message}
              </p>
            )}
            {verifiedReady && (
              <button
                type="button"
                className="btn btn-outline client-auth-cta"
                onClick={attemptAutoLogin}
                disabled={status === "loading"}
              >
                Go to dashboard
              </button>
            )}

            {mode === "signin" && (
              <form className="form client-auth-form" onSubmit={onSignin}>
                <label>
                  <span>Email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={signin.email}
                    onChange={(e) => setSignin({ ...signin, email: e.target.value })}
                    required
                    autoComplete="email"
                    aria-invalid={signin.email ? (!isValidEmail(signin.email)).toString() : "false"}
                  />
                </label>
                <label>
                  <span>Password</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={showPassword.signin ? "text" : "password"}
                      placeholder="Enter your password"
                      value={signin.password}
                      onChange={(e) => setSignin({ ...signin, password: e.target.value })}
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((s) => ({ ...s, signin: !s.signin }))}
                    >
                      {showPassword.signin ? "Hide" : "Show"}
                    </button>
                  </div>
                </label>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" ? "Signing in..." : "Sign in"}
                </button>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setMode("forgot")}
                  aria-label="Start password reset"
                >
                  Forgot your password?
                </button>
              </form>
            )}

            {mode === "signup" && (
              <form className="form client-auth-form" onSubmit={onSignup}>
                <label>
                  <span>Full name</span>
                  <input
                    name="name"
                    placeholder="Jane Doe"
                    value={signup.name}
                    onChange={(e) => setSignup({ ...signup, name: e.target.value })}
                    autoComplete="name"
                  />
                </label>
                <label>
                  <span>Email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={signup.email}
                    onChange={(e) => setSignup({ ...signup, email: e.target.value })}
                    required
                    autoComplete="email"
                    aria-invalid={signup.email ? (!isValidEmail(signup.email)).toString() : "false"}
                  />
                </label>
                <label>
                  <span>Account type</span>
                  <select
                    name="clientType"
                    value={signup.clientType}
                    onChange={(e) => setSignup({ ...signup, clientType: e.target.value })}
                  >
                    {clientTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Password</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={showPassword.signup ? "text" : "password"}
                      placeholder="Create a strong password"
                      value={signup.password}
                      onChange={(e) => setSignup({ ...signup, password: e.target.value })}
                      required
                      minLength={10}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((s) => ({ ...s, signup: !s.signup }))}
                    >
                      {showPassword.signup ? "Hide" : "Show"}
                    </button>
                  </div>
                </label>
                <label>
                  <span>Confirm password</span>
                  <input
                    name="confirm"
                    type="password"
                    placeholder="Repeat your password"
                    value={signup.confirm}
                    onChange={(e) => setSignup({ ...signup, confirm: e.target.value })}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <div className="password-issues">
                  <p className="client-auth-hint">Password requirements:</p>
                  <ul>
                    {getPasswordIssues(signup.password).map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
                <div className="password-meter" aria-hidden="true">
                  <div className={`password-meter-fill level-${signupScore}`} />
                </div>
                <div className="client-auth-template">
                  <div>
                    <p className="template-label">Suggested plan for {templatePreview.label}</p>
                    <p className="template-title">{templatePreview.planName}</p>
                    <p className="template-meta">
                      {templatePreview.services.join(", ")}
                    </p>
                  </div>
                  <div className="template-aside">
                    <span className="template-amount">
                      {templatePreview.amount} {templatePreview.currency}
                    </span>
                    <span className="template-meta">per {templatePreview.interval}</span>
                    <span className="template-meta">
                      {templatePreview.minimumTermMonths} month minimum
                    </span>
                  </div>
                </div>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" ? "Creating..." : "Create account"}
                </button>
              </form>
            )}

            {mode === "verify" && (
              <form className="form client-auth-form" onSubmit={onVerify}>
                <label>
                  <span>Email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={verify.email}
                    onChange={(e) => setVerify({ ...verify, email: e.target.value })}
                    required
                    autoComplete="email"
                  />
                </label>
                <label>
                  <span>Verification token</span>
                  <input
                    name="token"
                    placeholder="Paste the verification token"
                    value={verify.token}
                    onChange={(e) => setVerify({ ...verify, token: e.target.value })}
                    required
                    autoComplete="one-time-code"
                  />
                </label>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" ? "Verifying..." : "Verify email"}
                </button>
                <button type="button" className="link-button" onClick={() => setMode("signup")}>
                  Need a new token?
                </button>
              </form>
            )}

            {mode === "forgot" && (
              <form className="form client-auth-form" onSubmit={onForgot}>
                <label>
                  <span>Email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={forgot.email}
                    onChange={(e) => setForgot({ ...forgot, email: e.target.value })}
                    required
                    autoComplete="email"
                  />
                </label>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" ? "Sending..." : "Send reset token"}
                </button>
                <button type="button" className="link-button" onClick={() => setMode("signin")}>
                  Back to sign in
                </button>
              </form>
            )}

            {mode === "reset" && (
              <form className="form client-auth-form" onSubmit={onReset}>
                <label>
                  <span>Email</span>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={reset.email}
                    onChange={(e) => setReset({ ...reset, email: e.target.value })}
                    required
                    autoComplete="email"
                  />
                </label>
                <label>
                  <span>Reset token</span>
                  <input
                    name="token"
                    placeholder="Paste reset token"
                    value={reset.token}
                    onChange={(e) => setReset({ ...reset, token: e.target.value })}
                    required
                    autoComplete="one-time-code"
                  />
                </label>
                <label>
                  <span>New password</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={showPassword.reset ? "text" : "password"}
                      placeholder="Create a new password"
                      value={reset.password}
                      onChange={(e) => setReset({ ...reset, password: e.target.value })}
                      required
                      minLength={10}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((s) => ({ ...s, reset: !s.reset }))}
                    >
                      {showPassword.reset ? "Hide" : "Show"}
                    </button>
                  </div>
                </label>
                <label>
                  <span>Confirm new password</span>
                  <input
                    name="confirm"
                    type="password"
                    placeholder="Repeat your password"
                    value={reset.confirm}
                    onChange={(e) => setReset({ ...reset, confirm: e.target.value })}
                    required
                    autoComplete="new-password"
                  />
                </label>
                <div className="password-issues">
                  <p className="client-auth-hint">Password requirements:</p>
                  <ul>
                    {getPasswordIssues(reset.password).map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
                <div className="password-meter" aria-hidden="true">
                  <div className={`password-meter-fill level-${resetScore}`} />
                </div>
                <button className="btn" type="submit" disabled={status === "loading"}>
                  {status === "loading" ? "Updating..." : "Reset password"}
                </button>
                <button type="button" className="link-button" onClick={() => setMode("signin")}>
                  Back to sign in
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
