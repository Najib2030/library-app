import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { deleteDoc, doc, db } from "../firebase/config.js";
import { useLang } from "../contexts/LangContext.jsx";
import { useCollection } from "../hooks/useCollection.js";
import { formatDate } from "../utils/dates.js";
import FiltersBar, { FilterGroup } from "../components/FiltersBar.jsx";
import CreateRoleModal from "../components/CreateRoleModal.jsx";
import CreateUserModal from "../components/CreateUserModal.jsx";
import EditUserRoleModal from "../components/EditUserRoleModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { SELLER_ROLE_ID } from "../utils/roles.js";
import { useToast } from "../contexts/ToastContext.jsx";
import ExportButton from "../components/ExportButton.jsx";

export default function Users() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const toast = useToast();

  const { data: users, loading: usersLoading } = useCollection("users");
  const { data: roles } = useCollection("roles");

  // ---------- Filters ----------
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // ---------- Modals ----------
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // ---------- Derived ----------
  const roleNameMap = useMemo(() => {
    const m = {};
    for (const r of roles) m[r.id] = r.name;
    return m;
  }, [roles]);

  const roleLabel = (u) => {
    if (u.isMainAdmin) return t("users.mainAdmin");
    if (u.roleId === SELLER_ROLE_ID) return t("users.sellerRole");
    return roleNameMap[u.roleId] || "—";
  };

  const filtered = useMemo(() => {
    let list = [...users];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((u) => (u.username || "").toLowerCase().includes(q));
    }

    if (roleFilter !== "all") {
      if (roleFilter === "main-admin") list = list.filter((u) => u.isMainAdmin);
      else if (roleFilter === SELLER_ROLE_ID)
        list = list.filter((u) => !u.isMainAdmin && u.roleId === SELLER_ROLE_ID);
      else
        list = list.filter((u) => !u.isMainAdmin && u.roleId === roleFilter);
    }

    if (dateFrom || dateTo) {
      list = list.filter((u) => {
        const d = u.createdAt?.toDate?.();
        if (!d) return false;
        if (dateFrom) {
          const f = new Date(dateFrom + "T00:00:00");
          if (d < f) return false;
        }
        if (dateTo) {
          const end = new Date(dateTo + "T23:59:59.999");
          if (d > end) return false;
        }
        return true;
      });
    }

    list.sort((a, b) => {
      if (a.isMainAdmin && !b.isMainAdmin) return -1;
      if (!a.isMainAdmin && b.isMainAdmin) return 1;
      const ta = a.createdAt?.toDate?.()?.getTime() || 0;
      const tb = b.createdAt?.toDate?.()?.getTime() || 0;
      return tb - ta;
    });

    return list;
  }, [users, search, roleFilter, dateFrom, dateTo]);

  const handleDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "users", deletingUser.id));
      toast.success(t("users.userDeleted"));
      setDeletingUser(null);
    } catch (err) {
      console.error("Delete user failed:", err);
      toast.error(t("users.errors.generic"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("users.title")}</h1>
        <div className="flex gap-2 flex-wrap">
          <ExportButton
            rows={filtered}
            columns={[
              { key: "username", label: t("users.columns.username") },
              {
                key: "role",
                label: t("users.columns.role"),
                format: (u) => roleLabel(u),
              },
              {
                key: "createdAt",
                label: t("users.columns.createdAt"),
                format: (u) => formatDate(u.createdAt, lang),
              },
            ]}
            filename="users"
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowCreateRole(true)}
          >
            {t("users.createRole")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateUser(true)}
          >
            {t("users.createUser")}
          </button>
        </div>
      </div>

      <FiltersBar>
        <FilterGroup label={t("common.search")}>
          <input
            className="input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("users.columns.username")}
          />
        </FilterGroup>

        <FilterGroup label={t("users.columns.role")}>
          <select
            className="select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">{t("common.all")}</option>
            <option value="main-admin">{t("users.mainAdmin")}</option>
            <option value={SELLER_ROLE_ID}>{t("users.sellerRole")}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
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
        {usersLoading ? (
          <div className="table-empty">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">{t("common.noData")}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("users.columns.username")}</th>
                <th>{t("users.columns.role")}</th>
                <th>{t("users.columns.createdAt")}</th>
                <th>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="text-bold">{u.username || "—"}</td>
                  <td>
                    <span className="badge badge-muted">{roleLabel(u)}</span>
                  </td>
                  <td className="text-sm text-muted">
                    {formatDate(u.createdAt, lang)}
                  </td>
                  <td>
                    {u.isMainAdmin ? (
                      <span className="text-muted text-xs">—</span>
                    ) : (
                      <div className="flex gap-1 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingUser(u)}
                        >
                          {t("users.editRole")}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-danger"
                          onClick={() => setDeletingUser(u)}
                        >
                          {t("common.delete")}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreateRole && (
        <CreateRoleModal
          onClose={() => setShowCreateRole(false)}
          onSuccess={() => {
            setShowCreateRole(false);
            toast.success(t("users.roleCreated"));
          }}
        />
      )}

      {showCreateUser && (
        <CreateUserModal
          roles={roles}
          onClose={() => setShowCreateUser(false)}
          onSuccess={() => {
            setShowCreateUser(false);
            toast.success(t("users.userCreated"));
          }}
        />
      )}

      {editingUser && (
        <EditUserRoleModal
          user={editingUser}
          roles={roles}
          onClose={() => setEditingUser(null)}
          onSuccess={() => {
            setEditingUser(null);
            toast.success(t("users.userUpdated"));
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingUser}
        title={t("users.deleteUserTitle")}
        message={t("users.deleteUserWarning")}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onCancel={() => (deleting ? null : setDeletingUser(null))}
        onConfirm={handleDelete}
      />
    </div>
  );
}