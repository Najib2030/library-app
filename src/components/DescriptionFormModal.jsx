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

export default function DescriptionFormModal({
  description,       // null → add, non-null → edit
  allDescriptions,   // for duplicate check
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!description;

  const [name, setName] = useState(description?.name || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    const trimmed = name.trim();

    if (!trimmed) {
      setError(t("common.required"));
      return;
    }

    const duplicate = allDescriptions.find(
      (d) =>
        d.id !== description?.id &&
        (d.name || "").toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError(t("settings.descriptions.errors.duplicate"));
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateDoc(doc(db, "descriptionTags", description.id), {
          name: trimmed,
        });
      } else {
        await addDoc(collection(db, "descriptionTags"), {
          name: trimmed,
          createdAt: serverTimestamp(),
        });
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      setError(t("settings.descriptions.errors.generic"));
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
          ? t("settings.descriptions.editTitle")
          : t("settings.descriptions.addTitle")
      }
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label" htmlFor="desc-name">
          {t("settings.descriptions.name")}
          <span className="required">*</span>
        </label>
        <input
          id="desc-name"
          className="input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          disabled={saving}
          placeholder={t("settings.descriptions.namePlaceholder")}
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}