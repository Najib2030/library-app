import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdClose } from "react-icons/md";

export default function InstallPrompt() {
  const { t } = useTranslation();
  const [promptEvent, setPromptEvent] = useState(null);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem("pwa-install-dismissed") === "1"
  );

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setPromptEvent(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!promptEvent || dismissed) return null;

  const handleInstall = async () => {
    try {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setPromptEvent(null);
      }
    } catch (err) {
      console.error("Install prompt failed:", err);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem("pwa-install-dismissed", "1");
    setDismissed(true);
  };

  return (
    <div className="install-prompt" role="region" aria-label="Install app">
      <div className="install-prompt-text">
        <strong>{t("pwa.installTitle")}</strong>
        <span className="text-muted text-sm">{t("pwa.installSubtitle")}</span>
      </div>
      <div className="install-prompt-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleInstall}
        >
          {t("pwa.install")}
        </button>
        <button
          type="button"
          className="install-prompt-dismiss"
          onClick={handleDismiss}
          aria-label={t("pwa.dismiss")}
        >
          <MdClose size={16} />
        </button>
      </div>
    </div>
  );
}