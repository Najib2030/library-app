import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  MdDashboard,
  MdPeople,
  MdStore,
  MdPerson,
  MdShoppingCart,
  MdPointOfSale,
  MdBarChart,
  MdTrendingDown,
  MdWarning,
  MdAttachMoney,
  MdSettings,
} from "react-icons/md";
import { useAuth } from "../contexts/AuthContext.jsx";
import { PAGE_KEYS } from "../utils/roles.js";

const PAGE_ICONS = {
  dashboard: MdDashboard,
  users: MdPeople,
  storage: MdStore,
  clients: MdPerson,
  buy: MdShoppingCart,
  pos: MdPointOfSale,
  reports: MdBarChart,
  depenses: MdTrendingDown,
  alertes: MdWarning,
  caisse: MdAttachMoney,
  settings: MdSettings,
};

export default function Sidebar({ open, onClose }) {
  const { t } = useTranslation();
  const { canAccess, isMainAdmin } = useAuth();

  const visibleKeys = PAGE_KEYS.filter((key) => {
    // Users page is main-admin only — never shown to other roles.
    if (key === "users") return isMainAdmin;
    return canAccess(key);
  });

  return (
    <aside className={`app-sidebar ${open ? "is-open" : ""}`}>
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="20"
            height="20"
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
        <span className="sidebar-brand-text">{t("common.appName")}</span>
      </div>

      <nav className="sidebar-nav">
        {visibleKeys.map((key) => {
          const Icon = PAGE_ICONS[key];
          return (
            <NavLink
              key={key}
              to={`/${key}`}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "is-active" : ""}`
              }
              onClick={onClose}
            >
              <Icon className="sidebar-icon" size={20} aria-hidden="true" />
              <span className="sidebar-label">{t(`sidebar.${key}`)}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}