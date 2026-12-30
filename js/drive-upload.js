// Fit Me — Client-Side Image Compression & Google Drive Upload Service
// Stores compressed InBody scans (< 500KB) in folder "FitMe_InBody_Scans" on user's Google Drive (2TB Google One).

(function () {
  const FOLDER_NAME = "FitMe_InBody_Scans";
  const MAX_WIDTH = 1200;
  const MAX_BYTES = 500 * 1024; // 500 KB target

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Không thể đọc định dạng ảnh này."));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Lỗi đọc file ảnh."));
      reader.readAsDataURL(file);
    });
  }

  function canvasToBlob(canvas, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const commaIdx = dataUrl.indexOf(",");
        resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
      };
      reader.onerror = () => reject(new Error("Không thể chuyển ảnh sang Base64."));
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Compress an image File/Blob using HTML5 Canvas (maxWidth 1200px, JPEG quality 0.8, target < 500KB).
   */
  async function compressImage(file, opts = {}) {
    const maxWidth = opts.maxWidth || MAX_WIDTH;
    const img = await loadImageFromFile(file);
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    let quality = opts.quality || 0.8;
    let blob = await canvasToBlob(canvas, quality);

    // Step down quality smoothly if still larger than 500KB
    while (blob && blob.size > MAX_BYTES && quality > 0.45) {
      quality = Math.round((quality - 0.1) * 100) / 100;
      blob = await canvasToBlob(canvas, quality);
    }

    if (!blob) throw new Error("Không thể nén ảnh.");
    const base64 = await blobToBase64(blob);
    return {
      blob,
      base64,
      mimeType: "image/jpeg",
      width: w,
      height: h,
      sizeBytes: blob.size,
      quality,
      dataUrl: `data:image/jpeg;base64,${base64}`,
    };
  }

  async function findOrCreateFolder(accessToken, folderName = FOLDER_NAME) {
    const q = encodeURIComponent(
      `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
    );
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!searchRes.ok) {
      const errText = await searchRes.text().catch(() => "");
      const e = new Error(`Google Drive search lỗi (${searchRes.status}): ${errText.slice(0, 120)}`);
      e.status = searchRes.status;
      throw e;
    }
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      return searchData.files[0].id;
    }

    // Create folder
    const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
      }),
    });
    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => "");
      const e = new Error(`Không thể tạo thư mục Drive (${createRes.status}): ${errText.slice(0, 120)}`);
      e.status = createRes.status;
      throw e;
    }
    const created = await createRes.json();
    return created.id;
  }

  /**
   * Multipart upload compressed JPEG Blob to FitMe_InBody_Scans folder on Google Drive.
   */
  async function uploadInBodyScan(blob, fileName, accessToken) {
    if (!accessToken) {
      throw new Error("Thiếu Google Drive access token. Hãy đăng nhập và cấp quyền Google Drive.");
    }
    const folderId = await findOrCreateFolder(accessToken, FOLDER_NAME);
    const metadata = {
      name: fileName || `inbody-${new Date().toISOString().slice(0, 10)}.jpg`,
      parents: [folderId],
    };

    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
    form.append("file", blob);

    const res = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const e = new Error(`Upload Drive thất bại (${res.status}): ${errText.slice(0, 120)}`);
      e.status = res.status;
      throw e;
    }
    const data = await res.json();
    return {
      fileId: data.id,
      name: data.name,
      webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
      folderId,
    };
  }

  function getDriveFileUrl(fileId) {
    return fileId ? `https://drive.google.com/file/d/${fileId}/view` : "";
  }

  window.FitDriveUpload = {
    FOLDER_NAME,
    MAX_WIDTH,
    MAX_BYTES,
    compressImage,
    findOrCreateFolder,
    uploadInBodyScan,
    getDriveFileUrl,
  };
})();
