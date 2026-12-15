import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  db,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "../firebase/config.js";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCategories } from "../hooks/useCategories.js";
import { useCollection } from "../hooks/useCollection.js";
import { SELLER_ROLE_ID } from "../utils/roles.js";
import { formatDH } from "../utils/money.js";
import { useToast } from "../contexts/ToastContext.jsx";
import ChangePasswordModal from "../components/ChangePasswordModal.jsx";
import CategoryFormModal from "../components/CategoryFormModal.jsx";
import DescriptionFormModal from "../components/DescriptionFormModal.jsx";
import ReasonFormModal from "../components/ReasonFormModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";

export default function Settings() {
  const { t } = useTranslation();
  const { userDoc, isMainAdmin } = useAuth();
  const { categories, loading: catsLoading } = useCategories();
  const { data: roles } = useCollection("roles");
  const { data: descriptionTags, loading: descsLoading } =
    useCollection("descriptionTags");
  const toast = useToast();

  const [tab, setTab] = useState("general");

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

  // ---------- Descriptions ----------
  const descriptions = useMemo(
    () =>
      [...descriptionTags].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        })
      ),
    [descriptionTags]
  );

  const [showDescForm, setShowDescForm] = useState(false);
  const [editingDesc, setEditingDesc] = useState(null);
  const [deletingDesc, setDeletingDesc] = useState(null);

  // ---------- Reasons ----------
  const [reasons, setReasons] = useState([]);
  const [reasonsLoading, setReasonsLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "settings", "main"),
      (snap) => {
        if (snap.exists()) {
          setReasons(snap.data().reasons || []);
        } else {
          setReasons([]);
        }
        setReasonsLoading(false);
      },
      (err) => {
        console.error("Load reasons failed:", err);
        setReasonsLoading(false);
      }
    );
    return unsub;
  }, []);

  const [showReasonForm, setShowReasonForm] = useState(false);
  const [editingReason, setEditingReason] = useState(null);
  const [deletingReason, setDeletingReason] = useState(null);

  // ---------- Shared delete busy state ----------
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

  const handleDeleteDescription = async () => {
    if (!deletingDesc) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "descriptionTags", deletingDesc.id));
      toast.success(t("settings.descriptions.deleted"));
      setDeletingDesc(null);
    } catch (err) {
      console.error("Delete description failed:", err);
      toast.error(t("settings.descriptions.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteReason = async () => {
    if (deletingReason == null) return;
    setDeleting(true);
    try {
      const newReasons = reasons.filter((r) => r !== deletingReason);
      await setDoc(
        doc(db, "settings", "main"),
        { reasons: newReasons, updatedAt: serverTimestamp() },
        { merge: true }
      );
      toast.success(t("settings.reasons.deleted"));
      setDeletingReason(null);
    } catch (err) {
      console.error("Delete reason failed:", err);
      toast.error(t("settings.reasons.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  // ---------- Caisse initial (main admin only) ----------
  const [caisseInitial, setCaisseInitial] = useState("");
  const [caisseLoading, setCaisseLoading] = useState(true);
  const [caisseSaving, setCaisseSaving] = useState(false);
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
    setCaisseErr("");
    const num = Number(caisseInitial);
    if (!Number.isFinite(num) || num < 0) {
      setCaisseErr(t("settings.caisse.errors.invalid"));
      return;
    }

    setCaisseSaving(true);
    try {
      const settingsRef = doc(db, "settings", "main");
      const caisseRef = doc(db, "caisse", "main");

      await runTransaction(db, async (tx) => {
        const caisseSnap = await tx.get(caisseRef);
        const settingsSnap = await tx.get(settingsRef);

        const settingsData = settingsSnap.exists()
          ? settingsSnap.data()
          : {};
        const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};

        // Same precedence caisse.js uses: caisse.initialValue, else settings fallback.
        const oldInitial =
          caisseData.initialValue != null
            ? Number(caisseData.initialValue)
            : Number(settingsData.caisseInitial) || 0;

        const currentBalance =
          caisseData.balance != null
            ? Number(caisseData.balance)
            : oldInitial;

        // Apply only the delta so existing transactions are preserved.
        const newBalance = currentBalance + (num - oldInitial);

        tx.set(
          settingsRef,
          {
            caisseInitial: num,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        tx.set(
          caisseRef,
          {
            initialValue: num,
            balance: newBalance,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      toast.success(t("settings.caisse.saved"));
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

      {/* Tabs */}
      <div className="tabs">
        <button
          type="button"
          className={`tab-button ${tab === "general" ? "is-active" : ""}`}
          onClick={() => setTab("general")}
        >
          {t("settings.tabs.general")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "categories" ? "is-active" : ""}`}
          onClick={() => setTab("categories")}
        >
          {t("settings.tabs.categories")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "descriptions" ? "is-active" : ""}`}
          onClick={() => setTab("descriptions")}
        >
          {t("settings.tabs.descriptions")}
        </button>
        <button
          type="button"
          className={`tab-button ${tab === "reasons" ? "is-active" : ""}`}
          onClick={() => setTab("reasons")}
        >
          {t("settings.tabs.reasons")}
        </button>
      </div>

      {/* ============ GENERAL ============ */}
      {tab === "general" && (
        <>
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

          {isMainAdmin && (
            <section className="card settings-section">
              <h2 className="settings-section-title">
                {t("settings.caisse.title")}
              </h2>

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
        </>
      )}

      {/* ============ CATEGORIES ============ */}
      {tab === "categories" && (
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
      )}

      {/* ============ DESCRIPTIONS ============ */}
      {tab === "descriptions" && (
        <section className="card settings-section">
          <div className="card-header">
            <h2 className="settings-section-title" style={{ marginBottom: 0 }}>
              {t("settings.descriptions.title")}
            </h2>
            {isMainAdmin && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingDesc(null);
                  setShowDescForm(true);
                }}
              >
                + {t("settings.descriptions.add")}
              </button>
            )}
          </div>

          {descsLoading ? (
            <div className="category-empty">
              <span className="spinner" />
            </div>
          ) : descriptions.length === 0 ? (
            <div className="category-empty">
              {t("settings.descriptions.empty")}
            </div>
          ) : (
            <div className="category-list">
              {descriptions.map((d) => (
                <div key={d.id} className="category-row">
                  <span className="category-name">{d.name || "—"}</span>
                  {isMainAdmin && (
                    <div className="category-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditingDesc(d);
                          setShowDescForm(true);
                        }}
                      >
                        {t("common.edit")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-danger"
                        onClick={() => setDeletingDesc(d)}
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
      )}

      {/* ============ REASONS ============ */}
      {tab === "reasons" && (
        <section className="card settings-section">
          <div className="card-header">
            <h2 className="settings-section-title" style={{ marginBottom: 0 }}>
              {t("settings.reasons.title")}
            </h2>
            {isMainAdmin && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingReason(null);
                  setShowReasonForm(true);
                }}
              >
                + {t("settings.reasons.add")}
              </button>
            )}
          </div>

          {reasonsLoading ? (
            <div className="category-empty">
              <span className="spinner" />
            </div>
          ) : reasons.length === 0 ? (
            <div className="category-empty">
              {t("settings.reasons.empty")}
            </div>
          ) : (
            <div className="category-list">
              {reasons.map((r) => (
                <div key={r} className="category-row">
                  <span className="category-name">{r}</span>
                  {isMainAdmin && (
                    <div className="category-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditingReason(r);
                          setShowReasonForm(true);
                        }}
                      >
                        {t("common.edit")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-danger"
                        onClick={() => setDeletingReason(r)}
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

      {showDescForm && (
        <DescriptionFormModal
          description={editingDesc}
          allDescriptions={descriptions}
          onClose={() => {
            setShowDescForm(false);
            setEditingDesc(null);
          }}
          onSuccess={() => {
            toast.success(
              editingDesc
                ? t("settings.descriptions.updated")
                : t("settings.descriptions.created")
            );
            setShowDescForm(false);
            setEditingDesc(null);
          }}
        />
      )}

      {showReasonForm && (
        <ReasonFormModal
          reason={editingReason}
          allReasons={reasons}
          onClose={() => {
            setShowReasonForm(false);
            setEditingReason(null);
          }}
          onSuccess={() => {
            toast.success(
              editingReason
                ? t("settings.reasons.updated")
                : t("settings.reasons.created")
            );
            setShowReasonForm(false);
            setEditingReason(null);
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

      <ConfirmDialog
        open={!!deletingDesc}
        title={t("settings.descriptions.deleteTitle")}
        message={t("settings.descriptions.deleteWarning", {
          name: deletingDesc?.name ?? "",
        })}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingDesc(null))}
        onConfirm={handleDeleteDescription}
      />

      <ConfirmDialog
        open={deletingReason !== null}
        title={t("settings.reasons.deleteTitle")}
        message={t("settings.reasons.deleteWarning", {
          name: deletingReason ?? "",
        })}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingReason(null))}
        onConfirm={handleDeleteReason}
      />
    </div>
  );
}