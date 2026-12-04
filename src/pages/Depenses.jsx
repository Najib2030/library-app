import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLang } from "../contexts/LangContext.jsx";
import { useDepenses } from "../hooks/useDepenses.js";
import { formatDH } from "../utils/money.js";
import { formatDateTime } from "../utils/dates.js";
import { renderReason } from "../utils/reasons.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ExportButton from "../components/ExportButton.jsx";

export default function Depenses() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { depenses, loading } = useDepenses();

  // Filters
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = useMemo(() => {
    let list = [...depenses];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((d) => {
        const reason = renderReason(t, d).toLowerCase();
        return reason.includes(q);
      });
    }
    if (source !== "all") {
      list = list.filter((d) => d.source === source);
    }
    if (minAmount !== "") {
      const n = Number(minAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((d) => Number(d.amount) >= n);
      }
    }
    if (maxAmount !== "") {
      const n = Number(maxAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((d) => Number(d.amount) <= n);
      }
    }
    if (dateFrom || dateTo) {
      list = list.filter((d) => {
        const dt = d.date?.toDate?.();
        if (!dt) return false;
        if (dateFrom) {
          const from = new Date(dateFrom + "T00:00:00");
          if (dt < from) return false;
        }
        if (dateTo) {
          const to = new Date(dateTo + "T23:59:59.999");
          if (dt > to) return false;
        }
        return true;
      });
    }

    return list;
  }, [
    depenses,
    search,
    source,
    minAmount,
    maxAmount,
    dateFrom,
    dateTo,
    t,
  ]);

  const totalFiltered = filtered.reduce(
    (s, d) => s + Number(d.amount || 0),
    0
  );

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("depenses.title")}</h1>
        <ExportButton
          rows={filtered}
          columns={[
            {
              key: "date",
              label: t("depenses.columns.date"),
              format: (r) => formatDateTime(r.date, lang),
            },
            {
              key: "reason",
              label: t("depenses.columns.reason"),
              format: (r) => renderReason(t, r),
            },
            { key: "amount", label: t("depenses.columns.amount") },
            {
              key: "source",
              label: t("depenses.columns.source"),
              format: (r) => t(`depenses.source.${r.source}`),
            },
          ]}
          filename="depenses"
        />
      </div>

      {/* Total card */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">{t("depenses.total")}</span>
          <span className="stat-value stat-value-lg text-danger">
            {formatDH(totalFiltered)}
          </span>
        </div>
      </div>

      <FiltersBar>
        <FilterGroup label={t("common.search")}>
          <input
            className="input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("depenses.filters.search")}
          />
        </FilterGroup>
        <FilterGroup label={t("depenses.filters.source")}>
          <select
            className="select"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="client_buy">
              {t("depenses.source.client_buy")}
            </option>
            <option value="bill">{t("depenses.source.bill")}</option>
            <option value="bill_payment">
              {t("depenses.source.bill_payment")}
            </option>
          </select>
        </FilterGroup>
        <FilterGroup label={t("common.from")}>
          <input
            className="input"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </FilterGroup>
        <FilterGroup label={t("common.to")}>
          <input
            className="input"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </FilterGroup>
        <FilterGroup label={t("depenses.filters.minAmount")}>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
          />
        </FilterGroup>
        <FilterGroup label={t("depenses.filters.maxAmount")}>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
          />
        </FilterGroup>
      </FiltersBar>

      <div className="table-wrapper">
        {loading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("common.noData")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("depenses.columns.date")}</th>
                <th>{t("depenses.columns.reason")}</th>
                <th>{t("depenses.columns.amount")}</th>
                <th>{t("depenses.columns.source")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td className="text-sm text-muted">
                    {formatDateTime(d.date, lang)}
                  </td>
                  <td>{renderReason(t, d)}</td>
                  <td className="text-bold text-danger">
                    −{formatDH(d.amount)}
                  </td>
                  <td>
                    <span className="badge badge-muted">
                      {t(`depenses.source.${d.source}`)}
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