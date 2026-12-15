import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { MdSearch, MdShoppingBag } from "react-icons/md";
import { formatDH } from "../../utils/money.js";

export default function POSBrowser({
  products,
  categories,
  cartLines,
  searchQuery,
  activeCategory,
  view,
  onSearchChange,
  onCategoryChange,
  onViewChange,
  onAddProduct,
  onOpenOtherExpense,
}) {
  const { t } = useTranslation();

  const filtered = useMemo(() => {
    let list = [...products];

    if (activeCategory !== "all") {
      list = list.filter((p) => p.categorie === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.code || "").toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    return list;
  }, [products, activeCategory, searchQuery]);

  const handleKeyDown = (e) => {
    if (e.key !== "Enter") return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const exact =
      products.find((p) => (p.code || "").toLowerCase() === q) ||
      filtered[0];
    if (exact) {
      onAddProduct(exact);
      onSearchChange("");
    }
  };

  // Category pills (All + each category)
  const categoryItems = useMemo(() => {
    const items = [{ key: "all", label: t("pos.categories.all") }];
    for (const c of categories) {
      items.push({ key: c.name, label: c.name });
    }
    return items;
  }, [categories, t]);

  return (
    <section className="pos-browser">
      {/* Toolbar */}
      <div className="pos-browser-toolbar">
        <div className="pos-search">
          <MdSearch size={18} className="pos-search-icon" />
          <input
            type="text"
            className="pos-search-input"
            placeholder={t("pos.search.placeholder")}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>

        {onOpenOtherExpense && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenOtherExpense}
            title={t("otherExpense.addButton")}
          >
            + {t("otherExpense.addButton")}
          </button>
        )}

        <div className="pos-view-toggle">
          <button
            type="button"
            className={`pos-view-btn ${view === "grid" ? "is-active" : ""}`}
            onClick={() => onViewChange("grid")}
          >
            {t("pos.view.grid")}
          </button>
          <button
            type="button"
            className={`pos-view-btn ${view === "list" ? "is-active" : ""}`}
            onClick={() => onViewChange("list")}
          >
            {t("pos.view.list")}
          </button>
        </div>
      </div>

      {/* Category pills */}
      <div className="pos-categories">
        {categoryItems.map((c) => (
          <button
            key={c.key}
            type="button"
            className={`pos-cat-pill ${
              activeCategory === c.key ? "is-active" : ""
            }`}
            onClick={() => onCategoryChange(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="pos-browser-content">
        {filtered.length === 0 ? (
          <div className="pos-browser-empty">
            {t("pos.search.noResults")}
          </div>
        ) : view === "grid" ? (
          <div className="pos-grid">
            {filtered.map((p) => {
              const cartLine = cartLines.find((l) => l.productId === p.id);
              const inCart = cartLine?.quantite || 0;
              const stock = Number(p.quantite) || 0;
              const stockState =
                stock <= 0 ? "out" : stock <= 3 ? "low" : "ok";
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pos-tile pos-tile-stock-${stockState}`}
                  onClick={() => onAddProduct(p)}
                >
                  <div className="pos-tile-image">
                    {p.image ? (
                      <img src={p.image} alt={p.name} loading="lazy" />
                    ) : (
                      <MdShoppingBag size={32} />
                    )}
                  </div>
                  <span className="pos-tile-name">{p.name}</span>
                  <span className="pos-tile-price">
                    {formatDH(p.prixVente)}
                  </span>
                  <span className="pos-tile-stock">
                    <span className="pos-tile-stock-label">
                      {t("pos.line.stock", { qty: stock })}
                    </span>
                    {inCart > 0 && (
                      <span className="pos-tile-incart">+{inCart}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pos-list">
            {filtered.map((p) => {
              const cartLine = cartLines.find((l) => l.productId === p.id);
              const inCart = cartLine?.quantite || 0;
              const stock = Number(p.quantite) || 0;
              const stockState =
                stock <= 0 ? "out" : stock <= 3 ? "low" : "ok";
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pos-list-row pos-tile-stock-${stockState}`}
                  onClick={() => onAddProduct(p)}
                >
                  <div className="pos-list-thumb">
                    {p.image ? (
                      <img src={p.image} alt={p.name} loading="lazy" />
                    ) : (
                      <MdShoppingBag size={18} />
                    )}
                  </div>
                  <div className="pos-list-info">
                    <span className="pos-list-name">{p.name}</span>
                    <span className="pos-list-code">{p.code}</span>
                  </div>
                  <span className="pos-list-stock">
                    {t("pos.line.stock", { qty: stock })}
                  </span>
                  <span className="pos-list-price">
                    {formatDH(p.prixVente)}
                  </span>
                  {inCart > 0 && (
                    <span className="pos-list-incart">+{inCart}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}