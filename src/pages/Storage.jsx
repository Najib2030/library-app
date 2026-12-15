import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { deleteDoc, doc, db } from "../firebase/config.js";
import { MdPrecisionManufacturing } from "react-icons/md";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLang } from "../contexts/LangContext.jsx";
import { useProducts } from "../hooks/useProducts.js";
import { useCategories } from "../hooks/useCategories.js";
import { formatDH } from "../utils/money.js";
import { useToast } from "../contexts/ToastContext.jsx";
import ExportButton from "../components/ExportButton.jsx";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import ProductFormModal from "../components/ProductFormModal.jsx";
import ProductionModal from "../components/ProductionModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";

export default function Storage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const { user, can, canField } = useAuth();
  const toast = useToast();

  const { products, loading } = useProducts();
  const { categories } = useCategories();

  const canCreate = can("storage", "create");
  const canEdit = can("storage", "edit");
  const canDelete = can("storage", "delete");
  const seePrixAchat = canField("storage", "prixAchat", "view");

  const [activeTab, setActiveTab] = useState("finished");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [minQty, setMinQty] = useState("");
  const [maxQty, setMaxQty] = useState("");
  const [belowAlertOnly, setBelowAlertOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showProduction, setShowProduction] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isBelowAlert = (p) =>
    Number(p.quantite) <= Number(p.quantiteAlerte);

  const filtered = useMemo(() => {
    let list = [...products];

    if (activeTab === "raw") {
      list = list.filter((p) => p.type === "raw");
    } else {
      list = list.filter((p) => p.type !== "raw");
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.code || "").toLowerCase().includes(q) ||
          (p.reference || "").toLowerCase().includes(q) ||
          (p.name || "").toLowerCase().includes(q)
      );
    }

    if (categoryFilter !== "all") {
      list = list.filter((p) => p.categorie === categoryFilter);
    }

    if (minQty !== "") {
      const min = Number(minQty);
      if (!Number.isNaN(min)) {
        list = list.filter((p) => Number(p.quantite) >= min);
      }
    }
    if (maxQty !== "") {
      const max = Number(maxQty);
      if (!Number.isNaN(max)) {
        list = list.filter((p) => Number(p.quantite) <= max);
      }
    }

    if (belowAlertOnly) {
      list = list.filter((p) => isBelowAlert(p));
    }

    if (dateFrom || dateTo) {
      list = list.filter((p) => {
        const d = p.createdAt?.toDate?.();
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
    products,
    activeTab,
    search,
    categoryFilter,
    minQty,
    maxQty,
    belowAlertOnly,
    dateFrom,
    dateTo,
  ]);

  const handleDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "products", deletingProduct.id));
      toast.success(t("storage.deleted"));
      setDeletingProduct(null);
    } catch (err) {
      console.error("Delete product failed:", err);
      toast.error(t("storage.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  const handleEdit = (p) => {
    setEditingProduct(p);
    if (p.isProduced) {
      setShowProduction(true);
    } else {
      setShowForm(true);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("storage.title")}</h1>
        <div className="flex gap-2 flex-wrap">
          <ExportButton
            rows={filtered}
            columns={[
              { key: "seq", label: t("storage.columns.seq") },
              { key: "code", label: t("storage.columns.code") },
              { key: "reference", label: t("storage.columns.reference") },
              { key: "name", label: t("storage.columns.name") },
              { key: "categorie", label: t("storage.columns.categorie") },
              ...(seePrixAchat
                ? [{ key: "prixAchat", label: t("storage.columns.prixAchat") }]
                : []),
              ...(activeTab === "finished"
                ? [{ key: "prixVente", label: t("storage.columns.prixVente") }]
                : []),
              { key: "quantite", label: t("storage.columns.quantite") },
              {
                key: "quantiteAlerte",
                label: t("storage.columns.quantiteAlerte"),
              },
            ]}
            filename={activeTab === "raw" ? "raw-materials" : "products"}
          />

          {canCreate && activeTab === "finished" && (
            <button
              type="button"
              className="btn btn-success"
              onClick={() => {
                setEditingProduct(null);
                setShowProduction(true);
              }}
            >
              <MdPrecisionManufacturing size={18} /> {t("production.produceButton")}
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingProduct(null);
                setShowForm(true);
              }}
            >
              + {t("storage.addProduct")}
            </button>
          )}
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: "var(--space-2)" }}>
        <button
          type="button"
          className={`tab-button ${activeTab === "finished" ? "is-active" : ""}`}
          onClick={() => setActiveTab("finished")}
        >
          {t("storage.types.finished")}
        </button>
        <button
          type="button"
          className={`tab-button ${activeTab === "raw" ? "is-active" : ""}`}
          onClick={() => setActiveTab("raw")}
        >
          {t("storage.types.raw")}
        </button>
      </div>

      <FiltersBar>
        <FilterGroup label={t("common.search")}>
          <input
            className="input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("storage.filters.search")}
          />
        </FilterGroup>

        <FilterGroup label={t("storage.filters.categorie")}>
          <select
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </FilterGroup>

        <FilterGroup label={t("storage.filters.minQty")}>
          <input
            className="input"
            type="number"
            min="0"
            step="1"
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("storage.filters.maxQty")}>
          <input
            className="input"
            type="number"
            min="0"
            step="1"
            value={maxQty}
            onChange={(e) => setMaxQty(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("storage.filters.dateFrom")}>
          <input
            className="input"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label={t("storage.filters.dateTo")}>
          <input
            className="input"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </FilterGroup>

        <FilterGroup label="&nbsp;">
          <label className="checkbox filter-checkbox">
            <input
              type="checkbox"
              checked={belowAlertOnly}
              onChange={(e) => setBelowAlertOnly(e.target.checked)}
            />
            <span>{t("storage.filters.belowAlertOnly")}</span>
          </label>
        </FilterGroup>
      </FiltersBar>

      <div className="table-wrapper">
        {loading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("storage.empty")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("storage.columns.seq")}</th>
                <th>{t("storage.columns.image")}</th>
                <th>{t("storage.columns.code")}</th>
                <th>{t("storage.columns.reference")}</th>
                <th>{t("storage.columns.name")}</th>
                <th>{t("storage.columns.categorie")}</th>
                {seePrixAchat && (
                  <th>{t("storage.columns.prixAchat")}</th>
                )}
                {activeTab === "finished" && (
                  <th>{t("storage.columns.prixVente")}</th>
                )}
                <th>{t("storage.columns.quantite")}</th>
                <th>{t("storage.columns.quantiteAlerte")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const alert = isBelowAlert(p);
                return (
                  <tr
                    key={p.id}
                    className={alert ? "product-row-alert" : ""}
                  >
                    <td className="text-muted text-sm">{p.seq ?? "—"}</td>
                    <td>
                      {p.image ? (
                        <img
                          className="product-thumb"
                          src={p.image}
                          alt={p.name || ""}
                          loading="lazy"
                        />
                      ) : (
                        <div className="product-thumb product-thumb-empty">
                          {t("storage.fields.image").charAt(0)}
                        </div>
                      )}
                    </td>
                    <td className="text-bold">{p.code}</td>
                    <td className="text-muted text-sm">{p.reference || "—"}</td>
                    <td>{p.name}</td>
                    <td>
                      {p.categorie ? (
                        <span className="badge badge-muted">
                          {p.categorie}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    {seePrixAchat && (
                      <td>
                        {p.prixAchat != null
                          ? formatDH(p.prixAchat)
                          : "—"}
                      </td>
                    )}
                    {activeTab === "finished" && (
                      <td>{formatDH(p.prixVente || 0)}</td>
                    )}
                    <td>
                      <span
                        className={alert ? "text-danger text-bold" : ""}
                      >
                        {p.quantite}
                      </span>
                    </td>
                    <td className="text-muted">{p.quantiteAlerte}</td>
                    <td>
                      <div className="flex gap-1 flex-wrap">
                        {canEdit && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleEdit(p)}
                          >
                            {t("common.edit")}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-danger"
                            onClick={() => setDeletingProduct(p)}
                          >
                            {t("common.delete")}
                          </button>
                        )}
                        {!canEdit && !canDelete && (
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
        <ProductFormModal
          product={editingProduct}
          allProducts={products}
          categories={categories}
          canSeePrixAchat={
            editingProduct
              ? canField("storage", "prixAchat", "edit")
              : canField("storage", "prixAchat", "create")
          }
          onClose={() => {
            setShowForm(false);
            setEditingProduct(null);
          }}
          onSuccess={() => {
            toast.success(
              editingProduct ? t("storage.updated") : t("storage.created")
            );
            setShowForm(false);
            setEditingProduct(null);
          }}
        />
      )}

      {showProduction && (
        <ProductionModal
          product={editingProduct}
          rawMaterials={products.filter((p) => p.type === "raw")}
          categories={categories}
          allProducts={products}
          createdBy={user?.uid || ""}
          onClose={() => {
            setShowProduction(false);
            setEditingProduct(null);
          }}
          onSuccess={() => {
            setShowProduction(false);
            setEditingProduct(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingProduct}
        title={t("storage.deleteTitle")}
        message={t("storage.deleteWarning", {
          name: deletingProduct?.name ?? "",
        })}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingProduct(null))}
        onConfirm={handleDelete}
      />
    </div>
  );
}