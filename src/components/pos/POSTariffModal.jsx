import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import Modal from "../Modal.jsx";
import POSNumericPad from "./POSNumericPad.jsx";
import { formatDH } from "../../utils/money.js";

export default function POSTariffModal({
  product,
  selectedTarifIndex,
  onSelect,
  onClose,
}) {
  const { t } = useTranslation();
  const [customPrice, setCustomPrice] = useState("");
  const [numpadOpen, setNumpadOpen] = useState(false);

  if (!product) return null;

  const tariffs = [
    Number(product.prixVente),
    ...(product.additionalTarifs || []).map(Number),
  ];

  const handleCustomApply = () => {
    const val = Number(customPrice);
    if (!Number.isNaN(val) && val >= 0) {
      onSelect(0, val); // 0 indicates a custom manual price
      onClose();
    }
  };

  return (
    <>
      <Modal
        open
        title={t("pos.tariff.title")}
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
        }
      >
        <div className="pos-tariff-list">
          {tariffs.map((price, index) => {
            const tarifNum = index + 1;
            const isSelected = selectedTarifIndex === tarifNum;
            return (
              <button
                key={tarifNum}
                type="button"
                className={`pos-tariff-item ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  onSelect(tarifNum, price);
                  onClose();
                }}
              >
                <span className="pos-tariff-name">
                  {t("pos.tariff.label", { num: tarifNum })}
                </span>
                <span className="pos-tariff-price">{formatDH(price)}</span>
              </button>
            );
          })}
        </div>

        <div className="divider" />

        <div className="form-group">
          <label className="form-label">{t("pos.tariff.customLabel")}</label>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              step="0.01"
              className="input"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder="0.00"
              readOnly
              onClick={() => setNumpadOpen(true)}
              style={{ cursor: "pointer" }}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCustomApply}
              disabled={
                customPrice === "" ||
                Number(customPrice) < 0 ||
                Number.isNaN(Number(customPrice))
              }
            >
              {t("pos.tariff.apply")}
            </button>
          </div>
        </div>
      </Modal>

      {numpadOpen &&
        createPortal(
          <POSNumericPad
            title={t("pos.tariff.customLabel")}
            initialValue={String(customPrice === "" ? 0 : customPrice)}
            allowDecimal
            min={0}
            max={99999999}
            onValidate={(val) => {
              setCustomPrice(String(val));
              setNumpadOpen(false);
            }}
            onCancel={() => setNumpadOpen(false)}
          />,
          document.body
        )}
    </>
  );
}