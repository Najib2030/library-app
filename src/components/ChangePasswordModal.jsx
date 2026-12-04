import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import { changePassword } from "../utils/auth.js";

export default function ChangePasswordModal({ onClose }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");
    setSuccess("");

    if (!current || !next || !confirm) {
      setError(t("settings.password.errors.required"));
      return;
    }
    if (next.length < 6) {
      setError(t("settings.password.errors.weak"));
      return;
    }
    if (next !== confirm) {
      setError(t("settings.password.errors.mismatch"));
      return;
    }
    if (current === next) {
      setError(t("settings.password.errors.same"));
      return;
    }

    setSaving(true);
    try {
      await changePassword(current, next);
      setSuccess(t("settings.password.success"));
      setCurrent("");
      setNext("");
      setConfirm("");
      setTimeout(onClose, 900);
    } catch (err) {
      console.error(err);
      const code = err?.code || err?.message;
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        setError(t("settings.password.errors.wrongCurrent"));
      } else if (code === "auth/weak-password" || code === "WEAK_PASSWORD") {
        setError(t("settings.password.errors.weak"));
      } else if (code === "auth/too-many-requests") {
        setError(t("settings.password.errors.tooMany"));
      } else if (code === "auth/requires-recent-login") {
        setError(t("settings.password.errors.requiresRecent"));
      } else {
        setError(t("settings.password.errors.generic"));
      }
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
      title={t("settings.password.title")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label" htmlFor="pw-current">
          {t("settings.password.current")}
          <span className="required">*</span>
        </label>
        <input
          id="pw-current"
          className="input"
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoFocus
          disabled={saving}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="pw-new">
          {t("settings.password.new")}
          <span className="required">*</span>
        </label>
        <input
          id="pw-new"
          className="input"
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          disabled={saving}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="pw-confirm">
          {t("settings.password.confirm")}
          <span className="required">*</span>
        </label>
        <input
          id="pw-confirm"
          className="input"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          disabled={saving}
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
    </Modal>
  );
}