import { useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useToast } from "../components/Toast.jsx";

export default function AdminAuth({ 
  authState, 
  creds, 
  setCreds, 
  status, 
  setStatus, 
  setAuthState, 
  setProfile, 
  setView,
  allowBootstrap,
  bootstrap,
  setBootstrap,
  bootstrapStatus,
  setBootstrapStatus,
  bootstrapError,
  setBootstrapError,
  mode,
  setMode,
  showLoginPassword,
  setShowLoginPassword,
  showBootstrapPassword,
  setShowBootstrapPassword,
  loginEmailError,
  setLoginEmailError,
  bootstrapEmailError,
  setBootstrapEmailError
}) {
  const { addToast } = useToast();

  const isValidEmail = (value) => {
    if (!value) return false;
    return /\S+@\S+\.\S+/.test(value);
  };

  const onLogin = async (e) => {
    e.preventDefault();
    setStatus("loading");
    setLoginEmailError("");

    if (!isValidEmail(creds.email)) {
      setLoginEmailError("Please enter a valid email address");
      setStatus("error");
      return;
    }

    try {
      const data = await apiFetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds)
      });
      if (data?.admin) {
        setProfile({ name: data.admin.name || "", email: data.admin.email || "" });
      }
      setAuthState("authenticated");
      setStatus("success");
      setView("overview");
      addToast("Signed in successfully.", "success");
      try {
        const me = await apiFetch("/api/admin/me");
        if (me?.admin) {
          setProfile({ name: me.admin.name || "", email: me.admin.email || "" });
        }
      } catch {
        // ignore profile errors
      }
    } catch (err) {
      setStatus("error");
      addToast("Sign in failed. Check credentials.", "error");
    }
  };

  const onBootstrap = async (e) => {
    e.preventDefault();
    setBootstrapStatus("loading");
    setBootstrapError("");

    if (!isValidEmail(bootstrap.email)) {
      setBootstrapEmailError("Please enter a valid email address");
      setBootstrapStatus("error");
      return;
    }

    try {
      await apiFetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bootstrap)
      });
      setBootstrapStatus("success");
      setBootstrapError("");
      setBootstrap({ token: "", name: "", email: "", password: "" });
      setMode("login");
      addToast("Admin created. You can sign in now.", "success");
    } catch (err) {
      setBootstrapStatus("error");
      const message = err?.message || "Unable to create admin.";
      setBootstrapError(message);
      addToast(message, "error");
    }
  };

  if (authState === "authenticated") {
    return null;
  }

  return (
    <div className="admin-auth">
      <div className="admin-auth-card">
        <header className="admin-auth-header">
          <h1>Mars Technology Link Admin</h1>
          <p>Secure management portal</p>
        </header>

        <div className="admin-auth-tabs">
          <button
            type="button"
            className={`admin-auth-tab ${mode === "login" ? "active" : ""}`}
            onClick={() => setMode("login")}
          >
            Sign In
          </button>
          {allowBootstrap && (
            <button
              type="button"
              className={`admin-auth-tab ${mode === "bootstrap" ? "active" : ""}`}
              onClick={() => setMode("bootstrap")}
            >
              Create Admin
            </button>
          )}
        </div>

        {mode === "login" && (
          <form className="admin-auth-form" onSubmit={onLogin}>
            {loginEmailError && (
              <p className="form-error">{loginEmailError}</p>
            )}
            
            <label>
              <span>Email</span>
              <input
                name="email"
                type="email"
                placeholder="admin@example.com"
                value={creds.email}
                onChange={(e) => setCreds({ ...creds, email: e.target.value })}
                required
                autoComplete="email"
              />
            </label>

            <label>
              <span>Password</span>
              <div className="password-field">
                <input
                  name="password"
                  type={showLoginPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={creds.password}
                  onChange={(e) => setCreds({ ...creds, password: e.target.value })}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                >
                  {showLoginPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <button className="btn" type="submit" disabled={status === "loading"}>
              {status === "loading" ? "Signing in..." : "Sign In"}
            </button>
          </form>
        )}

        {mode === "bootstrap" && (
          <form className="admin-auth-form" onSubmit={onBootstrap}>
            {bootstrapError && (
              <p className="form-error">{bootstrapError}</p>
            )}
            
            <label>
              <span>Full Name</span>
              <input
                name="name"
                type="text"
                placeholder="Admin User"
                value={bootstrap.name}
                onChange={(e) => setBootstrap({ ...bootstrap, name: e.target.value })}
                required
                autoComplete="name"
              />
            </label>

            <label>
              <span>Email</span>
              {bootstrapEmailError && (
                <p className="field-error">{bootstrapEmailError}</p>
              )}
              <input
                name="email"
                type="email"
                placeholder="admin@example.com"
                value={bootstrap.email}
                onChange={(e) => setBootstrap({ ...bootstrap, email: e.target.value })}
                required
                autoComplete="email"
              />
            </label>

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
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowBootstrapPassword(!showBootstrapPassword)}
                >
                  {showBootstrapPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            <button className="btn" type="submit" disabled={bootstrapStatus === "loading"}>
              {bootstrapStatus === "loading" ? "Creating..." : "Create Admin"}
            </button>
          </form>
        )}

        <footer className="admin-auth-footer">
          <Link to="/" className="back-to-site">
            ← Back to website
          </Link>
        </footer>
      </div>
    </div>
  );
}
