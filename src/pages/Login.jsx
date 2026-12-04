import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { SELLER_ROLE_ID } from "../utils/roles.js";

export default function Login() {
  const { t } = useTranslation();
  const { lang, toggle } = useLang();
  const { signIn, user, role, loading } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // If already authenticated, bounce to the correct landing page.
  useEffect(() => {
    if (!loading && user && role !== undefined) {
      const isSeller = role?.id === SELLER_ROLE_ID;
      navigate(isSeller ? "/pos" : "/dashboard", { replace: true });
    }
  }, [user, role, loading, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password) {
      setError(t("login.error.required"));
      return;
    }
    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
    } catch (err) {
      console.error("Login failed:", err?.code || err);
      setError(t("login.error.invalid"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="login-page">
        <div className="login-card">
          <div className="login-lang">
            <button className="btn btn-ghost btn-sm" onClick={toggle}>
              {lang === "ar" ? "FR" : "AR"}
            </button>
          </div>

          <div className="login-header">
            <div className="login-logo">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                width="28"
                height="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </div>
            <h1 className="login-title">{t("login.title")}</h1>
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="username">
                {t("login.username")}
                <span className="required">*</span>
              </label>
              <input
                id="username"
                className="input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                {t("login.password")}
                <span className="required">*</span>
              </label>
              <input
                id="password"
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={submitting}
              />
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting ? <span className="spinner" /> : t("login.submit")}
            </button>
          </form>
        </div>
      </div>
      <div style={{ textAlign: "center", display: "none" }}>&copy; Created by Abdelilah Najib</div>
    </>

  );
}