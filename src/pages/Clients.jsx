import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { deleteDoc, doc, db } from "../firebase/config.js";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { useClients } from "../hooks/useClients.js";
import { formatDH } from "../utils/money.js";
import { settleClientDebt } from "../utils/caisse.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ClientFormModal from "../components/ClientFormModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import ExportButton from "../components/ExportButton.jsx";

export default function Clients() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user, can, canField } = useAuth();
  const toast = useToast();

  const { clients, loading } = useClients();

  const canCreate = can("clients", "create");
  const canEdit = can("clients", "edit");
  const canDelete = can("clients", "delete");
  const seeIceView = canField("clients", "ice", "view");
  const seeIceCreate = canField("clients", "ice", "create");
  const seeIceEdit = canField("clients", "ice", "edit");

  // ── Filters ──
  const [search, setSearch] = useState("");
  const [debtFilter, setDebtFilter] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // ── Modals ──
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [deletingClient, setDeletingClient] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [settling, setSettling] = useState(null); // { client, direction, amount, field }
  const [settlingBusy, setSettlingBusy] = useState(false);
  const [settleError, setSettleError] = useState("");

  const filtered = useMemo(() => {
    let list = [...clients];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          (c.name || "").toLowerCase().includes(q) ||
          (c.phone || "").toLowerCase().includes(q)
      );
    }

    if (debtFilter !== "all") {
      list = list.filter((c) => {
        const owesMe = Number(c.ilMeDois) > 0;
        const iOwe = Number(c.jeLuiDois) > 0;
        if (debtFilter === "owes-me") return owesMe;
        if (debtFilter === "i-owe") return iOwe;
        if (debtFilter === "none") return !owesMe && !iOwe;
        return true;
      });
    }

    if (minAmount !== "") {
      const n = Number(minAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((c) => {
          const total =
            (Number(c.jeLuiDois) || 0) + (Number(c.ilMeDois) || 0);
          return total >= n;
        });
      }
    }
    if (maxAmount !== "") {
      const n = Number(maxAmount);
      if (!Number.isNaN(n)) {
        list = list.filter((c) => {
          const total =
            (Number(c.jeLuiDois) || 0) + (Number(c.ilMeDois) || 0);
          return total <= n;
        });
      }
    }

    if (dateFrom || dateTo) {
      list = list.filter((c) => {
        const d = c.createdAt?.toDate?.();
        if (!d) return false;
        if (dateFrom) {
          const from = new Date(dateFrom + "T00:00:00");
          if (d < from) return false;
        }
        if (dateTo) {
          const to = new Date(dateTo + "T23:59:59.999");
          if (d > to) return false;
        }
        return true;
      });
    }

    return list;
  }, [
    clients,
    search,
    debtFilter,
    minAmount,
    maxAmount,
    dateFrom,
    dateTo,
  ]);

  const handleDelete = async () => {
    if (!deletingClient) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "clients", deletingClient.id));
      toast.success(t("clients.deleted"));
      setDeletingClient(null);
    } catch (err) {
      console.error("Delete client failed:", err);
      toast.error(t("clients.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  const openSettle = (client, kind) => {
    setSettleError("");
    if (kind === "has-buyed") {
      setSettling({
        client,
        direction: "in",
        source: "client_has_buyed",
        field: "jeLuiDois",
        amount: Number(client.jeLuiDois) || 0,
        buttonLabel: t("clients.hasBuyed"),
      });
    } else {
      setSettling({
        client,
        direction: "out",
        source: "client_buy",
        field: "ilMeDois",
        amount: Number(client.ilMeDois) || 0,
        buttonLabel: t("clients.buy"),
      });
    }
  };

  const handleSettle = async () => {
    if (!settling) return;
    setSettleError("");
    setSettlingBusy(true);
    try {
      await settleClientDebt({
        clientId: settling.client.id,
        clientName: settling.client.name,
        amount: settling.amount,
        direction: settling.direction,
        source: settling.source,
        clientField: settling.field,
        createdBy: user?.uid || "",
      });
      toast.success(
        settling.direction === "in"
          ? t("clients.settle.hasBuyedSuccess")
          : t("clients.settle.buySuccess")
      );
      setSettling(null);
    } catch (err) {
      console.error("Settle failed:", err);
      const msg = err?.message || "";
      if (msg === "DEBT_CHANGED") {
        toast.error(t("clients.errors.debtChanged"));
      } else {
        toast.error(t("clients.errors.generic"));
      }
    } finally {
      setSettlingBusy(false);
    }
  };

  return (
    <div className="page">
    <div className="page-header">
      <h1 className="page-title">{t("clients.title")}</h1>
      <div className="flex gap-2 flex-wrap">
        <ExportButton
          rows={filtered}
          columns={[
            { key: "name", label: t("clients.columns.name") },
            { key: "phone", label: t("clients.columns.phone") },
            ...(seeIceView
              ? [{ key: "ice", label: t("clients.columns.ice") }]
              : []),
            { key: "address", label: t("clients.columns.address") },
            { key: "jeLuiDois", label: t("clients.columns.jeLuiDois") },
            { key: "ilMeDois", label: t("clients.columns.ilMeDois") },
          ]}
          filename="clients"
        />
        {canCreate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingClient(null);
              setShowForm(true);
            }}
          >
            + {t("clients.addClient")}
          </button>
        )}
      </div>
    </div>

      <FiltersBar>
        <FilterGroup label={t("common.search")}>
          <input
            className="input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("clients.filters.search")}
          />
        </FilterGroup>

        <FilterGroup label={t("clients.filters.debtType")}>
          <select
            className="select"
            value={debtFilter}
            onChange={(e) => setDebtFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="owes-me">{t("clients.filters.owesMe")}</option>
            <option value="i-owe">{t("clients.filters.iOwe")}</option>
            <option value="none">{t("clients.filters.noDebt")}</option>
          </select>
        </FilterGroup>

        <FilterGroup label={t("clients.filters.minAmount")}>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("clients.filters.maxAmount")}>
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("common.from")}>
          <input
            className="input"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("common.to")}>
          <input
            className="input"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </FilterGroup>
      </FiltersBar>

      <div className="table-wrapper">
        {loading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("clients.empty")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("clients.columns.name")}</th>
                <th>{t("clients.columns.phone")}</th>
                {seeIceView && <th>{t("clients.columns.ice")}</th>}
                <th>{t("clients.columns.address")}</th>
                <th>{t("clients.columns.jeLuiDois")}</th>
                <th>{t("clients.columns.ilMeDois")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const jeLuiDois = Number(c.jeLuiDois) || 0;
                const ilMeDois = Number(c.ilMeDois) || 0;
                const hasAction = canEdit && (jeLuiDois > 0 || ilMeDois > 0);

                return (
                  <tr key={c.id}>
                    <td className="text-bold">{c.name || "—"}</td>
                    <td>{c.phone || "—"}</td>
                    {seeIceView && (
                      <td className="text-muted text-sm">
                        {c.ice || "—"}
                      </td>
                    )}
                    <td className="text-sm">{c.address || "—"}</td>
                    <td>
                      {jeLuiDois > 0 ? (
                        <span className="text-success text-bold">
                          {formatDH(jeLuiDois)}
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {ilMeDois > 0 ? (
                        <span className="text-danger text-bold">
                          {formatDH(ilMeDois)}
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="client-actions">
                        {canEdit && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditingClient(c);
                              setShowForm(true);
                            }}
                          >
                            {t("common.edit")}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-danger"
                            onClick={() => setDeletingClient(c)}
                          >
                            {t("common.delete")}
                          </button>
                        )}
                        {hasAction && jeLuiDois > 0 && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => openSettle(c, "has-buyed")}
                          >
                            {t("clients.hasBuyed")}
                          </button>
                        )}
                        {hasAction && ilMeDois > 0 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => openSettle(c, "buy")}
                          >
                            {t("clients.buy")}
                          </button>
                        )}
                        {!canEdit && !canDelete && !hasAction && (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <ClientFormModal
          client={editingClient}
          canSeeIceCreate={seeIceCreate}
          canSeeIceEdit={seeIceEdit}
          onClose={() => {
            setShowForm(false);
            setEditingClient(null);
          }}
          onSuccess={() => {
            toast.success(
              editingClient ? t("clients.updated") : t("clients.created")
            );
            setShowForm(false);
            setEditingClient(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingClient}
        title={t("clients.deleteTitle")}
        message={t("clients.deleteWarning", {
          name: deletingClient?.name ?? "",
        })}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingClient(null))}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={!!settling}
        title={settling?.buttonLabel || ""}
        message={
          settling
            ? t(
                settling.direction === "in"
                  ? "clients.settle.hasBuyedMessage"
                  : "clients.settle.buyMessage",
                {
                  name: settling.client.name,
                  amount: formatDH(settling.amount),
                }
              )
            : ""
        }
        confirmLabel={t("common.confirm")}
        busy={settlingBusy}
        danger={settling?.direction === "out"}
        onCancel={() => (settlingBusy ? null : setSettling(null))}
        onConfirm={handleSettle}
      />

      {settleError && (
        <div className="alert alert-danger" style={{ marginTop: "var(--space-3)" }}>
          {settleError}
        </div>
      )}
    </div>
  );
}