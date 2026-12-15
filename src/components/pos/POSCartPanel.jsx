import { useTranslation } from "react-i18next";
import { MdPerson, MdClose, MdDelete } from "react-icons/md";
import { formatDH } from "../../utils/money.js";
import POSCartLine from "./POSCartLine.jsx";

export default function POSCartPanel({
  lines,
  client,
  clientBalance,
  total,
  itemCount,
  canCreateClient,
  onIncrement,
  onDecrement,
  onOpenQtyNumpad,
  onRemoveLine,
  onOpenClientPicker,
  onClearClient,
  onClear,
  onConfirm,
  onPriceClick,
}) {
  const { t } = useTranslation();

  return (
    <section className="pos-cart">
      {/* Client strip */}
      <div className="pos-cart-client">
        <button
          type="button"
          className="pos-cart-client-btn"
          onClick={onOpenClientPicker}
        >
          <MdPerson size={18} />
          <div className="pos-cart-client-body">
            <span className="pos-cart-client-name">
              {client?.name || t("pos.client.none")}
            </span>
            {client && (
              <span className="pos-cart-client-balance">
                {t("pos.client.balance")}:{" "}
                <span
                  className={
                    clientBalance > 0
                      ? "text-success"
                      : clientBalance < 0
                      ? "text-danger"
                      : ""
                  }
                >
                  {formatDH(clientBalance)}
                </span>
              </span>
            )}
          </div>
        </button>
        {client && (
          <button
            type="button"
            className="pos-cart-client-clear"
            onClick={onClearClient}
            title={t("pos.client.clear")}
          >
            <MdClose size={16} />
          </button>
        )}
      </div>

      {/* Lines */}
      <div className="pos-cart-lines">
        {lines.length === 0 ? (
          <div className="pos-cart-empty">
            <p className="pos-cart-empty-title">{t("pos.cart.empty")}</p>
            <p className="pos-cart-empty-hint">{t("pos.cart.emptyHint")}</p>
          </div>
        ) : (
          lines.map((line) => (
            <POSCartLine
              key={line.productId}
              line={line}
              onIncrement={() => onIncrement(line.productId)}
              onDecrement={() => onDecrement(line.productId)}
              onOpenNumpad={() => onOpenQtyNumpad(line)}
              onRemove={() => onRemoveLine(line.productId)}
              onPriceClick={() => onPriceClick(line)} // <-- NEW
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="pos-cart-footer">
        <div className="pos-cart-count">
          {t("pos.cart.articleMany", { count: itemCount })}
        </div>
        <div className="pos-cart-total">
          <span className="pos-cart-total-label">{t("pos.cart.total")}</span>
          <span className="pos-cart-total-value">{formatDH(total)}</span>
        </div>
        <div className="pos-cart-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClear}
            disabled={lines.length === 0}
          >
            <MdDelete size={16} />
            <span>{t("pos.cart.clear")}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary pos-confirm-btn"
            onClick={onConfirm}
            disabled={lines.length === 0}
          >
            {t("pos.cart.confirm")}
          </button>
        </div>
      </div>
    </section>
  );
}