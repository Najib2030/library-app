import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { MdPerson } from "react-icons/md";
import Modal from "../Modal.jsx";
import { formatDH } from "../../utils/money.js";
import POSNumericPad from "./POSNumericPad.jsx";

export default function POSConfirmModal({
  items,
  total,
  client,
  onOpenClientPicker,
  processing,
  onClose,
  onConfirm,
}) {
  const { t } = useTranslation();
  const [amountPaid, setAmountPaid] = useState(total);
  const [showNumpad, setShowNumpad] = useState(false);

  const rest = useMemo(
    () => Math.max(0, total - amountPaid),
    [total, amountPaid]
  );

  const needsClient = rest > 0 && !client;

  const handleConfirm = (shouldPrint) => {
    if (needsClient) return;
    onConfirm(amountPaid, shouldPrint);
  };

  const footer = (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onClose}
        disabled={processing}
      >
        {t("pos.confirm.cancel")}
      </button>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => handleConfirm(true)}
        disabled={processing || needsClient}
      >
        {processing ? (
          <span className="spinner" />
        ) : (
          t("pos.confirm.confirmAndPrint")
        )}
      </button>
    </>
  );

  return (
    <>
      <Modal
        open
        title={t("pos.confirm.title")}
        onClose={processing ? () => {} : onClose}
        footer={footer}
        size="lg"
      >
        <button
          type="button"
          className="pos-confirm-client-btn"
          onClick={onOpenClientPicker}
          disabled={processing}
        >
          <MdPerson size={18} />
          <span className="pos-confirm-client-label">
            {t("pos.confirm.clientLabel")}
          </span>
          <span className="pos-confirm-client-name">
            {client?.name || t("pos.client.none")}
          </span>
        </button>

        <div className="pos-confirm-items">
          <div className="pos-confirm-section-title">
            {t("pos.confirm.articles")}
          </div>
          {items.map((it) => (
            <div key={it.productId} className="pos-confirm-item">
              <span className="pos-confirm-item-name">{it.name}</span>
              <span className="pos-confirm-item-qty">× {it.quantite}</span>
              <span className="pos-confirm-item-total">
                {formatDH(it.prixVente * it.quantite)}
              </span>
            </div>
          ))}
        </div>

        <div className="pos-confirm-total">
          <span className="pos-confirm-total-label">
            {t("pos.cart.total")}
          </span>
          <span className="pos-confirm-total-value">{formatDH(total)}</span>
        </div>

        <button
          type="button"
          className="pos-confirm-amount-btn"
          onClick={() => setShowNumpad(true)}
          disabled={processing}
        >
          <span className="pos-confirm-amount-label">
            {t("pos.confirm.amountPaidLabel")}
          </span>
          <span className="pos-confirm-amount-value">
            {formatDH(amountPaid)}
          </span>
        </button>

        <div className="pos-confirm-rest">
          <span className="pos-confirm-rest-label">
            {t("pos.confirm.restLabel")}
          </span>
          <span
            className={`pos-confirm-rest-value ${
              rest > 0 ? "text-danger" : "text-success"
            }`}
          >
            {formatDH(rest)}
          </span>
        </div>

        {rest > 0 && (
          <div className="alert alert-warning">
            {needsClient
              ? t("pos.confirm.noClientWithRest")
              : t("pos.confirm.restWarning")}
          </div>
        )}
      </Modal>

      {showNumpad &&
        createPortal(
          <POSNumericPad
            title={t("pos.numpad.amountPaid")}
            initialValue={String(amountPaid)}
            allowDecimal
            min={0}
            max={total}
            onValidate={(v) => {
              setAmountPaid(v);
              setShowNumpad(false);
            }}
            onCancel={() => setShowNumpad(false)}
          />,
          document.body
        )}
    </>
  );
}