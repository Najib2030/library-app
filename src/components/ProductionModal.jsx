import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdAdd, MdDelete } from "react-icons/md";
import Modal from "./Modal.jsx";
import ImageUploader from "./ImageUploader.jsx";
import { formatDH } from "../utils/money.js";
import { produceProduct, updateProducedProduct } from "../utils/caisse.js";
import { useToast } from "../contexts/ToastContext.jsx";
import {
  db,
  collection,
  addDoc,
  serverTimestamp,
} from "../firebase/config.js";

export default function ProductionModal({
  product,          // null = create mode, object = edit mode
  rawMaterials,
  categories,
  allProducts,
  createdBy,
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const isEdit = !!product;

  const [form, setForm] = useState({
    code: product?.code || "",
    reference: product?.reference || "",
    name: product?.name || "",
    prixVente: product?.prixVente != null ? String(product.prixVente) : "",
    additionalTarifs: product?.additionalTarifs?.map(String) || [],
    quantite: product?.quantite != null ? String(product.quantite) : "",
    quantiteAlerte:
      product?.quantiteAlerte != null ? String(product.quantiteAlerte) : "",
    categorie: product?.categorie || "",
    image: product?.image || "",
  });

  const [categoryMode, setCategoryMode] = useState("select");
  const [newCategoryName, setNewCategoryName] = useState("");

  const [bom, setBom] = useState(() => {
    if (product?.bom && Array.isArray(product.bom)) {
      return product.bom.map((b) => ({
        materialId: b.materialId,
        qty: String(b.qty ?? ""),
      }));
    }
    return [];
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setField = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  // Category dropdown options (include current value if not in list)
  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (form.categorie && !names.includes(form.categorie)) {
      return [...names, form.categorie];
    }
    return names;
  }, [categories, form.categorie]);

  // Material list includes current raw materials + any material referenced in
  // the product's existing BOM (in case it was later deleted or changed type).
  const materialOptions = useMemo(() => {
    const list = [...rawMaterials];
    if (product?.bom) {
      for (const b of product.bom) {
        if (!list.find((m) => m.id === b.materialId)) {
          const found = allProducts.find((p) => p.id === b.materialId);
          if (found) list.push(found);
        }
      }
    }
    return list;
  }, [rawMaterials, product, allProducts]);

  const calculatedPrixAchat = useMemo(() => {
    const total = bom.reduce((sum, item) => {
      const mat = materialOptions.find((m) => m.id === item.materialId);
      if (!mat || !mat.prixAchat) return sum;
      return sum + Number(mat.prixAchat) * Number(item.qty || 0);
    }, 0);
    return Number(total.toFixed(2));
  }, [bom, materialOptions]);

  const handleAddMaterial = () => {
    setBom([...bom, { materialId: "", qty: "" }]);
  };

  const handleUpdateMaterial = (index, field, value) => {
    const newBom = [...bom];
    newBom[index][field] = value;
    setBom(newBom);
  };

  const handleRemoveMaterial = (index) => {
    setBom(bom.filter((_, i) => i !== index));
  };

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
    if (form.prixVente === "" || Number.isNaN(Number(form.prixVente)) || Number(form.prixVente) < 0)
      return t("storage.errors.invalidNumber");
    if (form.quantite === "" || Number.isNaN(Number(form.quantite)) || !Number.isInteger(Number(form.quantite)) || Number(form.quantite) <= 0)
      return t("storage.errors.invalidNumber");
    if (form.quantiteAlerte === "" || Number.isNaN(Number(form.quantiteAlerte)) || !Number.isInteger(Number(form.quantiteAlerte)) || Number(form.quantiteAlerte) < 0)
      return t("storage.errors.invalidNumber");

    // Category validation
    if (categoryMode === "select" && !form.categorie)
      return t("storage.errors.required");
    if (categoryMode === "other" && !newCategoryName.trim())
      return t("storage.errors.newCategoryRequired");

    // ── BOM validation ──
    if (bom.length === 0) return t("production.errors.emptyBom");
    for (const item of bom) {
      if (!item.materialId) return t("production.errors.selectMaterial");
      if (!item.qty || Number(item.qty) <= 0) return t("production.errors.invalidQty");
    }

    const productQty = Number(form.quantite);

    // ── Stock pre-check ──
    if (isEdit) {
      const oldQty = Number(product.quantite) || 0;
      const oldBomMap = new Map(
        (product.bom || []).map((b) => [b.materialId, Number(b.qty) || 0])
      );
      const newBomMap = new Map(
        bom.map((b) => [b.materialId, Number(b.qty) || 0])
      );
      const allIds = new Set([...oldBomMap.keys(), ...newBomMap.keys()]);
      for (const id of allIds) {
        const oldTotal = (oldBomMap.get(id) || 0) * oldQty;
        const newTotal = (newBomMap.get(id) || 0) * productQty;
        const diff = newTotal - oldTotal;
        if (diff > 0) {
          const mat = materialOptions.find((m) => m.id === id);
          const available = Number(mat?.quantite) || 0;
          if (available < diff) {
            return t("production.errors.insufficientStockItem", {
              name: mat?.name || id,
              needed: diff,
              available,
            });
          }
        }
      }
    } else {
      for (const item of bom) {
        const mat = materialOptions.find((m) => m.id === item.materialId);
        if (!mat) continue;
        const neededTotal = Number(item.qty) * productQty;
        const available = Number(mat.quantite) || 0;
        if (available < neededTotal) {
          return t("production.errors.insufficientStockItem", {
            name: mat.name,
            needed: neededTotal,
            available,
          });
        }
      }
    }

    // ── Tarif validation ──
    const pAchat = calculatedPrixAchat;
    if (Number(form.prixVente) < pAchat) {
      return t("storage.errors.tarifLessThanAchat");
    }
    let prevTarif = Number(form.prixVente);
    for (let i = 0; i < form.additionalTarifs.length; i++) {
      const val = form.additionalTarifs[i];
      if (val === "" || Number.isNaN(Number(val)) || Number(val) < 0) {
        return t("storage.errors.invalidNumber");
      }
      const num = Number(val);
      if (num < pAchat) return t("storage.errors.tarifLessThanAchat");
      if (num >= prevTarif) return t("storage.errors.tarifNotDescending");
      prevTarif = num;
    }

    // ── Uniqueness (Code + Ref) ──
    const codeLower = form.code.trim().toLowerCase();
    const refLower = form.reference ? form.reference.trim().toLowerCase() : "";
    const duplicate = allProducts.find(
      (p) =>
        p.id !== product?.id &&
        (p.code || "").toLowerCase() === codeLower &&
        (p.reference || "").toLowerCase() === refLower
    );
    if (duplicate) return t("storage.errors.duplicateCodeRef");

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
      const productQty = Math.trunc(Number(form.quantite));

      // ── Resolve category + create if "Other…" and new ──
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

      const normalizedBom = bom.map((b) => ({
        materialId: b.materialId,
        qty: Number(b.qty),
      }));

      const finalProductData = {
        type: "finished",
        code: codeTrimmed,
        reference: refTrimmed,
        barcode: codeTrimmed + (refTrimmed ? `-${refTrimmed}` : ""),
        name: form.name.trim(),
        prixAchat: calculatedPrixAchat,
        prixVente: Number(form.prixVente),
        additionalTarifs: form.additionalTarifs.map(Number),
        quantite: productQty,
        quantiteAlerte: Math.trunc(Number(form.quantiteAlerte)),
        categorie: categorieName,
        description: product?.description || [],
        image: form.image || "",
      };

      if (isEdit) {
        await updateProducedProduct({
          productId: product.id,
          oldQuantite: Number(product.quantite) || 0,
          oldBom: product.bom || [],
          finalProductData,
          newBom: normalizedBom,
          createdBy,
        });
        toast.success(t("production.updated"));
      } else {
        const materialsToConsume = bom.map((item) => {
          const mat = materialOptions.find((m) => m.id === item.materialId);
          return {
            id: item.materialId,
            qty: Number(item.qty) * productQty,
            name: mat?.name || "",
          };
        });

        await produceProduct({
          finalProductData: {
            ...finalProductData,
            bom: normalizedBom,
            isProduced: true,
          },
          materialsToConsume,
          createdBy,
        });
        toast.success(t("production.success"));
      }

      onSuccess();
    } catch (err2) {
      console.error(err2);
      if (err2.message === "INSUFFICIENT_STOCK") {
        setError(t("production.errors.insufficientStock"));
      } else if (err2.message === "PRODUCT_MISSING") {
        setError(t("production.errors.materialMissing"));
      } else {
        setError(t("storage.errors.generic"));
      }
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <>
      <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
        {t("common.cancel")}
      </button>
      <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
        {saving ? (
          <span className="spinner" />
        ) : isEdit ? (
          t("common.save")
        ) : (
          t("production.produceButton")
        )}
      </button>
    </>
  );

  return (
    <Modal
      open
      title={isEdit ? t("production.editTitle") : t("production.title")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
      size="lg"
    >
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">{t("storage.fields.code")} <span className="required">*</span></label>
          <input className="input" value={form.code} onChange={(e) => setField("code", e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label className="form-label">{t("storage.fields.reference")}</label>
          <input className="input" value={form.reference} onChange={(e) => setField("reference", e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label className="form-label">{t("storage.fields.name")} <span className="required">*</span></label>
          <input className="input" value={form.name} onChange={(e) => setField("name", e.target.value)} disabled={saving} />
        </div>

        <div className="form-group">
          <label className="form-label">{t("storage.fields.prixVente")} (Tarif 1) <span className="required">*</span></label>
          <input type="number" className="input" value={form.prixVente} onChange={(e) => setField("prixVente", e.target.value)} disabled={saving} />
        </div>

        <div className="form-group" style={{ display: "flex", alignItems: "flex-end", paddingBottom: "var(--space-1)" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleAddTarif}
            disabled={saving || calculatedPrixAchat <= 0}
            style={{ width: "100%" }}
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
                style={{ padding: "0 12px", height: "var(--input-height)" }}
              >
                <MdDelete size={20} />
              </button>
            </div>
          </div>
        ))}

        <div className="form-group">
          <label className="form-label">{t("storage.fields.quantite")} <span className="required">*</span></label>
          <input type="number" min="1" step="1" className="input" value={form.quantite} onChange={(e) => setField("quantite", e.target.value)} disabled={saving} />
        </div>

        <div className="form-group">
          <label className="form-label">{t("storage.fields.quantiteAlerte")} <span className="required">*</span></label>
          <input type="number" min="0" step="1" className="input" value={form.quantiteAlerte} onChange={(e) => setField("quantiteAlerte", e.target.value)} disabled={saving} />
        </div>

        {/* Category select with "Other…" option */}
        <div className="form-group form-grid-full">
          <label className="form-label" htmlFor="prod-category">
            {t("storage.fields.categorie")}
            <span className="required">*</span>
          </label>
          <select
            id="prod-category"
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
          <ImageUploader value={form.image} onChange={(url) => setField("image", url)} disabled={saving} />
        </div>
      </div>

      <div className="divider" />

      <div className="card bg-light" style={{ padding: "var(--space-4)", backgroundColor: "var(--color-bg-hover)" }}>
        <div className="flex justify-between items-center" style={{ marginBottom: "var(--space-3)" }}>
          <h3 className="card-title" style={{ fontSize: "1rem" }}>{t("production.materialsTitle")}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddMaterial} disabled={saving}>
            <MdAdd size={16} /> {t("production.addMaterial")}
          </button>
        </div>

        {bom.length === 0 ? (
          <div className="text-center text-muted text-sm" style={{ padding: "var(--space-4)" }}>
            {t("production.noMaterials")}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {bom.map((item, index) => {
              const mat = materialOptions.find((m) => m.id === item.materialId);
              const unitCost = mat && mat.prixAchat ? Number(mat.prixAchat) * Number(item.qty || 0) : 0;
              const totalNeed = Number(item.qty || 0) * (Number(form.quantite) || 0);
              return (
                <div key={index} className="flex gap-2 items-end">
                  <div className="form-group flex-1">
                    <select
                      className="select"
                      value={item.materialId}
                      onChange={(e) => handleUpdateMaterial(index, "materialId", e.target.value)}
                      disabled={saving}
                    >
                      <option value="">{t("production.selectMaterialPlaceholder")}</option>
                      {materialOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — {formatDH(m.prixAchat || 0)} (Stock: {m.quantite})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ width: "110px" }}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="input"
                      placeholder="Qty/unit"
                      value={item.qty}
                      onChange={(e) => handleUpdateMaterial(index, "qty", e.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="form-group" style={{ width: "130px", textAlign: "end", paddingBottom: "8px" }}>
                    <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>{formatDH(unitCost)}</div>
                    {Number(form.quantite) > 0 && Number(item.qty) > 0 && (
                      <div className="text-muted" style={{ fontSize: "0.7rem" }}>
                        Need: {totalNeed}
                      </div>
                    )}
                  </div>
                  <button type="button" className="btn btn-ghost text-danger" onClick={() => handleRemoveMaterial(index)} disabled={saving}>
                    <MdDelete size={20} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="divider" style={{ margin: "var(--space-2) 0" }} />

        <div className="flex justify-between items-center text-bold" style={{ fontSize: "1.125rem" }}>
          <span>{t("storage.fields.prixAchat")} (Auto / unit)</span>
          <span className="text-primary">{formatDH(calculatedPrixAchat)}</span>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}