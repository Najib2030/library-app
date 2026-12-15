import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import {
  db,
  collection,
  addDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from "../firebase/config.js";
import { formatDH } from "../utils/money.js";

export default function ClientFormModal({
  client,
  canSeeIceCreate,
  canSeeIceEdit,
  onClose,
  onSuccess,
}) {
  const { t } = useTranslation();
  const isEdit = !!client;
  const showIce = isEdit ? canSeeIceEdit : canSeeIceCreate;

  const initialDirection =
    client?.ilMeDois > 0
      ? "ilMeDois"
      : client?.jeLuiDois > 0
      ? "jeLuiDois"
      : "none";
  const initialAmount =
    initialDirection === "none"
      ? ""
      : String(
          initialDirection === "ilMeDois"
            ? client?.ilMeDois
            : client?.jeLuiDois
        );

  const [form, setForm] = useState({
    name: client?.name || "",
    phone: client?.phone || "",
    ice: client?.ice || "",
    address: client?.address || "",
    tariff: client?.tariff != null ? String(client.tariff) : "1",
  });
  const [direction, setDirection] = useState(initialDirection);
  const [amount, setAmount] = useState(initialAmount);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setField = (field, value) =>
    setForm((f) => ({ ...f, [field]: value }));

  const validate = () => {
    if (!form.name.trim()) return t("clients.errors.required");
    if (!form.phone.trim()) return t("clients.errors.required");
    if (!form.address.trim()) return t("clients.errors.required");

    if (direction !== "none") {
      const n = Number(amount);
      if (amount === "" || Number.isNaN(n) || n < 0) {
        return t("clients.errors.invalidAmount");
      }
    }

    const tNum = Number(form.tariff);
    if (form.tariff === "" || Number.isNaN(tNum) || !Number.isInteger(tNum) || tNum < 1) {
      return t("clients.errors.invalidTariff");
    }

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
      const debtValue =
        direction === "none" ? 0 : Number(amount) || 0;

      const data = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        ice: showIce ? form.ice.trim() : client?.ice || "",
        address: form.address.trim(),
        tariff: Number(form.tariff) || 1,
        jeLuiDois: direction === "jeLuiDois" ? debtValue : 0,
        ilMeDois: direction === "ilMeDois" ? debtValue : 0,
        updatedAt: serverTimestamp(),
      };

      let result;
      if (isEdit) {
        await updateDoc(doc(db, "clients", client.id), data);
        result = { id: client.id, ...data };
      } else {
        const ref = await addDoc(collection(db, "clients"), {
          ...data,
          createdAt: serverTimestamp(),
        });
        result = { id: ref.id, ...data };
      }

      onSuccess(result);
    } catch (err2) {
      console.error(err2);
      setError(t("clients.errors.generic"));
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
      title={isEdit ? t("clients.editTitle") : t("clients.addTitle")}
      onClose={saving ? () => {} : onClose}
      footer={footer}
      size="lg"
    >
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="c-name">
            {t("clients.fields.name")}
            <span className="required">*</span>
          </label>
          <input
            id="c-name"
            className="input"
            type="text"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            disabled={saving}
            autoFocus
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="c-phone">
            {t("clients.fields.phone")}
            <span className="required">*</span>
          </label>
          <input
            id="c-phone"
            className="input"
            type="tel"
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            disabled={saving}
          />
        </div>

        {showIce && (
          <div className="form-group">
            <label className="form-label" htmlFor="c-ice">
              {t("clients.fields.ice")}
            </label>
            <input
              id="c-ice"
              className="input"
              type="text"
              value={form.ice}
              onChange={(e) => setField("ice", e.target.value)}
              disabled={saving}
            />
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="c-tariff">
            {t("clients.fields.tariff")}
            <span className="required">*</span>
          </label>
          <input
            id="c-tariff"
            className="input"
            type="number"
            min="1"
            step="1"
            value={form.tariff}
            onChange={(e) => setField("tariff", e.target.value)}
            disabled={saving}
          />
          <span className="form-hint">{t("clients.fields.tariffHint")}</span>
        </div>

        <div className="form-group form-grid-full">
          <label className="form-label" htmlFor="c-address">
            {t("clients.fields.address")}
            <span className="required">*</span>
          </label>
          <input
            id="c-address"
            className="input"
            type="text"
            value={form.address}
            onChange={(e) => setField("address", e.target.value)}
            disabled={saving}
          />
        </div>
      </div>

      <div className="form-group">
        <span className="form-label">{t("clients.fields.debtType")}</span>
        <div className="debt-radio">
          <label className="radio">
            <input
              type="radio"
              name="debt"
              value="none"
              checked={direction === "none"}
              onChange={() => {
                setDirection("none");
                setAmount("");
              }}
              disabled={saving}
            />
            <span>{t("clients.fields.noDebt")}</span>
          </label>
          <label className="radio">
            <input
              type="radio"
              name="debt"
              value="jeLuiDois"
              checked={direction === "jeLuiDois"}
              onChange={() => setDirection("jeLuiDois")}
              disabled={saving}
            />
            <span className="text-success">
              {t("clients.fields.jeLuiDois")}
            </span>
          </label>
          <label className="radio">
            <input
              type="radio"
              name="debt"
              value="ilMeDois"
              checked={direction === "ilMeDois"}
              onChange={() => setDirection("ilMeDois")}
              disabled={saving}
            />
            <span className="text-danger">
              {t("clients.fields.ilMeDois")}
            </span>
          </label>
        </div>
      </div>

      {direction !== "none" && (
        <div className="form-group">
          <label className="form-label" htmlFor="c-amount">
            {t("clients.fields.amount")}
            <span className="required">*</span>
          </label>
          <input
            id="c-amount"
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={saving}
          />
          <span className="form-hint">
            {formatDH(Number(amount) || 0)}
          </span>
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}