import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import { db, doc, updateDoc } from "../firebase/config.js";
import { SELLER_ROLE_ID } from "../utils/roles.js";

export default function EditUserRoleModal({ user, roles, onClose, onSuccess }) {
  const { t } = useTranslation();
  const [roleId, setRoleId] = useState(user.roleId || SELLER_ROLE_ID);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    if (!roleId) {
      setError(t("users.errors.required"));
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.id), { roleId });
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
      title={t("users.modal.editUserRoleTitle")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label">{t("users.columns.username")}</label>
        <div className="input" style={{ display: "flex", alignItems: "center" }}>
          {user.username}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="edit-role">
          {t("users.columns.role")}
          <span className="required">*</span>
        </label>
        <select
          id="edit-role"
          className="select"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          disabled={saving}
        >
          <option value={SELLER_ROLE_ID}>{t("users.sellerRole")}</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}