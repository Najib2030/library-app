import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import {
  db,
  doc,
  setDoc,
  serverTimestamp,
} from "../firebase/config.js";

export default function ReasonFormModal({
  reason,       // null → add, string → edit (the old value)
  allReasons,   // existing reasons array (strings)
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!reason;

  const [name, setName] = useState(reason || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    const trimmed = name.trim();

    if (!trimmed) {
      setError(t("common.required"));
      return;
    }

    const duplicate = allReasons.find(
      (r) =>
        r.toLowerCase() === trimmed.toLowerCase() &&
        r !== reason
    );
    if (duplicate) {
      setError(t("settings.reasons.errors.duplicate"));
      return;
    }

    setSaving(true);
    try {
      const newReasons = isEdit
        ? allReasons.map((r) => (r === reason ? trimmed : r))
        : [...allReasons, trimmed];

      await setDoc(
        doc(db, "settings", "main"),
        { reasons: newReasons, updatedAt: serverTimestamp() },
        { merge: true }
      );
      onSuccess();
    } catch (err) {
      console.error(err);
      setError(t("settings.reasons.errors.generic"));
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
          ? t("settings.reasons.editTitle")
          : t("settings.reasons.addTitle")
      }
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label" htmlFor="reason-name">
          {t("settings.reasons.name")}
          <span className="required">*</span>
        </label>
        <input
          id="reason-name"
          className="input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          disabled={saving}
          placeholder={t("settings.reasons.namePlaceholder")}
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}