import { useTranslation } from "react-i18next";
import { MdDownload } from "react-icons/md";

export default function ExportButton({ rows, columns, filename = "export" }) {
  const { t } = useTranslation();

  const handleExport = async () => {
    if (!rows || rows.length === 0) return;

    const XLSX = await import("xlsx");

    const data = rows.map((r) => {
      const obj = {};
      for (const c of columns) {
        const value = c.format ? c.format(r) : r[c.key];
        obj[c.label] = value ?? "";
      }
      return obj;
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");

    const ts = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, "-");
    XLSX.writeFile(wb, `${filename}-${ts}.xlsx`);
  };

  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={handleExport}
      disabled={!rows || rows.length === 0}
    >
      <MdDownload size={16} aria-hidden="true" />
      {t("common.export")}
    </button>
  );
}