// Realistic Anatomical Front & Back SVG Body Map for Training Frequency Heatmap
// Proportioned 7.4-head athletic silhouette with balanced head, neck, torso, hands & ankles.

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
      return hasHistory && val > 0 ? "rgba(255,255,255,0.24)" : "rgba(148,163,184,0.22)";
    }

    function filterFor(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      if (selectedMuscle === area) return 'filter="url(#bmGlowSel)"';
      return hasHistory && val > 0 ? 'filter="url(#bmGlow)"' : "";
    }

    function attr(area) {
      const val = (muscleCounts && muscleCounts[area]) || 0;
      const sw = selectedMuscle === area ? "2.0" : "0.8";
      return `class="bm-region ${val > 0 ? "active" : ""} ${selectedMuscle === area ? "selected" : ""}" ${onClickAttr}="${area}" fill="${fillFor(area)}" stroke="${strokeFor(area)}" stroke-width="${sw}" ${filterFor(area)}`;
    }

    const defs = `
      <defs>
        <filter id="bmGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.4" flood-color="#f97316" flood-opacity="0.3"/>
        </filter>
        <filter id="bmGlowSel" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.4" flood-color="#a3e635" flood-opacity="0.65"/>
        </filter>
        <linearGradient id="bmSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1b2638"/>
          <stop offset="55%" stop-color="#162030"/>
          <stop offset="100%" stop-color="#121a28"/>
        </linearGradient>
      </defs>
    `;

    // Symmetrical 7.4-head athletic silhouette centered at x=110 (viewBox 10 0 200 434)
    // Head: w=42 (89..131), h=54 (22..76)
    // Neck: w=26 (97..123), strong & athletic
    // Shoulders: 44..176 (outer delts)
    // Waist: 76..144 (athletic taper, natural)
    // Thighs: 74..106 & 114..146 (w=32 each)
    // Knees: 80..102 & 118..140 (w=22 each)
    // Calves: 78..104 & 116..142 (w=26 each)
    // Ankles: 84..100 & 120..136 (w=16 each — solid, realistic!)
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
      <svg viewBox="10 0 200 434" class="body-map-svg" aria-label="Front anatomical body map">
        ${defs}
        <text x="110" y="15" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui">FRONT</text>

        <!-- Balanced 7.4-head human silhouette -->
        <path fill="url(#bmSkin)" stroke="rgba(148,163,184,0.3)" stroke-width="1.25" stroke-linejoin="round" d="${bodyOutline}"/>

        <!-- Jawline, neck muscles & clavicles -->
        <path d="M97 45 Q110 43 123 45" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="0.9" stroke-linecap="round"/>
        <path d="M100 68 Q110 74 120 68" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="0.9" stroke-linecap="round"/>
        <path d="M100 77 L107 96 M120 77 L113 96" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="0.95" stroke-linecap="round"/>
        <path d="M74 99 Q93 104 108 100 M146 99 Q127 104 112 100" fill="none" stroke="rgba(148,163,184,0.32)" stroke-width="1.1" stroke-linecap="round"/>

        <!-- Upper Traps -->
        <path d="M96 86 C88 92, 76 96, 65 98 C77 98, 90 98, 102 97 Z" fill="#1e293b" stroke="rgba(148,163,184,0.22)" stroke-width="0.7"/>
        <path d="M124 86 C132 92, 144 96, 155 98 C143 98, 130 98, 118 97 Z" fill="#1e293b" stroke="rgba(148,163,184,0.22)" stroke-width="0.7"/>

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

        <!-- Core / Abs (contained neatly inside torso) -->
        <path ${attr("Core")} d="M84 147 C96 150, 124 150, 136 147 C138 164, 136 183, 131 202 C125 215, 117 223, 110 226 C103 223, 95 215, 89 202 C84 183, 82 164, 84 147 Z"/>
        <path d="M110 150 L110 222 M87 165 Q110 168 133 165 M88 182 Q110 185 132 182 M92 199 Q110 202 128 199" fill="none" stroke="rgba(11,15,23,0.46)" stroke-width="1.2" stroke-linecap="round"/>

        <!-- Quads (strong balanced thighs) -->
        <path ${attr("Quads")} d="M77 213 C88 224, 99 236, 107 242 C106 266, 105 289, 102 307 C95 313, 86 311, 81 301 C74 276, 73 242, 77 213 Z"/>
        <path ${attr("Quads")} d="M143 213 C132 224, 121 236, 113 242 C114 266, 115 289, 118 307 C125 313, 134 311, 139 301 C146 276, 147 242, 143 213 Z"/>
        <path d="M89 235 C86 259, 87 281, 89 303 M131 235 C134 259, 133 281, 131 303" fill="none" stroke="rgba(11,15,23,0.34)" stroke-width="1"/>

        <!-- Knees -->
        <path d="M83 316 Q91 311 99 316 Q91 324 83 316 Z M121 316 Q129 311 137 316 Q129 324 121 316 Z" fill="rgba(148,163,184,0.14)"/>

        <!-- Calves (proportional, flowing smoothly into solid ankles) -->
        <path ${attr("Calves")} d="M82 328 C89 325, 97 327, 101 333 C102 353, 100 374, 98 390 C93 392, 88 391, 85 385 C81 368, 80 347, 82 328 Z"/>
        <path ${attr("Calves")} d="M138 328 C131 325, 123 327, 119 333 C118 353, 120 374, 122 390 C127 392, 132 391, 135 385 C139 368, 140 347, 138 328 Z"/>

        <ellipse cx="110" cy="196" rx="1.6" ry="2.2" fill="rgba(11,15,23,0.48)"/>
      </svg>`;

    // BACK anatomical view
    const backSvg = `
      <svg viewBox="10 0 200 434" class="body-map-svg" aria-label="Back anatomical body map">
        ${defs}
        <text x="110" y="15" text-anchor="middle" fill="#64748b" font-size="11" font-weight="800" letter-spacing="1.6" font-family="system-ui">BACK</text>

        <!-- Balanced 7.4-head human silhouette -->
        <path fill="url(#bmSkin)" stroke="rgba(148,163,184,0.3)" stroke-width="1.25" stroke-linejoin="round" d="${bodyOutline}"/>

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

        <!-- Diamond Calves tapering smoothly into solid ankles -->
        <path ${attr("Calves")} d="M81 327 C89 322, 98 324, 102 332 C103 351, 101 372, 98 389 C93 391, 88 390, 84 383 C80 365, 79 345, 81 327 Z"/>
        <path ${attr("Calves")} d="M139 327 C131 322, 122 324, 118 332 C117 351, 119 372, 122 389 C127 391, 132 390, 136 383 C140 365, 141 345, 139 327 Z"/>
        <path d="M92 333 L92 363 M128 333 L128 363" fill="none" stroke="rgba(11,15,23,0.3)" stroke-width="1"/>
        <!-- Achilles tendon contour -->
        <path d="M92 389 L92 409 M128 389 L128 409" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="1.4" stroke-linecap="round"/>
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
