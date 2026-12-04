import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  MdStore,
  MdPeople,
  MdWarning,
  MdAttachMoney,
  MdReceiptLong,
  MdTrendingDown,
  MdArrowForward,
} from "react-icons/md";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { useProducts } from "../hooks/useProducts.js";
import { useClients } from "../hooks/useClients.js";
import { useCaisse } from "../hooks/useCaisse.js";
import { useReports } from "../hooks/useReports.js";
import { useBills } from "../hooks/useBills.js";
import { useDepenses } from "../hooks/useDepenses.js";
import { useAlerts } from "../hooks/useAlerts.js";
import { formatDH } from "../utils/money.js";
import { formatDate } from "../utils/dates.js";
import { renderReason } from "../utils/reasons.js";

export default function Dashboard() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { userDoc, can } = useAuth();

  // Section permissions
  const canProducts = can("storage", "read");
  const canClients = can("clients", "read");
  const canAlerts = can("alertes", "read") || canProducts;
  const canCaisse = can("caisse", "read");
  const canReports = can("reports", "read");
  const canBills = can("buy", "read") || canReports;
  const canDepenses = can("depenses", "read");

  // Data — each hook is gated
  const { products } = useProducts(canProducts);
  const { clients } = useClients(canClients);
  const { alerts } = useAlerts(canAlerts);
  const { caisse } = useCaisse(canCaisse);
  const { reports } = useReports(canReports);
  const { bills } = useBills(canBills);
  const { depenses } = useDepenses(canDepenses);

  // Derived values
  const caisseBalance = Number(caisse?.balance) || 0;

  const recentReports = useMemo(
    () =>
      reports
        .filter((r) =>
          ["client_has_buyed", "client_buy"].includes(r.type)
        )
        .slice(0, 5),
    [reports]
  );

  const recentBills = useMemo(() => bills.slice(0, 5), [bills]);
  const recentDepenses = useMemo(() => depenses.slice(0, 5), [depenses]);

  const statCards = [
    canProducts && {
      key: "products",
      icon: MdStore,
      label: t("dashboard.cards.products"),
      value: products.length,
      tone: "primary",
      link: "/storage",
    },
    canClients && {
      key: "clients",
      icon: MdPeople,
      label: t("dashboard.cards.clients"),
      value: clients.length,
      tone: "primary",
      link: "/clients",
    },
    canAlerts && {
      key: "alerts",
      icon: MdWarning,
      label: t("dashboard.cards.alerts"),
      value: alerts.length,
      tone: alerts.length > 0 ? "danger" : "success",
      link: "/alertes",
    },
    canCaisse && {
      key: "caisse",
      icon: MdAttachMoney,
      label: t("dashboard.cards.caisse"),
      value: formatDH(caisseBalance),
      tone: caisseBalance < 0 ? "danger" : "success",
      link: "/caisse",
    },
  ].filter(Boolean);

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {t("dashboard.welcome", {
              name: userDoc?.username || "",
            })}
          </h1>
          <p className="text-muted text-sm">{t("dashboard.title")}</p>
        </div>
      </div>

      {/* Stat cards */}
      {statCards.length > 0 && (
        <div className="dashboard-stats">
          {statCards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.key}
                to={c.link}
                className={`dash-stat dash-stat-${c.tone}`}
              >
                <div className="dash-stat-icon">
                  <Icon size={22} />
                </div>
                <div className="dash-stat-body">
                  <span className="dash-stat-label">{c.label}</span>
                  <span className="dash-stat-value">{c.value}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {statCards.length === 0 && (
        <div className="alert alert-info">{t("auth.noAccess")}</div>
      )}

      {/* Recent sections */}
      <div className="dashboard-sections">
        {/* Recent client reports */}
        {canReports && (
          <section className="card dash-section">
            <div className="card-header">
              <h2 className="card-title">
                {t("dashboard.sections.recentReports")}
              </h2>
              <Link to="/reports" className="dash-link">
                {t("dashboard.viewAll")}
                <MdArrowForward size={14} />
              </Link>
            </div>
            {recentReports.length === 0 ? (
              <div className="dash-empty">{t("dashboard.empty")}</div>
            ) : (
              <ul className="dash-list">
                {recentReports.map((r) => {
                  const isIn = r.type === "client_has_buyed";
                  return (
                    <li key={r.id} className="dash-list-item">
                      <div className="dash-list-main">
                        <span className="dash-list-title">
                          {r.clientName || "—"}
                        </span>
                        <span className="dash-list-meta text-muted text-xs">
                          {formatDate(r.date, lang)} ·{" "}
                          {t(`reports.clientActions.${r.type}`)}
                        </span>
                      </div>
                      <span
                        className={`dash-list-amount ${
                          isIn ? "text-success" : "text-danger"
                        }`}
                      >
                        {isIn ? "+" : "−"}
                        {formatDH(r.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Recent bills */}
        {canBills && (
          <section className="card dash-section">
            <div className="card-header">
              <h2 className="card-title">
                {t("dashboard.sections.recentBills")}
              </h2>
              <Link to="/reports" className="dash-link">
                {t("dashboard.viewAll")}
                <MdArrowForward size={14} />
              </Link>
            </div>
            {recentBills.length === 0 ? (
              <div className="dash-empty">{t("dashboard.empty")}</div>
            ) : (
              <ul className="dash-list">
                {recentBills.map((b) => {
                  const rest = Number(b.rest) || 0;
                  return (
                    <li key={b.id} className="dash-list-item">
                      <div className="dash-list-main">
                        <span className="dash-list-title">
                          {t("dashboard.billLabel", { seq: b.seq })}
                        </span>
                        <span className="dash-list-meta text-muted text-xs">
                          {formatDate(b.createdAt, lang)} ·{" "}
                          {t("buy.totalAfterTax")}:{" "}
                          {formatDH(b.totalAfterTax)}
                        </span>
                      </div>
                      <span
                        className={`dash-list-amount ${
                          rest > 0 ? "text-danger" : "text-success"
                        }`}
                      >
                        {t("dashboard.restLabel", {
                          amount: formatDH(rest),
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Recent dépenses */}
        {canDepenses && (
          <section className="card dash-section">
            <div className="card-header">
              <h2 className="card-title">
                {t("dashboard.sections.recentDepenses")}
              </h2>
              <Link to="/depenses" className="dash-link">
                {t("dashboard.viewAll")}
                <MdArrowForward size={14} />
              </Link>
            </div>
            {recentDepenses.length === 0 ? (
              <div className="dash-empty">{t("dashboard.empty")}</div>
            ) : (
              <ul className="dash-list">
                {recentDepenses.map((d) => (
                  <li key={d.id} className="dash-list-item">
                    <div className="dash-list-main">
                      <span className="dash-list-title">
                        {renderReason(t, d)}
                      </span>
                      <span className="dash-list-meta text-muted text-xs">
                        {formatDate(d.date, lang)} ·{" "}
                        {t(`depenses.source.${d.source}`)}
                      </span>
                    </div>
                    <span className="dash-list-amount text-danger">
                      −{formatDH(d.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}