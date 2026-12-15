import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useProducts } from "../hooks/useProducts.js";
import { useCategories } from "../hooks/useCategories.js";
import { useClients } from "../hooks/useClients.js";
import { useBarcodeScanner } from "../hooks/useBarcodeScanner.js";
import { usePosCart } from "../hooks/usePosCart.js";
import { completePosSale } from "../utils/caisse.js";
import ClientFormModal from "../components/ClientFormModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import OtherExpenseModal from "../components/OtherExpenseModal.jsx";
import POSTopbar from "../components/pos/POSTopbar.jsx";
import POSCartPanel from "../components/pos/POSCartPanel.jsx";
import POSBrowser from "../components/pos/POSBrowser.jsx";
import POSClientPickerDrawer from "../components/pos/POSClientPickerDrawer.jsx";
import POSNumericPad from "../components/pos/POSNumericPad.jsx";
import POSConfirmModal from "../components/pos/POSConfirmModal.jsx";
import POSReceipt from "../components/pos/POSReceipt.jsx";
import POSTariffModal from "../components/pos/POSTariffModal.jsx";

export default function POS() {
  const { t } = useTranslation();
  const { user, can, canField } = useAuth();
  const toast = useToast();

  const { products } = useProducts();
  const { categories } = useCategories();
  const { clients } = useClients();

  const { state, dispatch, total, itemCount } = usePosCart();

  // Modals
  const [showConfirm, setShowConfirm] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showNewClient, setShowNewClient] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showOtherExpense, setShowOtherExpense] = useState(false);

  // Quantity numpad (opened from cart lines)
  const [qtyNumpad, setQtyNumpad] = useState(null); // { productId, value }

  // Receipt (printed via portal)
  const [receiptData, setReceiptData] = useState(null);

  // Busy state
  const [processing, setProcessing] = useState(false);
  const [tariffTarget, setTariffTarget] = useState(null);

  // ── Sellable products: hide raw materials (types.raw) from POS ──
  const sellableProducts = useMemo(
    () => products.filter((p) => p.type !== "raw"),
    [products]
  );

  // Product lookup helper (only sellable products)
  const findProduct = useCallback(
    (code) => {
      const q = String(code).toLowerCase().trim();
      if (!q) return null;
      return (
        sellableProducts.find(
          (p) =>
            (p.code || "").toLowerCase() === q ||
            (p.barcode || "").toLowerCase() === q
        ) || null
      );
    },
    [sellableProducts]
  );

  // Over-stock warning (fires once per line, on the transition to over)
  const handleAddProduct = useCallback(
    (product) => {
      if (!product) return;
      const stock = Number(product.quantite) || 0;
      const existing = state.lines.find((l) => l.productId === product.id);
      const currentQty = existing?.quantite || 0;
      const willBeOver = currentQty + 1 > stock;
      const wasOver = currentQty > stock;
      if (willBeOver && !wasOver) {
        toast.warning(t("pos.errors.lowStock"), 3500);
      }
      dispatch({ type: "ADD_PRODUCT", product });
    },
    [state.lines, dispatch, toast, t]
  );

  // Global barcode scanner
  const handleScan = useCallback(
    (code) => {
      const product = findProduct(code);
      if (product) {
        handleAddProduct(product);
        toast.info(product.name, 1200);
      } else {
        toast.error(t("pos.errors.productNotFound"), 3000);
      }
    },
    [findProduct, handleAddProduct, toast, t]
  );

  useBarcodeScanner({
    onScan: handleScan,
    enabled:
      !showConfirm &&
      !showClientPicker &&
      !showNewClient &&
      !showOtherExpense,
  });

  // Client helpers
  const clientBalance = useMemo(() => {
    if (!state.client) return 0;
    const il = Number(state.client.ilMeDois) || 0;
    const je = Number(state.client.jeLuiDois) || 0;
    return je - il;
  }, [state.client]);

  const handleClientSelected = useCallback(
    (client) => {
      dispatch({ type: "SET_CLIENT", client, products: sellableProducts });
      setShowClientPicker(false);
    },
    [dispatch, sellableProducts]
  );

  const handleTariffSelect = useCallback(
    (tarifIndex, prixVente) => {
      if (tariffTarget) {
        dispatch({
          type: "SET_TARIFF",
          productId: tariffTarget.productId,
          tarifIndex,
          prixVente,
        });
      }
    },
    [tariffTarget, dispatch]
  );

  const handleClientCleared = useCallback(() => {
    dispatch({ type: "SET_CLIENT", client: null });
  }, [dispatch]);

  const canCreateClient =
    can("clients", "create") ||
    canField("pos", "createClient", "create");

  const handleOpenNewClient = useCallback(() => {
    setShowClientPicker(false);
    setShowNewClient(true);
  }, []);

  const handleNewClientSaved = useCallback(
    (newClient) => {
      if (newClient) {
        dispatch({
          type: "SET_CLIENT",
          client: {
            id: newClient.id,
            name: newClient.name,
            ilMeDois: Number(newClient.ilMeDois) || 0,
            jeLuiDois: Number(newClient.jeLuiDois) || 0,
          },
        });
        toast.success(t("clients.created"));
      }
      setShowNewClient(false);
    },
    [dispatch, toast, t]
  );

  // Numpad handling (cart line qty)
  const handleOpenQtyNumpad = useCallback((line) => {
    setQtyNumpad({ productId: line.productId, value: line.quantite });
  }, []);

  const handleQtyNumpadValidate = useCallback(
    (value) => {
      if (qtyNumpad) {
        dispatch({
          type: "SET_QUANTITY",
          productId: qtyNumpad.productId,
          quantite: value,
        });
      }
      setQtyNumpad(null);
    },
    [qtyNumpad, dispatch]
  );

  // Cart actions
  const handleIncrement = useCallback(
    (productId) => dispatch({ type: "INCREMENT", productId }),
    [dispatch]
  );
  const handleDecrement = useCallback(
    (productId) => dispatch({ type: "DECREMENT", productId }),
    [dispatch]
  );
  const handleRemoveLine = useCallback(
    (productId) => dispatch({ type: "REMOVE_LINE", productId }),
    [dispatch]
  );
  const handleClearCart = useCallback(() => {
    dispatch({ type: "CLEAR" });
    setShowClearConfirm(false);
  }, [dispatch]);

  // Confirm + complete sale
  const handleConfirmSale = useCallback(
    async (paidAmount, shouldPrint) => {
      setProcessing(true);
      try {
        const result = await completePosSale({
          items: state.lines.map((l) => ({
            productId: l.productId,
            code: l.code,
            name: l.name,
            prixVente: l.prixVente,
            quantite: l.quantite,
          })),
          amountPaid: paidAmount,
          clientId: state.client?.id || null,
          clientName: state.client?.name || null,
          createdBy: user?.uid || "",
        });

        const rest = Math.max(0, total - paidAmount);

        setShowConfirm(false);
        dispatch({ type: "RESET_AFTER_SALE" });
        toast.success(
          t("pos.success.message", { seq: result.seq }),
          4000
        );

        if (shouldPrint) {
          setReceiptData({
            seq: result.seq,
            date: new Date(),
            clientName: state.client?.name || null,
            items: state.lines.map((l) => ({
              name: l.name,
              quantite: l.quantite,
              prixVente: l.prixVente,
            })),
            total,
            amountPaid: paidAmount,
            rest,
          });
          setTimeout(() => {
            window.print();
            setTimeout(() => setReceiptData(null), 400);
          }, 150);
        }
      } catch (err) {
        console.error("POS sale failed:", err);
        const msg = err?.message || "";
        if (msg === "CLIENT_REQUIRED") {
          toast.error(t("pos.errors.clientRequired"), 4000);
        } else if (msg === "INVALID_AMOUNT_PAID") {
          toast.error(t("pos.errors.amountExceedsTotal"), 4000);
        } else if (msg === "EMPTY_CART") {
          toast.error(t("pos.errors.emptyCart"), 3000);
        } else if (msg === "PRODUCT_MISSING") {
          toast.error(t("pos.errors.productMissing"), 4000);
        } else if (msg === "CLIENT_MISSING") {
          toast.error(t("pos.errors.clientMissing"), 4000);
        } else {
          toast.error(t("pos.errors.generic"), 4000);
        }
      } finally {
        setProcessing(false);
      }
    },
    [state.lines, state.client, total, user, dispatch, toast, t]
  );

  return (
    <div className="pos-fullscreen">
      <POSTopbar />

      <div className="pos-shell">
        <POSCartPanel
          lines={state.lines}
          client={state.client}
          clientBalance={clientBalance}
          total={total}
          itemCount={itemCount}
          canCreateClient={canCreateClient}
          onIncrement={handleIncrement}
          onDecrement={handleDecrement}
          onOpenQtyNumpad={handleOpenQtyNumpad}
          onRemoveLine={handleRemoveLine}
          onOpenClientPicker={() => setShowClientPicker(true)}
          onClearClient={handleClientCleared}
          onClear={() => setShowClearConfirm(true)}
          onConfirm={() => setShowConfirm(true)}
          onPriceClick={(line) => setTariffTarget(line)}
        />

        <POSBrowser
          products={sellableProducts}
          categories={categories}
          cartLines={state.lines}
          searchQuery={state.searchQuery}
          activeCategory={state.activeCategory}
          view={state.view}
          onSearchChange={(q) => dispatch({ type: "SET_SEARCH", query: q })}
          onCategoryChange={(c) =>
            dispatch({ type: "SET_CATEGORY", category: c })
          }
          onViewChange={(v) => dispatch({ type: "SET_VIEW", view: v })}
          onAddProduct={handleAddProduct}
          onOpenOtherExpense={() => setShowOtherExpense(true)}
        />
      </div>

      {showConfirm && (
        <POSConfirmModal
          items={state.lines}
          total={total}
          client={state.client}
          onOpenClientPicker={() => setShowClientPicker(true)}
          processing={processing}
          onClose={() => (processing ? null : setShowConfirm(false))}
          onConfirm={handleConfirmSale}
        />
      )}

      {qtyNumpad &&
        createPortal(
          <POSNumericPad
            title={t("pos.numpad.quantity")}
            initialValue={String(qtyNumpad.value)}
            allowDecimal={false}
            min={1}
            max={999999}
            onValidate={handleQtyNumpadValidate}
            onCancel={() => setQtyNumpad(null)}
          />,
          document.body
        )}

      {showClientPicker && (
        <POSClientPickerDrawer
          clients={clients}
          selectedClientId={state.client?.id || null}
          canCreateClient={canCreateClient}
          onSelect={handleClientSelected}
          onClear={handleClientCleared}
          onNew={handleOpenNewClient}
          onClose={() => setShowClientPicker(false)}
        />
      )}

      {showNewClient && (
        <ClientFormModal
          client={null}
          canSeeIceCreate={canField("clients", "ice", "create")}
          canSeeIceEdit={canField("clients", "ice", "edit")}
          onClose={() => setShowNewClient(false)}
          onSuccess={handleNewClientSaved}
        />
      )}

      <ConfirmDialog
        open={showClearConfirm}
        title={t("pos.cart.clear")}
        message={t("pos.cart.clearConfirm")}
        confirmLabel={t("common.confirm")}
        danger
        onCancel={() => setShowClearConfirm(false)}
        onConfirm={handleClearCart}
      />

      {tariffTarget && (
        <POSTariffModal
          product={sellableProducts.find(
            (p) => p.id === tariffTarget.productId
          )}
          selectedTarifIndex={tariffTarget.tarifIndex}
          onSelect={handleTariffSelect}
          onClose={() => setTariffTarget(null)}
        />
      )}

      {showOtherExpense && (
        <OtherExpenseModal
          open
          onClose={() => setShowOtherExpense(false)}
          onSuccess={() => setShowOtherExpense(false)}
          createdBy={user?.uid || ""}
          useNumpad
        />
      )}

      {receiptData &&
        createPortal(<POSReceipt data={receiptData} />, document.body)}
    </div>
  );
}