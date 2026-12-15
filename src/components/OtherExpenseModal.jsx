import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useToast } from "../contexts/ToastContext.jsx";
import { useProducts } from "../hooks/useProducts.js";
import { formatDH } from "../utils/money.js";
import { createOtherExpense, updateOtherExpense } from "../utils/caisse.js";
import { db, doc, getDoc, setDoc } from "../firebase/config.js";
import Modal from "./Modal.jsx";
import POSNumericPad from "./pos/POSNumericPad.jsx";

export default function OtherExpenseModal({
  open,
  onClose,
  onSuccess,
  createdBy,
  editingReport = null,
  useNumpad = false,
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { products = [] } = useProducts();

  const [reasonQuery, setReasonQuery] = useState("");
  const [reason, setReason] = useState("");
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reasonOptions, setReasonOptions] = useState([]);

  const [description, setDescription] = useState("");
  const [barcode, setBarcode] = useState("");
  const [productId, setProductId] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [productOpen, setProductOpen] = useState(false);

  const [quantity, setQuantity] = useState(1);
  const [amount, setAmount] = useState("");
  const [otherAmount, setOtherAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // ── numpad overlay (only when `useNumpad`) ──
  const [numpad, setNumpad] = useState(null); // { field, value, title, allowDecimal, min }

  // ── load existing reasons ──
  useEffect(() => {
    if (!open) return;
    getDoc(doc(db, "settings", "main"))
      .then((snap) => {
        if (snap.exists()) setReasonOptions(snap.data().reasons || []);
      })
      .catch(() => {});
  }, [open]);

  // ── init / reset form ──
  useEffect(() => {
    if (!open) {
      setNumpad(null);
      return;
    }

    if (editingReport) {
      setReasonQuery(editingReport.reason || "");
      setReason(editingReport.reason || "");
      setDescription(editingReport.description || "");
      setBarcode("");
      setProductId(editingReport.productId || "");
      setProductQuery(editingReport.productName || "");
      setQuantity(editingReport.quantity || 1);
      setAmount(String(editingReport.amount ?? ""));
      setOtherAmount(String(editingReport.otherAmount ?? ""));
    } else {
      setReasonQuery("");
      setReason("");
      setDescription("");
      setBarcode("");
      setProductId("");
      setProductQuery("");
      setQuantity(1);
      setAmount("");
      setOtherAmount("");
    }
    setReasonOpen(false);
    setProductOpen(false);
    setNumpad(null);
  }, [open, editingReport]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  useEffect(() => {
    if (selectedProduct) {
      setAmount(String(selectedProduct.prixAchat || 0));
    }
  }, [selectedProduct]);

  const filteredReasons = useMemo(() => {
    const q = reasonQuery.trim().toLowerCase();
    if (!q) return reasonOptions;
    return reasonOptions.filter((r) => r.toLowerCase().includes(q));
  }, [reasonOptions, reasonQuery]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    return products
      .filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.code || "").toLowerCase().includes(q) ||
          (p.reference || "").toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [products, productQuery]);

  const total = useMemo(() => {
    const amt = Number(amount) || 0;
    const qty = productId ? Number(quantity) || 1 : 1;
    const other = Number(otherAmount) || 0;
    return amt * qty + other;
  }, [amount, quantity, otherAmount, productId]);

  // ── numpad helpers ──
  const handleOpenNumpad = (field) => {
    if (!useNumpad) return;
    const config = {
      quantity: {
        value: String(quantity || 1),
        title: t("otherExpense.fields.quantity"),
        allowDecimal: false,
        min: 1,
      },
      amount: {
        value: String(amount === "" ? 0 : amount),
        title: t("otherExpense.fields.amount"),
        allowDecimal: true,
        min: 0,
      },
      otherAmount: {
        value: String(otherAmount === "" ? 0 : otherAmount),
        title: t("otherExpense.fields.otherAmount"),
        allowDecimal: true,
        min: 0,
      },
    }[field];
    if (!config) return;
    setNumpad({ field, ...config });
  };

  const handleNumpadValidate = (val) => {
    if (!numpad) return;
    const str = String(val);
    if (numpad.field === "quantity") setQuantity(val);
    else if (numpad.field === "amount") setAmount(str);
    else if (numpad.field === "otherAmount") setOtherAmount(str);
    setNumpad(null);
  };

  // ── reason handlers ──
  const handleSelectReason = (val) => {
    setReason(val);
    setReasonQuery(val);
    setReasonOpen(false);
  };

  const handleReasonKeyDown = (e) => {
    if (e.key === "Escape") {
      setReasonOpen(false);
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const val = reasonQuery.trim();
    if (!val) return;
    setReason(val);
    setReasonOpen(false);
    e.target.blur();

    const exists = reasonOptions.some(
      (r) => r.toLowerCase() === val.toLowerCase()
    );
    if (!exists) {
      const updated = [...reasonOptions, val];
      setReasonOptions(updated);
      setDoc(
        doc(db, "settings", "main"),
        { reasons: updated },
        { merge: true }
      ).catch(() => {});
    }
  };

  // ── product handlers ──
  const handleSelectProduct = (p) => {
    setProductId(p.id);
    setProductQuery(p.name);
    setAmount(String(p.prixAchat || 0));
    setProductOpen(false);
  };

  const handleClearProduct = () => {
    setProductId("");
    setProductQuery("");
    setAmount("");
    setQuantity(1);
  };

  const handleBarcodeKeyDown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = barcode.trim();
    if (!code) return;
    const found = products.find(
      (p) => p.code === code || p.barcode === code || p.reference === code
    );
    if (found) {
      setProductId(found.id);
      setProductQuery(found.name);
      setAmount(String(found.prixAchat || 0));
      setBarcode("");
    } else {
      toast.error(t("pos.errors.productNotFound"));
    }
  };

  // ── submit ──
  const handleSubmit = async () => {
    if (!reason.trim()) {
      toast.error(t("otherExpense.errors.reasonRequired"));
      return;
    }
    const amt = Number(amount) || 0;
    const other = Number(otherAmount) || 0;
    if (!productId && amt <= 0 && other <= 0) {
      toast.error(t("otherExpense.errors.amountRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        reason: reason.trim(),
        description: description.trim(),
        productId: productId || null,
        productName: selectedProduct?.name || null,
        quantity: productId ? Number(quantity) || 1 : null,
        amount: amt,
        otherAmount: other,
        createdBy,
      };

      if (editingReport) {
        await updateOtherExpense({ reportId: editingReport.id, ...payload });
        toast.success(t("otherExpense.updated"));
      } else {
        await createOtherExpense(payload);
        toast.success(t("otherExpense.success"));
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      if (err?.message === "PRODUCT_MISSING") {
        toast.error(t("otherExpense.errors.productMissing"));
      } else if (err?.message === "INVALID_AMOUNT") {
        toast.error(t("otherExpense.errors.invalidAmount"));
      } else {
        toast.error(t("otherExpense.errors.generic"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        editingReport
          ? t("otherExpense.editTitle")
          : t("otherExpense.title")
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {t("common.save")}
          </button>
        </>
      }
    >
      {/* Reason */}
      <div className="form-group">
        <label className="label">
          {t("otherExpense.fields.reason")} *
        </label>
        <div style={{ position: "relative" }}>
          <input
            className="input"
            type="text"
            value={reasonQuery}
            onChange={(e) => {
              setReasonQuery(e.target.value);
              setReason(e.target.value);
              setReasonOpen(true);
            }}
            onFocus={() => setReasonOpen(true)}
            onBlur={() => setTimeout(() => setReasonOpen(false), 150)}
            onKeyDown={handleReasonKeyDown}
            placeholder={t("otherExpense.fields.reasonPlaceholder")}
          />
          {reasonOpen && filteredReasons.length > 0 && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                left: 0,
                right: 0,
                background: "var(--color-surface, #fff)",
                border: "1px solid var(--color-border, #ddd)",
                borderRadius: 8,
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                maxHeight: 220,
                overflowY: "auto",
                zIndex: 1000,
              }}
            >
              {filteredReasons.map((r, i) => (
                <div
                  key={i}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectReason(r);
                  }}
                  style={{ padding: "8px 12px", cursor: "pointer" }}
                >
                  {r}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      <div className="form-group">
        <label className="label">
          {t("otherExpense.fields.description")}
        </label>
        <textarea
          className="input"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {/* Barcode */}
      <div className="form-group">
        <label className="label">
          {t("otherExpense.fields.barcode")}
        </label>
        <input
          className="input"
          type="text"
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
          onKeyDown={handleBarcodeKeyDown}
          placeholder={t("otherExpense.fields.barcodePlaceholder")}
        />
      </div>

      {/* Product */}
      <div className="form-group">
        <label className="label">
          {t("otherExpense.fields.product")}
        </label>
        <div style={{ position: "relative" }}>
          <input
            className="input"
            type="text"
            value={productQuery}
            onChange={(e) => {
              setProductQuery(e.target.value);
              if (productId) setProductId("");
              setProductOpen(true);
            }}
            onFocus={() => setProductOpen(true)}
            onBlur={() => setTimeout(() => setProductOpen(false), 150)}
            placeholder={t("otherExpense.fields.productPlaceholder")}
          />
          {productId && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleClearProduct}
              style={{
                position: "absolute",
                right: 4,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            >
              ×
            </button>
          )}
          {productOpen && filteredProducts.length > 0 && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                left: 0,
                right: 0,
                background: "var(--color-surface, #fff)",
                border: "1px solid var(--color-border, #ddd)",
                borderRadius: 8,
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                maxHeight: 220,
                overflowY: "auto",
                zIndex: 1000,
              }}
            >
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectProduct(p);
                  }}
                  style={{ padding: "8px 12px", cursor: "pointer" }}
                >
                  {p.name}
                  {p.code ? ` (${p.code})` : ""}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Amount + Quantity + Other amount */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: productId ? "1fr 1fr 1fr" : "1fr 1fr",
          gap: "12px",
        }}
      >
        <div className="form-group">
          <label className="label">
            {t("otherExpense.fields.amount")} *
          </label>
          <input
            className="input"
            type="number"
            step="0.01"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            readOnly={!!productId || useNumpad}
            onClick={() => {
              if (!productId) handleOpenNumpad("amount");
            }}
          />
        </div>

        {productId && (
          <div className="form-group">
            <label className="label">
              {t("otherExpense.fields.quantity")}
            </label>
            <input
              className="input"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              readOnly={useNumpad}
              onClick={() => handleOpenNumpad("quantity")}
            />
          </div>
        )}

        <div className="form-group">
          <label className="label">
            {t("otherExpense.fields.otherAmount")}
          </label>
          <input
            className="input"
            type="number"
            step="0.01"
            min={0}
            value={otherAmount}
            onChange={(e) => setOtherAmount(e.target.value)}
            readOnly={useNumpad}
            onClick={() => handleOpenNumpad("otherAmount")}
          />
        </div>
      </div>

      {/* Total */}
      <div className="form-group">
        <label className="label">{t("otherExpense.fields.total")}</label>
        <input className="input" type="text" value={formatDH(total)} readOnly />
      </div>

      {/* Numpad overlay */}
      {numpad &&
        createPortal(
          <POSNumericPad
            title={numpad.title}
            initialValue={numpad.value}
            allowDecimal={numpad.allowDecimal}
            min={numpad.min}
            max={numpad.field === "quantity" ? 999999 : 99999999}
            onValidate={handleNumpadValidate}
            onCancel={() => setNumpad(null)}
          />,
          document.body
        )}
    </Modal>
  );
}