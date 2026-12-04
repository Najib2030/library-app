import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

export default function Barcode({
  value,
  height = 48,
  width = 1.6,
  fontSize = 12,
  displayValue = true,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const text = value != null ? String(value).trim() : "";
    if (!text) {
      el.innerHTML = "";
      return;
    }

    try {
      JsBarcode(el, text, {
        format: "CODE128",
        width,
        height,
        displayValue,
        fontSize,
        margin: 4,
        lineColor: "#0f172a",
        background: "transparent",
      });
    } catch {
      // Non-encodable content (e.g. Arabic) — clear silently.
      el.innerHTML = "";
    }
  }, [value, width, height, fontSize, displayValue]);

  return <svg ref={ref} className="barcode-svg" />;
}