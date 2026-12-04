import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdCloudUpload, MdClose } from "react-icons/md";
import { uploadImage } from "../utils/imgbb.js";

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export default function ImageUploader({ value, onChange, disabled }) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(value || "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  // Keep preview in sync with the parent value (e.g. when opening edit modal).
  useEffect(() => {
    if (!uploading) setPreview(value || "");
  }, [value, uploading]);

  const handleFile = async (file) => {
    setError("");
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError(t("storage.image.errors.notImage"));
      return;
    }
    if (file.size > MAX_SIZE) {
      setError(t("storage.image.errors.tooLarge"));
      return;
    }

    // Instant local preview
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setUploading(true);

    try {
      const url = await uploadImage(file);
      onChange(url);
      setPreview(url);
    } catch (err) {
      console.error(err);
      setError(t("storage.image.errors.uploadFailed"));
      setPreview(value || "");
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localUrl);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = () => {
    setPreview("");
    setError("");
    onChange("");
  };

  return (
    <div className="image-uploader">
      {preview ? (
        <div className="image-preview">
          <img src={preview} alt="preview" />
          {!disabled && !uploading && (
            <button
              type="button"
              className="image-preview-remove"
              onClick={handleRemove}
              title={t("storage.image.remove")}
              aria-label={t("storage.image.remove")}
            >
              <MdClose size={16} />
            </button>
          )}
          {uploading && (
            <div className="image-preview-overlay">
              <span className="spinner" />
            </div>
          )}
        </div>
      ) : (
        <label className={`image-drop ${disabled ? "is-disabled" : ""}`}>
          {uploading ? (
            <span className="spinner" />
          ) : (
            <>
              <MdCloudUpload size={28} aria-hidden="true" />
              <span className="image-drop-label">
                {t("storage.image.choose")}
              </span>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            disabled={disabled || uploading}
            onChange={(e) => handleFile(e.target.files?.[0])}
            hidden
          />
        </label>
      )}
      {error && (
        <div className="alert alert-danger" style={{ marginTop: 8 }}>
          {error}
        </div>
      )}
    </div>
  );
}