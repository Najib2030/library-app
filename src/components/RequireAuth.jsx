import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { SELLER_ROLE_ID } from "../utils/roles.js";

export default function RequireAuth() {
  const { t } = useTranslation();
  const { user, userDoc, role, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Auth user without a Firestore profile.
  if (!userDoc) {
    return (
      <div className="page">
        <div className="alert alert-danger flex items-center justify-between gap-3">
          <span>{t("auth.noProfile")}</span>
          <button className="btn btn-secondary btn-sm" onClick={signOut}>
            {t("auth.logout")}
          </button>
        </div>
      </div>
    );
  }

  // Seller has no layout — force them to /pos for every other route.
  if (role?.id === SELLER_ROLE_ID && location.pathname !== "/pos") {
    return <Navigate to="/pos" replace />;
  }

  return <Outlet />;
}