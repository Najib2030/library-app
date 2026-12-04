import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MdArrowBack, MdWifiOff, MdLogout } from "react-icons/md";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useLang } from "../../contexts/LangContext.jsx";
import { useOnlineStatus } from "../../hooks/useOnlineStatus.js";
import { PAGE_KEYS, SELLER_ROLE_ID } from "../../utils/roles.js";

export default function POSTopbar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { lang, toggle } = useLang();
  const { userDoc, role, isMainAdmin, canAccess, signOut } = useAuth();
  const online = useOnlineStatus();

  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // "Back" only if user has access to any other page
  const hasOtherPages = (() => {
    if (isMainAdmin) return true;
    if (role?.id === SELLER_ROLE_ID) return false;
    return PAGE_KEYS.some(
      (k) => k !== "pos" && canAccess(k)
    );
  })();

  const initial = (userDoc?.username || "?").charAt(0).toUpperCase();

  return (
    <header className="pos-topbar">
      {hasOtherPages ? (
        <button
          type="button"
          className="pos-topbar-back"
          onClick={() => navigate("/dashboard")}
          title={t("pos.back")}
        >
          <MdArrowBack size={20} />
          <span>{t("pos.back")}</span>
        </button>
      ) : (
        <span className="pos-topbar-spacer" />
      )}

      <div className="pos-topbar-title">
        <span className="pos-topbar-title-text">{t("pos.title")}</span>
        <span className="pos-topbar-clock">{clock}</span>
      </div>

      <div className="pos-topbar-right">
        {!online && (
          <span className="topbar-pill topbar-pill-warning">
            <MdWifiOff size={14} />
            <span>{t("common.offline")}</span>
          </span>
        )}

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={toggle}
          title={t("common.language")}
        >
          {lang === "ar" ? "FR" : "AR"}
        </button>

        {userDoc?.username && (
          <div className="topbar-user" title={userDoc.username}>
            <span className="topbar-avatar">{initial}</span>
            <span className="topbar-username">{userDoc.username}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm topbar-logout"
          onClick={signOut}
        >
          <MdLogout size={16} />
          <span className="topbar-logout-label">{t("auth.logout")}</span>
        </button>
      </div>
    </header>
  );
}