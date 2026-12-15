import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MdBackspace } from "react-icons/md";

const DIGITS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0"];

export default function POSNumericPad({
  title,
  initialValue,
  allowDecimal = false,
  min = null,
  max = null,
  onValidate,
  onCancel,
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(
    initialValue != null ? String(initialValue) : ""
  );

  const append = (d) => {
    setValue((v) => {
      if (d === ".") {
        if (!allowDecimal) return v;
        if (v.includes(".")) return v;
        if (!v) return "0.";
        return v + ".";
      }
      // limit total length
      if (v.length >= 12) return v;
      // limit decimals to 2 for money
      if (allowDecimal && v.includes(".")) {
        const [, dec] = v.split(".");
        if (dec && dec.length >= 2) return v;
      }
      if (v === "0") return d;
      return v + d;
    });
  };

  const backspace = () => setValue((v) => v.slice(0, -1));
  const clear = () => setValue("");

  const display = value || "0";

  const commit = () => {
    let n = parseFloat(value);
    if (Number.isNaN(n)) n = 0;
    if (allowDecimal) n = Math.round(n * 100) / 100;
    else n = Math.trunc(n);
    if (min != null && n < min) n = min;
    if (max != null && n > max) n = max;
    onValidate(n);
  };

  return (
    <div className="pos-numpad-backdrop">
      <div className="pos-numpad">
        <div className="pos-numpad-header">
          <span className="pos-numpad-title">{title}</span>
        </div>

        <div className="pos-numpad-display">{display}</div>

        {max != null && (
          <div className="pos-numpad-max">
            {t("pos.numpad.max", { max })}
          </div>
        )}

        <div className="pos-numpad-grid">
          {DIGITS.slice(0, 9).map((d) => (
            <button
              key={d}
              type="button"
              className="pos-numpad-key"
              onClick={() => append(d)}
            >
              {d}
            </button>
          ))}
          {/* <button
            type="button"
            className="pos-numpad-key pos-numpad-key-clear"
            onClick={clear}
          >
            C
          </button> */}
          <button
            type="button"
            className="pos-numpad-key"
            onClick={() => append("0")}
          >
            0
          </button>
          {allowDecimal ? (
            <button
              type="button"
              className="pos-numpad-key"
              onClick={() => append(".")}
            >
              .
            </button>
          ) : (
            <button
              type="button"
              className="pos-numpad-key pos-numpad-key-backspace"
              onClick={backspace}
            >
              <MdBackspace size={22} />
            </button>
          )}
          {allowDecimal && (
            <button
              type="button"
              className="pos-numpad-key pos-numpad-key-backspace"
              onClick={backspace}
            >
              <MdBackspace size={22} />
            </button>
          )}
        </div>

        <div className="pos-numpad-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            {t("pos.numpad.cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={commit}
          >
            {t("pos.numpad.validate")}
          </button>
        </div>
      </div>
    </div>
  );
}