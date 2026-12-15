import { useTranslation } from "react-i18next";
import { MdAdd, MdRemove, MdDelete, MdShoppingBag } from "react-icons/md";
import { formatDH } from "../../utils/money.js";

export default function POSCartLine({
  line,
  onIncrement,
  onDecrement,
  onOpenNumpad,
  onRemove,
  onPriceClick,
}) {
  const { t } = useTranslation();
  const lineTotal = line.prixVente * line.quantite;

  return (
    <div className="pos-line">
      <div className="pos-line-thumb">
        {line.image ? (
          <img src={line.image} alt={line.name} />
        ) : (
          <MdShoppingBag size={22} />
        )}
      </div>

      <div className="pos-line-info">
        <span className="pos-line-name">{line.name}</span>
        <button
          type="button"
          className="pos-line-price-btn"
          onClick={onPriceClick}
          title={t("pos.tariff.change")}
        >
          @ {formatDH(line.prixVente)}
          {line.tarifIndex === 0 ? (
            <span className="pos-tarif-badge pos-tarif-badge-custom">
              {t("pos.tariff.customBadge")}
            </span>
          ) : (
            <span className="pos-tarif-badge">T{line.tarifIndex || 1}</span>
          )}
        </button>
      </div>

      <div className="pos-line-qty">
        <button
          type="button"
          className="pos-qty-btn"
          onClick={onDecrement}
          disabled={line.quantite <= 1}
          aria-label="-"
        >
          <MdRemove size={16} />
        </button>
        <button
          type="button"
          className="pos-qty-value"
          onClick={onOpenNumpad}
          title={t("pos.numpad.quantity")}
        >
          {line.quantite}
        </button>
        <button
          type="button"
          className="pos-qty-btn"
          onClick={onIncrement}
          aria-label="+"
        >
          <MdAdd size={16} />
        </button>
      </div>

      <div className="pos-line-total">{formatDH(lineTotal)}</div>

      <button
        type="button"
        className="pos-line-remove"
        onClick={onRemove}
        title={t("common.delete")}
      >
        <MdDelete size={16} />
      </button>
    </div>
  );
}