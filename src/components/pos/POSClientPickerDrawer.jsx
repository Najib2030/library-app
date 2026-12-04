import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdSearch, MdClose, MdAdd, MdPerson, MdCheck } from "react-icons/md";
import { formatDH } from "../../utils/money.js";

export default function POSClientPickerDrawer({
  clients,
  selectedClientId,
  canCreateClient,
  onSelect,
  onClear,
  onNew,
  onClose,
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return clients;
    const q = query.trim().toLowerCase();
    return clients.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q)
    );
  }, [clients, query]);

  return (
    <>
      <div className="pos-drawer-backdrop" onClick={onClose} />
      <div className="pos-drawer">
        <div className="pos-drawer-header">
          <h2 className="pos-drawer-title">{t("pos.client.select")}</h2>
          <button
            type="button"
            className="pos-drawer-close"
            onClick={onClose}
            aria-label={t("common.cancel")}
          >
            <MdClose size={20} />
          </button>
        </div>

        <div className="pos-drawer-toolbar">
          <div className="pos-search pos-search-sm">
            <MdSearch size={16} className="pos-search-icon" />
            <input
              type="text"
              className="pos-search-input"
              placeholder={t("pos.client.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {canCreateClient && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onNew}
            >
              <MdAdd size={16} />
              <span>{t("pos.client.newClient")}</span>
            </button>
          )}
        </div>

        <div className="pos-drawer-body">
          <button
            type="button"
            className={`pos-client-row ${
              selectedClientId == null ? "is-selected" : ""
            }`}
            onClick={() => {
              onClear();
              onClose();
            }}
          >
            <MdPerson size={18} />
            <span className="pos-client-row-name">{t("pos.client.none")}</span>
            {selectedClientId == null && (
              <MdCheck size={18} className="pos-client-row-check" />
            )}
          </button>

          {filtered.length === 0 && query && (
            <div className="pos-drawer-empty">
              {t("pos.search.noResults")}
            </div>
          )}

          {filtered.map((c) => {
            const il = Number(c.ilMeDois) || 0;
            const je = Number(c.jeLuiDois) || 0;
            const balance = je - il;
            const isSelected = c.id === selectedClientId;
            return (
              <button
                key={c.id}
                type="button"
                className={`pos-client-row ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  onSelect(c);
                  onClose();
                }}
              >
                <div className="pos-client-row-info">
                  <span className="pos-client-row-name">{c.name}</span>
                  {c.phone && (
                    <span className="pos-client-row-phone">{c.phone}</span>
                  )}
                </div>
                {balance !== 0 && (
                  <span
                    className={`pos-client-row-balance ${
                      balance > 0 ? "text-success" : "text-danger"
                    }`}
                  >
                    {formatDH(balance)}
                  </span>
                )}
                {isSelected && (
                  <MdCheck size={18} className="pos-client-row-check" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}