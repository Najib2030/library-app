import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import RoleMatrix from "./RoleMatrix.jsx";
import {
  db,
  collection,
  addDoc,
  serverTimestamp,
} from "../firebase/config.js";
import { buildEmptyRolePages } from "../utils/roles.js";

export default function CreateRoleModal({ onClose, onSuccess }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [pages, setPages] = useState(buildEmptyRolePages());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    if (!name.trim()) {
      setError(t("users.errors.required"));
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "roles"), {
        name: name.trim(),
        pages,
        createdAt: serverTimestamp(),
      });
      onSuccess();
    } catch (err) {
      console.error(err);
      setError(t("users.errors.generic"));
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
      title={t("users.modal.createRoleTitle")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
      size="lg"
    >
      <div className="form-group">
        <label className="form-label" htmlFor="role-name">
          {t("users.roleName")}
          <span className="required">*</span>
        </label>
        <input
          id="role-name"
          className="input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("users.placeholder.roleName")}
          autoFocus
          disabled={saving}
        />
      </div>

      <div className="form-group">
        <label className="form-label">{t("users.pages")}</label>
        <RoleMatrix value={pages} onChange={setPages} />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}