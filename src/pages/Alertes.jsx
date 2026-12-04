import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useAlerts } from "../hooks/useAlerts.js";
import { useCategories } from "../hooks/useCategories.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ExportButton from "../components/ExportButton.jsx";

export default function Alertes() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const enabled = can("alertes", "read") || can("storage", "read");

  const { alerts, loading } = useAlerts(enabled);
  const { categories } = useCategories();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severity, setSeverity] = useState("all");

  const filtered = useMemo(() => {
    let list = [...alerts];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.code || "").toLowerCase().includes(q) ||
          (p.name || "").toLowerCase().includes(q)
      );
    }
    if (categoryFilter !== "all") {
      list = list.filter((p) => p.categorie === categoryFilter);
    }
    if (severity !== "all") {
      list = list.filter((p) => p.severity === severity);
    }
    return list;
  }, [alerts, search, categoryFilter, severity]);

  const belowCount = alerts.filter((a) => a.severity === "below").length;
  const atCount = alerts.filter((a) => a.severity === "at").length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t("alertes.title")}</h1>
          <p className="text-muted text-sm">{t("alertes.subtitle")}</p>
        </div>
        <ExportButton
          rows={filtered}
          columns={[
            { key: "code", label: t("alertes.columns.code") },
            { key: "name", label: t("alertes.columns.name") },
            { key: "categorie", label: t("alertes.columns.category") },
            { key: "quantite", label: t("alertes.columns.quantite") },
            {
              key: "quantiteAlerte",
              label: t("alertes.columns.quantiteAlerte"),
            },
            { key: "deficit", label: t("alertes.columns.deficit") },
            {
              key: "severity",
              label: t("alertes.columns.severity"),
              format: (a) => t(`alertes.severity.${a.severity}`),
            },
          ]}
          filename="alerts"
        />
      </div>

      {/* Summary */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">{t("alertes.summary.total")}</span>
          <span className="stat-value stat-value-lg text-danger">
            {alerts.length}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t("alertes.summary.below")}</span>
          <span className="stat-value text-danger">{belowCount}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t("alertes.summary.at")}</span>
          <span className="stat-value text-warning">{atCount}</span>
        </div>
      </div>

      <FiltersBar>
        <FilterGroup label={t("common.search")}>
          <input
            className="input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("alertes.filters.search")}
          />
        </FilterGroup>
        <FilterGroup label={t("alertes.columns.category")}>
          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </FilterGroup>
        <FilterGroup label={t("alertes.filters.severity")}>
          <select
            className="select"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="below">{t("alertes.filters.below")}</option>
            <option value="at">{t("alertes.filters.atThreshold")}</option>
          </select>
        </FilterGroup>
      </FiltersBar>

      <div className="table-wrapper">
        {loading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("alertes.empty")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("alertes.columns.image")}</th>
                <th>{t("alertes.columns.code")}</th>
                <th>{t("alertes.columns.name")}</th>
                <th>{t("alertes.columns.category")}</th>
                <th>{t("alertes.columns.quantite")}</th>
                <th>{t("alertes.columns.quantiteAlerte")}</th>
                <th>{t("alertes.columns.deficit")}</th>
                <th>{t("alertes.columns.severity")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="alert-row">
                  <td>
                    {p.image ? (
                      <img
                        className="product-thumb"
                        src={p.image}
                        alt={p.name || ""}
                        loading="lazy"
                      />
                    ) : (
                      <div className="product-thumb product-thumb-empty">
                        {t("storage.fields.image").charAt(0)}
                      </div>
                    )}
                  </td>
                  <td className="text-bold">{p.code}</td>
                  <td>{p.name}</td>
                  <td>
                    {p.categorie ? (
                      <span className="badge badge-muted">{p.categorie}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-danger text-bold">{p.quantite}</td>
                  <td className="text-muted">{p.quantiteAlerte}</td>
                  <td className="text-bold">{p.deficit}</td>
                  <td>
                    <span
                      className={`badge ${
                        p.severity === "below"
                          ? "badge-danger"
                          : "badge-warning"
                      }`}
                    >
                      {t(`alertes.severity.${p.severity}`)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}