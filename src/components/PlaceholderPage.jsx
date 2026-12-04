import { useTranslation } from "react-i18next";

export default function PlaceholderPage({ titleKey }) {
  const { t } = useTranslation();
  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t(titleKey)}</h1>
      </div>
      <div className="card">
        <p className="text-muted">
          {t("common.comingLater", "This page will be built in a later step.")}
        </p>
      </div>
    </div>
  );
}