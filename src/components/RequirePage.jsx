import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { PAGE_KEYS, SELLER_ROLE_ID } from "../utils/roles.js";

export default function RequirePage({ page, children }) {
  const { t } = useTranslation();
  const { isMainAdmin, role, canAccess } = useAuth();
  const location = useLocation();

  // Main admin: unrestricted, and the ONLY role that may see /users.
  if (isMainAdmin) return children;

  // Users page is main-admin only — block for every other role.
  if (page === "users") {
    return <Navigate to="/dashboard" replace />;
  }

  // Seller: only /pos.
  if (role?.id === SELLER_ROLE_ID) {
    if (page === "pos") return children;
    return <Navigate to="/pos" replace />;
  }

  // Regular role — has access? render.
  if (canAccess(page)) return children;

  // No access: try dashboard, then any other accessible page.
  if (page !== "dashboard" && canAccess("dashboard")) {
    return <Navigate to="/dashboard" replace />;
  }

  const fallback = PAGE_KEYS.find(
    (k) => k !== page && canAccess(k) && k !== "users"
  );

  if (fallback && location.pathname !== `/${fallback}`) {
    return <Navigate to={`/${fallback}`} replace />;
  }

  return (
    <div className="page">
      <div className="alert alert-danger">{t("auth.noAccess")}</div>
    </div>
  );
}