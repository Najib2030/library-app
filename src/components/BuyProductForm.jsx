import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdAdd } from "react-icons/md";
import ImageUploader from "./ImageUploader.jsx";
import { formatDH } from "../utils/money.js";

function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const EMPTY = {
  productId: "",
  isOther: false,
  code: "",
  reference: "",
  name: "",
  prixAchat: "",
  prixVente: "",
  quantite: "",
  quantiteAlerte: "",
  categorie: "",
  categoryMode: "select", // "select" | "other"
  newCategoryName: "",
  image: "",
  tax: "",
};

export default function BuyProductForm({
  products,
  categories,
  editingItem,
  preselectedProductId,
  onAdd,
  onCancelEdit,
  onPreselectConsumed,
}) {
  const { t } = useTranslation();

  const initial = useMemo(() => {
    if (!editingItem) return EMPTY;
    return {
      productId: editingItem.productId || (editingItem.isNew ? "__other__" : ""),
      isOther: !editingItem.productId,
      code: editingItem.code || "",
      name: editingItem.name || "",
      prixAchat:
        editingItem.prixAchat != null ? String(editingItem.prixAchat) : "",
      prixVente:
        editingItem.prixVente != null ? String(editingItem.prixVente) : "",
      quantite:
        editingItem.quantite != null ? String(editingItem.quantite) : "",
      quantiteAlerte:
        editingItem.quantiteAlerte != null
          ? String(editingItem.quantiteAlerte)
          : "",
      categorie: editingItem.categorie || "",
      categoryMode: editingItem.categorie ? "select" : "select",
      newCategoryName: "",
      image: editingItem.image || "",
      tax: editingItem.tax != null ? String(editingItem.tax) : "",
    };
  }, [editingItem]);

  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");

  // Effect: auto-select a product when a barcode scan lands here
  useEffect(() => {
    if (!preselectedProductId) return;
    const product = products.find((p) => p.id === preselectedProductId);
    if (product) {
      setForm({
        ...EMPTY,
        productId: product.id,
        isOther: false,
        code: product.code || "",
        name: product.name || "",
        prixAchat:
          product.prixAchat != null ? String(product.prixAchat) : "",
        prixVente:
          product.prixVente != null ? String(product.prixVente) : "",
        categorie: product.categorie || "",
        quantiteAlerte:
          product.quantiteAlerte != null
            ? String(product.quantiteAlerte)
            : "",
        image: product.image || "",
      });
    }
    onPreselectConsumed?.();
  }, [preselectedProductId, products, onPreselectConsumed]);

  const setField = (field, value) =>
    setForm((f) => ({ ...f, [field]: value }));

  const isExisting = form.productId && form.productId !== "__other__";

  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (form.categorie && !names.includes(form.categorie)) {
      return [...names, form.categorie];
    }
    return names;
  }, [categories, form.categorie]);

  // Auto-computed preview values
  const prixAchatNum = Number(form.prixAchat) || 0;
  const quantiteNum = Number(form.quantite) || 0;
  const taxNum = Number(form.tax) || 0;
  const previewAmount = prixAchatNum * quantiteNum;
  const previewAmountAfterTax = previewAmount * (1 + taxNum / 100);

  const handleProductSelect = (e) => {
    const v = e.target.value;
    setError("");
    if (!v) {
      setForm(EMPTY);
      return;
    }
    if (v === "__other__") {
      setForm({
        ...EMPTY,
        productId: "__other__",
        isOther: true,
      });
      return;
    }
    const product = products.find((p) => p.id === v);
    if (!product) return;
    setForm({
      ...EMPTY,
      productId: product.id,
      isOther: false,
      code: product.code || "",
      name: product.name || "",
      prixAchat:
        product.prixAchat != null ? String(product.prixAchat) : "",
      prixVente:
        product.prixVente != null ? String(product.prixVente) : "",
      categorie: product.categorie || "",
      quantiteAlerte:
        product.quantiteAlerte != null
          ? String(product.quantiteAlerte)
          : "",
      image: product.image || "",
    });
  };

  // Barcode / manual scan input
  const handleScanKeyDown = (e) => {
    if (e.key !== "Enter") return;
    const raw = e.target.value.trim();
    e.target.value = "";
    if (!raw) return;
    const lower = raw.toLowerCase();
    const match = products.find(
      (p) =>
        (p.code || "").toLowerCase() === lower ||
        (p.barcode || "").toLowerCase() === lower
    );
    if (match) {
      handleProductSelect({ target: { value: match.id } });
    } else {
      setError(t("buy.errors.noMatchingProduct"));
    }
  };

  const validate = () => {
    if (!form.productId) return t("buy.errors.selectProduct");
    if (form.prixAchat === "" || Number.isNaN(Number(form.prixAchat)))
      return t("buy.errors.invalidNumber");
    if (Number(form.prixAchat) < 0) return t("buy.errors.invalidNumber");
    if (form.quantite === "" || Number.isNaN(Number(form.quantite)))
      return t("buy.errors.invalidNumber");
    if (!Number.isInteger(Number(form.quantite)) || Number(form.quantite) <= 0)
      return t("buy.errors.invalidQuantity");
    if (form.tax === "" || Number.isNaN(Number(form.tax)))
      return t("buy.errors.invalidNumber");
    if (Number(form.tax) < 0) return t("buy.errors.invalidNumber");

    if (form.isOther) {
      if (!form.code.trim()) return t("buy.errors.required");
      if (!form.name.trim()) return t("buy.errors.required");
      if (form.prixVente === "" || Number.isNaN(Number(form.prixVente)))
        return t("buy.errors.invalidNumber");
      if (Number(form.prixVente) < 0) return t("buy.errors.invalidNumber");
      if (
        form.quantiteAlerte === "" ||
        Number.isNaN(Number(form.quantiteAlerte)) ||
        !Number.isInteger(Number(form.quantiteAlerte)) ||
        Number(form.quantiteAlerte) < 0
      )
        return t("buy.errors.invalidNumber");

      if (form.categoryMode === "select" && !form.categorie)
        return t("buy.errors.required");
      if (form.categoryMode === "other" && !form.newCategoryName.trim())
        return t("buy.errors.required");
    }

    return null;
  };

  const handleAdd = () => {
    setError("");
    const err = validate();
    if (err) {
      setError(err);
      return;
    }

    const categorieName =
      form.categoryMode === "other"
        ? form.newCategoryName.trim()
        : form.categorie.trim();

    const item = {
      _id: newId(),
      productId: form.isOther ? null : form.productId,
      code: form.code.trim(),
      reference: form.isOther ? form.reference.trim() : null,
      name: form.name.trim(),
      prixAchat: Number(form.prixAchat),
      prixVente: form.isOther ? Number(form.prixVente) : null,
      quantite: Math.trunc(Number(form.quantite)),
      quantiteAlerte: form.isOther
        ? Math.trunc(Number(form.quantiteAlerte))
        : null,
      categorie: form.isOther ? categorieName : null,
      image: form.isOther ? form.image || "" : null,
      tax: Number(form.tax) || 0,
      amount: previewAmount,
      amountAfterTax: previewAmountAfterTax,
    };

    onAdd(item);
    setForm(EMPTY);
  };

  const handleClear = () => {
    setForm(EMPTY);
    setError("");
    if (onCancelEdit) onCancelEdit();
  };

  return (
    <div className="card buy-form-card">
      <div className="card-header">
        <h2 className="card-title">{t("buy.productFormTitle")}</h2>
        {editingItem && (
          <span className="badge badge-info">{t("buy.editing")}</span>
        )}
      </div>

      {/* Row 1: barcode scan + product dropdown */}
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="buy-scan">
            {t("buy.fields.scan")}
          </label>
          <input
            id="buy-scan"
            className="input"
            type="text"
            placeholder={t("buy.placeholders.scan")}
            onKeyDown={handleScanKeyDown}
          />
          <span className="form-hint">{t("buy.fields.scanHint")}</span>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="buy-product">
            {t("buy.fields.product")}
            <span className="required">*</span>
          </label>
          <select
            id="buy-product"
            className="select"
            value={form.productId}
            onChange={handleProductSelect}
          >
            <option value="">{t("buy.placeholders.product")}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
            <option value="__other__">{t("buy.fields.other")}</option>
          </select>
        </div>
      </div>

      {/* Row 2+: fields depending on selection */}
      {form.productId && (
        <>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">{t("buy.fields.code")}</label>
              <input
                className="input"
                type="text"
                value={form.code}
                onChange={(e) => setField("code", e.target.value)}
                readOnly={!form.isOther}
                disabled={!form.isOther}
              />
            </div>

            {form.isOther && (
              <div className="form-group">
                <label className="form-label">{t("buy.fields.reference")}</label>
                <input
                  className="input"
                  type="text"
                  value={form.reference}
                  onChange={(e) => setField("reference", e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">{t("buy.fields.name")}</label>
              <input
                className="input"
                type="text"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                readOnly={!form.isOther}
                disabled={!form.isOther}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                {t("buy.fields.prixAchat")}
                <span className="required">*</span>
              </label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={form.prixAchat}
                onChange={(e) => setField("prixAchat", e.target.value)}
              />
            </div>

            {form.isOther && (
              <div className="form-group">
                <label className="form-label">
                  {t("buy.fields.prixVente")}
                  <span className="required">*</span>
                </label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.prixVente}
                  onChange={(e) => setField("prixVente", e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                {t("buy.fields.quantite")}
                <span className="required">*</span>
              </label>
              <input
                className="input"
                type="number"
                min="1"
                step="1"
                value={form.quantite}
                onChange={(e) => setField("quantite", e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                {t("buy.fields.tax")}
                <span className="required">*</span>
              </label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={form.tax}
                onChange={(e) => setField("tax", e.target.value)}
              />
            </div>

            {form.isOther && (
              <div className="form-group">
                <label className="form-label">
                  {t("buy.fields.quantiteAlerte")}
                  <span className="required">*</span>
                </label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="1"
                  value={form.quantiteAlerte}
                  onChange={(e) =>
                    setField("quantiteAlerte", e.target.value)
                  }
                />
              </div>
            )}

            {form.isOther && (
              <div className="form-group form-grid-full">
                <label className="form-label">
                  {t("buy.fields.categorie")}
                  <span className="required">*</span>
                </label>
                <select
                  className="select"
                  value={
                    form.categoryMode === "other"
                      ? "__other__"
                      : form.categorie
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "__other__") {
                      setField("categoryMode", "other");
                    } else {
                      setForm((f) => ({
                        ...f,
                        categoryMode: "select",
                        categorie: v,
                      }));
                    }
                  }}
                >
                  <option value="">{t("buy.placeholders.category")}</option>
                  {categoryOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value="__other__">
                    {t("buy.fields.otherCategory")}
                  </option>
                </select>
                {form.categoryMode === "other" && (
                  <input
                    className="input"
                    type="text"
                    value={form.newCategoryName}
                    onChange={(e) =>
                      setField("newCategoryName", e.target.value)
                    }
                    placeholder={t("buy.placeholders.newCategory")}
                    style={{ marginTop: "var(--space-2)" }}
                  />
                )}
              </div>
            )}

            {form.isOther && (
              <div className="form-group form-grid-full">
                <label className="form-label">{t("buy.fields.image")}</label>
                <ImageUploader
                  value={form.image}
                  onChange={(url) => setField("image", url)}
                />
              </div>
            )}
          </div>

          {/* Live preview */}
          {(previewAmount > 0 || previewAmountAfterTax > 0) && (
            <div className="buy-preview">
              <div>
                <span className="text-muted text-sm">
                  {t("buy.columns.amount")}:
                </span>{" "}
                <span className="text-bold">{formatDH(previewAmount)}</span>
              </div>
              <div>
                <span className="text-muted text-sm">
                  {t("buy.columns.amountAfterTax")}:
                </span>{" "}
                <span className="text-bold">
                  {formatDH(previewAmountAfterTax)}
                </span>
              </div>
            </div>
          )}

          <div className="buy-form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClear}
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAdd}
            >
              <MdAdd size={18} />
              {editingItem ? t("buy.saveChanges") : t("buy.addToBill")}
            </button>
          </div>
        </>
      )}

      {error && <div className="alert alert-danger">{error}</div>}
    </div>
  );
}