// Fit Me — Gemini Vision API Service + Manual JSON Fallback Parser
// Primary: gemini-2.5-flash (Google AI Studio Free Tier) with responseMimeType: "application/json"
// Fallback: Paste JSON extracted from Gemini Pro web/app

(function () {
  const API_KEY_STORAGE = "fit_me_gemini_api_key";
  const DEFAULT_MODEL = "gemini-2.5-flash";

  const INBODY_PROMPT = `Bạn là hệ thống OCR trích xuất chỉ số phiếu InBody (InBody 270 / 370 / 570 / 770).
Hãy đọc ảnh phiếu InBody và trả về DUY NHẤT một JSON object đúng schema sau.
QUY TẮC QUAN TRỌNG:
- Trường nào bị mờ, bị cắt hoặc không có trên phiếu -> bắt buộc trả về null.
- TUYỆT ĐỐI KHÔNG tự bịa hoặc ước lượng số liệu.
- Đơn vị: cân nặng / cơ / mỡ dùng kg, chiều cao cm, tỷ lệ mỡ dùng %, BMR và calories dùng kcal, ngày theo YYYY-MM-DD.

Schema bắt buộc:
{
  "scan_date": "YYYY-MM-DD",
  "inbody_score": null,
  "weight_kg": null,
  "smm_kg": null,
  "body_fat_mass_kg": null,
  "pbf_pct": null,
  "bmr_kcal": null,
  "visceral_fat_level": null,
  "whr": null,
  "recommended_calorie_intake": null,
  "weight_control": { "target_weight_kg": null, "fat_control_kg": null, "muscle_control_kg": null },
  "segmental_lean": { "left_arm": null, "right_arm": null, "trunk": null, "left_leg": null, "right_leg": null },
  "segmental_fat":  { "left_arm": null, "right_arm": null, "trunk": null, "left_leg": null, "right_leg": null }
}`;

  function getAppKey() {
    try {
      return String(window.FIT_ME_GEMINI_API_KEY || "").trim();
    } catch {
      return "";
    }
  }

  function getUserKey() {
    try {
      return String(localStorage.getItem(API_KEY_STORAGE) || "").trim();
    } catch {
      return "";
    }
  }

  function getApiKey() {
    return getAppKey() || getUserKey();
  }

  function hasAppKey() {
    return Boolean(getAppKey());
  }

  function setApiKey(key) {
    try {
      const clean = String(key || "").trim();
      if (clean) localStorage.setItem(API_KEY_STORAGE, clean);
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch {}
  }

  /**
   * Robust parser for JSON pasted from Gemini Pro web/app (handles markdown ```json fences).
   */
  function parseManualJson(rawText) {
    let text = String(rawText || "").trim();
    if (!text) throw new Error("Vui lòng dán JSON kết quả từ Gemini.");

    // Strip markdown code fences if present
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    // If surrounded by prose, extract first {...} block
    if (!text.startsWith("{")) {
      const first = text.indexOf("{");
      const last = text.lastIndexOf("}");
      if (first >= 0 && last > first) {
        text = text.slice(first, last + 1);
      }
    }

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("JSON không hợp lệ. Hãy kiểm tra lại dấu ngoặc và dấu phẩy.");
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Dữ liệu phải là một JSON object.");
    }

    return window.FitInBodyEngine ? window.FitInBodyEngine.normalizeScanRecord(parsed) : parsed;
  }

  /**
   * Call Gemini Vision API (gemini-2.5-flash) with base64 JPEG image and structured JSON output.
   */
  async function extractInBodyFromImage(base64Jpeg, mimeType = "image/jpeg", apiKeyOverride = null) {
    const apiKey = String(apiKeyOverride || getApiKey() || "").trim();
    if (!apiKey) {
      throw new Error("AI scanning is not set up yet. Open Advanced options below to add a key or import data.");
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
      contents: [
        {
          parts: [
            { text: INBODY_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Jpeg,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = (errData && errData.error && errData.error.message) || `HTTP ${res.status}`;
      throw new Error(`Gemini Vision lỗi: ${msg}`);
    }

    const data = await res.json();
    const rawText =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;

    if (!rawText) {
      throw new Error("Could not read the photo clearly. Please retake in better lighting or enter values manually.");
    }

    return parseManualJson(rawText);
  }

  function getCopyablePrompt() {
    return INBODY_PROMPT;
  }

  window.FitGeminiVision = {
    DEFAULT_MODEL,
    getApiKey,
    getUserKey,
    hasAppKey,
    setApiKey,
    parseManualJson,
    extractInBodyFromImage,
    getCopyablePrompt,
  };
})();
