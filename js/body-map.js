// Realistic Anatomical Front & Back SVG Body Map for Training Frequency Heatmap
// Organic athletic silhouette with sculpted muscle groups, subtle fiber contours, and glow states.

(function () {
  function getHeatColor(ratio, hasHistory) {
    if (!hasHistory || ratio <= 0) return "#1f293b";
    if (ratio < 0.25) return "#3f6212"; // subtle lime
    if (ratio < 0.5) return "#65a30d";  // active lime-green
    if (ratio < 0.75) return "#f59e0b"; // high amber
    return "#f97316";                   // peak flame orange
  }

  function renderBodyMap(muscleCounts, options = {}) {
    const {
      selectedMuscle = null,
      hasHistory = false,
      onClickAttr = "data-muscle",
    } = options;

    const values = Object.values(muscleCounts || {}).filter((v) => v > 0);
    const maxVal = values.length ? Math.max(...values) : 1;

    function fillFor(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      return getHeatColor(val / maxVal, hasHistory && val > 0);
    }

    function strokeFor(area) {
      if (selectedMuscle === area) return "#a3e635";
      const val = (muscleCounts && muscleCounts[area]) || 0;
      return hasHistory && val > 0 ? "rgba(255,255,255,0.22)" : "rgba(148,163,184,0.16)";
    }

    function filterFor(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      if (selectedMuscle === area) return 'filter="url(#bmGlowSel)"';
      return hasHistory && val > 0 ? 'filter="url(#bmGlow)"' : "";
    }

    function attr(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      const sw = selectedMuscle === area ? "2.1" : "0.85";
      return `class="bm-region ${val > 0 ? "active" : ""} ${selectedMuscle === area ? "selected" : ""}" ${onClickAttr}="${area}" fill="${fillFor(area)}" stroke="${strokeFor(area)}" stroke-width="${sw}" ${filterFor(area)}`;
    }

    const defs = `
      <defs>
        <filter id="bmGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.4" flood-color="#f97316" flood-opacity="0.28"/>
        </filter>
        <filter id="bmGlowSel" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.4" flood-color="#a3e635" flood-opacity="0.65"/>
        </filter>
        <linearGradient id="bmSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#192233"/>
          <stop offset="100%" stop-color="#131b29"/>
        </linearGradient>
      </defs>
    `;

    // FRONT: athletic standing pose with realistic human silhouette base + layered sculpted muscle groups
    const frontSvg = `
      <svg viewBox="0 0 220 420" class="body-map-svg" aria-label="Front anatomical body map">
        ${defs}
        <text x="110" y="20" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui">FRONT</text>

        <!-- Continuous organic human silhouette base -->
        <path fill="url(#bmSkin)" stroke="rgba(148,163,184,0.22)" stroke-width="1.2" stroke-linejoin="round" d="
          M110 30
          C122 30, 129 40, 128 53 C127 64, 121 71, 118 75
          L120 84 C131 89, 146 93, 155 98
          C165 103, 169 114, 170 128
          C172 146, 177 162, 181 178
          C184 190, 189 205, 193 216
          C197 224, 199 232, 195 239
          C193 243, 188 242, 186 237
          C183 231, 181 224, 177 219
          C172 206, 166 190, 160 174
          C156 164, 152 150, 149 138
          C147 148, 144 166, 141 182
          C139 194, 143 206, 145 218
          C148 238, 147 264, 142 290
          C139 304, 138 314, 139 326
          C141 344, 138 366, 132 384
          C131 391, 139 396, 145 400
          C147 404, 142 409, 133 409
          C123 409, 117 405, 117 398
          C117 390, 120 381, 120 368
          C117 348, 116 326, 116 310
          C115 288, 113 252, 110 232
          C107 252, 105 288, 104 310
          C104 326, 103 348, 100 368
          C100 381, 103 390, 103 398
          C103 405, 97 409, 87 409
          C78 409, 73 404, 75 400
          C81 396, 89 391, 88 384
          C82 366, 79 344, 81 326
          C82 314, 81 304, 78 290
          C73 264, 72 238, 75 218
          C77 206, 81 194, 79 182
          C76 166, 73 148, 71 138
          C68 150, 64 164, 60 174
          C54 190, 48 206, 43 219
          C39 224, 37 231, 34 237
          C32 242, 27 243, 25 239
          C21 232, 23 224, 27 216
          C31 205, 36 190, 39 178
          C43 162, 48 146, 50 128
          C51 114, 55 103, 65 98
          C74 93, 89 89, 100 84
          L102 75 C99 71, 93 64, 92 53 C91 40, 98 30, 110 30 Z
        "/>

        <!-- Clavicle & jaw subtle contour -->
        <path d="M98 71 Q110 78 122 71" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="0.9"/>
        <path d="M84 95 Q100 99 109 98 M136 95 Q120 99 111 98" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="0.9"/>

        <!-- Upper Traps (connect to Back subtly) -->
        <path d="M99 84 C93 90, 84 94, 75 97 C82 95, 92 94, 101 94 Z" fill="#1e293b" stroke="rgba(148,163,184,0.16)" stroke-width="0.7"/>
        <path d="M121 84 C127 90, 136 94, 145 97 C138 95, 128 94, 119 94 Z" fill="#1e293b" stroke="rgba(148,163,184,0.16)" stroke-width="0.7"/>

        <!-- Shoulders (rounded anterior/lateral deltoids) -->
        <path ${attr("Shoulders")} d="M72 98 C59 100, 52 110, 52 126 C55 130, 62 132, 68 127 C70 118, 72 108, 76 101 Z"/>
        <path ${attr("Shoulders")} d="M148 98 C161 100, 168 110, 168 126 C165 130, 158 132, 152 127 C150 118, 148 108, 144 101 Z"/>

        <!-- Chest (sculpted pectoralis major) -->
        <path ${attr("Chest")} d="M108 101 C98 99, 85 100, 77 104 C73 113, 72 126, 76 135 C83 141, 97 141, 108 136 Z"/>
        <path ${attr("Chest")} d="M112 101 C122 99, 135 100, 143 104 C147 113, 148 126, 144 135 C137 141, 123 141, 112 136 Z"/>

        <!-- Biceps (curved organic upper arms) -->
        <path ${attr("Biceps")} d="M68 130 C63 134, 56 132, 51 129 C48 142, 46 156, 47 169 C51 172, 57 172, 61 168 C64 156, 67 143, 68 130 Z"/>
        <path ${attr("Biceps")} d="M152 130 C157 134, 164 132, 169 129 C172 142, 174 156, 173 169 C169 172, 163 172, 159 168 C156 156, 153 143, 152 130 Z"/>

        <!-- Forearms (tapered organic brachioradialis) -->
        <path ${attr("Forearms")} d="M46 172 C51 176, 56 176, 60 172 C56 188, 49 205, 42 218 C39 217, 36 215, 34 212 C38 197, 43 184, 46 172 Z"/>
        <path ${attr("Forearms")} d="M174 172 C169 176, 164 176, 160 172 C164 188, 171 205, 178 218 C181 217, 184 215, 186 212 C182 197, 177 184, 174 172 Z"/>

        <!-- Core / Abs (sculpted 6-pack + subtle taper) -->
        <path ${attr("Core")} d="M84 143 C96 146, 124 146, 136 143 C138 159, 136 178, 132 196 C125 208, 118 216, 110 218 C102 216, 95 208, 88 196 C84 178, 82 159, 84 143 Z"/>
        <!-- Subtle ab separation lines -->
        <path d="M110 146 L110 214 M88 161 Q110 164 132 161 M89 177 Q110 180 131 177 M92 194 Q110 197 128 194" fill="none" stroke="rgba(11,15,23,0.42)" stroke-width="1.2" stroke-linecap="round"/>

        <!-- Subtle side obliques -->
        <path d="M77 140 C80 141, 82 143, 83 146 C81 161, 83 179, 87 195 C84 196, 80 194, 79 188 C78 171, 75 153, 77 140 Z" fill="rgba(148,163,184,0.06)"/>
        <path d="M143 140 C140 141, 138 143, 137 146 C139 161, 137 179, 133 195 C136 196, 140 194, 141 188 C142 171, 145 153, 143 140 Z" fill="rgba(148,163,184,0.06)"/>

        <!-- Quads (sweeping teardrop quadriceps) -->
        <path ${attr("Quads")} d="M81 206 C89 216, 100 226, 108 232 C106 254, 104 278, 102 296 C95 304, 85 302, 81 292 C76 266, 75 232, 81 206 Z"/>
        <path ${attr("Quads")} d="M139 206 C131 216, 120 226, 112 232 C114 254, 116 278, 118 296 C125 304, 135 302, 139 292 C144 266, 145 232, 139 206 Z"/>
        <!-- Subtle quad fiber separation -->
        <path d="M90 224 C88 248, 88 272, 90 293 M130 224 C132 248, 132 272, 130 293" fill="none" stroke="rgba(11,15,23,0.3)" stroke-width="1"/>

        <!-- Knees / patella contour -->
        <path d="M86 306 Q93 302 99 306 Q93 313 86 306 Z M121 306 Q127 302 134 306 Q127 313 121 306 Z" fill="rgba(148,163,184,0.1)"/>

        <!-- Calves / anterior tibialis -->
        <path ${attr("Calves")} d="M83 318 C90 315, 98 317, 102 322 C102 341, 100 361, 97 376 C92 378, 87 376, 84 371 C81 354, 80 334, 83 318 Z"/>
        <path ${attr("Calves")} d="M137 318 C130 315, 122 317, 118 322 C118 341, 120 361, 123 376 C128 378, 133 376, 136 371 C139 354, 140 334, 137 318 Z"/>
      </svg>`;

    // BACK: organic athletic posterior view
    const backSvg = `
      <svg viewBox="0 0 220 420" class="body-map-svg" aria-label="Back anatomical body map">
        ${defs}
        <text x="110" y="20" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui">BACK</text>

        <!-- Continuous organic human silhouette base -->
        <path fill="url(#bmSkin)" stroke="rgba(148,163,184,0.22)" stroke-width="1.2" stroke-linejoin="round" d="
          M110 30
          C122 30, 129 40, 128 53 C127 64, 121 71, 118 75
          L120 84 C131 89, 146 93, 155 98
          C165 103, 169 114, 170 128
          C172 146, 177 162, 181 178
          C184 190, 189 205, 193 216
          C197 224, 199 232, 195 239
          C193 243, 188 242, 186 237
          C183 231, 181 224, 177 219
          C172 206, 166 190, 160 174
          C156 164, 152 150, 149 138
          C147 148, 144 166, 141 182
          C139 194, 143 206, 145 218
          C148 238, 147 264, 142 290
          C139 304, 138 314, 139 326
          C141 344, 138 366, 132 384
          C131 391, 139 396, 145 400
          C147 404, 142 409, 133 409
          C123 409, 117 405, 117 398
          C117 390, 120 381, 120 368
          C117 348, 116 326, 116 310
          C115 288, 113 252, 110 232
          C107 252, 105 288, 104 310
          C104 326, 103 348, 100 368
          C100 381, 103 390, 103 398
          C103 405, 97 409, 87 409
          C78 409, 73 404, 75 400
          C81 396, 89 391, 88 384
          C82 366, 79 344, 81 326
          C82 314, 81 304, 78 290
          C73 264, 72 238, 75 218
          C77 206, 81 194, 79 182
          C76 166, 73 148, 71 138
          C68 150, 64 164, 60 174
          C54 190, 48 206, 43 219
          C39 224, 37 231, 34 237
          C32 242, 27 243, 25 239
          C21 232, 23 224, 27 216
          C31 205, 36 190, 39 178
          C43 162, 48 146, 50 128
          C51 114, 55 103, 65 98
          C74 93, 89 89, 100 84
          L102 75 C99 71, 93 64, 92 53 C91 40, 98 30, 110 30 Z
        "/>

        <!-- Rear Shoulders (posterior deltoids) -->
        <path ${attr("Shoulders")} d="M72 98 C59 100, 52 110, 52 126 C55 130, 62 132, 68 127 C70 118, 72 108, 76 101 Z"/>
        <path ${attr("Shoulders")} d="M148 98 C161 100, 168 110, 168 126 C165 130, 158 132, 152 127 C150 118, 148 108, 144 101 Z"/>

        <!-- Back (Traps + Rhomboids + Lats + Spinal Erectors) -->
        <path ${attr("Back")} d="M100 84 L120 84 C129 91, 139 97, 144 104 C147 118, 146 135, 141 152 C136 168, 134 182, 132 191 C122 187, 98 187, 88 191 C86 182, 84 168, 79 152 C74 135, 73 118, 76 104 C81 97, 91 91, 100 84 Z"/>
        <!-- Subtle spine & scapulae lines -->
        <path d="M110 86 L110 189 M92 116 C98 124, 100 136, 95 148 M128 116 C122 124, 120 136, 125 148" fill="none" stroke="rgba(11,15,23,0.4)" stroke-width="1.2" stroke-linecap="round"/>

        <!-- Triceps (horseshoe lateral/long heads) -->
        <path ${attr("Triceps")} d="M68 130 C63 134, 56 132, 51 129 C48 142, 46 156, 47 169 C51 172, 57 172, 61 168 C64 156, 67 143, 68 130 Z"/>
        <path ${attr("Triceps")} d="M152 130 C157 134, 164 132, 169 129 C172 142, 174 156, 173 169 C169 172, 163 172, 159 168 C156 156, 153 143, 152 130 Z"/>

        <!-- Forearms (extensors) -->
        <path ${attr("Forearms")} d="M46 172 C51 176, 56 176, 60 172 C56 188, 49 205, 42 218 C39 217, 36 215, 34 212 C38 197, 43 184, 46 172 Z"/>
        <path ${attr("Forearms")} d="M174 172 C169 176, 164 176, 160 172 C164 188, 171 205, 178 218 C181 217, 184 215, 186 212 C182 197, 177 184, 174 172 Z"/>

        <!-- Glutes (rounded gluteus maximus) -->
        <path ${attr("Glutes")} d="M108 192 C98 191, 87 193, 81 198 C74 208, 73 221, 78 232 C86 239, 99 239, 108 230 Z"/>
        <path ${attr("Glutes")} d="M112 192 C122 191, 133 193, 139 198 C146 208, 147 221, 142 232 C134 239, 121 239, 112 230 Z"/>

        <!-- Hamstrings (sculpted posterior thigh) -->
        <path ${attr("Hamstrings")} d="M80 236 C88 242, 99 240, 107 234 C105 256, 104 280, 101 298 C94 303, 86 301, 81 293 C77 274, 76 254, 80 236 Z"/>
        <path ${attr("Hamstrings")} d="M140 236 C132 242, 121 240, 113 234 C115 256, 116 280, 119 298 C126 303, 134 301, 139 293 C143 274, 144 254, 140 236 Z"/>
        <path d="M92 244 C91 264, 91 280, 92 296 M128 244 C129 264, 129 280, 128 296" fill="none" stroke="rgba(11,15,23,0.3)" stroke-width="1"/>

        <!-- Diamond Calves (gastrocnemius) -->
        <path ${attr("Calves")} d="M82 316 C89 311, 99 313, 103 321 C104 338, 101 356, 97 372 C92 374, 86 372, 83 366 C79 349, 78 331, 82 316 Z"/>
        <path ${attr("Calves")} d="M138 316 C131 311, 121 313, 117 321 C116 338, 119 356, 123 372 C128 374, 134 372, 137 366 C141 349, 142 331, 138 316 Z"/>
        <path d="M92 322 L92 349 M128 322 L128 349" fill="none" stroke="rgba(11,15,23,0.28)" stroke-width="1"/>
      </svg>`;

    return `
      <div class="body-map-pair">
        <div class="body-map-side">${frontSvg}</div>
        <div class="body-map-side">${backSvg}</div>
      </div>
      <div class="body-map-legend">
        <span>Untrained</span>
        <i style="background:#1f293b" title="Untrained"></i>
        <i style="background:#3f6212" title="Low"></i>
        <i style="background:#65a30d" title="Moderate"></i>
        <i style="background:#f59e0b" title="High"></i>
        <i style="background:#f97316" title="Peak"></i>
        <span>Peak</span>
      </div>
    `;
  }

  window.BodyMap = {
    renderBodyMap,
    getHeatColor,
  };
})();
