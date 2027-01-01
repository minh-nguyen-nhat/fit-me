// Realistic Anatomical Front & Back SVG Body Map for Training Frequency Heatmap
// & Strava-Style Post-Workout Muscle Card + 1-Tap PNG Share Export
// Proportioned 7.4-head athletic silhouette with balanced head, neck, torso, hands & ankles.

(function () {
  let svgCounter = 0;

  function getHeatColor(ratio, hasHistory, palette = "frequency") {
    if (!hasHistory || ratio <= 0) return "#1e293b";
    if (palette === "session") {
      // Strava-inspired Flame / Coral-Orange Muscle Heat Palette
      if (ratio < 0.35) return "#fbbf24"; // warm amber (secondary)
      if (ratio < 0.7) return "#f97316";  // vivid orange (strong)
      return "#fc4c02";                   // Strava flame orange-red (primary peak)
    }
    if (ratio < 0.25) return "#3f6212"; // subtle lime
    if (ratio < 0.5) return "#65a30d";  // active lime-green
    if (ratio < 0.75) return "#f59e0b"; // high amber
    return "#fc4c02";                   // peak Strava flame orange
  }

  function buildBodyMapSvgs(muscleCounts, options = {}) {
    const {
      selectedMuscle = null,
      hasHistory = false,
      onClickAttr = "data-muscle",
      palette = "frequency",
      idPrefix = `bm${++svgCounter}`,
    } = options;

    const values = Object.values(muscleCounts || {}).filter((v) => v > 0);
    const maxVal = values.length ? Math.max(...values) : 1;
    const glowId = `${idPrefix}_glow`;
    const glowSelId = `${idPrefix}_glowSel`;
    const skinId = `${idPrefix}_skin`;
    const glowColor = palette === "session" ? "#fc4c02" : "#f97316";

    function fillFor(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      return getHeatColor(val / maxVal, hasHistory && val > 0, palette);
    }

    function strokeFor(area) {
      if (selectedMuscle === area) return "#a3e635";
      const val = (muscleCounts && muscleCounts[area]) || 0;
      return hasHistory && val > 0 ? "rgba(255,255,255,0.28)" : "rgba(148,163,184,0.22)";
    }

    function filterFor(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      if (selectedMuscle === area) return `filter="url(#${glowSelId})"`;
      return hasHistory && val > 0 ? `filter="url(#${glowId})"` : "";
    }

    function attr(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      const sw = selectedMuscle === area ? "2.0" : "0.85";
      const click = onClickAttr ? `${onClickAttr}="${area}"` : "";
      return `class="bm-region ${val > 0 ? "active" : ""} ${selectedMuscle === area ? "selected" : ""}" ${click} fill="${fillFor(area)}" stroke="${strokeFor(area)}" stroke-width="${sw}" ${filterFor(area)}`;
    }

    const defs = `
      <defs>
        <filter id="${glowId}" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.6" flood-color="${glowColor}" flood-opacity="0.42"/>
        </filter>
        <filter id="${glowSelId}" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.4" flood-color="#a3e635" flood-opacity="0.65"/>
        </filter>
        <linearGradient id="${skinId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1b2638"/>
          <stop offset="55%" stop-color="#152030"/>
          <stop offset="100%" stop-color="#101827"/>
        </linearGradient>
      </defs>
    `;

    // Symmetrical 7.4-head athletic silhouette centered at x=110 (viewBox 10 0 200 434)
    const bodyOutline = `
      M110 22
      C123 22, 131 32, 131 46
      C133 47, 134 50, 133 55
      C132 58, 130 59, 129 59
      C127 67, 122 73, 118 75
      L123 76 L124 85
      C132 90, 145 94, 158 98
      C170 102, 177 110, 179 124
      C182 140, 184 156, 187 172
      C191 188, 195 204, 198 218
      C200 225, 203 230, 203 236
      C203 242, 200 247, 196 247
      C192 247, 189 242, 187 235
      C186 232, 185 228, 184 224
      C181 214, 176 198, 170 182
      C165 168, 160 153, 156 138
      C154 134, 152 132, 150 132
      C149 146, 147 162, 145 178
      C144 189, 145 200, 147 212
      C149 230, 149 252, 145 278
      C142 293, 140 304, 140 314
      C141 325, 142 336, 141 349
      C140 364, 138 380, 136 394
      C136 401, 139 406, 144 410
      C148 413, 149 418, 145 421
      C140 423, 130 423, 122 421
      C118 419, 117 415, 118 409
      C119 401, 120 393, 120 382
      C118 366, 117 348, 117 334
      C117 318, 116 298, 115 278
      C114 264, 112 248, 110 236
      C108 248, 106 264, 105 278
      C104 298, 103 318, 103 334
      C103 348, 102 366, 100 382
      C100 393, 101 401, 102 409
      C103 415, 102 419, 98 421
      C90 423, 80 423, 75 421
      C71 418, 72 413, 76 410
      C81 406, 84 401, 84 394
      C82 380, 80 364, 79 349
      C78 336, 79 325, 80 314
      C80 304, 78 293, 75 278
      C71 252, 71 230, 73 212
      C75 200, 76 189, 75 178
      C73 162, 71 146, 70 132
      C68 132, 66 134, 64 138
      C60 153, 55 168, 50 182
      C44 198, 39 214, 36 224
      C35 228, 34 232, 33 235
      C31 242, 28 247, 24 247
      C20 247, 17 242, 17 236
      C17 230, 20 225, 22 218
      C25 204, 29 188, 33 172
      C36 156, 38 140, 41 124
      C43 110, 50 102, 62 98
      C75 94, 88 90, 96 85
      L97 76 L102 75
      C98 73, 93 67, 91 59
      C90 59, 88 58, 87 55
      C86 50, 87 47, 89 46
      C89 32, 97 22, 110 22 Z
    `;

    // FRONT anatomical view
    const frontSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 200 434" class="body-map-svg" aria-label="Front anatomical body map">
        ${defs}
        <text x="110" y="15" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui, -apple-system, sans-serif">FRONT</text>

        <!-- Balanced 7.4-head human silhouette -->
        <path fill="url(#${skinId})" stroke="rgba(148,163,184,0.3)" stroke-width="1.25" stroke-linejoin="round" d="${bodyOutline}"/>

        <!-- Jawline, neck muscles & clavicles -->
        <path d="M97 45 Q110 43 123 45" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="0.9" stroke-linecap="round"/>
        <path d="M100 68 Q110 74 120 68" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="0.9" stroke-linecap="round"/>
        <path d="M100 77 L107 96 M120 77 L113 96" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="0.95" stroke-linecap="round"/>
        <path d="M74 99 Q93 104 108 100 M146 99 Q127 104 112 100" fill="none" stroke="rgba(148,163,184,0.32)" stroke-width="1.1" stroke-linecap="round"/>

        <!-- Upper Traps (lights up with Back) -->
        <path ${attr("Back")} d="M96 86 C88 92, 76 96, 65 98 C77 98, 90 98, 102 97 Z"/>
        <path ${attr("Back")} d="M124 86 C132 92, 144 96, 155 98 C143 98, 130 98, 118 97 Z"/>

        <!-- Shoulders (balanced deltoid caps) -->
        <path ${attr("Shoulders")} d="M68 99 C54 102, 46 113, 46 128 C51 135, 60 136, 67 130 C70 120, 72 110, 75 102 Z"/>
        <path ${attr("Shoulders")} d="M152 99 C166 102, 174 113, 174 128 C169 135, 160 136, 153 130 C150 120, 148 110, 145 102 Z"/>

        <!-- Chest (full sculpted pectorals) -->
        <path ${attr("Chest")} d="M108 103 C95 101, 82 102, 74 107 C70 117, 69 131, 75 140 C85 147, 99 146, 108 140 Z"/>
        <path ${attr("Chest")} d="M112 103 C125 101, 138 102, 146 107 C150 117, 151 131, 145 140 C135 147, 121 146, 112 140 Z"/>

        <!-- Biceps -->
        <path ${attr("Biceps")} d="M66 132 C60 137, 52 136, 46 130 C42 145, 39 160, 39 173 C44 177, 51 177, 56 172 C60 159, 63 145, 66 132 Z"/>
        <path ${attr("Biceps")} d="M154 132 C160 137, 168 136, 174 130 C178 145, 181 160, 181 173 C176 177, 169 177, 164 172 C160 159, 157 145, 154 132 Z"/>

        <!-- Forearms (smooth taper to wrist) -->
        <path ${attr("Forearms")} d="M38 176 C44 179, 50 179, 55 174 C50 191, 44 206, 37 220 C33 219, 29 217, 27 214 C31 200, 35 188, 38 176 Z"/>
        <path ${attr("Forearms")} d="M182 176 C176 179, 170 179, 165 174 C170 191, 176 206, 183 220 C187 219, 191 217, 193 214 C189 200, 185 188, 182 176 Z"/>

        <!-- Core / Abs -->
        <path ${attr("Core")} d="M84 147 C96 150, 124 150, 136 147 C138 164, 136 183, 131 202 C125 215, 117 223, 110 226 C103 223, 95 215, 89 202 C84 183, 82 164, 84 147 Z"/>
        <path d="M110 150 L110 222 M87 165 Q110 168 133 165 M88 182 Q110 185 132 182 M92 199 Q110 202 128 199" fill="none" stroke="rgba(11,15,23,0.46)" stroke-width="1.2" stroke-linecap="round"/>

        <!-- Quads -->
        <path ${attr("Quads")} d="M77 213 C88 224, 99 236, 107 242 C106 266, 105 289, 102 307 C95 313, 86 311, 81 301 C74 276, 73 242, 77 213 Z"/>
        <path ${attr("Quads")} d="M143 213 C132 224, 121 236, 113 242 C114 266, 115 289, 118 307 C125 313, 134 311, 139 301 C146 276, 147 242, 143 213 Z"/>
        <path d="M89 235 C86 259, 87 281, 89 303 M131 235 C134 259, 133 281, 131 303" fill="none" stroke="rgba(11,15,23,0.34)" stroke-width="1"/>

        <!-- Knees -->
        <path d="M83 316 Q91 311 99 316 Q91 324 83 316 Z M121 316 Q129 311 137 316 Q129 324 121 316 Z" fill="rgba(148,163,184,0.14)"/>

        <!-- Calves -->
        <path ${attr("Calves")} d="M82 328 C89 325, 97 327, 101 333 C102 353, 100 374, 98 390 C93 392, 88 391, 85 385 C81 368, 80 347, 82 328 Z"/>
        <path ${attr("Calves")} d="M138 328 C131 325, 123 327, 119 333 C118 353, 120 374, 122 390 C127 392, 132 391, 135 385 C139 368, 140 347, 138 328 Z"/>

        <ellipse cx="110" cy="196" rx="1.6" ry="2.2" fill="rgba(11,15,23,0.48)"/>
      </svg>`;

    // BACK anatomical view
    const backSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 200 434" class="body-map-svg" aria-label="Back anatomical body map">
        ${defs}
        <text x="110" y="15" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui, -apple-system, sans-serif">BACK</text>

        <!-- Balanced 7.4-head human silhouette -->
        <path fill="url(#${skinId})" stroke="rgba(148,163,184,0.3)" stroke-width="1.25" stroke-linejoin="round" d="${bodyOutline}"/>

        <path d="M99 66 Q110 72 121 66" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="0.9"/>

        <!-- Rear Shoulders -->
        <path ${attr("Shoulders")} d="M68 99 C54 102, 46 113, 46 128 C51 135, 60 136, 67 130 C70 120, 72 110, 75 102 Z"/>
        <path ${attr("Shoulders")} d="M152 99 C166 102, 174 113, 174 128 C169 135, 160 136, 153 130 C150 120, 148 110, 145 102 Z"/>

        <!-- Broad Athletic Back (Traps + Rhomboids + Lats + Erectors) -->
        <path ${attr("Back")} d="M96 84 L124 84 C135 91, 146 97, 152 106 C156 122, 153 142, 146 161 C141 177, 138 190, 136 199 C123 195, 97 195, 84 199 C82 190, 79 177, 74 161 C67 142, 64 122, 68 106 C74 97, 85 91, 96 84 Z"/>
        <path d="M110 86 L110 196 M90 115 C98 126, 100 141, 94 156 M130 115 C122 126, 120 141, 126 156" fill="none" stroke="rgba(11,15,23,0.45)" stroke-width="1.25" stroke-linecap="round"/>

        <!-- Triceps -->
        <path ${attr("Triceps")} d="M66 132 C60 137, 52 136, 46 130 C42 145, 39 160, 39 173 C44 177, 51 177, 56 172 C60 159, 63 145, 66 132 Z"/>
        <path ${attr("Triceps")} d="M154 132 C160 137, 168 136, 174 130 C178 145, 181 160, 181 173 C176 177, 169 177, 164 172 C160 159, 157 145, 154 132 Z"/>

        <!-- Forearms -->
        <path ${attr("Forearms")} d="M38 176 C44 179, 50 179, 55 174 C50 191, 44 206, 37 220 C33 219, 29 217, 27 214 C31 200, 35 188, 38 176 Z"/>
        <path ${attr("Forearms")} d="M182 176 C176 179, 170 179, 165 174 C170 191, 176 206, 183 220 C187 219, 191 217, 193 214 C189 200, 185 188, 182 176 Z"/>

        <!-- Glutes -->
        <path ${attr("Glutes")} d="M108 201 C96 200, 84 202, 78 209 C72 220, 71 234, 77 245 C85 252, 99 252, 108 242 Z"/>
        <path ${attr("Glutes")} d="M112 201 C124 200, 136 202, 142 209 C148 220, 149 234, 143 245 C135 252, 121 252, 112 242 Z"/>

        <!-- Hamstrings -->
        <path ${attr("Hamstrings")} d="M77 249 C86 256, 99 254, 107 246 C106 270, 105 294, 101 312 C94 317, 85 315, 80 306 C74 286, 73 267, 77 249 Z"/>
        <path ${attr("Hamstrings")} d="M143 249 C134 256, 121 254, 113 246 C114 270, 115 294, 119 312 C126 317, 135 315, 140 306 C146 286, 147 267, 143 249 Z"/>
        <path d="M90 258 C89 278, 89 295, 90 310 M130 258 C131 278, 131 295, 130 310" fill="none" stroke="rgba(11,15,23,0.34)" stroke-width="1"/>

        <!-- Diamond Calves -->
        <path ${attr("Calves")} d="M81 327 C89 322, 98 324, 102 332 C103 351, 101 372, 98 389 C93 391, 88 390, 84 383 C80 365, 79 345, 81 327 Z"/>
        <path ${attr("Calves")} d="M139 327 C131 322, 122 324, 118 332 C117 351, 119 372, 122 389 C127 391, 132 390, 136 383 C140 365, 141 345, 139 327 Z"/>
        <path d="M92 333 L92 363 M128 333 L128 363" fill="none" stroke="rgba(11,15,23,0.3)" stroke-width="1"/>
        <!-- Achilles tendon contour -->
        <path d="M92 389 L92 409 M128 389 L128 409" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;

    return { frontSvg, backSvg };
  }

  function renderBodyMap(muscleCounts, options = {}) {
    const { palette = "frequency", compact = false } = options;
    const { frontSvg, backSvg } = buildBodyMapSvgs(muscleCounts, options);

    const legendHtml =
      palette === "session"
        ? `<div class="body-map-legend">
             <span>Rest</span>
             <i style="background:#1e293b" title="Resting"></i>
             <i style="background:#fbbf24" title="Secondary"></i>
             <i style="background:#f97316" title="Worked"></i>
             <i style="background:#fc4c02" title="Primary Focus"></i>
             <span>Primary</span>
           </div>`
        : `<div class="body-map-legend">
             <span>Untrained</span>
             <i style="background:#1e293b" title="Untrained"></i>
             <i style="background:#3f6212" title="Low"></i>
             <i style="background:#65a30d" title="Moderate"></i>
             <i style="background:#f59e0b" title="High"></i>
             <i style="background:#fc4c02" title="Peak"></i>
             <span>Peak</span>
           </div>`;

    return `
      <div class="body-map-pair ${compact ? "is-compact" : ""}">
        <div class="body-map-side">${frontSvg}</div>
        <div class="body-map-side">${backSvg}</div>
      </div>
      ${legendHtml}
    `;
  }

  function svgToImage(svgText) {
    return new Promise((resolve, reject) => {
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // Render a Strava-ready 1080x1350 PNG Workout Summary + Anatomical Muscle Heat Body Map Card
  async function renderWorkoutCardBlob(workout, muscleCounts, meta = {}) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext("2d");

    // Deep obsidian gradient backdrop
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b1120");
    bg.addColorStop(0.55, "#0f172a");
    bg.addColorStop(1, "#090d16");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // Subtle Strava-orange & lime ambient glow at top
    const glow1 = c.createRadialGradient(W * 0.22, 120, 20, W * 0.22, 120, 420);
    glow1.addColorStop(0, "rgba(252, 76, 2, 0.20)");
    glow1.addColorStop(1, "rgba(252, 76, 2, 0)");
    c.fillStyle = glow1;
    c.fillRect(0, 0, W, 560);

    const glow2 = c.createRadialGradient(W * 0.82, 180, 20, W * 0.82, 180, 380);
    glow2.addColorStop(0, "rgba(163, 230, 53, 0.14)");
    glow2.addColorStop(1, "rgba(163, 230, 53, 0)");
    c.fillStyle = glow2;
    c.fillRect(0, 0, W, 560);

    // Header badge: FIT ME + Date
    const padX = 64;
    drawRoundedRect(c, padX, 56, 148, 46, 12);
    c.fillStyle = "#a3e635";
    c.fill();
    c.fillStyle = "#0b1120";
    c.font = "900 24px system-ui, -apple-system, sans-serif";
    c.textBaseline = "middle";
    c.fillText("FIT ME", padX + 30, 80);

    const dt = new Date((workout && workout.date) || Date.now());
    const dateLabel = isNaN(dt.getTime())
      ? ""
      : dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    c.fillStyle = "#94a3b8";
    c.font = "600 24px system-ui, -apple-system, sans-serif";
    c.textAlign = "right";
    c.fillText(dateLabel, W - padX, 80);
    c.textAlign = "left";

    // Workout Title
    const title = String((workout && workout.sessionName) || "Fit Me Workout");
    c.fillStyle = "#f8fafc";
    c.font = "800 50px system-ui, -apple-system, sans-serif";
    const clippedTitle = title.length > 28 ? `${title.slice(0, 27)}…` : title;
    c.fillText(clippedTitle, padX, 166);

    // KPI row (3 sleek stat cards)
    const stats = meta.stats || [
      { label: "DURATION", value: meta.durationText || "—" },
      { label: "VOLUME", value: meta.volumeText || "—" },
      { label: "SETS", value: String((workout && workout.totalSets) || 0) },
    ];
    const kpiY = 216;
    const kpiGap = 20;
    const kpiW = (W - padX * 2 - kpiGap * (stats.length - 1)) / stats.length;
    stats.forEach((st, idx) => {
      const x = padX + idx * (kpiW + kpiGap);
      drawRoundedRect(c, x, kpiY, kpiW, 112, 20);
      c.fillStyle = "rgba(30, 41, 59, 0.72)";
      c.fill();
      c.strokeStyle = "rgba(148, 163, 184, 0.22)";
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = "#94a3b8";
      c.font = "700 20px system-ui, -apple-system, sans-serif";
      c.fillText(String(st.label || "").toUpperCase(), x + 24, kpiY + 34);

      c.fillStyle = idx === 1 ? "#fc4c02" : "#f8fafc";
      c.font = "800 38px system-ui, -apple-system, sans-serif";
      c.fillText(String(st.value || "—"), x + 24, kpiY + 78);
    });

    // Body Map showcase panel
    const panelY = 356;
    const panelH = 680;
    drawRoundedRect(c, padX, panelY, W - padX * 2, panelH, 28);
    c.fillStyle = "rgba(15, 23, 42, 0.85)";
    c.fill();
    c.strokeStyle = "rgba(148, 163, 184, 0.2)";
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = "#cbd5e1";
    c.font = "800 22px system-ui, -apple-system, sans-serif";
    c.fillText("MUSCLES WORKED", padX + 32, panelY + 42);

    const hasMuscles = Object.values(muscleCounts || {}).some((v) => v > 0);
    const { frontSvg, backSvg } = buildBodyMapSvgs(muscleCounts, {
      hasHistory: hasMuscles,
      palette: "session",
      onClickAttr: "",
      idPrefix: `bmcard${++svgCounter}`,
    });
    const [frontImg, backImg] = await Promise.all([svgToImage(frontSvg), svgToImage(backSvg)]);
    const figH = 572;
    const figW = (figH * 200) / 434; // ~264px
    const centerMid = W / 2;
    c.drawImage(frontImg, centerMid - figW - 36, panelY + 74, figW, figH);
    c.drawImage(backImg, centerMid + 36, panelY + 74, figW, figH);

    // Worked Muscles Pills + Top Exercises Footer
    const workedSorted = Object.entries(muscleCounts || {})
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    let cursorY = panelY + panelH + 46;
    if (workedSorted.length) {
      let cx = padX;
      c.font = "700 22px system-ui, -apple-system, sans-serif";
      const maxVal = workedSorted[0][1] || 1;
      workedSorted.forEach(([m, cnt]) => {
        const label = `${m} · ${cnt}s`;
        const tw = c.measureText(label).width + 38;
        if (cx + tw > W - padX) {
          cx = padX;
          cursorY += 54;
        }
        drawRoundedRect(c, cx, cursorY - 22, tw, 44, 22);
        const col = getHeatColor(cnt / maxVal, true, "session");
        c.fillStyle = `${col}26`;
        c.fill();
        c.strokeStyle = `${col}99`;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = "#f8fafc";
        c.fillText(label, cx + 19, cursorY + 1);
        cx += tw + 14;
      });
      cursorY += 58;
    }

    // Exercise highlights (up to 3 concise lines)
    const exLines = Array.isArray(meta.exerciseLines) ? meta.exerciseLines.slice(0, 3) : [];
    c.fillStyle = "#94a3b8";
    c.font = "600 23px system-ui, -apple-system, sans-serif";
    exLines.forEach((line) => {
      if (cursorY > H - 88) return;
      const clipped = line.length > 56 ? `${line.slice(0, 55)}…` : line;
      c.fillText(clipped, padX, cursorY);
      cursorY += 34;
    });

    // Bottom brand line
    c.fillStyle = "#64748b";
    c.font = "700 20px system-ui, -apple-system, sans-serif";
    c.fillText("FIT ME • HYBRID TRAINING OS", padX, H - 44);
    if (meta.prCount > 0) {
      c.textAlign = "right";
      c.fillStyle = "#a3e635";
      c.fillText(`🏆 ${meta.prCount} NEW PR${meta.prCount > 1 ? "S" : ""}`, W - padX, H - 44);
      c.textAlign = "left";
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not render workout card image"));
      }, "image/png");
    });
  }

  async function shareOrDownloadWorkoutCard(workout, muscleCounts, meta = {}, toast) {
    const isVi = Boolean(window.FitI18n && window.FitI18n.isVi());
    try {
      const blob = await renderWorkoutCardBlob(workout, muscleCounts, meta);
      const safeName = String((workout && workout.sessionName) || "fitme-workout")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 36);
      const fileName = `${safeName || "fitme-workout"}-bodymap.png`;
      const file = typeof File === "function" ? new File([blob], fileName, { type: "image/png" }) : null;

      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        try {
          await navigator.share({
            title: (workout && workout.sessionName) || "Fit Me Workout",
            files: [file],
          });
          return true;
        } catch (shareErr) {
          if (shareErr && shareErr.name === "AbortError") return false;
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      if (toast) {
        toast(isVi ? "📸 Đã lưu ảnh Body Map — bạn có thể gắn lên Strava!" : "📸 Saved Body Map PNG — ready to attach on Strava!");
      }
      return true;
    } catch (err) {
      if (toast) toast(err && err.message ? err.message : "Could not export Body Map card");
      return false;
    }
  }

  window.BodyMap = {
    renderBodyMap,
    getHeatColor,
    renderWorkoutCardBlob,
    shareOrDownloadWorkoutCard,
  };
})();
