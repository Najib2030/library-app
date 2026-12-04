import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  db,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "../firebase/config.js";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCategories } from "../hooks/useCategories.js";
import { SELLER_ROLE_ID } from "../utils/roles.js";
import { useCollection } from "../hooks/useCollection.js";
import ChangePasswordModal from "../components/ChangePasswordModal.jsx";
import CategoryFormModal from "../components/CategoryFormModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { formatDH } from "../utils/money.js";
import { useToast } from "../contexts/ToastContext.jsx";

export default function Settings() {
  const { t } = useTranslation();
  const { userDoc, isMainAdmin } = useAuth();
  const { categories, loading: catsLoading } = useCategories();
  const { data: roles } = useCollection("roles");
  const toast = useToast();

  // ---------- User info ----------
  const [showPassword, setShowPassword] = useState(false);

  const roleLabel = useMemo(() => {
    if (!userDoc) return "—";
    if (userDoc.isMainAdmin) return t("users.mainAdmin");
    if (userDoc.roleId === SELLER_ROLE_ID) return t("users.sellerRole");
    const found = roles.find((r) => r.id === userDoc.roleId);
    return found?.name || "—";
  }, [userDoc, roles, t]);

  // ---------- Categories ----------
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteCategory = async () => {
    if (!deletingCategory) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "categories", deletingCategory.id));
      toast.success(t("settings.categories.deleted"));
      setDeletingCategory(null);
    } catch (err) {
      console.error("Delete category failed:", err);
      toast.error(t("settings.categories.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  // ---------- Caisse initial (main admin only) ----------
  const [caisseInitial, setCaisseInitial] = useState("");
  const [caisseLoading, setCaisseLoading] = useState(true);
  const [caisseSaving, setCaisseSaving] = useState(false);
  const [caisseMsg, setCaisseMsg] = useState("");
  const [caisseErr, setCaisseErr] = useState("");

  useEffect(() => {
    if (!isMainAdmin) {
      setCaisseLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "main"));
        if (cancelled) return;
        if (snap.exists()) {
          const v = snap.data()?.caisseInitial;
          setCaisseInitial(v != null ? String(v) : "0");
        } else {
          setCaisseInitial("0");
        }
      } catch (err) {
        console.error("Load settings failed:", err);
      } finally {
        if (!cancelled) setCaisseLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMainAdmin]);

  const handleSaveCaisse = async () => {
    setCaisseMsg("");
    setCaisseErr("");
    const num = Number(caisseInitial);
    if (!Number.isFinite(num) || num < 0) {
      setCaisseErr(t("settings.caisse.errors.invalid"));
      return;
    }
    setCaisseSaving(true);
    try {
      await setDoc(
        doc(db, "settings", "main"),
        {
          caisseInitial: num,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success(t("settings.caisse.saved"));
      setCaisseMsg("");
    } catch (err) {
      console.error(err);
      toast.error(t("settings.caisse.errors.generic"));
    } finally {
      setCaisseSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("settings.title")}</h1>
      </div>

      {/* ============ USER INFO ============ */}
      <section className="card settings-section">
        <h2 className="settings-section-title">{t("settings.userInfo")}</h2>

        <div className="info-row">
          <span className="info-label">{t("users.columns.username")}</span>
          <span className="info-value">{userDoc?.username || "—"}</span>
        </div>

        <div className="info-row">
          <span className="info-label">{t("users.columns.role")}</span>
          <span className="badge badge-muted">{roleLabel}</span>
        </div>

        <div className="info-row">
          <span className="info-label">{t("settings.password.label")}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowPassword(true)}
          >
            {t("settings.changePassword")}
          </button>
        </div>
      </section>

      {/* ============ CATEGORIES ============ */}
      <section className="card settings-section">
        <div className="card-header">
          <h2 className="settings-section-title" style={{ marginBottom: 0 }}>
            {t("settings.categories.title")}
          </h2>
          {isMainAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingCategory(null);
                setShowCategoryForm(true);
              }}
            >
              + {t("settings.categories.add")}
            </button>
          )}
        </div>

        {catsLoading ? (
          <div className="category-empty">
            <span className="spinner" />
          </div>
        ) : categories.length === 0 ? (
          <div className="category-empty">
            {t("settings.categories.empty")}
          </div>
        ) : (
          <div className="category-list">
            {categories.map((c) => (
              <div key={c.id} className="category-row">
                <span className="category-name">{c.name || "—"}</span>
                {isMainAdmin && (
                  <div className="category-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditingCategory(c);
                        setShowCategoryForm(true);
                      }}
                    >
                      {t("common.edit")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-danger"
                      onClick={() => setDeletingCategory(c)}
                    >
                      {t("common.delete")}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ============ CAISSE INITIAL (main admin only) ============ */}
      {isMainAdmin && (
        <section className="card settings-section">
          <h2 className="settings-section-title">{t("settings.caisse.title")}</h2>

          {caisseLoading ? (
            <span className="spinner" />
          ) : (
            <>
              <p className="text-muted text-sm">
                {t("settings.caisse.help")}
              </p>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="caisse-initial">
                    {t("settings.caisse.initialLabel")}
                  </label>
                  <input
                    id="caisse-initial"
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={caisseInitial}
                    onChange={(e) => setCaisseInitial(e.target.value)}
                    disabled={caisseSaving}
                  />
                  <span className="form-hint">
                    {formatDH(Number(caisseInitial) || 0)}
                  </span>
                </div>
              </div>

              {caisseErr && (
                <div className="alert alert-danger">{caisseErr}</div>
              )}

              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveCaisse}
                  disabled={caisseSaving}
                >
                  {caisseSaving ? (
                    <span className="spinner" />
                  ) : (
                    t("common.save")
                  )}
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ============ MODALS ============ */}
      {showPassword && (
        <ChangePasswordModal onClose={() => setShowPassword(false)} />
      )}

      {showCategoryForm && (
        <CategoryFormModal
          category={editingCategory}
          allCategories={categories}
          onClose={() => {
            setShowCategoryForm(false);
            setEditingCategory(null);
          }}
          onSuccess={() => {
            toast.success(
              editingCategory
                ? t("settings.categories.updated")
                : t("settings.categories.created")
            );
            setShowCategoryForm(false);
            setEditingCategory(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingCategory}
        title={t("settings.categories.deleteTitle")}
        message={t("settings.categories.deleteWarning", {
          name: deletingCategory?.name ?? "",
        })}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingCategory(null))}
        onConfirm={handleDeleteCategory}
      />
    </div>
  );
}