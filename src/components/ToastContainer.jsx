import { MdCheckCircle, MdError, MdInfo, MdWarning, MdClose } from "react-icons/md";

const ICONS = {
  success: MdCheckCircle,
  error: MdError,
  warning: MdWarning,
  info: MdInfo,
};

export default function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container" role="region" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.type] || MdInfo;
        return (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <Icon size={18} className="toast-icon" />
            <span className="toast-message">{t.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => onDismiss(t.id)}
              aria-label="Close"
            >
              <MdClose size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}