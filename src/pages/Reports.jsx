import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useReports } from "../hooks/useReports.js";
import { useBills } from "../hooks/useBills.js";
import { formatDH } from "../utils/money.js";
import { deleteOtherExpense } from "../utils/caisse.js";
import { formatDate, formatDateTime } from "../utils/dates.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ExportButton from "../components/ExportButton.jsx";
import PayBillModal from "../components/PayBillModal.jsx";
import Modal from "../components/Modal.jsx";
import POSReceipt from "../components/pos/POSReceipt.jsx";
import OtherExpenseModal from "../components/OtherExpenseModal.jsx";

const CLIENT_REPORT_TYPES = ["client_has_buyed", "client_buy"];

export default function Reports() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user, can } = useAuth();
  const toast = useToast();
  const canEdit = can("reports", "edit");

  const [tab, setTab] = useState("clients");

  const { reports, loading: reportsLoading } = useReports();
  const { bills, loading: billsLoading } = useBills();

  // ── SECTION A — Client reports ─────────────────────────
  const clientReports = useMemo(
    () => reports.filter((r) => CLIENT_REPORT_TYPES.includes(r.type)),
    [reports]
  );

  const [searchA, setSearchA] = useState("");
  const [typeA, setTypeA] = useState("all");
  const [dateFromA, setDateFromA] = useState("");
  const [dateToA, setDateToA] = useState("");

  const filteredA = useMemo(() => {
    let list = [...clientReports];
    if (searchA.trim()) {
      const q = searchA.trim().toLowerCase();
      list = list.filter((r) =>
        (r.clientName || "").toLowerCase().includes(q)
      );
    }
    if (typeA !== "all") list = list.filter((r) => r.type === typeA);
    if (dateFromA || dateToA) {
      list = list.filter((r) => {
        const d = r.date?.toDate?.();
        if (!d) return false;
        if (dateFromA) {
          const from = new Date(dateFromA + "T00:00:00");
          if (d < from) return false;
        }
        if (dateToA) {
          const to = new Date(dateToA + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }
    return list;
  }, [clientReports, searchA, typeA, dateFromA, dateToA]);

  const totalInA = filteredA
    .filter((r) => r.type === "client_has_buyed")
    .reduce((s, r) => s + Number(r.amount), 0);
  const totalOutA = filteredA
    .filter((r) => r.type === "client_buy")
    .reduce((s, r) => s + Number(r.amount), 0);

  // ── SECTION B — Purchase bills ─────────────────────────
  const purchaseBills = useMemo(
    () =>
      bills.filter(
        (b) => b.type === "purchase" || b.type === undefined
      ),
    [bills]
  );

  const [searchB, setSearchB] = useState("");
  const [dateFromB, setDateFromB] = useState("");
  const [dateToB, setDateToB] = useState("");
  const [hasRestOnlyB, setHasRestOnlyB] = useState(false);
  const [payingBill, setPayingBill] = useState(null);

  const filteredB = useMemo(() => {
    let list = [...purchaseBills];
    if (searchB.trim()) {
      const q = searchB.trim().toLowerCase();
      list = list.filter((b) => String(b.seq || "").includes(q));
    }
    if (hasRestOnlyB) list = list.filter((b) => Number(b.rest) > 0);
    if (dateFromB || dateToB) {
      list = list.filter((b) => {
        const d = b.createdAt?.toDate?.();
        if (!d) return false;
        if (dateFromB) {
          const from = new Date(dateFromB + "T00:00:00");
          if (d < from) return false;
        }
        if (dateToB) {
          const to = new Date(dateToB + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }
    return list;
  }, [purchaseBills, searchB, hasRestOnlyB, dateFromB, dateToB]);

  const totalRestB = filteredB.reduce((s, b) => s + Number(b.rest || 0), 0);

  // ── SECTION C — POS sales ──────────────────────────────
  const posBills = useMemo(
    () => bills.filter((b) => b.type === "pos_sale"),
    [bills]
  );

  const [searchC, setSearchC] = useState("");
  const [dateFromC, setDateFromC] = useState("");
  const [dateToC, setDateToC] = useState("");
  const [hasRestOnlyC, setHasRestOnlyC] = useState(false);
  const [viewSale, setViewSale] = useState(null);
  const [receiptData, setReceiptData] = useState(null);

  const filteredC = useMemo(() => {
    let list = [...posBills];
    if (searchC.trim()) {
      const q = searchC.trim().toLowerCase();
      list = list.filter(
        (b) =>
          String(b.seq || "").includes(q) ||
          (b.clientName || "").toLowerCase().includes(q)
      );
    }
    if (hasRestOnlyC) list = list.filter((b) => Number(b.rest) > 0);
    if (dateFromC || dateToC) {
      list = list.filter((b) => {
        const d = b.createdAt?.toDate?.();
        if (!d) return false;
        if (dateFromC) {
          const from = new Date(dateFromC + "T00:00:00");
          if (d < from) return false;
        }
        if (dateToC) {
          const to = new Date(dateToC + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }
    return list;
  }, [posBills, searchC, hasRestOnlyC, dateFromC, dateToC]);

  const totalSalesC = filteredC.reduce(
    (s, b) => s + Number(b.total || 0),
    0
  );
  const totalCashInC = filteredC.reduce(
    (s, b) => s + Number(b.amountPaid || 0),
    0
  );
  const totalRestC = filteredC.reduce(
    (s, b) => s + Number(b.rest || 0),
    0
  );

  // ── SECTION D — Other expenses ─────────────────────────
  const otherReports = useMemo(
    () => reports.filter((r) => r.type === "other_expense"),
    [reports]
  );

  const [searchD, setSearchD] = useState("");
  const [dateFromD, setDateFromD] = useState("");
  const [dateToD, setDateToD] = useState("");
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [viewExpense, setViewExpense] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteExpense, setDeleteExpense] = useState(null);

  const filteredD = useMemo(() => {
    let list = [...otherReports];
    if (searchD.trim()) {
      const q = searchD.trim().toLowerCase();
      list = list.filter(
        (r) =>
          (r.reason || "").toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q)
      );
    }
    if (dateFromD || dateToD) {
      list = list.filter((r) => {
        const d = r.date?.toDate?.();
        if (!d) return false;
        if (dateFromD) {
          const from = new Date(dateFromD + "T00:00:00");
          if (d < from) return false;
        }
        if (dateToD) {
          const to = new Date(dateToD + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }
    return list;
  }, [otherReports, searchD, dateFromD, dateToD]);

  const totalD = filteredD.reduce((s, r) => s + Number(r.total || 0), 0);

  const handleDeleteExpense = async () => {
    if (!deleteExpense) return;
    try {
      await deleteOtherExpense({ reportId: deleteExpense.id });
      toast.success(t("otherExpense.deleted"));
      setDeleteExpense(null);
    } catch {
      toast.error(t("otherExpense.errors.generic"));
    }
  };

  const handleReprint = (bill) => {
    setReceiptData({
      seq: bill.seq,
      date: bill.createdAt?.toDate?.() || new Date(),
      clientName: bill.clientName || null,
      items: (bill.items || []).map((it) => ({
        name: it.name,
        quantite: it.quantite,
        prixVente: it.prixVente,
      })),
      total: Number(bill.total) || 0,
      amountPaid: Number(bill.amountPaid) || 0,
      rest: Number(bill.rest) || 0,
    });
    setTimeout(() => {
      window.print();
      setTimeout(() => setReceiptData(null), 400);
    }, 150);
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("reports.title")}</h1>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button
          type="button"
          className={`tab-button ${tab === "clients" ? "is-active" : ""}`}
          onClick={() => setTab("clients")}
        >
          {t("reports.tabs.clients")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "bills" ? "is-active" : ""}`}
          onClick={() => setTab("bills")}
        >
          {t("reports.tabs.bills")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "pos" ? "is-active" : ""}`}
          onClick={() => setTab("pos")}
        >
          {t("reports.tabs.pos")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "other" ? "is-active" : ""}`}
          onClick={() => setTab("other")}
        >
          {t("reports.tabs.other")}
        </button>
      </div>

      {/* ──────── SECTION A ──────── */}
      {tab === "clients" && (
        <>
          {/* ... unchanged ... */}
          <div className="page-header" style={{ marginTop: "var(--space-3)" }}>
            <div className="stats-grid" style={{ flex: 1 }}>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.summary.totalIn")}
                </span>
                <span className="stat-value text-success">
                  +{formatDH(totalInA)}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.summary.totalOut")}
                </span>
                <span className="stat-value text-danger">
                  −{formatDH(totalOutA)}
                </span>
              </div>
            </div>
            <ExportButton
              rows={filteredA}
              columns={[
                {
                  key: "date",
                  label: t("reports.clientColumns.date"),
                  format: (r) => formatDateTime(r.date, lang),
                },
                {
                  key: "clientName",
                  label: t("reports.clientColumns.clientName"),
                },
                {
                  key: "action",
                  label: t("reports.clientColumns.action"),
                  format: (r) => t(`reports.clientActions.${r.type}`),
                },
                {
                  key: "amount",
                  label: t("reports.clientColumns.amount"),
                  format: (r) =>
                    `${r.type === "client_has_buyed" ? "+" : "−"}${r.amount}`,
                },
              ]}
              filename="reports-clients"
            />
          </div>

          <FiltersBar>
            <FilterGroup label={t("common.search")}>
              <input
                className="input"
                type="text"
                value={searchA}
                onChange={(e) => setSearchA(e.target.value)}
                placeholder={t("reports.clientColumns.clientName")}
              />
            </FilterGroup>
            <FilterGroup label={t("reports.filters.type")}>
              <select
                className="select"
                value={typeA}
                onChange={(e) => setTypeA(e.target.value)}
              >
                <option value="all">{t("common.all")}</option>
                <option value="client_has_buyed">
                  {t("reports.clientActions.client_has_buyed")}
                </option>
                <option value="client_buy">
                  {t("reports.clientActions.client_buy")}
                </option>
              </select>
            </FilterGroup>
            <FilterGroup label={t("common.from")}>
              <input
                className="input"
                type="date"
                value={dateFromA}
                onChange={(e) => setDateFromA(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label={t("common.to")}>
              <input
                className="input"
                type="date"
                value={dateToA}
                onChange={(e) => setDateToA(e.target.value)}
              />
            </FilterGroup>
          </FiltersBar>

          <div className="table-wrapper">
            {reportsLoading ? (
              <div className="table-empty">
                <span className="spinner" />
              </div>
            ) : filteredA.length === 0 ? (
              <div className="table-empty">{t("common.noData")}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("reports.clientColumns.date")}</th>
                    <th>{t("reports.clientColumns.clientName")}</th>
                    <th>{t("reports.clientColumns.action")}</th>
                    <th>{t("reports.clientColumns.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredA.map((r) => {
                    const isIn = r.type === "client_has_buyed";
                    return (
                      <tr key={r.id}>
                        <td className="text-sm text-muted">
                          {formatDateTime(r.date, lang)}
                        </td>
                        <td className="text-bold">{r.clientName || "—"}</td>
                        <td>
                          <span
                            className={`badge ${
                              isIn ? "badge-success" : "badge-danger"
                            }`}
                          >
                            {t(`reports.clientActions.${r.type}`)}
                          </span>
                        </td>
                        <td
                          className={`text-bold ${
                            isIn ? "text-success" : "text-danger"
                          }`}
                        >
                          {isIn ? "+" : "−"}
                          {formatDH(r.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ──────── SECTION B — Purchase bills ──────── */}
      {tab === "bills" && (
        <>
          {/* ... unchanged ... */}
          <div className="page-header" style={{ marginTop: "var(--space-3)" }}>
            <div className="stats-grid" style={{ flex: 1 }}>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.summary.totalRest")}
                </span>
                <span
                  className={`stat-value ${
                    totalRestB > 0 ? "text-danger" : "text-success"
                  }`}
                >
                  {formatDH(totalRestB)}
                </span>
              </div>
            </div>
            <ExportButton
              rows={filteredB}
              columns={[
                { key: "seq", label: t("reports.billColumns.seq") },
                {
                  key: "date",
                  label: t("reports.billColumns.date"),
                  format: (r) => formatDate(r.createdAt, lang),
                },
                {
                  key: "totalBeforeTax",
                  label: t("reports.billColumns.totalBeforeTax"),
                },
                {
                  key: "totalAfterTax",
                  label: t("reports.billColumns.totalAfterTax"),
                },
                {
                  key: "amountPaid",
                  label: t("reports.billColumns.amountPaid"),
                },
                { key: "rest", label: t("reports.billColumns.rest") },
              ]}
              filename="reports-bills"
            />
          </div>

          <FiltersBar>
            <FilterGroup label={t("reports.billColumns.seq")}>
              <input
                className="input"
                type="text"
                value={searchB}
                onChange={(e) => setSearchB(e.target.value)}
                placeholder="N°"
              />
            </FilterGroup>
            <FilterGroup label={t("common.from")}>
              <input
                className="input"
                type="date"
                value={dateFromB}
                onChange={(e) => setDateFromB(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label={t("common.to")}>
              <input
                className="input"
                type="date"
                value={dateToB}
                onChange={(e) => setDateToB(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label="&nbsp;">
              <label className="checkbox filter-checkbox">
                <input
                  type="checkbox"
                  checked={hasRestOnlyB}
                  onChange={(e) => setHasRestOnlyB(e.target.checked)}
                />
                <span>{t("reports.filters.hasRest")}</span>
              </label>
            </FilterGroup>
          </FiltersBar>

          <div className="table-wrapper">
            {billsLoading ? (
              <div className="table-empty">
                <span className="spinner" />
              </div>
            ) : filteredB.length === 0 ? (
              <div className="table-empty">{t("common.noData")}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("reports.billColumns.seq")}</th>
                    <th>{t("reports.billColumns.date")}</th>
                    <th>{t("reports.billColumns.totalBeforeTax")}</th>
                    <th>{t("reports.billColumns.totalAfterTax")}</th>
                    <th>{t("reports.billColumns.amountPaid")}</th>
                    <th>{t("reports.billColumns.rest")}</th>
                    <th>{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredB.map((b) => {
                    const rest = Number(b.rest) || 0;
                    return (
                      <tr key={b.id}>
                        <td className="text-bold">#{b.seq}</td>
                        <td className="text-sm text-muted">
                          {formatDate(b.createdAt, lang)}
                        </td>
                        <td>{formatDH(b.totalBeforeTax)}</td>
                        <td>{formatDH(b.totalAfterTax)}</td>
                        <td>{formatDH(b.amountPaid)}</td>
                        <td>
                          <span
                            className={
                              rest > 0
                                ? "text-danger text-bold"
                                : "text-success"
                            }
                          >
                            {formatDH(rest)}
                          </span>
                        </td>
                        <td>
                          {rest > 0 && canEdit ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setPayingBill(b)}
                            >
                              {t("reports.pay.button")}
                            </button>
                          ) : (
                            <span className="text-muted text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ──────── SECTION C — POS sales ──────── */}
      {tab === "pos" && (
        <>
          {/* ... unchanged ... */}
          <div className="page-header" style={{ marginTop: "var(--space-3)" }}>
            <div className="stats-grid" style={{ flex: 1 }}>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.posTab.totalSales")}
                </span>
                <span className="stat-value">{formatDH(totalSalesC)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.posTab.totalCashIn")}
                </span>
                <span className="stat-value text-success">
                  {formatDH(totalCashInC)}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.posTab.totalRest")}
                </span>
                <span
                  className={`stat-value ${
                    totalRestC > 0 ? "text-danger" : "text-success"
                  }`}
                >
                  {formatDH(totalRestC)}
                </span>
              </div>
            </div>
            <ExportButton
              rows={filteredC}
              columns={[
                { key: "seq", label: t("reports.posTab.columns.seq") },
                {
                  key: "date",
                  label: t("reports.posTab.columns.date"),
                  format: (r) => formatDate(r.createdAt, lang),
                },
                {
                  key: "clientName",
                  label: t("reports.posTab.columns.client"),
                  format: (r) =>
                    r.clientName || t("reports.posTab.walkIn"),
                },
                {
                  key: "items",
                  label: t("reports.posTab.columns.items"),
                  format: (r) => (r.items || []).length,
                },
                {
                  key: "total",
                  label: t("reports.posTab.columns.total"),
                },
                {
                  key: "amountPaid",
                  label: t("reports.posTab.columns.paid"),
                },
                { key: "rest", label: t("reports.posTab.columns.rest") },
              ]}
              filename="reports-pos"
            />
          </div>

          <FiltersBar>
            <FilterGroup label={t("common.search")}>
              <input
                className="input"
                type="text"
                value={searchC}
                onChange={(e) => setSearchC(e.target.value)}
                placeholder={t("reports.posTab.filters.search")}
              />
            </FilterGroup>
            <FilterGroup label={t("common.from")}>
              <input
                className="input"
                type="date"
                value={dateFromC}
                onChange={(e) => setDateFromC(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label={t("common.to")}>
              <input
                className="input"
                type="date"
                value={dateToC}
                onChange={(e) => setDateToC(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label="&nbsp;">
              <label className="checkbox filter-checkbox">
                <input
                  type="checkbox"
                  checked={hasRestOnlyC}
                  onChange={(e) => setHasRestOnlyC(e.target.checked)}
                />
                <span>{t("reports.posTab.filters.hasRest")}</span>
              </label>
            </FilterGroup>
          </FiltersBar>

          <div className="table-wrapper">
            {billsLoading ? (
              <div className="table-empty">
                <span className="spinner" />
              </div>
            ) : filteredC.length === 0 ? (
              <div className="table-empty">{t("common.noData")}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("reports.posTab.columns.seq")}</th>
                    <th>{t("reports.posTab.columns.date")}</th>
                    <th>{t("reports.posTab.columns.client")}</th>
                    <th>{t("reports.posTab.columns.items")}</th>
                    <th>{t("reports.posTab.columns.total")}</th>
                    <th>{t("reports.posTab.columns.paid")}</th>
                    <th>{t("reports.posTab.columns.rest")}</th>
                    <th>{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredC.map((b) => {
                    const rest = Number(b.rest) || 0;
                    return (
                      <tr key={b.id}>
                        <td className="text-bold">#{b.seq}</td>
                        <td className="text-sm text-muted">
                          {formatDate(b.createdAt, lang)}
                        </td>
                        <td>{b.clientName || t("reports.posTab.walkIn")}</td>
                        <td>{b.items?.length || 0}</td>
                        <td className="text-bold">{formatDH(b.total)}</td>
                        <td>{formatDH(b.amountPaid)}</td>
                        <td>
                          <span
                            className={
                              rest > 0
                                ? "text-danger text-bold"
                                : "text-success"
                            }
                          >
                            {formatDH(rest)}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-1 flex-wrap">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setViewSale(b)}
                            >
                              {t("reports.posTab.viewButton")}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleReprint(b)}
                            >
                              {t("reports.posTab.reprint")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ──────── SECTION D — Other expenses ──────── */}
      {tab === "other" && (
        <>
          <div className="page-header" style={{ marginTop: "var(--space-3)" }}>
            <div className="stats-grid" style={{ flex: 1 }}>
              <div className="stat-card">
                <span className="stat-label">
                  {t("reports.otherTab.total")}
                </span>
                <span
                  className={`stat-value ${
                    totalD > 0 ? "text-danger" : "text-success"
                  }`}
                >
                  {formatDH(totalD)}
                </span>
              </div>
            </div>
            <div className="flex gap-1">
              {canEdit && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowAddExpense(true)}
                >
                  + {t("otherExpense.addButton")}
                </button>
              )}
              <ExportButton
                rows={filteredD}
                columns={[
                  {
                    key: "date",
                    label: t("reports.otherTab.columns.date"),
                    format: (r) => formatDate(r.date, lang),
                  },
                  {
                    key: "reason",
                    label: t("reports.otherTab.columns.reason"),
                  },
                  {
                    key: "description",
                    label: t("reports.otherTab.columns.description"),
                  },
                  {
                    key: "total",
                    label: t("reports.otherTab.columns.total"),
                    format: (r) => formatDH(r.total),
                  },
                ]}
                filename="reports-other-expenses"
              />
            </div>
          </div>

          <FiltersBar>
            <FilterGroup label={t("common.search")}>
              <input
                className="input"
                type="text"
                value={searchD}
                onChange={(e) => setSearchD(e.target.value)}
                placeholder={t("reports.otherTab.filters.search")}
              />
            </FilterGroup>
            <FilterGroup label={t("common.from")}>
              <input
                className="input"
                type="date"
                value={dateFromD}
                onChange={(e) => setDateFromD(e.target.value)}
              />
            </FilterGroup>
            <FilterGroup label={t("common.to")}>
              <input
                className="input"
                type="date"
                value={dateToD}
                onChange={(e) => setDateToD(e.target.value)}
              />
            </FilterGroup>
          </FiltersBar>

          <div className="table-wrapper">
            {reportsLoading ? (
              <div className="table-empty">
                <span className="spinner" />
              </div>
            ) : filteredD.length === 0 ? (
              <div className="table-empty">{t("common.noData")}</div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("reports.otherTab.columns.date")}</th>
                    <th>{t("reports.otherTab.columns.reason")}</th>
                    <th>{t("reports.otherTab.columns.description")}</th>
                    <th>{t("reports.otherTab.columns.total")}</th>
                    <th>{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredD.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setViewExpense(r)}
                      style={{ cursor: "pointer" }}
                    >
                      <td className="text-sm text-muted">
                        {formatDate(r.date, lang)}
                      </td>
                      <td className="text-bold">{r.reason || "—"}</td>
                      <td className="text-muted">{r.description || "—"}</td>
                      <td className="text-bold text-danger">
                        {formatDH(r.total)}
                      </td>
                      <td>
                        {canEdit ? (
                          <div className="flex gap-1 flex-wrap">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingExpense(r);
                              }}
                            >
                              {t("common.edit")}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-danger"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteExpense(r);
                              }}
                            >
                              {t("common.delete")}
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ──────── Modals ──────── */}
      {payingBill && (
        <PayBillModal
          bill={payingBill}
          createdBy={user?.uid || ""}
          onClose={() => setPayingBill(null)}
          onSuccess={() => {
            toast.success(t("reports.pay.success"));
            setPayingBill(null);
          }}
        />
      )}

      {viewSale && (
        <Modal
          open
          title={t("reports.posTab.viewModalTitle", { seq: viewSale.seq })}
          onClose={() => setViewSale(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setViewSale(null)}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleReprint(viewSale)}
              >
                {t("reports.posTab.reprint")}
              </button>
            </>
          }
        >
          <div className="pos-confirm-items">
            {(viewSale.items || []).map((it, i) => (
              <div key={i} className="pos-confirm-item">
                <span className="pos-confirm-item-name">{it.name}</span>
                <span className="pos-confirm-item-qty">× {it.quantite}</span>
                <span className="pos-confirm-item-total">
                  {formatDH(it.prixVente * it.quantite)}
                </span>
              </div>
            ))}
          </div>
          <div className="pos-confirm-total">
            <span className="pos-confirm-total-label">
              {t("reports.posTab.columns.total")}
            </span>
            <span className="pos-confirm-total-value">
              {formatDH(viewSale.total)}
            </span>
          </div>
          <div className="pos-confirm-rest">
            <span className="pos-confirm-rest-label">
              {t("reports.posTab.columns.paid")}
            </span>
            <span className="pos-confirm-rest-value text-success">
              {formatDH(viewSale.amountPaid)}
            </span>
          </div>
          {Number(viewSale.rest) > 0 && (
            <div className="pos-confirm-rest">
              <span className="pos-confirm-rest-label">
                {t("reports.posTab.columns.rest")}
              </span>
              <span className="pos-confirm-rest-value text-danger">
                {formatDH(viewSale.rest)}
              </span>
            </div>
          )}
        </Modal>
      )}

      {/* Other Expense Modal — add new */}
      {showAddExpense && (
        <OtherExpenseModal
          open
          onClose={() => setShowAddExpense(false)}
          onSuccess={() => setShowAddExpense(false)}
          createdBy={user?.uid || ""}
        />
      )}

      {/* Other Expense — detail view */}
      {viewExpense && (
        <Modal
          open
          title={t("reports.otherTab.detailsTitle")}
          onClose={() => setViewExpense(null)}
          footer={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setViewExpense(null)}
            >
              {t("common.dismiss")}
            </button>
          }
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div>
              <strong>{t("reports.otherTab.columns.date")}:</strong>{" "}
              <span className="text-muted">
                {formatDateTime(viewExpense.date, lang)}
              </span>
            </div>
            <div>
              <strong>{t("reports.otherTab.columns.reason")}:</strong>{" "}
              {viewExpense.reason || "—"}
            </div>
            {viewExpense.description && (
              <div>
                <strong>
                  {t("reports.otherTab.columns.description")}:
                </strong>{" "}
                {viewExpense.description}
              </div>
            )}
            {viewExpense.productName && (
              <div>
                <strong>{t("otherExpense.fields.product")}:</strong>{" "}
                {viewExpense.productName}
              </div>
            )}
            {viewExpense.quantity != null && (
              <div>
                <strong>{t("otherExpense.fields.quantity")}:</strong>{" "}
                {viewExpense.quantity}
              </div>
            )}
            <div>
              <strong>{t("otherExpense.fields.amount")}:</strong>{" "}
              {formatDH(viewExpense.amount || 0)}
            </div>
            {Number(viewExpense.otherAmount) > 0 && (
              <div>
                <strong>
                  {t("otherExpense.fields.otherAmount")}:
                </strong>{" "}
                {formatDH(viewExpense.otherAmount)}
              </div>
            )}
            <div
              style={{
                borderTop: "1px solid var(--color-border, #eee)",
                paddingTop: 10,
              }}
            >
              <strong>{t("reports.otherTab.columns.total")}:</strong>{" "}
              <span className="text-bold text-danger">
                {formatDH(viewExpense.total)}
              </span>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Other Expense */}
      {editingExpense && (
        <OtherExpenseModal
          open
          editingReport={editingExpense}
          onClose={() => setEditingExpense(null)}
          onSuccess={() => setEditingExpense(null)}
          createdBy={user?.uid || ""}
        />
      )}

      {/* Delete Other Expense Confirm */}
      {deleteExpense && (
        <Modal
          open
          title={t("otherExpense.deleteTitle")}
          onClose={() => setDeleteExpense(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteExpense(null)}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteExpense}
              >
                {t("common.delete")}
              </button>
            </>
          }
        >
          <p>
            {t("otherExpense.deleteWarning", {
              reason: deleteExpense.reason || "",
            })}
          </p>
        </Modal>
      )}

      {receiptData &&
        createPortal(<POSReceipt data={receiptData} />, document.body)}
    </div>
  );
}