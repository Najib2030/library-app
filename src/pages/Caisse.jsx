import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  db,
  doc,
  getDoc,
} from "../firebase/config.js";
import { useLang } from "../contexts/LangContext.jsx";
import { useCaisse } from "../hooks/useCaisse.js";
import { useCaisseTransactions } from "../hooks/useCaisseTransactions.js";
import { formatDH } from "../utils/money.js";
import { formatDate, formatDateTime } from "../utils/dates.js";
import { renderReason } from "../utils/reasons.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ExportButton from "../components/ExportButton.jsx";

export default function Caisse() {
  const { t } = useTranslation();
  const { lang } = useLang();

  const { caisse, loading: caisseLoading } = useCaisse();
  const { transactions, loading: txLoading } = useCaisseTransactions();

  const [settingsInitial, setSettingsInitial] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "main"));
        if (snap.exists()) {
          setSettingsInitial(Number(snap.data().caisseInitial) || 0);
        }
      } catch (err) {
        console.error("Load settings failed:", err);
      }
    })();
  }, []);

  // Derived values
  const initialValue =
    caisse?.initialValue != null
      ? Number(caisse.initialValue)
      : settingsInitial;
  const currentBalance =
    caisse?.balance != null ? Number(caisse.balance) : settingsInitial;

  const todayDelta = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return transactions
      .filter((tx) => {
        const d = tx.date?.toDate?.();
        return d && d >= start;
      })
      .reduce(
        (s, tx) =>
          s + (tx.type === "in" ? Number(tx.amount) : -Number(tx.amount)),
        0
      );
  }, [transactions]);

  // ── Filters ──
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const filtered = useMemo(() => {
    let list = [...transactions];

    if (typeFilter !== "all") {
      list = list.filter((tx) => tx.type === typeFilter);
    }
    if (sourceFilter !== "all") {
      list = list.filter((tx) => tx.source === sourceFilter);
    }
    if (minAmount !== "") {
      const n = Number(minAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((tx) => Number(tx.amount) >= n);
      }
    }
    if (maxAmount !== "") {
      const n = Number(maxAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((tx) => Number(tx.amount) <= n);
      }
    }
    if (dateFrom || dateTo) {
      list = list.filter((tx) => {
        const d = tx.date?.toDate?.();
        if (!d) return false;
        if (dateFrom) {
          const from = new Date(dateFrom + "T00:00:00");
          if (d < from) return false;
        }
        if (dateTo) {
          const to = new Date(dateTo + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }

    return list;
  }, [
    transactions,
    typeFilter,
    sourceFilter,
    minAmount,
    maxAmount,
    dateFrom,
    dateTo,
  ]);

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("caisse.title")}</h1>
        <ExportButton
          rows={filtered}
          columns={[
            {
              key: "date",
              label: t("caisse.columns.date"),
              format: (r) => formatDateTime(r.date, lang),
            },
            {
              key: "type",
              label: t("caisse.columns.type"),
              format: (r) => t(`caisse.type.${r.type}`),
            },
            { key: "amount", label: t("caisse.columns.amount") },
            {
              key: "reason",
              label: t("caisse.columns.reason"),
              format: (r) => renderReason(t, r),
            },
            {
              key: "source",
              label: t("depenses.columns.source"),
              format: (r) => t(`depenses.source.${r.source}`),
            },
            { key: "balanceAfter", label: t("caisse.columns.balanceAfter") },
          ]}
          filename="caisse"
        />
      </div>

      {/* Summary cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">{t("caisse.balance")}</span>
          <span className="stat-value stat-value-lg">
            {caisseLoading ? "…" : formatDH(currentBalance)}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t("caisse.initial")}</span>
          <span className="stat-value">{formatDH(initialValue)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t("caisse.todayDelta")}</span>
          <span
            className={`stat-value ${
              todayDelta > 0
                ? "text-success"
                : todayDelta < 0
                ? "text-danger"
                : ""
            }`}
          >
            {todayDelta >= 0 ? "+" : ""}
            {formatDH(todayDelta)}
          </span>
        </div>
      </div>

      <FiltersBar>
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
        <FilterGroup label={t("caisse.filters.type")}>
          <select
            className="select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="in">{t("caisse.type.in")}</option>
            <option value="out">{t("caisse.type.out")}</option>
          </select>
        </FilterGroup>
        <FilterGroup label={t("caisse.filters.source")}>
          <select
            className="select"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="client_has_buyed">
              {t("depenses.source.client_has_buyed")}
            </option>
            <option value="client_buy">
              {t("depenses.source.client_buy")}
            </option>
            <option value="bill">{t("depenses.source.bill")}</option>
            <option value="bill_payment">
              {t("depenses.source.bill_payment")}
            </option>
            <option value="pos_sale">
              {t("depenses.source.pos_sale")}
            </option>
          </select>
        </FilterGroup>
        <FilterGroup label={t("caisse.filters.minAmount")}>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
          />
        </FilterGroup>
        <FilterGroup label={t("caisse.filters.maxAmount")}>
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
        {txLoading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("common.noData")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("caisse.columns.date")}</th>
                <th>{t("caisse.columns.type")}</th>
                <th>{t("caisse.columns.amount")}</th>
                <th>{t("caisse.columns.reason")}</th>
                <th>{t("caisse.columns.source")}</th>
                <th>{t("caisse.columns.balanceAfter")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((tx) => {
                const isIn = tx.type === "in";
                return (
                  <tr key={tx.id}>
                    <td className="text-sm text-muted">
                      {formatDateTime(tx.date, lang)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          isIn ? "badge-success" : "badge-danger"
                        }`}
                      >
                        {t(`caisse.type.${tx.type}`)}
                      </span>
                    </td>
                    <td
                      className={`text-bold ${
                        isIn ? "text-success" : "text-danger"
                      }`}
                    >
                      {isIn ? "+" : "−"}
                      {formatDH(tx.amount)}
                    </td>
                    <td className="text-sm">{renderReason(t, tx)}</td>
                    <td className="text-sm text-muted">
                      {tx.source ? t(`depenses.source.${tx.source}`) : "—"}
                    </td>
                    <td className="text-bold">
                      {tx.balanceAfter != null
                        ? formatDH(tx.balanceAfter)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}