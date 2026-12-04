import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import {
  db,
  doc,
  setDoc,
  serverTimestamp,
  signOut,
  getSecondaryAuth,
  createUserWithEmailAndPassword,
} from "../firebase/config.js";
import { SELLER_ROLE_ID } from "../utils/roles.js";

const EMAIL_DOMAIN = "@library.local";

export default function CreateUserModal({ roles, onClose, onSuccess }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(roles[0]?.id ?? SELLER_ROLE_ID);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError("");

    const clean = username.trim().toLowerCase();
    if (!clean || !password || !roleId) {
      setError(t("users.errors.required"));
      return;
    }
    if (clean.includes("@") || clean.includes(" ")) {
      setError(t("users.errors.invalidUsername"));
      return;
    }
    if (password.length < 6) {
      setError(t("users.errors.weakPassword"));
      return;
    }

    setSaving(true);
    const email = `${clean}${EMAIL_DOMAIN}`;
    const secondaryAuth = getSecondaryAuth();
    let uid = null;

    try {
      // 1. Create the Firebase Auth user on the secondary app instance
      //    so the admin's own session is not replaced.
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        password
      );
      uid = cred.user.uid;

      // 2. Write the Firestore profile doc (as the admin — rules enforce that).
      await setDoc(doc(db, "users", uid), {
        username: clean,
        email,
        roleId,
        isMainAdmin: false,
        createdAt: serverTimestamp(),
      });

      onSuccess();
    } catch (err) {
      console.error("CreateUser failed:", err?.code || err);

      if (err?.code === "auth/email-already-in-use") {
        setError(t("users.errors.usernameTaken"));
      } else if (err?.code === "auth/weak-password") {
        setError(t("users.errors.weakPassword"));
      } else if (err?.code === "auth/invalid-email") {
        setError(t("users.errors.invalidUsername"));
      } else if (uid) {
        // Auth user was created but Firestore write failed.
        setError(t("users.errors.authCreatedNoDoc"));
      } else {
        setError(t("users.errors.generic"));
      }
    } finally {
      // Always clear the secondary session so the next creation starts clean.
      try {
        await signOut(secondaryAuth);
      } catch {
        /* nothing signed in — ignore */
      }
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
      title={t("users.modal.createUserTitle")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="form-group">
        <label className="form-label" htmlFor="new-username">
          {t("users.columns.username")}
          <span className="required">*</span>
        </label>
        <input
          id="new-username"
          className="input"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={t("users.placeholder.username")}
          autoFocus
          disabled={saving}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="new-password">
          {t("users.password")}
          <span className="required">*</span>
        </label>
        <input
          id="new-password"
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={saving}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="new-role">
          {t("users.columns.role")}
          <span className="required">*</span>
        </label>
        <select
          id="new-role"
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