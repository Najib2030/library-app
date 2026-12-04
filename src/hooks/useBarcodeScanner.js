import { useEffect } from "react";

/**
 * Global HID barcode scanner listener.
 * - Only captures keys when focus is NOT in an input/textarea/select.
 * - Flushes the buffer on Enter.
 * - Ignores buffers shorter than `minLength` or older than `timeout` ms.
 *
 * @param {object} opts
 * @param {(code: string) => void} opts.onScan
 * @param {boolean} [opts.enabled=true]
 * @param {number} [opts.minLength=3]
 * @param {number} [opts.timeout=120]
 */
export function useBarcodeScanner({
  onScan,
  enabled = true,
  minLength = 3,
  timeout = 120,
}) {
  useEffect(() => {
    if (!enabled) return;

    let buffer = "";
    let lastKeyTime = 0;

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        e.target?.isContentEditable
      ) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > timeout) buffer = "";
      lastKeyTime = now;

      if (e.key === "Enter") {
        if (buffer.length >= minLength) {
          const code = buffer;
          buffer = "";
          e.preventDefault();
          e.stopPropagation();
          try {
            onScan(code);
          } catch (err) {
            console.error("Barcode onScan failed:", err);
          }
        } else {
          buffer = "";
        }
        return;
      }

      if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onScan, enabled, minLength, timeout]);
}