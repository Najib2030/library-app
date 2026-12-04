import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import {
  db,
  doc,
  collection,
  addDoc,
  updateDoc,
  serverTimestamp,
} from "../firebase/config.js";

export default function CategoryFormModal({
  category,      // null → add, non-null → rename
  allCategories, // for duplicate-name check
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!category;

  const [name, setName] = useState(category?.name || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    const trimmed = name.trim();

    if (!trimmed) {
      setError(t("common.required"));
      return;
    }

    // Duplicate check — same name, case-insensitive, excluding self.
    const duplicate = allCategories.find(
      (c) =>
        c.id !== category?.id &&
        (c.name || "").toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError(t("settings.categories.errors.duplicate"));
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateDoc(doc(db, "categories", category.id), { name: trimmed });
      } else {
        await addDoc(collection(db, "categories"), {
          name: trimmed,
          createdAt: serverTimestamp(),
        });
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      setError(t("settings.categories.errors.generic"));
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
        isEdit
          ? t("settings.categories.renameTitle")
          : t("settings.categories.addTitle")
      }
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label" htmlFor="cat-name">
          {t("settings.categories.name")}
          <span className="required">*</span>
        </label>
        <input
          id="cat-name"
          className="input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          disabled={saving}
          placeholder={t("settings.categories.namePlaceholder")}
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}