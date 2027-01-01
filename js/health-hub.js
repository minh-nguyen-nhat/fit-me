// Fit Me — Holistic Health Hub (Hydration, Readiness/Sleep/Pain, Body Measurements,
// Outdoor Run Quick-Log + GPX Import, Shoe Mileage, and Calisthenics Skill Trees)
(function () {
  const Storage = window.FitStorage;

  function isVi() {
    return Boolean(window.FitI18n && window.FitI18n.isVi());
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function defaultWaterGoalMl(state) {
    const w =
      (state.nutrition && state.nutrition.profile && Number(state.nutrition.profile.weight_kg)) || 70;
    const raw = Math.round((Math.max(45, Math.min(130, w)) * 38) / 100) * 100;
    return Math.max(2000, Math.min(4500, raw));
  }

  function ensureHealthLog(state, isoDate = Storage.todayIsoDate()) {
    if (!state.healthLogs || typeof state.healthLogs !== "object") state.healthLogs = {};
    if (!state.healthLogs[isoDate]) {
      state.healthLogs[isoDate] = {
        waterMl: 0,
        waterGoalMl: defaultWaterGoalMl(state),
        sleepHours: null,
        readiness: null,
        soreness: [],
        painNote: "",
      };
    }
    const entry = state.healthLogs[isoDate];
    if (!entry.waterGoalMl) entry.waterGoalMl = defaultWaterGoalMl(state);
    if (!Array.isArray(entry.soreness)) entry.soreness = [];
    return entry;
  }

  const SORENESS_AREAS = [
    { id: "knees", en: "Knees", vi: "Gối" },
    { id: "shoulders", en: "Shoulders", vi: "Vai" },
    { id: "lower_back", en: "Lower Back", vi: "Lưng dưới" },
    { id: "hamstrings", en: "Hamstrings", vi: "Đùi sau" },
    { id: "calves", en: "Calves / Achilles", vi: "Bắp chân / Gót" },
    { id: "elbows", en: "Elbows", vi: "Khuỷu tay" },
    { id: "wrists", en: "Wrists", vi: "Cổ tay" },
    { id: "hips", en: "Hips", vi: "Hông" },
  ];

  function soreLabel(id) {
    const found = SORENESS_AREAS.find((a) => a.id === id);
    if (!found) return id;
    return isVi() ? found.vi : found.en;
  }

  const READINESS_META = {
    1: { icon: "🪫", en: "Exhausted", vi: "Kiệt sức", color: "#f43f5e" },
    2: { icon: "😮‍💨", en: "Fatigued", vi: "Mệt mỏi", color: "#f97316" },
    3: { icon: "🙂", en: "Okay", vi: "Ổn", color: "#eab308" },
    4: { icon: "💪", en: "Strong", vi: "Sung sức", color: "#22c55e" },
    5: { icon: "🔥", en: "Peak", vi: "Đỉnh cao", color: "#a3e635" },
  };

  // =========================================================================
  // 1. COMPACT DAILY CHECK-IN & HYDRATION CARD (Gym-First Plan View)
  // =========================================================================
  function renderCompactStatusStripHtml(state, isoDate = Storage.todayIsoDate()) {
    const log = ensureHealthLog(state, isoDate);
    const rMeta = log.readiness ? READINESS_META[log.readiness] : null;
    const soreNames = (log.soreness || []).map(soreLabel);
    const waterL = ((Number(log.waterMl) || 0) / 1000).toFixed(1).replace(/\.0$/, "");
    const goalL = ((Number(log.waterGoalMl) || 2500) / 1000).toFixed(1).replace(/\.0$/, "");
    const hasCheckin = Boolean(rMeta || log.sleepHours != null || soreNames.length);

    const pills = [];
    if (rMeta) {
      pills.push(
        `<button type="button" class="status-pill-btn" data-open-readiness-alt style="border-color:${rMeta.color}44;color:${rMeta.color}">` +
          `${rMeta.icon} ${isVi() ? "Thể lực" : "Readiness"} <strong>${log.readiness}/5</strong>` +
          `</button>`
      );
    }
    if (log.sleepHours != null) {
      pills.push(
        `<button type="button" class="status-pill-btn" data-open-readiness-alt>` +
          `😴 ${isVi() ? "Ngủ" : "Sleep"} <strong>${log.sleepHours}h</strong>` +
          `</button>`
      );
    }
    if (soreNames.length) {
      const sorePreview = `${soreNames.slice(0, 2).join(", ")}${soreNames.length > 2 ? ` +${soreNames.length - 2}` : ""}`;
      pills.push(
        `<button type="button" class="status-pill-btn is-warn" data-open-readiness-alt>` +
          `🩹 ${isVi() ? "Đau:" : "Sore:"} ${esc(sorePreview)}` +
          `</button>`
      );
    }

    return `
      <div class="daily-status-strip">
        <div class="daily-checkin-head">
          <button type="button" class="daily-checkin-title-btn" id="btn-open-readiness" title="${esc(isVi() ? "Cập nhật thể lực, giấc ngủ & vùng đau mỏi" : "Update readiness, sleep & soreness")}">
            <span>⚡ ${isVi() ? "Check-in hôm nay" : "Daily Check-in"}</span>
            <span class="daily-checkin-edit-hint">${hasCheckin ? "✎" : "+"}</span>
          </button>
          <div class="daily-checkin-water">
            <button type="button" class="status-pill-btn is-water" data-open-readiness-alt title="${esc(isVi() ? "Chạm để chỉnh mục tiêu nước" : "Tap to adjust hydration goal")}">
              💧 <strong>${waterL}</strong>/${goalL}L
            </button>
            <button type="button" class="btn btn-secondary btn-sm status-water-quick" data-water-delta="250" title="${esc(isVi() ? "Thêm nhanh 250ml nước" : "Quick add 250ml water")}">+250ml</button>
          </div>
        </div>
        ${
          hasCheckin
            ? `<div class="status-strip-pills">${pills.join("")}</div>`
            : `<button type="button" class="daily-checkin-empty-btn" data-open-readiness-alt>
                 <span>${isVi() ? "Chấm nhanh thể lực, giấc ngủ & vùng đau mỏi trước khi tập" : "Log today's readiness, sleep & sore spots before training"}</span>
                 <span aria-hidden="true">→</span>
               </button>`
        }
      </div>
    `;
  }

  function renderDailyHealthCardHtml(state, isoDate = Storage.todayIsoDate()) {
    const log = ensureHealthLog(state, isoDate);
    const pct = Math.min(100, Math.round(((Number(log.waterMl) || 0) / Math.max(500, log.waterGoalMl)) * 100));
    const rMeta = log.readiness ? READINESS_META[log.readiness] : null;
    const soreNames = (log.soreness || []).map(soreLabel);

    const checkinSummary =
      log.sleepHours != null || rMeta || soreNames.length
        ? `<div class="health-chips-row">
             ${log.sleepHours != null ? `<span class="health-chip">😴 <strong>${log.sleepHours}h</strong> ${isVi() ? "ngủ" : "sleep"}</span>` : ""}
             ${rMeta ? `<span class="health-chip" style="border-color:${rMeta.color}55;color:${rMeta.color}">${rMeta.icon} <strong>${log.readiness}/5</strong> ${esc(isVi() ? rMeta.vi : rMeta.en)}</span>` : ""}
             ${soreNames.length ? `<span class="health-chip is-warn">🩹 ${esc(soreNames.join(", "))}</span>` : ""}
           </div>`
        : `<div class="small muted">${isVi() ? "Chấm nhanh giấc ngủ, mức sẵn sàng & vùng đau mỏi sáng nay." : "Log sleep, readiness (1–5) & any joint/muscle soreness."}</div>`;

    return `
      <div class="card compact-plan-card health-daily-card">
        <div class="flex-between" style="gap:8px;align-items:center;margin-bottom:8px">
          <div style="min-width:0;flex:1">
            <strong class="small">💧 ${isVi() ? "Nước uống & Sẵn sàng hôm nay" : "Hydration & Daily Readiness"}</strong>
            <div class="small muted" style="margin-top:2px">
              <strong style="color:var(--sky)">${(log.waterMl || 0).toLocaleString()}</strong> / ${log.waterGoalMl.toLocaleString()} ml (${pct}%)
            </div>
          </div>
          <div class="flex-row" style="gap:5px;flex-shrink:0">
            ${log.waterMl >= 250 ? `<button type="button" class="btn btn-ghost btn-sm" data-water-delta="-250" title="Undo 250ml">−250</button>` : ""}
            <button type="button" class="btn btn-secondary btn-sm" data-water-delta="250">+250ml</button>
            <button type="button" class="btn btn-primary btn-sm" data-water-delta="500">+500ml</button>
          </div>
        </div>
        <div class="progress-track" style="margin-bottom:10px">
          <div class="progress-fill" style="width:${pct}%;background:#38bdf8"></div>
        </div>
        <div class="flex-between" style="gap:8px;align-items:center">
          <div style="min-width:0;flex:1">${checkinSummary}</div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-open-readiness" style="flex-shrink:0">
            ${log.readiness || log.sleepHours != null ? (isVi() ? "Cập nhật" : "Update") : (isVi() ? "Check-in" : "Check-in")}
          </button>
        </div>
      </div>
    `;
  }

  function openReadinessModal(ctx, isoDate = Storage.todayIsoDate(), onDone) {
    const state = ctx.getState();
    const log = ensureHealthLog(state, isoDate);
    let sleepVal = log.sleepHours != null ? String(log.sleepHours) : "7.5";
    let readinessVal = log.readiness || 4;
    let waterGoalVal = String(log.waterGoalMl || defaultWaterGoalMl(state));
    const soreSet = new Set(log.soreness || []);
    let painNoteVal = log.painNote || "";

    const draw = () => {
      ctx.openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">⚡ ${isVi() ? "Check-in Sức khoẻ sáng nay" : "Daily Readiness Check-In"}</h3>
            <div class="small muted">${isVi() ? "Theo dõi giấc ngủ, năng lượng & cảnh báo vùng đau khi tập" : "Track sleep, energy & flag sore areas before training"}</div>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:12px">
          <div class="card-flat flex-between" style="gap:8px;align-items:center">
            <div style="min-width:0;flex:1">
              <strong class="small">💧 ${isVi() ? "Nước hôm nay" : "Today's Water"}</strong>
              <div class="small muted"><strong style="color:var(--sky)">${(log.waterMl || 0).toLocaleString()}</strong> / ${Number(waterGoalVal || log.waterGoalMl).toLocaleString()} ml</div>
            </div>
            <div class="flex-row" style="gap:5px;flex-shrink:0">
              ${(log.waterMl || 0) >= 250 ? `<button type="button" class="btn btn-ghost btn-sm" data-rd-water="-250">−250</button>` : ""}
              <button type="button" class="btn btn-secondary btn-sm" data-rd-water="250">+250</button>
              <button type="button" class="btn btn-primary btn-sm" data-rd-water="500">+500</button>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">😴 ${isVi() ? "Giờ ngủ đêm qua (h)" : "Sleep Hours (h)"}</label>
              <input type="number" step="0.5" min="0" max="16" id="rd-sleep" class="text-input" value="${esc(sleepVal)}"/>
            </div>
            <div class="form-group">
              <label class="form-label">💧 ${isVi() ? "Mục tiêu nước (ml)" : "Water Goal (ml)"}</label>
              <input type="number" step="100" min="1000" max="6000" id="rd-water-goal" class="text-input" value="${esc(waterGoalVal)}"/>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Mức độ sẵn sàng tập luyện (1–5)" : "Training Readiness (1–5)"}</label>
            <div class="readiness-scale">
              ${[1, 2, 3, 4, 5]
                .map((n) => {
                  const m = READINESS_META[n];
                  const active = readinessVal === n;
                  return `<button type="button" class="readiness-pill ${active ? "active" : ""}" data-rd-score="${n}" style="--rd-color:${m.color}">
                    <span>${m.icon}</span>
                    <strong>${n}</strong>
                    <span class="rd-lbl">${esc(isVi() ? m.vi : m.en)}</span>
                  </button>`;
                })
                .join("")}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">🩹 ${isVi() ? "Vùng đang đau / căng cơ (chọn nếu có)" : "Pain / Soreness Areas (optional)"}</label>
            <div class="focus-chip-grid">
              ${SORENESS_AREAS.map((a) => {
                const on = soreSet.has(a.id);
                return `<button type="button" class="focus-select-chip ${on ? "active" : ""}" data-rd-sore="${a.id}">${on ? "✓ " : ""}${esc(isVi() ? a.vi : a.en)}</button>`;
              }).join("")}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Ghi chú đau mỏi / hồi phục" : "Recovery / Pain Note"}</label>
            <input type="text" id="rd-note" class="text-input" value="${esc(painNoteVal)}" placeholder="${isVi() ? "VD: Hơi căng gân kheo sau buổi chạy hôm qua..." : "e.g., Mild knee tightness after yesterday's tempo run..."}"/>
          </div>
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn btn-secondary" data-close-modal>${isVi() ? "Hủy" : "Cancel"}</button>
          <button type="button" class="btn btn-primary" id="rd-save">${isVi() ? "Lưu Check-in" : "Save Check-In"}</button>
        </div>
        `,
        (root) => {
          const syncInputs = () => {
            const sEl = root.querySelector("#rd-sleep");
            const wEl = root.querySelector("#rd-water-goal");
            const nEl = root.querySelector("#rd-note");
            if (sEl) sleepVal = sEl.value;
            if (wEl) waterGoalVal = wEl.value;
            if (nEl) painNoteVal = nEl.value;
          };
          root.querySelectorAll("[data-rd-water]").forEach((b) => {
            b.onclick = () => {
              syncInputs();
              const d = Number(b.dataset.rdWater) || 0;
              log.waterMl = Math.max(0, Math.min(12000, (Number(log.waterMl) || 0) + d));
              ctx.save();
              if (onDone) onDone();
              draw();
            };
          });
          root.querySelectorAll("[data-rd-score]").forEach((b) => {
            b.onclick = () => {
              syncInputs();
              readinessVal = Number(b.dataset.rdScore);
              draw();
            };
          });
          root.querySelectorAll("[data-rd-sore]").forEach((b) => {
            b.onclick = () => {
              syncInputs();
              const id = b.dataset.rdSore;
              if (soreSet.has(id)) soreSet.delete(id);
              else soreSet.add(id);
              draw();
            };
          });
          root.querySelector("#rd-save").onclick = () => {
            syncInputs();
            const sl = Number(sleepVal);
            log.sleepHours = isFinite(sl) && sleepVal !== "" ? Math.max(0, Math.min(16, sl)) : null;
            log.waterGoalMl = Math.max(1000, Math.min(6000, Number(waterGoalVal) || defaultWaterGoalMl(state)));
            log.readiness = readinessVal;
            log.soreness = [...soreSet];
            log.painNote = painNoteVal.trim();
            ctx.save();
            ctx.closeModal();
            if (onDone) onDone();
            ctx.toast(isVi() ? "Đã lưu Check-in sức khoẻ hôm nay!" : "Saved today's readiness check-in!");
          };
        }
      );
    };
    draw();
  }

  function bindDailyHealthEvents(container, ctx, isoDate, onChange) {
    const state = ctx.getState();
    container.querySelectorAll("[data-water-delta]").forEach((b) => {
      b.onclick = () => {
        const delta = Number(b.dataset.waterDelta) || 0;
        const log = ensureHealthLog(state, isoDate);
        log.waterMl = Math.max(0, Math.min(12000, (Number(log.waterMl) || 0) + delta));
        ctx.save();
        if (onChange) onChange();
        if (delta > 0) {
          const hit = log.waterMl >= log.waterGoalMl;
          ctx.toast(
            hit
              ? isVi()
                ? `💧 Đạt mục tiêu nước (${log.waterMl.toLocaleString()} ml)!`
                : `💧 Hydration goal reached (${log.waterMl.toLocaleString()} ml)!`
              : `💧 +${delta} ml (${log.waterMl.toLocaleString()} / ${log.waterGoalMl.toLocaleString()} ml)`
          );
        }
      };
    });
    const rdBtn = container.querySelector("#btn-open-readiness");
    if (rdBtn) {
      rdBtn.onclick = () => openReadinessModal(ctx, isoDate, onChange);
    }
    container.querySelectorAll("[data-open-readiness-alt]").forEach((b) => {
      b.onclick = () => openReadinessModal(ctx, isoDate, onChange);
    });
  }

  function renderWorkoutReadinessBannerHtml(state) {
    const log = state.healthLogs && state.healthLogs[Storage.todayIsoDate()];
    if (!log) return "";
    const lowReady = log.readiness != null && log.readiness <= 2;
    const hasPain = Array.isArray(log.soreness) && log.soreness.length > 0;
    if (!lowReady && !hasPain) return "";

    const parts = [];
    if (hasPain) {
      const names = log.soreness.map(soreLabel).join(", ");
      parts.push(
        isVi()
          ? `🩹 Đang đau/mỏi: <strong>${esc(names)}</strong> — ưu tiên khởi động kỹ, giảm tạ hoặc đổi bài ít áp lực khớp.`
          : `🩹 Soreness flagged: <strong>${esc(names)}</strong> — extend warm-up, lower load, or swap high-impact lifts.`
      );
    }
    if (lowReady) {
      parts.push(
        isVi()
          ? `😴 Mức sẵn sàng thấp (${log.readiness}/5${log.sleepHours != null ? ` • Ngủ ${log.sleepHours}h` : ""}) — cân nhắc giảm tải (deload) hoặc tập nhẹ Zone 2.`
          : `😴 Low readiness (${log.readiness}/5${log.sleepHours != null ? ` • ${log.sleepHours}h sleep` : ""}) — consider a lighter deload or Zone 2 session.`
      );
    }
    return `
      <div class="health-wo-alert">
        ${parts.map((p) => `<div class="small">${p}</div>`).join("")}
        ${log.painNote ? `<div class="small muted" style="margin-top:3px">“${esc(log.painNote)}”</div>` : ""}
      </div>
    `;
  }

  // =========================================================================
  // 2. BODY MEASUREMENTS (Waist, Chest, Arm, Thigh in cm)
  // =========================================================================
  function renderBodyMeasurementsCardHtml(state) {
    const list = Array.isArray(state.bodyMeasurements)
      ? [...state.bodyMeasurements].sort((a, b) => String(b.date).localeCompare(String(a.date)))
      : [];
    const latest = list[0] || null;
    const first = list.length >= 2 ? list[list.length - 1] : null;
    const fmtDelta = (cur, start, lowerGood = false) => {
      if (cur == null || start == null) return "";
      const d = Math.round((Number(cur) - Number(start)) * 10) / 10;
      if (d === 0) return "";
      const good = lowerGood ? d < 0 : d > 0;
      return `<span class="small" style="color:${good ? "var(--accent)" : "var(--orange)"};font-weight:700"> (${d > 0 ? "+" : ""}${d})</span>`;
    };

    return `
      <div class="card">
        <div class="section-header" style="margin-bottom:10px">
          <div>
            <h2 class="section-title">📏 ${isVi() ? "Số đo vòng cơ thể" : "Body Measurements"}</h2>
            <p class="section-sub">${isVi() ? "Theo dõi vòng eo, ngực, bắp tay & đùi (cm)" : "Track waist, chest, arm & thigh circumferences (cm)"}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-log-measure">+ ${isVi() ? "Ghi số đo" : "Log"}</button>
        </div>
        ${
          latest
            ? `<div class="kpi-grid-4" style="margin-bottom:10px">
                 <div class="kpi-card">
                   <div class="kpi-label">${isVi() ? "Vòng eo" : "Waist"}</div>
                   <div class="kpi-value" style="font-size:17px">${latest.waistCm != null ? `${latest.waistCm}` : "—"}<span class="small muted">cm</span></div>
                   <div class="kpi-sub">${fmtDelta(latest.waistCm, first && first.waistCm, true) || latest.date}</div>
                 </div>
                 <div class="kpi-card">
                   <div class="kpi-label">${isVi() ? "Ngực" : "Chest"}</div>
                   <div class="kpi-value" style="font-size:17px">${latest.chestCm != null ? `${latest.chestCm}` : "—"}<span class="small muted">cm</span></div>
                   <div class="kpi-sub">${fmtDelta(latest.chestCm, first && first.chestCm, false) || "—"}</div>
                 </div>
                 <div class="kpi-card">
                   <div class="kpi-label">${isVi() ? "Bắp tay" : "Arm"}</div>
                   <div class="kpi-value" style="font-size:17px">${latest.armCm != null ? `${latest.armCm}` : "—"}<span class="small muted">cm</span></div>
                   <div class="kpi-sub">${fmtDelta(latest.armCm, first && first.armCm, false) || "—"}</div>
                 </div>
                 <div class="kpi-card">
                   <div class="kpi-label">${isVi() ? "Đùi" : "Thigh"}</div>
                   <div class="kpi-value" style="font-size:17px">${latest.thighCm != null ? `${latest.thighCm}` : "—"}<span class="small muted">cm</span></div>
                   <div class="kpi-sub">${fmtDelta(latest.thighCm, first && first.thighCm, false) || "—"}</div>
                 </div>
               </div>
               <div class="history-list">
                 ${list
                   .slice(0, 5)
                   .map((m) => {
                     const parts = [
                       m.waistCm != null ? `${isVi() ? "Eo" : "Waist"} ${m.waistCm}` : "",
                       m.chestCm != null ? `${isVi() ? "Ngực" : "Chest"} ${m.chestCm}` : "",
                       m.armCm != null ? `${isVi() ? "Tay" : "Arm"} ${m.armCm}` : "",
                       m.thighCm != null ? `${isVi() ? "Đùi" : "Thigh"} ${m.thighCm}` : "",
                     ].filter(Boolean);
                     return `
                       <div class="history-item">
                         <div>
                           <strong class="small">${esc(parts.join(" • "))} cm</strong>
                           <div class="small muted">${esc(m.date)}${m.note ? ` • ${esc(m.note)}` : ""}</div>
                         </div>
                         <button type="button" class="btn btn-ghost btn-sm" data-del-measure="${esc(m.id)}" aria-label="Delete">✕</button>
                       </div>`;
                   })
                   .join("")}
               </div>`
            : `<div class="small muted">${isVi() ? "Chưa có số đo nào. Ghi lại vòng eo/ngực/tay/đùi định kỳ mỗi 2 tuần để theo dõi thay đổi hình thể ngay cả khi không đo InBody." : "No measurements yet. Log waist, chest, arm & thigh every 2 weeks to track body recomposition without an InBody machine."}</div>`
        }
      </div>
    `;
  }

  function openBodyMeasurementsModal(ctx, onDone) {
    const state = ctx.getState();
    const prev = Array.isArray(state.bodyMeasurements) && state.bodyMeasurements.length
      ? [...state.bodyMeasurements].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]
      : {};

    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">📏 ${isVi() ? "Ghi số đo cơ thể (cm)" : "Log Body Measurements (cm)"}</h3>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="form-group">
          <label class="form-label">${isVi() ? "Ngày đo" : "Date"}</label>
          <input type="date" id="bm-date" class="text-input" value="${Storage.todayIsoDate()}"/>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">${isVi() ? "Vòng eo (cm)" : "Waist (cm)"}</label>
            <input type="number" step="0.5" min="40" max="200" id="bm-waist" class="text-input" placeholder="${prev.waistCm ?? "78"}"/>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Vòng ngực (cm)" : "Chest (cm)"}</label>
            <input type="number" step="0.5" min="50" max="200" id="bm-chest" class="text-input" placeholder="${prev.chestCm ?? "98"}"/>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">${isVi() ? "Bắp tay (cm)" : "Arm (cm)"}</label>
            <input type="number" step="0.5" min="15" max="80" id="bm-arm" class="text-input" placeholder="${prev.armCm ?? "35"}"/>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Đùi (cm)" : "Thigh (cm)"}</label>
            <input type="number" step="0.5" min="25" max="110" id="bm-thigh" class="text-input" placeholder="${prev.thighCm ?? "56"}"/>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">${isVi() ? "Ghi chú (tùy chọn)" : "Note (optional)"}</label>
          <input type="text" id="bm-note" class="text-input" placeholder="${isVi() ? "VD: Đo buổi sáng trước ăn" : "e.g., Morning fasted"}"/>
        </div>
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button type="button" class="btn btn-secondary" data-close-modal>${isVi() ? "Hủy" : "Cancel"}</button>
        <button type="button" class="btn btn-primary" id="bm-save">${isVi() ? "Lưu số đo" : "Save"}</button>
      </div>
      `,
      (root) => {
        root.querySelector("#bm-save").onclick = () => {
          const num = (id) => {
            const raw = root.querySelector(`#${id}`).value.trim();
            return raw === "" ? null : Number(raw);
          };
          const waistCm = num("bm-waist");
          const chestCm = num("bm-chest");
          const armCm = num("bm-arm");
          const thighCm = num("bm-thigh");
          if (waistCm == null && chestCm == null && armCm == null && thighCm == null) {
            ctx.toast(isVi() ? "Nhập ít nhất 1 chỉ số đo" : "Enter at least one measurement");
            return;
          }
          if (!Array.isArray(state.bodyMeasurements)) state.bodyMeasurements = [];
          state.bodyMeasurements.push({
            id: Storage.uid("bm"),
            date: root.querySelector("#bm-date").value || Storage.todayIsoDate(),
            waistCm,
            chestCm,
            armCm,
            thighCm,
            note: root.querySelector("#bm-note").value.trim(),
          });
          ctx.save();
          ctx.closeModal();
          if (onDone) onDone();
          ctx.toast(isVi() ? "Đã lưu số đo cơ thể!" : "Body measurements saved!");
        };
      }
    );
  }

  function bindBodyMeasurementsEvents(container, ctx, onChange) {
    const state = ctx.getState();
    const btn = container.querySelector("#btn-log-measure");
    if (btn) btn.onclick = () => openBodyMeasurementsModal(ctx, onChange);
    container.querySelectorAll("[data-del-measure]").forEach((b) => {
      b.onclick = () => {
        state.bodyMeasurements = (state.bodyMeasurements || []).filter((x) => x.id !== b.dataset.delMeasure);
        ctx.save();
        if (onChange) onChange();
        ctx.toast(isVi() ? "Đã xóa bản ghi số đo" : "Measurement deleted");
      };
    });
  }

  // =========================================================================
  // 3. OUTDOOR RUN QUICK-LOG, GPX IMPORT & RUNNING SHOE TRACKER
  // =========================================================================
  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function parseGpxXml(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "application/xml");
    const pts = Array.from(doc.querySelectorAll("trkpt, rtept"));
    if (pts.length < 2) throw new Error("No GPS trackpoints found in GPX file");
    let totalKm = 0;
    let firstTs = null;
    let lastTs = null;
    let prevLat = null;
    let prevLon = null;
    for (const pt of pts) {
      const lat = Number(pt.getAttribute("lat"));
      const lon = Number(pt.getAttribute("lon"));
      if (!isFinite(lat) || !isFinite(lon)) continue;
      if (prevLat != null && prevLon != null) {
        const seg = haversineKm(prevLat, prevLon, lat, lon);
        if (seg > 0 && seg < 2.0) totalKm += seg;
      }
      prevLat = lat;
      prevLon = lon;
      const tNode = pt.querySelector("time");
      if (tNode && tNode.textContent) {
        const ts = Date.parse(tNode.textContent.trim());
        if (isFinite(ts)) {
          if (firstTs == null) firstTs = ts;
          lastTs = ts;
        }
      }
    }
    const nameNode = doc.querySelector("trk > name, metadata > name");
    const durationSec = firstTs != null && lastTs != null && lastTs > firstTs ? Math.round((lastTs - firstTs) / 1000) : 0;
    const dateIso = firstTs != null ? new Date(firstTs).toISOString().slice(0, 10) : Storage.todayIsoDate();
    return {
      name: nameNode ? nameNode.textContent.trim() : "",
      distanceKm: Math.round(totalKm * 100) / 100,
      durationSec,
      dateIso,
    };
  }

  function computeShoeMileage(state, shoeId) {
    const shoe = (state.runningShoes || []).find((s) => s.id === shoeId);
    const base = Number(shoe && shoe.initialKm) || 0;
    let logged = 0;
    (state.workoutHistory || []).forEach((w) => {
      if (w.shoeId !== shoeId) return;
      (w.entries || []).forEach((en) => {
        (en.sets || []).forEach((s) => {
          if (s.completed === false) return;
          if (Number(s.distanceKm) > 0) logged += Number(s.distanceKm);
          else if (Number(s.speedKph) > 0 && Number(s.durationSec) > 0) {
            logged += (Number(s.speedKph) * Number(s.durationSec)) / 3600;
          }
        });
      });
    });
    return Math.round((base + logged) * 10) / 10;
  }

  function openAddShoeModal(ctx, onDone) {
    const state = ctx.getState();
    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">👟 ${isVi() ? "Thêm giày chạy bộ" : "Add Running Shoe"}</h3>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="form-group">
          <label class="form-label">${isVi() ? "Tên giày *" : "Shoe Model *"}</label>
          <input type="text" id="sh-name" class="text-input" placeholder="e.g., Nike Pegasus 41 / ASICS Novablast 4"/>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">${isVi() ? "Số km đã chạy trước đó" : "Starting km"}</label>
            <input type="number" step="1" min="0" id="sh-init" class="text-input" value="0"/>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Giới hạn thay giày (km)" : "Max Life (km)"}</label>
            <input type="number" step="50" min="100" max="2000" id="sh-max" class="text-input" value="600"/>
          </div>
        </div>
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button type="button" class="btn btn-secondary" data-close-modal>${isVi() ? "Hủy" : "Cancel"}</button>
        <button type="button" class="btn btn-primary" id="sh-save">${isVi() ? "Lưu giày" : "Save Shoe"}</button>
      </div>
      `,
      (root) => {
        root.querySelector("#sh-save").onclick = () => {
          const name = root.querySelector("#sh-name").value.trim();
          if (!name) return ctx.toast(isVi() ? "Nhập tên đôi giày" : "Enter a shoe name");
          if (!Array.isArray(state.runningShoes)) state.runningShoes = [];
          const shoe = {
            id: Storage.uid("shoe"),
            name,
            initialKm: Math.max(0, Number(root.querySelector("#sh-init").value) || 0),
            maxKm: Math.max(100, Number(root.querySelector("#sh-max").value) || 600),
            active: true,
          };
          state.runningShoes.push(shoe);
          ctx.save();
          ctx.closeModal();
          if (onDone) onDone(shoe);
          ctx.toast(isVi() ? `Đã thêm giày "${name}"` : `Added "${name}"`);
        };
      },
      { isDialog: true }
    );
  }

  function formatPace(secPerKm) {
    if (!isFinite(secPerKm) || secPerKm <= 0) return "—";
    const m = Math.floor(secPerKm / 60);
    const s = Math.round(secPerKm % 60);
    return `${m}:${String(s).padStart(2, "0")}/km`;
  }

  function openOutdoorRunModal(ctx, onDone) {
    const state = ctx.getState();
    const RUN_TYPES = [
      { id: "easy", exId: "easy-recovery-run", en: "Easy Zone 2", vi: "Chạy nhẹ Zone 2", defaultZone: "Z2" },
      { id: "long", exId: "outdoor-easy-run", en: "Long Run", vi: "Chạy dài (Long Run)", defaultZone: "Z2" },
      { id: "tempo", exId: "tempo-run", en: "Tempo / Threshold", vi: "Chạy Tempo", defaultZone: "Z4" },
      { id: "intervals", exId: "treadmill-sprint-intervals", en: "Intervals / Speed", vi: "Biến tốc (Intervals)", defaultZone: "Z5" },
      { id: "race", exId: "tempo-run", en: "Race / Time Trial", vi: "Race / Kiểm tra tốc độ", defaultZone: "Z4" },
    ];
    let runType = "easy";
    let distKm = 5.0;
    let durMin = 30;
    let durSec = 0;
    let hrZone = "Z2";
    let rpe = 7;
    let dateIso = Storage.todayIsoDate();
    let shoeId = (state.runningShoes && state.runningShoes[0] && state.runningShoes[0].id) || "";
    let customTitle = "";
    let importedFromGpx = false;

    const draw = () => {
      const totalSec = Math.max(1, Math.round((Number(durMin) || 0) * 60 + (Number(durSec) || 0)));
      const dKm = Math.max(0.1, Number(distKm) || 0.1);
      const paceSec = totalSec / dKm;
      const speedKph = Math.round((dKm / (totalSec / 3600)) * 10) / 10;
      const shoes = state.runningShoes || [];

      ctx.openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">🏃 ${isVi() ? "Ghi nhanh buổi chạy / GPX" : "Quick-Log Outdoor Run / GPX"}</h3>
            <div class="small muted">${isVi() ? "Nhập Quãng đường + Thời gian hoặc tải file .gpx từ Strava/Garmin" : "Log Distance + Time or import a .gpx from Strava/Garmin"}</div>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="flex-between card-flat" style="gap:8px;align-items:center">
            <div class="small">
              <strong>📂 ${isVi() ? "Nhập file .GPX (Strava / Garmin)" : "Import .GPX Track"}</strong>
              <div class="dim">${isVi() ? "Tự động đọc km, thời gian & pace" : "Auto-fills distance, duration & pace"}</div>
            </div>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;flex-shrink:0">
              ${isVi() ? "Chọn .gpx" : "Load .gpx"}
              <input type="file" id="run-gpx-in" accept=".gpx,application/gpx+xml,text/xml" style="display:none"/>
            </label>
          </div>

          <div class="form-group">
            <label class="form-label">${isVi() ? "Loại buổi chạy" : "Run Type"}</label>
            <div class="chip-scroll">
              ${RUN_TYPES.map(
                (t) =>
                  `<button type="button" class="filter-chip ${runType === t.id ? "active" : ""}" data-run-type="${t.id}">${esc(isVi() ? t.vi : t.en)}</button>`
              ).join("")}
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">${isVi() ? "Quãng đường (km)" : "Distance (km)"}</label>
              <input type="number" step="0.1" min="0.1" max="200" id="run-dist" class="text-input" value="${dKm}"/>
            </div>
            <div class="form-group">
              <label class="form-label">${isVi() ? "Ngày chạy" : "Date"}</label>
              <input type="date" id="run-date" class="text-input" value="${esc(dateIso)}"/>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">${isVi() ? "Thời gian — Phút" : "Duration — Min"}</label>
              <input type="number" step="1" min="0" max="600" id="run-min" class="text-input" value="${durMin}"/>
            </div>
            <div class="form-group">
              <label class="form-label">${isVi() ? "Giây" : "Seconds"}</label>
              <input type="number" step="1" min="0" max="59" id="run-sec" class="text-input" value="${durSec}"/>
            </div>
          </div>

          <div class="kpi-grid-2">
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">${isVi() ? "Pace tự tính" : "Calculated Pace"}</div>
              <div class="kpi-value" id="run-live-pace" style="color:var(--accent)">${formatPace(paceSec)}</div>
            </div>
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">${isVi() ? "Tốc độ TB" : "Avg Speed"}</div>
              <div class="kpi-value" id="run-live-kph" style="color:var(--sky)">${speedKph} kph</div>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">${isVi() ? "Vùng nhịp tim (HR Zone)" : "HR Zone"}</label>
              <div class="segmented" style="width:100%">
                ${["Z1", "Z2", "Z3", "Z4", "Z5"]
                  .map((z) => `<button type="button" style="flex:1;padding:6px 0" data-run-zone="${z}" class="${hrZone === z ? "active" : ""}">${z}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">RPE (6–10)</label>
              <div class="segmented" style="width:100%">
                ${[6, 7, 8, 9, 10]
                  .map((r) => `<button type="button" style="flex:1;padding:6px 0" data-run-rpe="${r}" class="${rpe === r ? "active" : ""}">${r}</button>`)
                  .join("")}
              </div>
            </div>
          </div>

          <div class="form-group">
            <div class="flex-between">
              <label class="form-label">👟 ${isVi() ? "Giày chạy sử dụng" : "Running Shoe"}</label>
              <button type="button" class="btn btn-ghost btn-sm" id="run-add-shoe" style="padding:2px 8px;min-height:24px">+ ${isVi() ? "Thêm giày" : "Add Shoe"}</button>
            </div>
            <select id="run-shoe" class="select-input">
              <option value="">${isVi() ? "— Không chọn giày —" : "— No shoe selected —"}</option>
              ${shoes
                .map((s) => {
                  const km = computeShoeMileage(state, s.id);
                  return `<option value="${esc(s.id)}" ${shoeId === s.id ? "selected" : ""}>${esc(s.name)} (${km}/${s.maxKm} km)</option>`;
                })
                .join("")}
            </select>
          </div>
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn btn-secondary" data-close-modal>${isVi() ? "Hủy" : "Cancel"}</button>
          <button type="button" class="btn btn-primary" id="run-save">${isVi() ? "Lưu buổi chạy" : "Save Run"}</button>
        </div>
        `,
        (root) => {
          const distIn = root.querySelector("#run-dist");
          const minIn = root.querySelector("#run-min");
          const secIn = root.querySelector("#run-sec");
          const dateIn = root.querySelector("#run-date");
          const shoeSel = root.querySelector("#run-shoe");
          const paceEl = root.querySelector("#run-live-pace");
          const kphEl = root.querySelector("#run-live-kph");

          const refreshLive = () => {
            distKm = Math.max(0.1, Number(distIn.value) || 0.1);
            durMin = Math.max(0, Number(minIn.value) || 0);
            durSec = Math.max(0, Math.min(59, Number(secIn.value) || 0));
            dateIso = dateIn.value || Storage.todayIsoDate();
            shoeId = shoeSel ? shoeSel.value : "";
            const tot = Math.max(1, durMin * 60 + durSec);
            if (paceEl) paceEl.textContent = formatPace(tot / distKm);
            if (kphEl) kphEl.textContent = `${Math.round((distKm / (tot / 3600)) * 10) / 10} kph`;
          };
          [distIn, minIn, secIn, dateIn, shoeSel].forEach((el) => {
            if (el) el.oninput = refreshLive;
          });

          const gpxIn = root.querySelector("#run-gpx-in");
          if (gpxIn) {
            gpxIn.onchange = () => {
              const file = gpxIn.files && gpxIn.files[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                try {
                  const parsed = parseGpxXml(String(reader.result || ""));
                  distKm = parsed.distanceKm || distKm;
                  if (parsed.durationSec > 0) {
                    durMin = Math.floor(parsed.durationSec / 60);
                    durSec = parsed.durationSec % 60;
                  }
                  dateIso = parsed.dateIso || dateIso;
                  if (parsed.name) customTitle = parsed.name;
                  importedFromGpx = true;
                  ctx.toast(
                    isVi()
                      ? `Đã nhập GPX: ${distKm} km • ${Storage.formatDuration(parsed.durationSec)}`
                      : `Imported GPX: ${distKm} km • ${Storage.formatDuration(parsed.durationSec)}`
                  );
                  draw();
                } catch (err) {
                  ctx.toast(err.message || "Could not parse GPX file");
                }
              };
              reader.readAsText(file);
            };
          }

          root.querySelectorAll("[data-run-type]").forEach((b) => {
            b.onclick = () => {
              refreshLive();
              runType = b.dataset.runType;
              const found = RUN_TYPES.find((t) => t.id === runType);
              if (found) hrZone = found.defaultZone;
              draw();
            };
          });
          root.querySelectorAll("[data-run-zone]").forEach((b) => {
            b.onclick = () => {
              refreshLive();
              hrZone = b.dataset.runZone;
              draw();
            };
          });
          root.querySelectorAll("[data-run-rpe]").forEach((b) => {
            b.onclick = () => {
              refreshLive();
              rpe = Number(b.dataset.runRpe);
              draw();
            };
          });
          const addShoeBtn = root.querySelector("#run-add-shoe");
          if (addShoeBtn) {
            addShoeBtn.onclick = () => {
              refreshLive();
              openAddShoeModal(ctx, (newShoe) => {
                if (newShoe) shoeId = newShoe.id;
                openOutdoorRunModal(ctx, onDone);
              });
            };
          }

          root.querySelector("#run-save").onclick = () => {
            refreshLive();
            const totSec = Math.max(10, Math.round(durMin * 60 + durSec));
            const speedKphVal = Math.round((distKm / (totSec / 3600)) * 10) / 10;
            const rt = RUN_TYPES.find((t) => t.id === runType) || RUN_TYPES[0];
            const title = customTitle || `${isVi() ? rt.vi : rt.en} (${distKm} km • ${hrZone})`;
            const nowTime = new Date().toISOString().slice(10);

            const savedRun = {
              id: Storage.uid("wo"),
              sessionId: `outdoor-run-${rt.id}`,
              sessionName: title,
              date: `${dateIso}${nowTime}`,
              durationSec: totSec,
              totalVolume: 0,
              totalSets: 1,
              source: importedFromGpx ? "gpx" : "outdoor-run",
              runType: rt.id,
              hrZone,
              shoeId: shoeId || undefined,
              entries: [
                {
                  exerciseId: rt.exId,
                  countType: "timer",
                  sets: [
                    {
                      durationSec: totSec,
                      speedKph: speedKphVal,
                      distanceKm: distKm,
                      weight: 0,
                      rpe,
                      hrZone,
                      completed: true,
                    },
                  ],
                },
              ],
            };
            state.workoutHistory.push(savedRun);
            ctx.save();
            ctx.closeModal();
            if (onDone) onDone();
            ctx.toast(
              isVi()
                ? `🏃 Đã lưu ${distKm} km (${formatPace(totSec / distKm)})!`
                : `🏃 Logged ${distKm} km (${formatPace(totSec / distKm)})!`
            );
            if (window.FitStravaSync && !importedFromGpx) {
              const st = window.FitStravaSync.getStatus();
              if (st.connected && st.autoSync && !st.skipOutdoorRunPush) {
                window.FitStravaSync.syncWorkoutToStrava(savedRun, ctx);
              }
            }
          };
        }
      );
    };
    draw();
  }

  function renderRunningMileageCardHtml(state) {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let weekKm = 0;
    let monthKm = 0;
    let monthSec = 0;
    (state.workoutHistory || []).forEach((wo) => {
      if (wo.isDemo) return;
      const dt = new Date(wo.date);
      let woKm = 0;
      let woSec = 0;
      (wo.entries || []).forEach((en) => {
        (en.sets || []).forEach((s) => {
          if (s.completed === false || s.tag === "W") return;
          const sec = Number(s.durationSec) || 0;
          const km = Number(s.distanceKm) || (Number(s.speedKph) > 0 && sec > 0 ? (Number(s.speedKph) * sec) / 3600 : 0);
          if (km > 0) {
            woKm += km;
            woSec += sec;
          }
        });
      });
      if (woKm > 0) {
        if (dt >= weekStart) weekKm += woKm;
        if (dt >= monthStart) {
          monthKm += woKm;
          monthSec += woSec;
        }
      }
    });

    const shoes = state.runningShoes || [];
    const avgMonthPace = monthKm > 0 && monthSec > 0 ? formatPace(monthSec / monthKm) : "—";

    const shoesHtml = shoes.length
      ? `<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
           <div class="flex-between">
             <span class="small bold">👟 ${isVi() ? "Theo dõi độ mòn giày chạy" : "Running Shoe Mileage"}</span>
             <button type="button" class="btn btn-ghost btn-sm" id="rep-add-shoe" style="padding:2px 8px;min-height:24px">+ ${isVi() ? "Thêm giày" : "Add Shoe"}</button>
           </div>
           ${shoes
             .map((sh) => {
               const km = computeShoeMileage(state, sh.id);
               const pct = Math.min(100, Math.round((km / Math.max(100, sh.maxKm)) * 100));
               const warn = pct >= 85;
               return `
                 <div class="card-flat" style="padding:8px 10px">
                   <div class="flex-between small" style="margin-bottom:4px">
                     <strong>${esc(sh.name)}</strong>
                     <div class="flex-row" style="gap:6px">
                       <span style="color:${warn ? "var(--danger)" : "var(--text-muted)"}">${km} / ${sh.maxKm} km ${warn ? "⚠️" : ""}</span>
                       <button type="button" class="btn btn-ghost btn-sm" data-del-shoe="${esc(sh.id)}" style="padding:0 5px;min-height:22px" aria-label="Delete shoe">✕</button>
                     </div>
                   </div>
                   <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${warn ? "var(--danger)" : "var(--accent)"}"></div></div>
                 </div>`;
             })
             .join("")}
         </div>`
      : `<div class="flex-between" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border)">
           <span class="small dim">👟 ${isVi() ? "Chưa thêm giày chạy để theo dõi số km mòn đế" : "Track shoe mileage to know when to rotate shoes"}</span>
           <button type="button" class="btn btn-secondary btn-sm" id="rep-add-shoe">+ ${isVi() ? "Thêm giày" : "Add Shoe"}</button>
         </div>`;

    return `
      <div class="card">
        <div class="section-header" style="margin-bottom:10px">
          <div>
            <h2 class="section-title">🏃 ${isVi() ? "Chạy bộ & Giày chạy" : "Running Mileage & Shoes"}</h2>
            <p class="section-sub">${isVi() ? "Tổng km tuần/tháng & ghi nhanh Outdoor Run / GPX" : "Weekly/monthly km & quick Outdoor Run / GPX logging"}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="rep-quick-run">+ ${isVi() ? "Ghi chạy" : "Log Run"}</button>
        </div>
        <div class="kpi-grid-3">
          <div class="kpi-card">
            <div class="kpi-label">${isVi() ? "Tuần này" : "This Week"}</div>
            <div class="kpi-value" style="color:var(--accent)">${weekKm.toFixed(1)} <span class="small muted">km</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${isVi() ? "Tháng này" : "This Month"}</div>
            <div class="kpi-value" style="color:var(--sky)">${monthKm.toFixed(1)} <span class="small muted">km</span></div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${isVi() ? "Pace TB tháng" : "Month Pace"}</div>
            <div class="kpi-value" style="font-size:17px">${avgMonthPace}</div>
          </div>
        </div>
        ${shoesHtml}
      </div>
    `;
  }

  function bindRunningMileageEvents(container, ctx, onChange) {
    const state = ctx.getState();
    const runBtn = container.querySelector("#rep-quick-run");
    if (runBtn) runBtn.onclick = () => openOutdoorRunModal(ctx, onChange);
    const addShoeBtn = container.querySelector("#rep-add-shoe");
    if (addShoeBtn) addShoeBtn.onclick = () => openAddShoeModal(ctx, onChange);
    container.querySelectorAll("[data-del-shoe]").forEach((b) => {
      b.onclick = () => {
        state.runningShoes = (state.runningShoes || []).filter((s) => s.id !== b.dataset.delShoe);
        ctx.save();
        if (onChange) onChange();
        ctx.toast(isVi() ? "Đã xóa giày chạy" : "Running shoe removed");
      };
    });
  }

  // =========================================================================
  // 4. CALISTHENICS SKILL PROGRESSION TREES
  // =========================================================================
  function openSkillTreesModal(ctx) {
    const state = ctx.getState();
    const trees = (window.FitDefaults && window.FitDefaults.CALIS_SKILL_TREES) || [];
    const getEx = (id) => (typeof ctx.getExerciseById === "function" ? ctx.getExerciseById(id) : null);

    // Inspect logged history to detect best reps/hold per skill step
    const bestByEx = {};
    (state.workoutHistory || []).forEach((w) => {
      (w.entries || []).forEach((en) => {
        (en.sets || []).forEach((s) => {
          if (s.completed === false || s.tag === "W") return;
          const prev = bestByEx[en.exerciseId] || { reps: 0, sec: 0, wt: 0 };
          if (Number(s.reps) > prev.reps) prev.reps = Number(s.reps);
          if (Number(s.durationSec) > prev.sec) prev.sec = Number(s.durationSec);
          if (Number(s.weight) > prev.wt) prev.wt = Number(s.weight);
          bestByEx[en.exerciseId] = prev;
        });
      });
    });

    const treesHtml = trees
      .map((tree) => {
        const loggedCount = tree.steps.filter((st) => Boolean(bestByEx[st.exerciseId])).length;
        const stepsHtml = tree.steps
          .map((st, idx) => {
            const ex = getEx(st.exerciseId);
            const best = bestByEx[st.exerciseId];
            const bestBadge = best
              ? best.sec > 0
                ? `${Storage.formatSecs(best.sec)}`
                : `${best.reps} reps${best.wt > 0 ? ` +${best.wt}kg` : ""}`
              : "";
            return `
              <button type="button" class="skill-step-row ${best ? "is-unlocked" : ""}" data-skill-ex="${esc(st.exerciseId)}">
                <span class="skill-step-num" style="${best ? `background:${tree.color};color:#0b0f17` : ""}">${best ? "✓" : idx + 1}</span>
                <div style="min-width:0;flex:1;text-align:left">
                  <strong class="small">${esc(ex ? ex.name : st.exerciseId)}</strong>
                  <div class="small dim">${isVi() ? "Mục tiêu" : "Target"}: ${esc(st.goal)}</div>
                </div>
                ${bestBadge ? `<span class="badge badge-accent" style="font-size:10px">${esc(bestBadge)}</span>` : `<span class="small dim">→</span>`}
              </button>`;
          })
          .join("");
        return `
          <div class="card-flat" style="border-left:3px solid ${tree.color};display:flex;flex-direction:column;gap:6px">
            <div class="flex-between" style="gap:8px;align-items:center">
              <strong class="small" style="min-width:0;flex:1">${tree.icon} ${esc(isVi() && tree.title_vi ? tree.title_vi : tree.title)}</strong>
              <div class="flex-row" style="gap:6px;flex-shrink:0;align-items:center">
                <span class="badge">${loggedCount}/${tree.steps.length}</span>
                <button type="button" class="btn btn-primary btn-sm" style="padding:4px 9px;min-height:28px;font-size:11.5px" data-skill-build="${esc(tree.id)}">+ ${isVi() ? "Tạo buổi tập" : "Train"}</button>
              </div>
            </div>
            <div class="skill-steps-list">${stepsHtml}</div>
          </div>`;
      })
      .join("");

    ctx.openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">🤸 ${isVi() ? "Lộ trình kỹ năng Calisthenics" : "Calisthenics Skill Trees"}</h3>
          <div class="small muted">${isVi() ? "Theo dõi bậc kỹ năng đã mở khóa & bấm + Tạo buổi tập để luyện theo lộ trình" : "Track unlocked bodyweight progressions & tap + Train to build a practice session"}</div>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">${treesHtml}</div>
      `,
      (root) => {
        root.querySelectorAll("[data-skill-build]").forEach((b) => {
          b.onclick = () => {
            const tree = trees.find((t) => t.id === b.dataset.skillBuild);
            if (!tree || typeof ctx.openSessionFromDraft !== "function") return;
            // Pick up to 3–4 relevant steps starting around the user's highest unlocked step
            let lastUnlocked = -1;
            tree.steps.forEach((st, idx) => {
              if (bestByEx[st.exerciseId]) lastUnlocked = idx;
            });
            const startIdx = Math.max(0, Math.min(lastUnlocked >= 0 ? lastUnlocked : 0, Math.max(0, tree.steps.length - 3)));
            const chosenSteps = tree.steps.slice(startIdx, startIdx + 3);
            const rawExercises = chosenSteps.map((st) => {
              const ex = getEx(st.exerciseId);
              const isTimer = ex && ex.countType === "timer";
              return {
                exerciseId: st.exerciseId,
                sets: 3,
                targetWeight: 0,
                restSec: 90,
                ...(isTimer ? { targetSec: 30 } : { targetReps: 8 }),
              };
            });
            const allEx = typeof ctx.allExercises === "function" ? ctx.allExercises() : [];
            const tuned =
              window.FitDefaults && typeof window.FitDefaults.autoPrescribeSessionExercises === "function"
                ? window.FitDefaults.autoPrescribeSessionExercises(rawExercises, allEx, {
                    fitnessProfile: (state.settings && state.settings.fitnessProfile) || {},
                    goal: typeof ctx.getActiveGoalId === "function" ? ctx.getActiveGoalId() : "recomp",
                  })
                : { exercises: rawExercises, restBetweenExSec: 90, levels: { calisthenics: "medium" } };
            const areas = [...new Set(chosenSteps.map((st) => getEx(st.exerciseId)?.focusArea).filter(Boolean))];
            ctx.openSessionFromDraft({
              name: `${isVi() && tree.title_vi ? tree.title_vi : tree.title} Practice`,
              description: isVi() ? "Buổi luyện kỹ năng Calisthenics theo lộ trình nâng cấp" : "Targeted Calisthenics skill progression session",
              focus: areas[0] || "Full Body",
              focusAreas: areas.length ? areas : ["Full Body"],
              discipline: "calisthenics",
              color: tree.color || "#06b6d4",
              difficulty: (tuned.levels && tuned.levels.calisthenics) || "medium",
              restBetweenExSec: tuned.restBetweenExSec || 90,
              exercises: tuned.exercises,
            });
          };
        });
        root.querySelectorAll("[data-skill-ex]").forEach((b) => {
          b.onclick = () => {
            const exId = b.dataset.skillEx;
            if (typeof ctx.openExerciseDetail === "function") {
              ctx.openExerciseDetail(exId, "guide", () => openSkillTreesModal(ctx));
            }
          };
        });
      }
    );
  }

  window.FitHealthHub = {
    ensureHealthLog,
    renderCompactStatusStripHtml,
    renderDailyHealthCardHtml,
    bindDailyHealthEvents,
    openReadinessModal,
    renderWorkoutReadinessBannerHtml,
    renderBodyMeasurementsCardHtml,
    bindBodyMeasurementsEvents,
    openBodyMeasurementsModal,
    parseGpxXml,
    openOutdoorRunModal,
    openAddShoeModal,
    renderRunningMileageCardHtml,
    bindRunningMileageEvents,
    openSkillTreesModal,
  };
})();
