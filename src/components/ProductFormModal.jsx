import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdAdd, MdDelete } from "react-icons/md";
import Modal from "./Modal.jsx";
import ImageUploader from "./ImageUploader.jsx";
import Barcode from "./Barcode.jsx";
import TagInput from "./TagInput.jsx";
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
  product,
  allProducts,
  categories,
  canSeePrixAchat,
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!product;

  // Locked to the existing product's type on edit; defaults to "finished" on create.
  const [productType, setProductType] = useState(product?.type || "finished");

  const [form, setForm] = useState({
    code: product?.code || "",
    reference: product?.reference || "",
    name: product?.name || "",
    prixAchat: product?.prixAchat != null ? String(product.prixAchat) : "",
    prixVente: product?.prixVente != null ? String(product.prixVente) : "",
    additionalTarifs: product?.additionalTarifs || [],
    quantite: product?.quantite != null ? String(product.quantite) : "",
    quantiteAlerte:
      product?.quantiteAlerte != null ? String(product.quantiteAlerte) : "",
    categorie: product?.categorie || "",
    description: product?.description || [],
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

  const handleAddTarif = () => {
    setForm((f) => ({ ...f, additionalTarifs: [...f.additionalTarifs, ""] }));
  };

  const handleUpdateTarif = (index, value) => {
    setForm((f) => {
      const arr = [...f.additionalTarifs];
      arr[index] = value;
      return { ...f, additionalTarifs: arr };
    });
  };

  const handleRemoveTarif = (index) => {
    setForm((f) => {
      const arr = [...f.additionalTarifs];
      arr.splice(index, 1);
      return { ...f, additionalTarifs: arr };
    });
  };

  const validate = () => {
    if (!form.code.trim()) return t("storage.errors.required");
    if (!form.name.trim()) return t("storage.errors.required");

    const codeLower = form.code.trim().toLowerCase();
    const refLower = form.reference ? form.reference.trim().toLowerCase() : "";
    const duplicate = allProducts.find(
      (p) =>
        p.id !== product?.id &&
        (p.code || "").toLowerCase() === codeLower &&
        (p.reference || "").toLowerCase() === refLower
    );
    if (duplicate) return t("storage.errors.duplicateCodeRef");

    const prixAchatNum = form.prixAchat === "" ? null : Number(form.prixAchat);
    if (prixAchatNum !== null && Number.isNaN(prixAchatNum)) return t("storage.errors.invalidNumber");
    if (prixAchatNum !== null && prixAchatNum < 0) return t("storage.errors.invalidNumber");

    if (productType === "finished") {
      if (form.prixVente === "" || Number.isNaN(Number(form.prixVente)))
        return t("storage.errors.invalidNumber");
      if (Number(form.prixVente) < 0) return t("storage.errors.invalidNumber");

      if (form.additionalTarifs.length > 0 && prixAchatNum === null) {
        return t("storage.errors.prixAchatRequiredForTarifs");
      }

      if (prixAchatNum !== null) {
        if (Number(form.prixVente) < prixAchatNum) {
          return t("storage.errors.tarifLessThanAchat");
        }
      }

      let prevTarif = Number(form.prixVente);
      for (let i = 0; i < form.additionalTarifs.length; i++) {
        const val = form.additionalTarifs[i];
        if (val === "" || Number.isNaN(Number(val)) || Number(val) < 0) {
          return t("storage.errors.invalidNumber");
        }
        const num = Number(val);
        if (prixAchatNum !== null && num < prixAchatNum) {
          return t("storage.errors.tarifLessThanAchat");
        }
        if (num >= prevTarif) {
          return t("storage.errors.tarifNotDescending");
        }
        prevTarif = num;
      }
    }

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

    if (categoryMode === "select" && !form.categorie)
      return t("storage.errors.required");
    if (categoryMode === "other" && !newCategoryName.trim())
      return t("storage.errors.newCategoryRequired");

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
      const refTrimmed = form.reference ? form.reference.trim() : "";
      const categorieName =
        categoryMode === "other"
          ? newCategoryName.trim()
          : form.categorie.trim();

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
        type: productType, // Locked on edit; chosen at creation
        code: codeTrimmed,
        reference: refTrimmed,
        barcode: codeTrimmed + (refTrimmed ? `-${refTrimmed}` : ""),
        name: form.name.trim(),
        prixAchat: form.prixAchat === "" ? null : Number(form.prixAchat),
        prixVente: productType === "finished" ? Number(form.prixVente) : 0,
        additionalTarifs: productType === "finished" ? form.additionalTarifs.map(Number) : [],
        quantite: Math.trunc(Number(form.quantite)),
        quantiteAlerte: Math.trunc(Number(form.quantiteAlerte)),
        categorie: categorieName,
        description: form.description,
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
      title={isEdit ? t("storage.editTitle") : t("storage.addTitle")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
      size="lg"
    >
      <div className="form-grid">
        
        {/* Type selector — shown ONLY on creation (locked on edit) */}
        {!isEdit && (
          <div className="form-group form-grid-full">
            <label className="form-label">{t("storage.fields.type")}</label>
            <div className="debt-radio">
              <label className="radio">
                <input
                  type="radio"
                  name="ptype"
                  value="finished"
                  checked={productType === "finished"}
                  onChange={() => setProductType("finished")}
                  disabled={saving}
                />
                <span>{t("storage.types.finished")}</span>
              </label>
              <label className="radio">
                <input
                  type="radio"
                  name="ptype"
                  value="raw"
                  checked={productType === "raw"}
                  onChange={() => setProductType("raw")}
                  disabled={saving}
                />
                <span>{t("storage.types.raw")}</span>
              </label>
            </div>
          </div>
        )}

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
          <label className="form-label" htmlFor="p-reference">
            {t("storage.fields.reference")}
          </label>
          <input
            id="p-reference"
            className="input"
            type="text"
            value={form.reference}
            onChange={(e) => setField("reference", e.target.value)}
            disabled={saving}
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

        {/* Hide Sale Price and Tariffs for Raw Materials */}
        {productType === "finished" && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="p-prix-vente">
                {t("storage.fields.prixVente")} (Tarif 1)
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

            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 'var(--space-1)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleAddTarif}
                disabled={saving || !form.prixAchat}
                style={{ width: '100%' }}
              >
                <MdAdd size={18} />
                {t("storage.fields.addTarif")}
              </button>
            </div>

            {form.additionalTarifs.map((tarif, index) => (
              <div key={index} className="form-group">
                <label className="form-label">Tarif {index + 2}</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={tarif}
                    onChange={(e) => handleUpdateTarif(index, e.target.value)}
                    disabled={saving}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost text-danger"
                    onClick={() => handleRemoveTarif(index)}
                    disabled={saving}
                    style={{ padding: '0 12px', height: 'var(--input-height)' }}
                  >
                    <MdDelete size={20} />
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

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
          <label className="form-label">{t("storage.fields.description")}</label>
          <TagInput
            value={form.description}
            onChange={(tags) => setField("description", tags)}
            placeholder={t("storage.fields.descriptionPlaceholder")}
          />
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
              <Barcode value={form.code + (form.reference ? `-${form.reference}` : "")} />
            </div>
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}