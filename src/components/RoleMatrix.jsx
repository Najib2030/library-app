import { useTranslation } from "react-i18next";
import { FIELD_ACTIONS, OPTIONAL_FIELDS, PAGE_KEYS } from "../utils/roles.js";

const ACTIONS = ["read", "create", "edit", "delete"];

export default function RoleMatrix({ value, onChange }) {
  const { t } = useTranslation();

  const toggleAccess = (page) => {
    onChange((prev) => ({
      ...prev,
      [page]: { ...prev[page], access: !prev[page].access },
    }));
  };

  const toggleAction = (page, action) => {
    onChange((prev) => ({
      ...prev,
      [page]: {
        ...prev[page],
        actions: {
          ...prev[page].actions,
          [action]: !prev[page].actions[action],
        },
      },
    }));
  };

  const toggleField = (page, field, action) => {
    onChange((prev) => ({
      ...prev,
      [page]: {
        ...prev[page],
        fields: {
          ...prev[page].fields,
          [field]: {
            ...prev[page].fields[field],
            [action]: !prev[page].fields[field][action],
          },
        },
      },
    }));
  };

  return (
    <div className="role-matrix">
      {PAGE_KEYS.map((page) => {
        const pageCfg = value[page];
        if (!pageCfg) return null;
        const fields = OPTIONAL_FIELDS[page] || [];

        return (
          <div key={page} className="role-matrix-block">
            <label className="role-matrix-block-header">
              <input
                type="checkbox"
                checked={pageCfg.access}
                onChange={() => toggleAccess(page)}
              />
              <span>{t(`sidebar.${page}`)}</span>
            </label>

            {pageCfg.access && (
              <div className="role-matrix-block-body">
                <div className="role-matrix-section">
                  <span className="role-matrix-section-label">
                    {t("users.actionsLabel")}
                  </span>
                  <div className="role-matrix-checks">
                    {ACTIONS.map((action) => (
                      <label key={action} className="checkbox">
                        <input
                          type="checkbox"
                          checked={pageCfg.actions[action]}
                          onChange={() => toggleAction(page, action)}
                        />
                        <span>{t(`users.actions.${action}`)}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {fields.length > 0 && (
                  <div className="role-matrix-section">
                    <span className="role-matrix-section-label">
                      {t("users.fieldsLabel")}
                    </span>
                    {fields.map((field) => {
                      const fieldActions =
                        FIELD_ACTIONS[field] || ["view", "create", "edit"];
                      const onlyCreate =
                        fieldActions.length === 1 &&
                        fieldActions[0] === "create";

                      return (
                        <div key={field} className="role-matrix-field">
                          <span className="role-matrix-field-name">
                            {t(`users.fieldNames.${field}`)}
                          </span>
                          <div className="role-matrix-checks">
                            {onlyCreate ? (
                              <label className="checkbox">
                                <input
                                  type="checkbox"
                                  checked={
                                    pageCfg.fields[field]?.create === true
                                  }
                                  onChange={() =>
                                    toggleField(page, field, "create")
                                  }
                                />
                                <span>{t("users.actions.create")}</span>
                              </label>
                            ) : (
                              fieldActions.map((action) => (
                                <label key={action} className="checkbox">
                                  <input
                                    type="checkbox"
                                    checked={
                                      pageCfg.fields[field]?.[action] === true
                                    }
                                    onChange={() =>
                                      toggleField(page, field, action)
                                    }
                                  />
                                  <span>
                                    {t(`users.fieldActions.${action}`)}
                                  </span>
                                </label>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}