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
  "segmental_lean_pct": { "left_arm": null, "right_arm": null, "trunk": null, "left_leg": null, "right_leg": null },
  "segmental_fat":  { "left_arm": null, "right_arm": null, "trunk": null, "left_leg": null, "right_leg": null },
  "segmental_fat_pct": { "left_arm": null, "right_arm": null, "trunk": null, "left_leg": null, "right_leg": null }
}
(Lưu ý: segmental_lean_pct / segmental_fat_pct là dòng % so với chuẩn ở ngay dưới số kg trong bảng Segmental Lean / Fat Analysis — ví dụ 102.4 hoặc 89.5; không đọc được thì để null.)`;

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

  /**
   * Call Gemini Flash to produce personalized workout recommendations using ONLY real Fit Me exercise IDs.
   */
  async function suggestExercisesWithAI({ scan, analysis, availableExercises = [], sessions = [], lang = "vi", apiKeyOverride = null }) {
    const apiKey = String(apiKeyOverride || getApiKey() || "").trim();
    if (!apiKey) {
      throw new Error("AI Coach needs a Gemini API key. Configure it in Scan InBody -> Advanced options.");
    }
    const compactLib = availableExercises.slice(0, 140).map((e) => ({
      id: e.id,
      name: e.name,
      focus: e.focusArea,
      eq: e.equipment,
    }));
    const validIds = new Set(compactLib.map((e) => e.id));
    const compactSessions = sessions.slice(0, 12).map((s) => ({
      id: s.id,
      name: s.name,
      focus: s.focusAreas || s.focus || [],
    }));
    const langInstruction = lang === "vi" ? "Write summary, focus_plan, and reason in natural Vietnamese." : "Write summary, focus_plan, and reason in concise English.";
    const prompt = `You are a practical strength & conditioning coach inside the Fit Me app.
Analyze this user's InBody metrics & triggered rules, then pick 3–5 concrete exercise additions/swaps strictly from the provided library IDs.
${langInstruction}
STRICT RULE: Every "exercise_id" MUST be an EXACT match from available_exercises. NEVER invent IDs.

InBody Summary:
${JSON.stringify({ metrics: scan.metrics || scan, weight_control: scan.weight_control, segmental_lean: scan.segmental_lean, segmental_lean_pct: scan.segmental_lean_pct, segmental_fat: scan.segmental_fat, analysis_ratios: { leg_pct: analysis.leg_imbalance_pct, arm_pct: analysis.arm_imbalance_pct, trunk_fat_ratio: analysis.trunk_fat_ratio, smm_ratio: analysis.smm_ratio, upper_lower: analysis.upper_lower_ratio }, suggested_goal: analysis.suggested_goal })}

User Sessions:
${JSON.stringify(compactSessions)}

available_exercises:
${JSON.stringify(compactLib)}

Return ONLY valid JSON matching:
{
  "summary": "2-sentence overview of their physique priorities",
  "focus_plan": "1 short 4-week priority tip",
  "recommendations": [
    { "exercise_id": "exact-id", "session_id": "matching-session-id-or-null", "session_name": "session name", "sets_reps": "3x10", "reason": "short concrete reason linked to their numbers" }
  ]
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.25 },
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = (errData && errData.error && errData.error.message) || `HTTP ${res.status}`;
      throw new Error(`AI Coach lỗi: ${msg}`);
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = parseManualJson(rawText);
    const exById = new Map(compactLib.map((e) => [e.id, e]));
    const recs = (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
      .filter((r) => r && validIds.has(r.exercise_id))
      .map((r) => ({
        ...r,
        exercise_name: exById.get(r.exercise_id)?.name || r.exercise_id,
      }));
    return {
      summary: String(parsed.summary || ""),
      focus_plan: String(parsed.focus_plan || ""),
      recommendations: recs,
      generated_at: new Date().toISOString(),
    };
  }

  /**
   * Estimate Vietnamese/gym meal macros & CO2e from free-text description and/or photo via Gemini Flash.
   */
  async function estimateMealWithAI({ text = "", imageBase64 = null, mimeType = "image/jpeg", lang = "vi", apiKeyOverride = null }) {
    const apiKey = String(apiKeyOverride || getApiKey() || "").trim();
    if (!apiKey) {
      throw new Error("AI Quick-Log needs a Gemini API key. Configure it in Scan InBody -> Advanced options.");
    }
    const cleanText = String(text || "").trim();
    if (!cleanText && !imageBase64) {
      throw new Error("Enter a dish description or attach a photo.");
    }
    const prompt = `You are a Vietnamese & sports nutritionist. Estimate realistic nutritional values and carbon footprint (kg CO2e, Poore & Nemecek reference) for this meal/dish.
User description: "${cleanText || "(analyze attached photo)"}"
Return ONLY valid JSON:
{
  "name": "Vietnamese dish name (short, e.g. Phở bò tái nạm)",
  "name_en": "English dish name",
  "category": "meat_red | meat_white | seafood | plant_protein | carb | veg_fruit | dairy | supplement",
  "serving_label": "e.g. 1 tô vừa / 1 dĩa / 1 ổ",
  "estimated_weight_g": 450,
  "kcal": 480,
  "p": 28.0,
  "c": 58.0,
  "f": 14.0,
  "fiber": 2.5,
  "co2e": 2.1,
  "note": "1 short assumption note in ${lang === "vi" ? "Vietnamese" : "English"}"
}
Rules: values (kcal, p, c, f, fiber, co2e) are for the FULL serving (estimated_weight_g), never negative, realistic Vietnamese portion sizes.`;

    const parts = [{ text: prompt }];
    if (imageBase64) {
      parts.push({ inline_data: { mime_type: mimeType, data: imageBase64 } });
    }
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = (errData && errData.error && errData.error.message) || `HTTP ${res.status}`;
      throw new Error(`AI Quick-Log lỗi: ${msg}`);
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = parseManualJson(rawText);
    const w = Math.max(10, Number(parsed.estimated_weight_g) || 100);
    return {
      name: String(parsed.name || cleanText || "Meal").trim(),
      name_en: String(parsed.name_en || parsed.name || cleanText || "Meal").trim(),
      category: String(parsed.category || "carb"),
      serving_label: String(parsed.serving_label || `${w}g`),
      estimated_weight_g: Math.round(w),
      kcal: Math.max(0, Math.round(Number(parsed.kcal) || 0)),
      p: Math.max(0, Math.round((Number(parsed.p) || 0) * 10) / 10),
      c: Math.max(0, Math.round((Number(parsed.c) || 0) * 10) / 10),
      f: Math.max(0, Math.round((Number(parsed.f) || 0) * 10) / 10),
      fiber: Math.max(0, Math.round((Number(parsed.fiber) || 0) * 10) / 10),
      co2e: Math.max(0, Math.round((Number(parsed.co2e) || 0) * 100) / 100),
      note: String(parsed.note || ""),
    };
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
    suggestExercisesWithAI,
    estimateMealWithAI,
    getCopyablePrompt,
  };
})();
