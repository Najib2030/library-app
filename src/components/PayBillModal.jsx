import { useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "./Modal.jsx";
import { payBillRest } from "../utils/caisse.js";
import { formatDH } from "../utils/money.js";

export default function PayBillModal({ bill, createdBy, onClose, onSuccess }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const rest = Number(bill.rest) || 0;
  const amountNum = Number(amount) || 0;

  const validate = () => {
    if (amount === "") return t("reports.pay.errors.required");
    if (Number.isNaN(Number(amount)) || amountNum <= 0)
      return t("reports.pay.errors.invalid");
    if (amountNum > rest + 0.001) return t("reports.pay.errors.exceedsRest");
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
      await payBillRest({
        billId: bill.id,
        amount: amountNum,
        createdBy,
      });
      onSuccess();
    } catch (err2) {
      console.error(err2);
      const msg = err2?.message || "";
      if (msg === "AMOUNT_EXCEEDS_REST")
        setError(t("reports.pay.errors.exceedsRest"));
      else if (msg === "BILL_NOT_FOUND")
        setError(t("reports.pay.errors.billGone"));
      else setError(t("reports.pay.errors.generic"));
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
        {saving ? <span className="spinner" /> : t("common.confirm")}
      </button>
    </>
  );

  return (
    <Modal
      open
      title={t("reports.pay.title", { seq: bill.seq })}
      onClose={saving ? () => {} : onClose}
      footer={footer}
    >
      <div className="buy-total-row">
        <span className="text-muted">{t("reports.pay.restLabel")}</span>
        <span className="text-bold text-danger">{formatDH(rest)}</span>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="pay-amount">
          {t("reports.pay.amountLabel")}
          <span className="required">*</span>
        </label>
        <input
          id="pay-amount"
          className="input"
          type="number"
          min="0"
          max={rest}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          disabled={saving}
        />
        <span className="form-hint">{formatDH(amountNum)}</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
    </Modal>
  );
}