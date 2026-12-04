import { useEffect, useMemo, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  db,
  collection,
  addDoc,
  serverTimestamp,
} from "../firebase/config.js";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useProducts } from "../hooks/useProducts.js";
import { useCategories } from "../hooks/useCategories.js";
import { useBarcodeScanner } from "../hooks/useBarcodeScanner.js";
import { formatDH } from "../utils/money.js";
import { validateBill } from "../utils/caisse.js";
import BuyProductForm from "../components/BuyProductForm.jsx";
import Modal from "../components/Modal.jsx";

export default function Buy() {
  const { t } = useTranslation();
  const { user, can } = useAuth();
  const toast = useToast();
  const { products } = useProducts();
  const { categories } = useCategories();

  const canCreate = can("buy", "create");

  const [items, setItems] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pendingScanCode, setPendingScanCode] = useState(null);

  // Totals
  const totalBeforeTax = useMemo(
    () => items.reduce((s, i) => s + i.amount, 0),
    [items]
  );
  const totalAfterTax = useMemo(
    () => items.reduce((s, i) => s + i.amountAfterTax, 0),
    [items]
  );
  const paidNum = Number(amountPaidInput) || 0;
  const rest = Math.max(0, totalAfterTax - paidNum);

  const amountPaidError = useMemo(() => {
    if (amountPaidInput === "") return "";
    if (Number.isNaN(Number(amountPaidInput))) return t("buy.errors.invalidNumber");
    if (paidNum < 0) return t("buy.errors.invalidNumber");
    if (paidNum > totalAfterTax + 0.01) return t("buy.errors.paidTooHigh");
    return "";
  }, [amountPaidInput, paidNum, totalAfterTax, t]);

  const canValidate =
    items.length > 0 && !amountPaidError && amountPaidInput !== "";

  // Auto-dismiss success messages
  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => setSuccess(""), 4000);
    return () => clearTimeout(id);
  }, [success]);

  const handleGlobalScan = useCallback(
    (code) => {
      const lower = String(code).toLowerCase();
      const match = products.find(
        (p) =>
          (p.code || "").toLowerCase() === lower ||
          (p.barcode || "").toLowerCase() === lower
      );
      if (match) {
        setPendingScanCode(match.id);
        toast.info(t("buy.scanned", { name: match.name }), 2000);
      } else {
        toast.error(t("buy.errors.noMatchingProduct"), 3000);
      }
    },
    [products, t, toast]
  );

  useBarcodeScanner({
    onScan: handleGlobalScan,
    enabled: canCreate && !showConfirm,
  });

  const handleAddItem = (item) => {
    setError("");
    setItems((prev) => [...prev, item]);
    setEditingItem(null);
  };

  const handleEditItem = (item) => {
    setEditingItem(item);
    setItems((prev) => prev.filter((i) => i._id !== item._id));
  };

  const handleDeleteItem = (item) => {
    setItems((prev) => prev.filter((i) => i._id !== item._id));
    if (editingItem?._id === item._id) setEditingItem(null);
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
  };

  const handleOpenConfirm = () => {
    setError("");
    if (items.length === 0) {
      setError(t("buy.errors.emptyBill"));
      return;
    }
    if (amountPaidError) {
      setError(amountPaidError);
      return;
    }
    if (amountPaidInput === "") {
      setError(t("buy.errors.paidRequired"));
      return;
    }
    setShowConfirm(true);
  };

  const handleValidate = async () => {
    setError("");
    setValidating(true);
    try {
      // Create categories for "Other…" items before the transaction
      // (idempotent: skip if the name already exists).
      const uniqueNewCategories = new Set(
        items
          .filter((i) => !i.productId && i.categorie)
          .map((i) => i.categorie.trim().toLowerCase())
      );
      const existingCategoryNames = new Set(
        categories.map((c) => (c.name || "").toLowerCase())
      );
      for (const cat of uniqueNewCategories) {
        if (!existingCategoryNames.has(cat)) {
          // Find the original casing from items
          const original =
            items.find(
              (i) =>
                !i.productId &&
                i.categorie &&
                i.categorie.trim().toLowerCase() === cat
            )?.categorie || cat;
          await addDoc(collection(db, "categories"), {
            name: original.trim(),
            createdAt: serverTimestamp(),
          });
        }
      }

      await validateBill({
        items,
        amountPaid: paidNum,
        createdBy: user?.uid || "",
      });

      setItems([]);
      setAmountPaidInput("");
      setEditingItem(null);
      setShowConfirm(false);
      toast.success(t("buy.success"));
    } catch (err) {
      console.error("Validate bill failed:", err);
      const msg = err?.message || "";
      if (msg === "EMPTY_BILL") toast.error(t("buy.errors.emptyBill"));
      else if (msg === "INVALID_AMOUNT_PAID") toast.error(t("buy.errors.paidTooHigh"));
      else if (msg === "PRODUCT_MISSING") toast.error(t("buy.errors.productMissing"));
      else toast.error(t("buy.errors.generic"));
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="page buy-page">
      <div className="page-header">
        <h1 className="page-title">{t("buy.title")}</h1>
      </div>

      {success && <div className="alert alert-success">{success}</div>}

      {canCreate ? (
        <BuyProductForm
          products={products}
          categories={categories}
          editingItem={editingItem}
          preselectedProductId={pendingScanCode}
          onAdd={handleAddItem}
          onCancelEdit={handleCancelEdit}
          onPreselectConsumed={() => setPendingScanCode(null)}
        />
      ) : (
        <div className="alert alert-warning">{t("auth.noAccess")}</div>
      )}

      {/* Bill list */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">{t("buy.billListTitle")}</h2>
          {items.length > 0 && (
            <span className="badge badge-info">
              {t("buy.itemsCount", { count: items.length })}
            </span>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bill-empty">{t("buy.billEmpty")}</div>
        ) : (
          <div className="table-wrapper" style={{ border: "none" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t("buy.columns.code")}</th>
                  <th>{t("buy.columns.name")}</th>
                  <th>{t("buy.columns.prixAchat")}</th>
                  <th>{t("buy.columns.quantite")}</th>
                  <th>{t("buy.columns.tax")}</th>
                  <th>{t("buy.columns.amount")}</th>
                  <th>{t("buy.columns.amountAfterTax")}</th>
                  <th>{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i._id}>
                    <td className="text-bold">{i.code}</td>
                    <td>
                      {i.name}
                      {!i.productId && (
                        <span className="badge badge-warning" style={{ marginInlineStart: "var(--space-2)" }}>
                          {t("buy.fields.other")}
                        </span>
                      )}
                    </td>
                    <td>{formatDH(i.prixAchat)}</td>
                    <td>{i.quantite}</td>
                    <td>{i.tax}%</td>
                    <td>{formatDH(i.amount)}</td>
                    <td className="text-bold">
                      {formatDH(i.amountAfterTax)}
                    </td>
                    <td>
                      <div className="flex gap-1 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleEditItem(i)}
                        >
                          {t("common.edit")}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-danger"
                          onClick={() => handleDeleteItem(i)}
                        >
                          {t("common.delete")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Totals + validate */}
      <div className="card buy-totals">
        <div className="buy-totals-grid">
          <div className="buy-total-row">
            <span className="text-muted">{t("buy.totalBeforeTax")}</span>
            <span className="text-bold">{formatDH(totalBeforeTax)}</span>
          </div>
          <div className="buy-total-row">
            <span className="text-muted">{t("buy.totalAfterTax")}</span>
            <span className="text-bold">{formatDH(totalAfterTax)}</span>
          </div>

          <div className="form-group" style={{ marginTop: "var(--space-2)" }}>
            <label className="form-label" htmlFor="buy-amount-paid">
              {t("buy.amountPaid")}
              <span className="required">*</span>
            </label>
            <input
              id="buy-amount-paid"
              className="input"
              type="number"
              min="0"
              max={totalAfterTax}
              step="0.01"
              value={amountPaidInput}
              onChange={(e) => setAmountPaidInput(e.target.value)}
              placeholder="0.00"
              disabled={items.length === 0}
            />
            {amountPaidError && (
              <span className="form-error">{amountPaidError}</span>
            )}
          </div>

          <div className="buy-total-row buy-rest-row">
            <span className="text-muted">{t("buy.rest")}</span>
            <span
              className={`text-bold ${
                rest > 0 ? "text-danger" : "text-success"
              }`}
            >
              {formatDH(rest)}
            </span>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {canCreate && (
          <div className="buy-totals-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenConfirm}
              disabled={!canValidate || validating}
            >
              {t("buy.validateBill")}
            </button>
          </div>
        )}
      </div>

      {/* Confirmation modal */}
      <Modal
        open={showConfirm}
        title={t("buy.confirm.title")}
        onClose={validating ? () => {} : () => setShowConfirm(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowConfirm(false)}
              disabled={validating}
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleValidate}
              disabled={validating}
            >
              {validating ? (
                <span className="spinner" />
              ) : (
                t("common.confirm")
              )}
            </button>
          </>
        }
      >
        <p>{t("buy.confirm.message")}</p>
        <div className="confirm-summary">
          <div className="buy-total-row">
            <span className="text-muted">{t("buy.totalAfterTax")}</span>
            <span className="text-bold">{formatDH(totalAfterTax)}</span>
          </div>
          <div className="buy-total-row">
            <span className="text-muted">{t("buy.amountPaid")}</span>
            <span className="text-bold">{formatDH(paidNum)}</span>
          </div>
          <div className="buy-total-row">
            <span className="text-muted">{t("buy.rest")}</span>
            <span
              className={`text-bold ${rest > 0 ? "text-danger" : "text-success"}`}
            >
              {formatDH(rest)}
            </span>
          </div>
        </div>
      </Modal>
    </div>
  );
}