import { useTranslation } from "react-i18next";
import { MdAdd, MdRemove, MdDelete, MdShoppingBag } from "react-icons/md";
import { formatDH } from "../../utils/money.js";

export default function POSCartLine({
  line,
  onIncrement,
  onDecrement,
  onOpenNumpad,
  onRemove,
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
        <span className="pos-line-price">@ {formatDH(line.prixVente)}</span>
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