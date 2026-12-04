import { MdMenu, MdWifiOff, MdLogout } from "react-icons/md";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { useOnlineStatus } from "../hooks/useOnlineStatus.js";

export default function Topbar({ onMenuClick }) {
  const { t } = useTranslation();
  const { lang, toggle } = useLang();
  const { userDoc, signOut } = useAuth();
  const online = useOnlineStatus();

  const initial = (userDoc?.username || "?").charAt(0).toUpperCase();

  return (
    <header className="app-topbar">
      {/* Mobile hamburger */}
      <button
        type="button"
        className="topbar-hamburger"
        onClick={onMenuClick}
        aria-label={t("common.menu")}
      >
        <MdMenu size={22} />
      </button>

      {/* Mobile brand */}
      <span className="topbar-mobile-brand">{t("common.appName")}</span>

      <div className="topbar-spacer" />

      {/* Offline pill */}
      {!online && (
        <span className="topbar-pill topbar-pill-warning">
          <MdWifiOff size={14} aria-hidden="true" />
          <span>{t("common.offline")}</span>
        </span>
      )}

      {/* Language toggle */}
      <button
        type="button"
        className="btn btn-ghost btn-sm topbar-lang"
        onClick={toggle}
        title={t("common.language")}
      >
        {lang === "ar" ? "FR" : "AR"}
      </button>

      {/* User chip */}
      {userDoc?.username && (
        <div className="topbar-user" title={userDoc.username}>
          <span className="topbar-avatar">{initial}</span>
          <span className="topbar-username">{userDoc.username}</span>
        </div>
      )}

      {/* Logout */}
      <button
        type="button"
        className="btn btn-secondary btn-sm topbar-logout"
        onClick={signOut}
      >
        <MdLogout size={16} aria-hidden="true" />
        <span className="topbar-logout-label">{t("auth.logout")}</span>
      </button>
    </header>
  );
}