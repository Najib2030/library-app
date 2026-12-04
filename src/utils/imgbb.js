/**
 * Upload a file to ImgBB and return the public image URL.
 * Requires VITE_IMGBB_KEY in .env.
 *
 * @param {File} file
 * @returns {Promise<string>} the hosted URL
 */
export async function uploadImage(file) {
  const key = import.meta.env.VITE_IMGBB_KEY;
  if (!key) throw new Error("Missing VITE_IMGBB_KEY in .env");
  if (!file) throw new Error("No file provided");

  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${key}`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(`ImgBB upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  if (!json.success || !json.data?.url) {
    const msg = json?.error?.message || "ImgBB upload failed";
    throw new Error(msg);
  }

  return json.data.url;
}