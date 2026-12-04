import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import ImageUploader from "./ImageUploader.jsx";
import Barcode from "./Barcode.jsx";
import {
  db,
  collection,
  addDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from "../firebase/config.js";
import { nextId } from "../utils/counters.js";

export default function ProductFormModal({
  product,            // null → create; object → edit
  allProducts,
  categories,
  canSeePrixAchat,
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!product;

  const [form, setForm] = useState({
    code: product?.code || "",
    name: product?.name || "",
    prixAchat: product?.prixAchat != null ? String(product.prixAchat) : "",
    prixVente: product?.prixVente != null ? String(product.prixVente) : "",
    quantite: product?.quantite != null ? String(product.quantite) : "",
    quantiteAlerte:
      product?.quantiteAlerte != null ? String(product.quantiteAlerte) : "",
    categorie: product?.categorie || "",
    image: product?.image || "",
  });

  const [categoryMode, setCategoryMode] = useState(
    product?.categorie ? "select" : "select"
  );
  const [newCategoryName, setNewCategoryName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setField = (field, value) =>
    setForm((f) => ({ ...f, [field]: value }));

  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (form.categorie && !names.includes(form.categorie)) {
      return [...names, form.categorie];
    }
    return names;
  }, [categories, form.categorie]);

  const validate = () => {
    if (!form.code.trim()) return t("storage.errors.required");
    if (!form.name.trim()) return t("storage.errors.required");

    if (form.prixVente === "" || Number.isNaN(Number(form.prixVente)))
      return t("storage.errors.invalidNumber");
    if (Number(form.prixVente) < 0) return t("storage.errors.invalidNumber");

    if (form.quantite === "" || Number.isNaN(Number(form.quantite)))
      return t("storage.errors.invalidNumber");
    if (!Number.isInteger(Number(form.quantite)) || Number(form.quantite) < 0)
      return t("storage.errors.invalidNumber");

    if (form.quantiteAlerte === "" || Number.isNaN(Number(form.quantiteAlerte)))
      return t("storage.errors.invalidNumber");
    if (
      !Number.isInteger(Number(form.quantiteAlerte)) ||
      Number(form.quantiteAlerte) < 0
    )
      return t("storage.errors.invalidNumber");

    if (form.prixAchat !== "" && Number.isNaN(Number(form.prixAchat)))
      return t("storage.errors.invalidNumber");
    if (form.prixAchat !== "" && Number(form.prixAchat) < 0)
      return t("storage.errors.invalidNumber");

    if (categoryMode === "select" && !form.categorie)
      return t("storage.errors.required");
    if (categoryMode === "other" && !newCategoryName.trim())
      return t("storage.errors.newCategoryRequired");

    const codeLower = form.code.trim().toLowerCase();
    const duplicate = allProducts.find(
      (p) =>
        p.id !== product?.id &&
        (p.code || "").toLowerCase() === codeLower
    );
    if (duplicate) return t("storage.errors.duplicateCode");

    return null;
  };

  const handleSave = async () => {
    setError("");
    const err = validate();
    if (err) {
      setError(err);
      return;
    }

    setSaving(true);
    try {
      const codeTrimmed = form.code.trim();
      const categorieName =
        categoryMode === "other"
          ? newCategoryName.trim()
          : form.categorie.trim();

      // Create category doc if the user entered a brand-new one
      if (categoryMode === "other") {
        const exists = categories.some(
          (c) => (c.name || "").toLowerCase() === categorieName.toLowerCase()
        );
        if (!exists && categorieName) {
          await addDoc(collection(db, "categories"), {
            name: categorieName,
            createdAt: serverTimestamp(),
          });
        }
      }

      const data = {
        code: codeTrimmed,
        barcode: codeTrimmed,
        name: form.name.trim(),
        prixAchat: form.prixAchat === "" ? null : Number(form.prixAchat),
        prixVente: Number(form.prixVente),
        quantite: Math.trunc(Number(form.quantite)),
        quantiteAlerte: Math.trunc(Number(form.quantiteAlerte)),
        categorie: categorieName,
        image: form.image || "",
        updatedAt: serverTimestamp(),
      };

      if (isEdit) {
        await updateDoc(doc(db, "products", product.id), data);
      } else {
        const seq = await nextId("products");
        await addDoc(collection(db, "products"), {
          ...data,
          seq,
          createdAt: serverTimestamp(),
        });
      }

      onSuccess();
    } catch (err2) {
      console.error(err2);
      setError(t("storage.errors.generic"));
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onClose}
        disabled={saving}
      >
        {t("common.cancel")}
      </button>
      <button
        type="button"
        className="btn btn-primary"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? <span className="spinner" /> : t("common.save")}
      </button>
    </>
  );

  return (
    <Modal
      open
      title={
        isEdit ? t("storage.editTitle") : t("storage.addTitle")
      }
      onClose={saving ? () => {} : onClose}
      footer={footer}
      size="lg"
    >
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="p-code">
            {t("storage.fields.code")}
            <span className="required">*</span>
          </label>
          <input
            id="p-code"
            className="input"
            type="text"
            value={form.code}
            onChange={(e) => setField("code", e.target.value)}
            disabled={saving}
            autoFocus
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="p-name">
            {t("storage.fields.name")}
            <span className="required">*</span>
          </label>
          <input
            id="p-name"
            className="input"
            type="text"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            disabled={saving}
          />
        </div>

        {canSeePrixAchat && (
          <div className="form-group">
            <label className="form-label" htmlFor="p-prix-achat">
              {t("storage.fields.prixAchat")}
            </label>
            <input
              id="p-prix-achat"
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={form.prixAchat}
              onChange={(e) => setField("prixAchat", e.target.value)}
              disabled={saving}
            />
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="p-prix-vente">
            {t("storage.fields.prixVente")}
            <span className="required">*</span>
          </label>
          <input
            id="p-prix-vente"
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={form.prixVente}
            onChange={(e) => setField("prixVente", e.target.value)}
            disabled={saving}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="p-qty">
            {t("storage.fields.quantite")}
            <span className="required">*</span>
          </label>
          <input
            id="p-qty"
            className="input"
            type="number"
            min="0"
            step="1"
            value={form.quantite}
            onChange={(e) => setField("quantite", e.target.value)}
            disabled={saving}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="p-qty-alert">
            {t("storage.fields.quantiteAlerte")}
            <span className="required">*</span>
          </label>
          <input
            id="p-qty-alert"
            className="input"
            type="number"
            min="0"
            step="1"
            value={form.quantiteAlerte}
            onChange={(e) => setField("quantiteAlerte", e.target.value)}
            disabled={saving}
          />
        </div>

        <div className="form-group form-grid-full">
          <label className="form-label" htmlFor="p-category">
            {t("storage.fields.categorie")}
            <span className="required">*</span>
          </label>
          <select
            id="p-category"
            className="select"
            value={categoryMode === "other" ? "__other__" : form.categorie}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__other__") {
                setCategoryMode("other");
              } else {
                setCategoryMode("select");
                setField("categorie", v);
              }
            }}
            disabled={saving}
          >
            <option value="">{t("storage.fields.selectCategory")}</option>
            {categoryOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option value="__other__">{t("storage.fields.other")}</option>
          </select>

          {categoryMode === "other" && (
            <input
              className="input"
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder={t("storage.fields.newCategoryPlaceholder")}
              disabled={saving}
              style={{ marginTop: "var(--space-2)" }}
            />
          )}
        </div>

        <div className="form-group form-grid-full">
          <label className="form-label">{t("storage.fields.image")}</label>
          <ImageUploader
            value={form.image}
            onChange={(url) => setField("image", url)}
            disabled={saving}
          />
        </div>

        {form.code.trim() && (
          <div className="form-group form-grid-full">
            <label className="form-label">{t("storage.fields.barcode")}</label>
            <div className="barcode-wrap">
              <Barcode value={form.code} />
            </div>
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}