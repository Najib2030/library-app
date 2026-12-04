import { useTranslation } from "react-i18next";
import { useLang } from "../../contexts/LangContext.jsx";
import { formatDH } from "../../utils/money.js";
import { formatDateTime } from "../../utils/dates.js";

export default function POSReceipt({ data }) {
  const { t } = useTranslation();
  const { lang } = useLang();

  const seqFormatted = String(data.seq).padStart(4, "0");

  return (
    <div className="receipt-print" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="receipt-center receipt-brand">LIBRARY MANAGER</div>

      <div className="receipt-meta">
        <div>{t("pos.receipt.number")} POS-{seqFormatted}</div>
        <div>{formatDateTime(data.date, lang)}</div>
        <div>
          {t("pos.receipt.client")}: {data.clientName || t("pos.receipt.walkIn")}
        </div>
      </div>

      <div className="receipt-divider" />

      <table className="receipt-table">
        <thead>
          <tr>
            <th className="receipt-col-qty">{t("pos.receipt.qty")}</th>
            <th>{t("pos.receipt.item")}</th>
            <th className="receipt-col-amount">{t("pos.receipt.total")}</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((it, i) => (
            <tr key={i}>
              <td className="receipt-col-qty">{it.quantite}</td>
              <td>
                {it.name}
                <br />
                <small>
                  {formatDH(it.prixVente)} × {it.quantite}
                </small>
              </td>
              <td className="receipt-col-amount">
                {formatDH(it.prixVente * it.quantite)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="receipt-divider" />

      <div className="receipt-total-row receipt-total-bold">
        <span>{t("pos.receipt.total")}</span>
        <span>{formatDH(data.total)}</span>
      </div>
      <div className="receipt-total-row">
        <span>{t("pos.receipt.paid")}</span>
        <span>{formatDH(data.amountPaid)}</span>
      </div>
      {data.rest > 0 && (
        <div className="receipt-total-row">
          <span>{t("pos.receipt.rest")}</span>
          <span>{formatDH(data.rest)}</span>
        </div>
      )}

      <div className="receipt-divider" />

      <div className="receipt-center receipt-thanks">
        {t("pos.receipt.thanks")}
      </div>
    </div>
  );
}