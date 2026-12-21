// Unified Technical Fitness Illustrations (Everkinetic-inspired textbook line-art style)
// 100% consistent across all 500+ exercises, custom exercises, warm-ups & stretches.
// Crisp dark-slate ink contours, sculpted athletic proportions, athletic shorts/shoes,
// accurate equipment orientation, and targeted primary + secondary muscle shading.

(function () {
  const AREA_COLORS = {
    Chest: "#ea580c",
    Back: "#0284c7",
    Shoulders: "#7c3aed",
    Biceps: "#e11d48",
    Triceps: "#db2777",
    Forearms: "#ea580c",
    Core: "#65a30d",
    Quads: "#16a34a",
    Hamstrings: "#0d9488",
    Glutes: "#d97706",
    Calves: "#0891b2",
    "Full Body": "#ea580c",
  };

  // Classic anatomical textbook palette (crisp ink on clean studio off-white)
  const INK = "#1e293b";
  const INK_SOFT = "#475569";
  const BODY_FILL = "#f1f5f9";
  const BODY_BACK = "#cbd5e1";
  const SHORTS = "#334155";
  const SHOE = "#0f172a";
  const EQUIP_DARK = "#334155";
  const EQUIP_MID = "#64748b";
  const EQUIP_LIGHT = "#94a3b8";
  const PRIMARY = "#ef4444"; // unmistakable Everkinetic anatomical red-coral highlight

  function getAccent(focusArea) {
    return AREA_COLORS[focusArea] || PRIMARY;
  }

  // Sculpted limb segment with dark ink contour and rounded joint caps (clean textbook style)
  function limb(x1, y1, x2, y2, r1, r2, fill = BODY_FILL, stroke = INK) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const belly = Math.max(r1, r2) * 1.1;

    const p1x = (x1 + nx * r1).toFixed(1), p1y = (y1 + ny * r1).toFixed(1);
    const p2x = (x2 + nx * r2).toFixed(1), p2y = (y2 + ny * r2).toFixed(1);
    const p3x = (x2 - nx * r2).toFixed(1), p3y = (y2 - ny * r2).toFixed(1);
    const p4x = (x1 - nx * r1).toFixed(1), p4y = (y1 - ny * r1).toFixed(1);
    const c1x = (mx + nx * belly).toFixed(1), c1y = (my + ny * belly).toFixed(1);
    const c2x = (mx - nx * belly).toFixed(1), c2y = (my - ny * belly).toFixed(1);

    // Outer ink stroke layer (behind fill so joints merge seamlessly like clean line art!)
    const fillPath = `M ${p1x} ${p1y} Q ${c1x} ${c1y} ${p2x} ${p2y} L ${p3x} ${p3y} Q ${c2x} ${c2y} ${p4x} ${p4y} Z`;
    return `<g>
      <circle cx="${x1}" cy="${y1}" r="${(r1 + 1.1).toFixed(1)}" fill="${stroke}"/>
      <circle cx="${x2}" cy="${y2}" r="${(r2 + 1.1).toFixed(1)}" fill="${stroke}"/>
      <path d="${fillPath}" fill="${fill}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="${x1}" cy="${y1}" r="${r1}" fill="${fill}"/>
      <circle cx="${x2}" cy="${y2}" r="${r2}" fill="${fill}"/>
      <path d="${fillPath}" fill="${fill}"/>
    </g>`;
  }

  // Targeted anatomical red-coral muscle highlight overlay
  function mZone(x1, y1, x2, y2, r1, r2, color = PRIMARY, alpha = 0.88) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const belly = Math.max(r1, r2) * 1.12;
    const d = `M ${(x1 + nx * r1).toFixed(1)} ${(y1 + ny * r1).toFixed(1)} Q ${(mx + nx * belly).toFixed(1)} ${(my + ny * belly).toFixed(1)} ${(x2 + nx * r2).toFixed(1)} ${(y2 + ny * r2).toFixed(1)} L ${(x2 - nx * r2).toFixed(1)} ${(y2 - ny * r2).toFixed(1)} Q ${(mx - nx * belly).toFixed(1)} ${(my - ny * belly).toFixed(1)} ${(x1 - nx * r1).toFixed(1)} ${(y1 - ny * r1).toFixed(1)} Z`;
    return `<g fill="${color}" fill-opacity="${alpha}">
      <circle cx="${x1}" cy="${y1}" r="${(r1 * 0.92).toFixed(1)}"/>
      <circle cx="${x2}" cy="${y2}" r="${(r2 * 0.92).toFixed(1)}"/>
      <path d="${d}"/>
    </g>`;
  }

  function mSpot(cx, cy, rx, ry, rot = 0, color = PRIMARY, alpha = 0.9) {
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="${color}" fill-opacity="${alpha}" stroke="${color}" stroke-width="0.6" stroke-opacity="0.5"/>`;
  }

  // Clean athletic head & neck with hair cap
  function athleteHead(cx, cy, r = 7.8, nx = cx, ny = cy + 8, facing = "right") {
    const dir = facing === "left" ? -1 : 1;
    const nose = facing === "front" ? "" : `<path d="M ${(cx + dir * r * 0.9).toFixed(1)} ${(cy - 0.8).toFixed(1)} L ${(cx + dir * (r + 1.8)).toFixed(1)} ${(cy + 1.2).toFixed(1)} L ${(cx + dir * r * 0.82).toFixed(1)} ${(cy + 2.5).toFixed(1)}" fill="${BODY_FILL}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;
    const hair = facing === "front"
      ? `<path d="M ${(cx - r * 0.92).toFixed(1)} ${(cy - 1.2).toFixed(1)} Q ${cx} ${(cy - r * 1.38).toFixed(1)} ${(cx + r * 0.92).toFixed(1)} ${(cy - 1.2).toFixed(1)} Q ${cx} ${(cy - r * 0.65).toFixed(1)} ${(cx - r * 0.92).toFixed(1)} ${(cy - 1.2).toFixed(1)} Z" fill="${INK}"/>`
      : `<path d="M ${(cx - dir * r * 0.95).toFixed(1)} ${(cy + 1.5).toFixed(1)} Q ${(cx - dir * r * 0.35).toFixed(1)} ${(cy - r * 1.3).toFixed(1)} ${(cx + dir * r * 0.9).toFixed(1)} ${(cy - 1.8).toFixed(1)} Q ${(cx + dir * r * 0.2).toFixed(1)} ${(cy - r * 0.55).toFixed(1)} ${(cx - dir * r * 0.55).toFixed(1)} ${(cy + 1.0).toFixed(1)} Z" fill="${INK}"/>`;
    return `<g>
      ${limb(cx, cy + 3, nx, ny, 3.8, 4.4, BODY_FILL)}
      ${nose}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${BODY_FILL}" stroke="${INK}" stroke-width="1.25"/>
      ${hair}
    </g>`;
  }

  // Front V-taper torso with subtle pectoral & abs textbook linework + athletic shorts
  function torsoFront(cx, shY, hipY, wSh = 16.5, wWaist = 11, wHip = 13.5, focusArea = "") {
    const midY = (shY + hipY) * 0.58;
    const body = `M ${cx - wSh} ${shY}
      C ${cx - wSh - 1.5} ${shY + 8}, ${cx - wWaist - 1} ${midY}, ${cx - wWaist} ${hipY - 3}
      L ${cx + wWaist} ${hipY - 3}
      C ${cx + wWaist + 1} ${midY}, ${cx + wSh + 1.5} ${shY + 8}, ${cx + wSh} ${shY}
      Q ${cx} ${shY - 5.5} ${cx - wSh} ${shY} Z`;
    const shorts = `M ${cx - wWaist - 0.5} ${hipY - 4} L ${cx + wWaist + 0.5} ${hipY - 4} L ${cx + wHip} ${hipY + 8} L ${cx + 1.5} ${hipY + 8} L ${cx} ${hipY + 3} L ${cx - 1.5} ${hipY + 8} L ${cx - wHip} ${hipY + 8} Z`;

    let hl = "";
    if (focusArea === "Chest") {
      hl = `<path d="M ${cx - 1.5} ${shY + 3.5} C ${cx - 8} ${shY + 2}, ${cx - 14.5} ${shY + 5}, ${cx - 14.5} ${shY + 12} C ${cx - 12} ${shY + 17.5}, ${cx - 4.5} ${shY + 17.5}, ${cx - 1.5} ${shY + 14.5} Z" fill="${PRIMARY}" fill-opacity="0.9"/>
            <path d="M ${cx + 1.5} ${shY + 3.5} C ${cx + 8} ${shY + 2}, ${cx + 14.5} ${shY + 5}, ${cx + 14.5} ${shY + 12} C ${cx + 12} ${shY + 17.5}, ${cx + 4.5} ${shY + 17.5}, ${cx + 1.5} ${shY + 14.5} Z" fill="${PRIMARY}" fill-opacity="0.9"/>`;
    } else if (focusArea === "Core") {
      hl = `<rect x="${cx - 7.5}" y="${shY + 14}" width="15" height="${Math.max(10, hipY - shY - 17)}" rx="3" fill="${PRIMARY}" fill-opacity="0.86"/>`;
    } else if (focusArea === "Shoulders") {
      hl = mSpot(cx - 15.5, shY + 4, 5.8, 5.8, -16) + mSpot(cx + 15.5, shY + 4, 5.8, 5.8, 16);
    } else if (focusArea === "Back") {
      hl = `<path d="M ${cx - 13} ${shY + 6} L ${cx - 7.5} ${shY + 22} L ${cx - 10} ${shY + 26} L ${cx - 15.5} ${shY + 12} Z" fill="${PRIMARY}" fill-opacity="0.85"/>
            <path d="M ${cx + 13} ${shY + 6} L ${cx + 7.5} ${shY + 22} L ${cx + 10} ${shY + 26} L ${cx + 15.5} ${shY + 12} Z" fill="${PRIMARY}" fill-opacity="0.85"/>`;
    }

    const lines = `<path d="M ${cx - 12} ${shY + 13} Q ${cx - 6} ${shY + 16} ${cx - 1} ${shY + 13} M ${cx + 12} ${shY + 13} Q ${cx + 6} ${shY + 16} ${cx + 1} ${shY + 13} M ${cx} ${shY + 15} L ${cx} ${hipY - 5}" fill="none" stroke="${INK_SOFT}" stroke-width="0.9" stroke-opacity="0.55"/>`;

    return `<g>
      <path d="${body}" fill="${BODY_FILL}" stroke="${INK}" stroke-width="1.25" stroke-linejoin="round"/>
      ${hl}
      ${lines}
      <path d="${shorts}" fill="${SHORTS}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    </g>`;
  }

  // Side torso with shorts cap at hip
  function torsoSide(shX, shY, hipX, hipY, wSh = 9.2, wHip = 7.2) {
    return `${limb(shX, shY, hipX, hipY, wSh, wHip, BODY_FILL)}
            <circle cx="${hipX}" cy="${hipY}" r="${(wHip + 0.4).toFixed(1)}" fill="${SHORTS}" stroke="${INK}" stroke-width="1.1"/>`;
  }

  function shoe(x, y, dir = 1) {
    return `<path d="M ${x - 4 * dir} ${y - 3.5} L ${x + 4.5 * dir} ${y - 3.5} Q ${x + 11.5 * dir} ${y - 1.5} ${x + 11.5 * dir} ${y + 2} L ${x - 4.5 * dir} ${y + 2} Z" fill="${SHOE}" stroke="${INK}" stroke-width="0.9"/>
            <line x1="${x - 4 * dir}" y1="${y + 1.5}" x2="${x + 11 * dir}" y2="${y + 1.5}" stroke="#cbd5e1" stroke-width="1"/>`;
  }

  function hand(x, y, r = 3.2) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${BODY_FILL}" stroke="${INK}" stroke-width="1"/>`;
  }

  function arrow(x1, y1, x2, y2, color = PRIMARY) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const l = 7.2;
    const ax1 = x2 - l * Math.cos(a - Math.PI / 6);
    const ay1 = y2 - l * Math.sin(a - Math.PI / 6);
    const ax2 = x2 - l * Math.cos(a + Math.PI / 6);
    const ay2 = y2 - l * Math.sin(a + Math.PI / 6);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="3.2 2.8"/>
            <path d="M ${ax1.toFixed(1)} ${ay1.toFixed(1)} L ${x2} ${y2} L ${ax2.toFixed(1)} ${ay2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // Technical Equipment Props
  function propFloor() {
    return `<line x1="12" y1="112" x2="148" y2="112" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>`;
  }

  function propBarbellFront(x, y, w = 44) {
    return `<g>
      <rect x="${x - w / 2 - 11}" y="${y - 1.7}" width="${w + 22}" height="3.4" rx="1.7" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.6"/>
      <rect x="${x - w / 2 - 5}" y="${y - 10}" width="6.5" height="20" rx="1.6" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="${x - w / 2 - 9}" y="${y - 7}" width="3.5" height="14" rx="1" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="${x + w / 2 - 1.5}" y="${y - 10}" width="6.5" height="20" rx="1.6" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="${x + w / 2 + 5.5}" y="${y - 7}" width="3.5" height="14" rx="1" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
    </g>`;
  }

  function propBarbellSide(x, y, r = 11) {
    return `<g>
      <circle cx="${x}" cy="${y}" r="${r}" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="1.1"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.72).toFixed(1)}" fill="none" stroke="${EQUIP_LIGHT}" stroke-width="0.9"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.34).toFixed(1)}" fill="#e2e8f0" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.14).toFixed(1)}" fill="${INK}"/>
    </g>`;
  }

  function propDumbbell(x, y, angle = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <rect x="-9" y="-1.5" width="18" height="3" rx="1" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.5"/>
      <rect x="-12" y="-5.5" width="5.5" height="11" rx="1.6" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="6.5" y="-5.5" width="5.5" height="11" rx="1.6" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
    </g>`;
  }

  function propKettlebell(x, y) {
    return `<g>
      <path d="M ${x - 4} ${y - 4} A 4.2 4.2 0 0 1 ${x + 4} ${y - 4}" fill="none" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="${x}" cy="${y + 2.5}" r="6.5" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${x - 2}" cy="${y + 0.5}" r="1.4" fill="rgba(255,255,255,0.28)"/>
    </g>`;
  }

  function propBench(x1, y1, x2, y2) {
    return `<g>
      <line x1="${x1 + 12}" y1="${y1 + 2}" x2="${x1 + 12}" y2="111" stroke="${EQUIP_MID}" stroke-width="4" stroke-linecap="round"/>
      <line x1="${x2 - 12}" y1="${y2 + 2}" x2="${x2 - 12}" y2="111" stroke="${EQUIP_MID}" stroke-width="4" stroke-linecap="round"/>
      <line x1="${x1 + 6}" y1="111" x2="${x1 + 18}" y2="111" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <line x1="${x2 - 18}" y1="111" x2="${x2 - 6}" y2="111" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${SHORTS}" stroke-width="8.5" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
    </g>`;
  }

  function propPullupBar(y = 18) {
    return `<g>
      <rect x="20" y="${y}" width="3.5" height="${112 - y}" rx="1.5" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="136.5" y="${y}" width="3.5" height="${112 - y}" rx="1.5" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="18" y="${y - 2}" width="124" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>
    </g>`;
  }

  function propCable(x, y1, hx, hy) {
    return `<g>
      <rect x="${x - 8}" y="14" width="16" height="98" rx="3" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>
      <rect x="${x - 5}" y="42" width="10" height="38" rx="1" fill="${EQUIP_DARK}"/>
      <line x1="${x - 5}" y1="50" x2="${x + 5}" y2="50" stroke="${EQUIP_LIGHT}" stroke-width="0.8"/>
      <line x1="${x - 5}" y1="58" x2="${x + 5}" y2="58" stroke="${EQUIP_LIGHT}" stroke-width="0.8"/>
      <line x1="${x - 5}" y1="66" x2="${x + 5}" y2="66" stroke="${EQUIP_LIGHT}" stroke-width="0.8"/>
      <circle cx="${x}" cy="${y1}" r="3.4" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.9"/>
      <line x1="${x}" y1="${y1}" x2="${hx}" y2="${hy}" stroke="${INK}" stroke-width="1.3"/>
    </g>`;
  }

  function drawFrame(pattern, phase, focusArea, equipment) {
    const isPeak = phase === 1;
    let body = propFloor();

    switch (pattern) {
      case "bench_press":
      case "incline_press":
      case "decline_press":
      case "floor_press": {
        const isFloor = pattern === "floor_press";
        const tilt = pattern === "incline_press" ? -16 : pattern === "decline_press" ? 12 : 0;
        const shX = 48, shY = isFloor ? 100 : 78 + tilt / 2;
        const hipX = 88, hipY = isFloor ? 101 : 78 - tilt / 2;
        if (!isFloor) body += propBench(34, 88 + tilt / 2, 106, 88 - tilt / 2);

        body += limb(hipX, hipY, 114, isFloor ? 82 : 85, 6.8, 4.8, BODY_BACK);
        body += limb(114, isFloor ? 82 : 85, isFloor ? 126 : 120, 108, 4.6, 3.5, BODY_BACK);
        body += shoe(isFloor ? 126 : 120, 109, 1);

        body += torsoSide(shX, shY, hipX, hipY, 9.2, 7.2);
        if (focusArea === "Triceps") body += mSpot(shX + 9, shY - 12, 5.5, 4.2, -35);
        else body += mSpot(shX + 7, shY - 4.5, 10.5, 5.2, -tilt / 2);
        body += athleteHead(shX - 13, shY - 2, 7.2, shX - 4, shY, "left");

        const handY = isPeak ? shY - 40 : shY - 14;
        const elbX = isPeak ? shX + 9 : shX + 16;
        const elbY = isPeak ? shY - 20 : shY + (isFloor ? 3 : 7);
        body += limb(shX + 3, shY - 2, elbX, elbY, 5.2, 4.1);
        body += limb(elbX, elbY, shX + 6, handY, 4.0, 3.1);
        if (focusArea === "Triceps") body += mZone(shX + 3, shY - 2, elbX, elbY, 4.8, 3.8);
        body += equipment === "Dumbbell" ? propDumbbell(shX + 6, handY - 2) : propBarbellSide(shX + 6, handY - 2, 10.5);
        if (isPeak) body += arrow(shX + 26, shY - 12, shX + 26, shY - 42);
        break;
      }

      case "chest_press_seated":
      case "pec_deck": {
        body += `<rect x="44" y="46" width="8" height="46" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += `<rect x="44" y="84" width="34" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += limb(62, 82, 88, 86, 7.2, 5.2);
        body += limb(88, 86, 92, 108, 4.9, 3.5);
        body += shoe(92, 109, 1);
        body += torsoSide(61, 56, 62, 82, 9.6, 7.4);
        body += mSpot(67, 61, 7.5, 6.0);
        body += athleteHead(60, 42, 7.6, 60, 52, "right");
        const reach = isPeak ? 108 : 78;
        const elbX = isPeak ? 86 : 68;
        const elbY = isPeak ? 59 : 68;
        body += limb(62, 57, elbX, elbY, 5.1, 4.0);
        body += limb(elbX, elbY, reach, 58, 4.0, 3.0);
        body += hand(reach, 58, 3.6);
        if (isPeak) body += arrow(78, 46, 108, 46);
        break;
      }

      case "chest_press_standing":
      case "cable_fly":
      case "chest_fly": {
        if (equipment === "Cable" || equipment === "Resistance Band") body += propCable(24, 52, isPeak ? 104 : 68, 55);
        body += limb(74, 78, 66, 108, 6.8, 3.9, BODY_BACK);
        body += shoe(66, 109, -1);
        body += limb(76, 78, 90, 108, 7.2, 4.1);
        body += shoe(90, 109, 1);
        body += torsoSide(76, 50, 75, 78, 9.8, 7.4);
        body += mSpot(82, 56, 7.8, 6.2);
        body += athleteHead(76, 35, 7.8, 76, 46, "right");
        const hx = isPeak ? 108 : 62;
        body += limb(76, 53, (76 + hx) / 2, isPeak ? 56 : 62, 4.9, 3.9);
        body += limb((76 + hx) / 2, isPeak ? 56 : 62, hx, 55, 3.8, 3.0);
        body += hand(hx, 55, 3.2);
        if (isPeak) body += arrow(66, 44, 106, 44);
        break;
      }

      case "pushup":
      case "ab_wheel": {
        if (pattern === "ab_wheel") {
          const hx = isPeak ? 124 : 84;
          const hipX = isPeak ? 74 : 54;
          const shY = isPeak ? 89 : 60;
          body += limb(32, 108, 52, 107, 4.6, 3.8, BODY_BACK);
          body += limb(52, 107, hipX, isPeak ? 95 : 80, 6.4, 6.8);
          body += torsoSide(hx - 20, shY, hipX, isPeak ? 95 : 80, 8.8, 7.2);
          body += mZone(hx - 22, shY + 5, hipX + 4, (isPeak ? 95 : 80) + 3, 4.6, 4.0);
          body += athleteHead(hx - 28, shY - 8, 7.2, hx - 20, shY - 1, "right");
          body += limb(hx - 18, shY + 2, hx, 102, 4.5, 3.2);
          body += `<circle cx="${hx}" cy="105" r="5.8" fill="none" stroke="${INK}" stroke-width="3.2"/>`;
          if (isPeak) body += arrow(88, 72, 122, 86);
        } else {
          const drop = isPeak ? 15 : 0;
          const shY = 74 + drop;
          body += shoe(26, 109, -1);
          body += limb(30, 106, 68, 90 + drop * 0.35, 4.2, 6.8);
          body += torsoSide(106, shY, 68, 90 + drop * 0.35, 9.0, 6.9);
          if (focusArea === "Core") body += mZone(102, shY + 5, 72, 92 + drop * 0.35, 4.4, 3.9);
          else if (focusArea === "Triceps") body += mSpot(101, shY + 12, 5.8, 3.8, -40);
          else body += mSpot(101, shY + 5, 8.5, 4.8, -20);
          body += athleteHead(118, shY - 5, 7.2, 108, shY - 1, "right");
          body += limb(104, shY + 2, isPeak ? 95 : 107, isPeak ? 92 : 91, 4.8, 3.8);
          body += limb(isPeak ? 95 : 107, isPeak ? 92 : 91, 108, 109, 3.8, 3.0);
          if (isPeak) body += arrow(132, 68, 132, 95);
        }
        break;
      }

      case "dip": {
        body += `<rect x="56" y="60" width="48" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>`;
        body += `<rect x="58" y="64" width="3.5" height="48" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        body += `<rect x="98.5" y="64" width="3.5" height="48" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        const yOff = isPeak ? 18 : 0;
        body += limb(76, 70 + yOff, 72, 96 + yOff * 0.4, 6.4, 4.2, BODY_BACK);
        body += torsoSide(80, 44 + yOff, 76, 70 + yOff, 9.2, 7.0);
        body += mSpot(81, 49 + yOff, 7.5, 5.4);
        body += athleteHead(83, 31 + yOff, 7.4, 81, 41 + yOff, "right");
        body += limb(78, 46 + yOff, 63, 52 + yOff * 0.4, 4.6, 3.6);
        body += limb(63, 52 + yOff * 0.4, 72, 62, 3.7, 3.0);
        if (isPeak) body += arrow(120, 42, 120, 68);
        break;
      }

      case "pullup":
      case "front_lever": {
        body += propPullupBar(18);
        if (pattern === "front_lever") {
          body += limb(62, 20, 68, 54, 4.2, 3.2);
          body += limb(94, 20, 72, 54, 4.2, 3.2);
          body += torsoSide(68, 56, 108, isPeak ? 56 : 74, 8.8, 6.8);
          body += mZone(72, 57, 102, isPeak ? 57 : 72, 5.8, 4.8);
          body += limb(108, isPeak ? 56 : 74, isPeak ? 136 : 122, isPeak ? 56 : 90, 6.2, 3.5);
          body += athleteHead(55, 55, 7.2, 65, 56, "left");
          if (isPeak) body += arrow(120, 78, 120, 50);
        } else {
          const yOff = isPeak ? -24 : 0;
          body += limb(74, 82 + yOff, 72, 106 + yOff, 6.0, 3.8, BODY_BACK);
          body += limb(86, 82 + yOff, 88, 106 + yOff, 6.0, 3.8);
          body += torsoFront(80, 52 + yOff, 80 + yOff, 15.5, 10.5, 11.8, focusArea === "Biceps" ? "" : "Back");
          body += athleteHead(80, 39 + yOff, 7.4, 80, 49 + yOff, "front");
          body += limb(65, 53 + yOff, 60, 38 + yOff * 0.4, 4.5, 3.5);
          body += limb(60, 38 + yOff * 0.4, 65, 20, 3.5, 2.8);
          body += limb(95, 53 + yOff, 100, 38 + yOff * 0.4, 4.5, 3.5);
          body += limb(100, 38 + yOff * 0.4, 95, 20, 3.5, 2.8);
          if (focusArea === "Biceps") {
            body += mZone(65, 53 + yOff, 60, 38 + yOff * 0.4, 4.2, 3.2);
            body += mZone(95, 53 + yOff, 100, 38 + yOff * 0.4, 4.2, 3.2);
          }
          if (isPeak) body += arrow(120, 74, 120, 42);
        }
        break;
      }

      case "inverted_row": {
        body += `<rect x="48" y="58" width="60" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>`;
        body += `<rect x="50" y="62" width="3.5" height="50" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        const up = isPeak ? -18 : 0;
        body += limb(124, 108, 86, 94 + up * 0.4, 4.2, 6.8);
        body += shoe(126, 109, 1);
        body += torsoSide(58, 84 + up, 86, 94 + up * 0.4, 8.8, 6.8);
        body += mSpot(67, 84 + up, 9.8, 5.2, 18);
        body += athleteHead(46, 79 + up, 7.2, 56, 83 + up, "left");
        body += limb(60, 82 + up, 68, 72 + up * 0.4, 4.5, 3.5);
        body += limb(68, 72 + up * 0.4, 76, 60, 3.5, 2.8);
        if (isPeak) body += arrow(112, 86, 112, 62);
        break;
      }

      case "pulldown": {
        body += `<rect x="56" y="12" width="48" height="4" rx="2" fill="${EQUIP_DARK}"/>`;
        const barY = isPeak ? 47 : 29;
        body += `<line x1="80" y1="16" x2="80" y2="${barY}" stroke="${INK}" stroke-width="1.5"/>`;
        body += `<rect x="64" y="84" width="32" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += limb(74, 82, 70, 106, 6.4, 4.0, BODY_BACK);
        body += limb(86, 82, 90, 106, 6.4, 4.0);
        body += torsoFront(80, 53, 80, 15.8, 10.5, 11.8, "Back");
        body += athleteHead(80, 39, 7.6, 80, 49, "front");
        body += propBarbellFront(80, barY, 38);
        body += limb(65, 54, 58, isPeak ? 60 : 40, 4.5, 3.5);
        body += limb(58, isPeak ? 60 : 40, 62, barY, 3.5, 2.8);
        body += limb(95, 54, 102, isPeak ? 60 : 40, 4.5, 3.5);
        body += limb(102, isPeak ? 60 : 40, 98, barY, 3.5, 2.8);
        if (isPeak) body += arrow(124, 28, 124, 56);
        break;
      }

      case "seated_row":
      case "face_pull": {
        body += propCable(24, pattern === "face_pull" ? 44 : 62, isPeak ? 78 : 52, pattern === "face_pull" ? 44 : 64);
        body += limb(86, 86, 60, 90, 6.8, 4.8);
        body += limb(60, 90, 48, 108, 4.5, 3.5);
        body += shoe(48, 109, -1);
        body += torsoSide(86, 56, 86, 86, 9.4, 7.2);
        body += mSpot(88, pattern === "face_pull" ? 50 : 64, 8.2, 6.0);
        body += athleteHead(86, 41, 7.6, 86, 52, "left");
        const hx = isPeak ? 82 : 52;
        const hy = pattern === "face_pull" ? 44 : 66;
        body += limb(86, 56, isPeak ? 99 : 68, hy + 4, 4.6, 3.6);
        body += limb(isPeak ? 99 : 68, hy + 4, hx, hy, 3.6, 2.8);
        if (isPeak) body += arrow(52, 46, 79, 46);
        break;
      }

      case "row": {
        body += limb(76, 82, 74, 108, 6.4, 3.8, BODY_BACK);
        body += limb(80, 82, 90, 108, 7.2, 4.0);
        body += shoe(90, 109, 1);
        body += torsoSide(52, 62, 78, 82, 9.4, 7.2);
        body += mSpot(64, 66, 9.8, 5.2, 32);
        body += athleteHead(41, 52, 7.4, 50, 59, "left");
        const handY = isPeak ? 74 : 98;
        const elbX = isPeak ? 72 : 55;
        const elbY = isPeak ? 54 : 80;
        body += limb(55, 63, elbX, elbY, 4.8, 3.8);
        body += limb(elbX, elbY, 58, handY, 3.8, 3.0);
        body += equipment === "Dumbbell" ? propDumbbell(58, handY + 2) : equipment === "Kettlebell" ? propKettlebell(58, handY + 2) : propBarbellSide(58, handY + 2, 10.5);
        if (isPeak) body += arrow(36, 96, 36, 66);
        break;
      }

      case "deadlift":
      case "kettlebell_swing": {
        const lean = isPeak ? 0 : 28;
        const hipX = 76, hipY = isPeak ? 70 : 78;
        const shX = hipX - lean * 0.85, shY = isPeak ? 42 : 56;
        body += limb(hipX, hipY, 81, 90, 7.2, 5.2);
        body += limb(81, 90, 83, 108, 4.8, 3.6);
        body += shoe(83, 109, 1);
        body += torsoSide(shX, shY, hipX, hipY, 9.2, 7.2);
        if (focusArea === "Hamstrings") body += mZone(hipX - 2, hipY + 3, 79, 90, 5.8, 4.5);
        else if (focusArea === "Glutes") body += mSpot(hipX - 4, hipY, 7.4, 6.2);
        else body += mZone(shX + 1, shY + 5, hipX - 2, hipY - 2, 5.6, 5.2);
        body += athleteHead(shX + (isPeak ? 0 : -6), shY - 12, 7.4, shX, shY - 2, "right");
        const hx = pattern === "kettlebell_swing" && isPeak ? 114 : isPeak ? 80 : 56;
        const hy = pattern === "kettlebell_swing" && isPeak ? 52 : isPeak ? 76 : 98;
        body += limb(shX, shY + 4, hx, hy, 4.5, 3.2);
        body += pattern === "kettlebell_swing" || equipment === "Kettlebell" ? propKettlebell(hx, hy) : propBarbellSide(hx, hy, 11);
        if (isPeak) body += arrow(120, 86, 120, 48);
        break;
      }

      case "shrug": {
        const lift = isPeak ? -5.5 : 0;
        body += limb(74, 80, 71, 108, 6.4, 3.9);
        body += limb(86, 80, 89, 108, 6.4, 3.9);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 50 + lift, 78, 15.8, 10.5, 11.8);
        body += mSpot(80, 47 + lift, 12, 4.8);
        body += athleteHead(80, 34, 7.6, 80, 45, "front");
        body += limb(65, 52 + lift, 63, 82 + lift, 4.4, 3.3);
        body += limb(95, 52 + lift, 97, 82 + lift, 4.4, 3.3);
        if (equipment !== "Bodyweight") {
          body += propDumbbell(63, 84 + lift);
          body += propDumbbell(97, 84 + lift);
        }
        if (isPeak) body += arrow(118, 62, 118, 40);
        break;
      }

      case "hyperextension": {
        const lift = isPeak ? -16 : 4;
        body += shoe(28, 107, -1);
        body += limb(32, 105, 76, 102, 4.2, 6.8);
        body += torsoSide(118, 96 + lift, 76, 102, 8.5, 6.8);
        body += mSpot(94, 100 + lift * 0.4, 11.5, 4.6, lift * 0.5);
        body += athleteHead(128, 91 + lift, 7.1, 119, 96 + lift, "right");
        if (isPeak) body += arrow(132, 102, 132, 74);
        break;
      }

      case "overhead_press": {
        body += limb(74, 80, 71, 108, 6.6, 3.9);
        body += limb(86, 80, 89, 108, 6.6, 3.9);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 50, 78, 15.8, 10.5, 11.8, "Shoulders");
        body += athleteHead(80, 35, 7.6, 80, 46, "front");
        const handY = isPeak ? 16 : 44;
        const elbY = isPeak ? 30 : 58;
        body += limb(65, 52, 58, elbY, 4.5, 3.6);
        body += limb(58, elbY, 64, handY, 3.5, 2.8);
        body += limb(95, 52, 102, elbY, 4.5, 3.6);
        body += limb(102, elbY, 96, handY, 3.5, 2.8);
        body += equipment === "Dumbbell" || equipment === "Kettlebell"
          ? propDumbbell(64, handY - 2) + propDumbbell(96, handY - 2)
          : equipment === "Bodyweight" || equipment === "Resistance Band"
          ? ""
          : propBarbellFront(80, handY - 2, 42);
        if (isPeak) body += arrow(120, 46, 120, 16);
        break;
      }

      case "lateral_raise":
      case "rear_delt_fly":
      case "raise": {
        body += limb(74, 80, 71, 108, 6.6, 3.9);
        body += limb(86, 80, 89, 108, 6.6, 3.9);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 50, 78, 15.8, 10.5, 11.8, "Shoulders");
        body += athleteHead(80, 35, 7.6, 80, 46, "front");
        const hx = isPeak ? 38 : 62;
        const hy = isPeak ? 51 : 80;
        body += limb(65, 52, hx, hy, 4.4, 3.2);
        body += limb(95, 52, 160 - hx, hy, 4.4, 3.2);
        if (equipment !== "Bodyweight" && equipment !== "Resistance Band") {
          body += propDumbbell(hx, hy);
          body += propDumbbell(160 - hx, hy);
        }
        if (isPeak) body += arrow(52, 76, 36, 48);
        break;
      }

      case "pike_pushup":
      case "handstand": {
        if (pattern === "handstand") {
          body += limb(80, 84, 80, 109, 4.0, 3.1);
          body += torsoSide(80, 82, 80, 54, 9.0, 6.9);
          body += mSpot(80, 80, 8.6, 4.8);
          body += limb(80, 54, 79, 20, 6.0, 3.4);
          body += athleteHead(80, 93, 7.2, 80, 83, "right");
          if (isPeak) body += arrow(112, 88, 112, 60);
        } else {
          const drop = isPeak ? 16 : 0;
          body += shoe(40, 109, -1);
          body += limb(44, 106, 72, 58, 4.2, 7.0);
          body += torsoSide(104, 76 + drop, 72, 58, 9.0, 6.9);
          body += mSpot(100, 76 + drop, 7.6, 5.2);
          body += athleteHead(110, 87 + drop, 7.0, 104, 77 + drop, "right");
          body += limb(104, 76 + drop, 115, 109, 4.5, 3.2);
          if (isPeak) body += arrow(128, 66, 128, 94);
        }
        break;
      }

      case "curl":
      case "wrist_curl": {
        body += limb(74, 80, 70, 108, 6.6, 3.9, BODY_BACK);
        body += limb(78, 80, 86, 108, 6.8, 4.0);
        body += shoe(86, 109, 1);
        body += torsoSide(76, 50, 76, 80, 9.6, 7.2);
        body += athleteHead(76, 35, 7.6, 76, 46, "right");
        body += limb(80, 53, 86, 74, 5.0, 3.9);
        const hx = isPeak ? 100 : 89;
        const hy = isPeak ? 54 : 94;
        body += limb(86, 74, hx, hy, 4.0, 3.0);
        if (pattern === "wrist_curl") body += mZone(86, 74, hx, hy, 4.0, 3.0);
        else body += mZone(80, 53, 86, 74, 5.0, 3.8);
        if (equipment !== "Bodyweight") body += equipment === "Dumbbell" ? propDumbbell(hx, hy) : propBarbellSide(hx, hy, 8.5);
        if (isPeak) body += arrow(116, 88, 116, 54);
        break;
      }

      case "tricep_ext":
      case "pushdown": {
        body += limb(74, 80, 70, 108, 6.6, 3.9, BODY_BACK);
        body += limb(78, 80, 86, 108, 6.8, 4.0);
        body += shoe(86, 109, 1);
        body += torsoSide(76, 50, 76, 80, 9.6, 7.2);
        body += athleteHead(76, 35, 7.6, 76, 46, "right");
        if (pattern === "pushdown") {
          body += propCable(120, 26, 98, isPeak ? 88 : 56);
          body += limb(80, 53, 86, 70, 4.9, 3.8);
          body += limb(86, 70, 99, isPeak ? 88 : 56, 3.8, 3.0);
          body += mZone(80, 53, 86, 70, 4.9, 3.8);
          if (isPeak) body += arrow(107, 56, 107, 86);
        } else {
          body += limb(76, 50, 78, 30, 4.8, 3.8);
          body += limb(78, 30, isPeak ? 78 : 62, isPeak ? 12 : 40, 3.8, 2.9);
          body += mZone(76, 50, 78, 30, 4.8, 3.8);
          if (equipment !== "Bodyweight") body += propDumbbell(isPeak ? 78 : 62, isPeak ? 12 : 40);
          if (isPeak) body += arrow(104, 38, 104, 14);
        }
        break;
      }

      case "carry": {
        body += limb(74, 80, isPeak ? 66 : 72, 108, 6.6, 3.9, BODY_BACK);
        body += limb(86, 80, isPeak ? 96 : 88, 108, 6.8, 4.0);
        body += shoe(isPeak ? 96 : 88, 109, 1);
        body += torsoFront(80, 50, 78, 15.5, 10.5, 11.8, focusArea === "Core" ? "Core" : "Shoulders");
        body += athleteHead(80, 35, 7.6, 80, 46, "front");
        body += limb(65, 52, 63, 82, 4.4, 3.3);
        body += limb(95, 52, 97, 82, 4.4, 3.3);
        if (equipment !== "Bodyweight") {
          body += propDumbbell(63, 86);
          body += propDumbbell(97, 86);
        }
        if (isPeak) body += arrow(108, 62, 136, 62);
        break;
      }

      case "plank":
      case "side_plank": {
        body += shoe(26, 108, -1);
        body += limb(30, 104, 68, 92, 4.2, 6.8);
        body += torsoSide(106, 84, 68, 92, 8.8, 6.8);
        body += mZone(102, 87, 72, 94, 4.6, 4.0);
        body += athleteHead(118, 79, 7.2, 108, 84, "right");
        body += limb(104, 86, 106, 108, 4.3, 3.3);
        body += limb(106, 108, 120, 108, 3.3, 2.8);
        if (pattern === "side_plank") body += limb(86, 88, 86, 58, 3.5, 2.8);
        body += `<text x="80" y="34" text-anchor="middle" fill="${INK_SOFT}" font-size="9.5" font-weight="800" letter-spacing="1.2" font-family="system-ui">HOLD</text>`;
        break;
      }

      case "hollow":
      case "crunch": {
        const up = isPeak ? 18 : 0;
        body += limb(82, 103, 105, isPeak ? 82 : 90, 6.6, 4.8);
        body += limb(105, isPeak ? 82 : 90, 124, isPeak ? 98 : 108, 4.5, 3.4);
        body += torsoSide(52 - up * 0.1, 102 - up, 82, 103, 8.8, 7.0);
        body += mZone(56, 100 - up * 0.7, 79, 100, 4.6, 4.2);
        body += athleteHead(46 - up * 0.1, 89 - up, 7.1, 52, 99 - up, "right");
        if (isPeak) body += arrow(34, 96, 56, 74);
        break;
      }

      case "leg_raise":
      case "l_sit": {
        body += propPullupBar(pattern === "l_sit" ? 104 : 18);
        if (pattern === "l_sit") {
          body += limb(70, 82, 70, 104, 4.0, 3.0);
          body += torsoSide(70, 58, 70, 84, 8.8, 6.8);
          body += mSpot(76, 78, 8.2, 6.0);
          body += athleteHead(70, 44, 7.4, 70, 54, "right");
          body += limb(70, 84, 118, isPeak ? 82 : 98, 6.0, 3.4);
        } else {
          body += limb(72, 20, 72, 48, 4.1, 3.3);
          body += torsoSide(72, 48, 72, 76, 8.8, 6.8);
          body += mSpot(77, 72, 8.2, 5.8);
          body += athleteHead(72, 36, 7.2, 72, 46, "right");
          body += limb(72, 76, isPeak ? 114 : 76, isPeak ? 74 : 107, 6.2, 3.4);
          if (isPeak) body += arrow(100, 102, 116, 72);
        }
        break;
      }

      case "squat":
      case "wall_sit": {
        if (pattern === "wall_sit") body += `<rect x="52" y="20" width="5" height="92" rx="1" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.8"/>`;
        const deep = pattern === "wall_sit" || isPeak;
        const hipX = deep ? 68 : 78, hipY = deep ? 80 : 68;
        const shX = deep ? (pattern === "wall_sit" ? 64 : 84) : 78;
        const shY = deep ? 49 : 39;
        body += limb(hipX, hipY, deep ? 95 : 83, deep ? 82 : 90, 7.6, 5.4);
        body += limb(deep ? 95 : 83, deep ? 82 : 90, 93, 108, 5.0, 3.7);
        body += shoe(93, 109, 1);
        if (focusArea === "Glutes") body += mSpot(hipX - 2, hipY, 7.6, 6.2);
        else body += mZone(hipX + 2, hipY + 1, deep ? 94 : 82, deep ? 82 : 90, 6.8, 4.9);
        body += torsoSide(shX, shY, hipX, hipY, 9.2, 7.4);
        body += athleteHead(shX, shY - 12, 7.4, shX, shY - 2, "right");
        if (equipment === "Barbell") body += propBarbellSide(shX, shY, 10.5);
        else if (equipment === "Dumbbell" || equipment === "Kettlebell") body += propDumbbell(shX + 10, shY + 12);
        if (pattern === "squat" && isPeak) body += arrow(120, 44, 120, 82);
        break;
      }

      case "lunge": {
        const deep = isPeak;
        const hipY = deep ? 80 : 68;
        body += limb(76, hipY, deep ? 60 : 64, deep ? 102 : 90, 6.8, 4.7, BODY_BACK);
        body += limb(deep ? 60 : 64, deep ? 102 : 90, 42, 108, 4.5, 3.4, BODY_BACK);
        body += shoe(42, 109, -1);
        body += limb(76, hipY, deep ? 102 : 92, deep ? 82 : 90, 7.4, 5.2);
        body += limb(deep ? 102 : 92, deep ? 82 : 90, 104, 108, 4.8, 3.6);
        body += shoe(104, 109, 1);
        body += mZone(76, hipY, deep ? 101 : 91, deep ? 82 : 89, 6.8, 4.7);
        body += torsoSide(76, hipY - 28, 76, hipY, 9.0, 7.1);
        body += athleteHead(76, hipY - 40, 7.4, 76, hipY - 30, "right");
        if (isPeak) body += arrow(124, 52, 124, 84);
        break;
      }

      case "leg_press": {
        body += `<line x1="36" y1="88" x2="72" y2="108" stroke="${SHORTS}" stroke-width="8" stroke-linecap="round"/>`;
        body += torsoSide(44, 72, 68, 92, 9.2, 7.2);
        body += athleteHead(36, 61, 7.2, 44, 71, "right");
        const fx = isPeak ? 114 : 92, fy = isPeak ? 48 : 66;
        body += limb(68, 92, isPeak ? 94 : 74, isPeak ? 68 : 64, 7.6, 5.4);
        body += limb(isPeak ? 94 : 74, isPeak ? 68 : 64, fx, fy, 4.9, 3.6);
        body += mZone(68, 92, isPeak ? 94 : 74, isPeak ? 68 : 64, 6.8, 4.8);
        body += `<line x1="${fx - 6}" y1="${fy + 15}" x2="${fx + 10}" y2="${fy - 15}" stroke="${EQUIP_DARK}" stroke-width="5.2" stroke-linecap="round"/>`;
        if (isPeak) body += arrow(88, 42, 114, 28);
        break;
      }

      case "leg_ext": {
        body += `<rect x="44" y="54" width="8" height="40" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += `<rect x="44" y="84" width="38" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += torsoSide(58, 56, 58, 82, 9.2, 7.2);
        body += athleteHead(58, 42, 7.4, 58, 53, "right");
        body += limb(58, 82, 86, 82, 7.4, 5.2);
        body += mZone(60, 81, 84, 81, 6.8, 4.7);
        const ax = isPeak ? 118 : 88, ay = isPeak ? 82 : 108;
        body += limb(86, 82, ax, ay, 4.8, 3.5);
        body += `<circle cx="${ax}" cy="${ay}" r="4.8" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>`;
        if (isPeak) body += arrow(96, 106, 118, 90);
        break;
      }

      case "leg_curl":
      case "nordic": {
        if (pattern === "nordic") {
          body += limb(32, 108, 62, 108, 4.2, 5.8);
          body += mZone(34, 107, 60, 107, 4.2, 5.2);
          const rad = ((isPeak ? 74 : 12) * Math.PI) / 180;
          const shX = 62 + Math.sin(rad) * 44, shY = 108 - Math.cos(rad) * 44;
          body += torsoSide(shX, shY, 62, 108, 8.8, 7.0);
          body += athleteHead(shX + 8, shY - 6, 7.1, shX, shY, "right");
          if (isPeak) body += arrow(88, 56, 110, 88);
        } else {
          body += `<rect x="42" y="84" width="54" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
          body += torsoSide(46, 78, 86, 80, 8.6, 6.8);
          body += athleteHead(36, 72, 7.1, 45, 78, "left");
          body += limb(86, 80, 106, 84, 7.0, 5.0);
          body += mZone(86, 79, 105, 83, 6.2, 4.4);
          body += limb(106, 84, isPeak ? 104 : 124, isPeak ? 54 : 84, 4.5, 3.4);
          if (isPeak) body += arrow(126, 74, 110, 50);
        }
        break;
      }

      case "hip_thrust": {
        body += `<rect x="28" y="82" width="24" height="30" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        const hipY = isPeak ? 74 : 100;
        body += torsoSide(46, 78, 82, hipY, 9.0, 7.2);
        body += limb(82, hipY, 112, 80, 7.4, 5.2);
        body += limb(112, 80, 114, 108, 4.8, 3.5);
        body += shoe(114, 109, 1);
        body += mSpot(82, hipY, 9.2, 6.4);
        body += athleteHead(37, 69, 7.2, 46, 77, "right");
        if (equipment === "Barbell") body += propBarbellSide(82, hipY - 4, 10.5);
        if (isPeak) body += arrow(128, 98, 128, 72);
        break;
      }

      case "kickback": {
        body += limb(70, 80, 72, 108, 6.6, 3.8, BODY_BACK);
        body += limb(70, 80, isPeak ? 114 : 68, isPeak ? 82 : 108, 6.8, 3.8);
        body += torsoSide(70, 50, 70, 80, 9.2, 7.0);
        body += mSpot(76, 79, 8.6, 6.2);
        body += athleteHead(70, 35, 7.4, 70, 46, "right");
        if (isPeak) body += arrow(94, 102, 118, 82);
        break;
      }

      case "calf_raise": {
        const lift = isPeak ? -10 : 0;
        body += `<rect x="64" y="106" width="32" height="6" rx="2" fill="${EQUIP_DARK}"/>`;
        body += limb(74, 76 + lift, 74, 105, 6.8, 3.9);
        body += limb(86, 76 + lift, 86, 105, 6.8, 3.9);
        body += mSpot(74, 96 + lift * 0.4, 4.2, 7.0);
        body += mSpot(86, 96 + lift * 0.4, 4.2, 7.0);
        body += torsoFront(80, 48 + lift, 74 + lift, 15.5, 10.5, 11.8);
        body += athleteHead(80, 33 + lift, 7.4, 80, 44 + lift, "front");
        if (isPeak) body += arrow(116, 72, 116, 44);
        break;
      }

      case "burpee": {
        if (!isPeak) {
          body += shoe(34, 109, -1);
          body += limb(38, 106, 76, 94, 4.2, 6.8);
          body += torsoSide(110, 82, 76, 94, 8.8, 6.8);
          body += mSpot(88, 92, 10.5, 5.2, -14);
          body += athleteHead(120, 76, 7.1, 110, 82, "right");
          body += limb(108, 84, 112, 109, 4.3, 3.2);
        } else {
          body += limb(74, 62, 70, 92, 6.4, 3.9);
          body += limb(86, 62, 90, 92, 6.4, 3.9);
          body += torsoFront(80, 36, 60, 15, 10, 11.5, "Core");
          body += limb(65, 38, 56, 14, 4.3, 3.2);
          body += limb(95, 38, 104, 14, 4.3, 3.2);
          body += athleteHead(80, 22, 7.4, 80, 32, "front");
          body += arrow(122, 84, 122, 34);
        }
        break;
      }

      default: {
        body += limb(74, 80, 71, 108, 6.6, 3.9);
        body += limb(86, 80, 89, 108, 6.6, 3.9);
        body += torsoFront(80, 50, 78, 15.5, 10.5, 11.8, focusArea || "Core");
        body += athleteHead(80, 35, 7.6, 80, 46, "front");
        break;
      }
    }

    const label = isPeak ? "2. PEAK" : "1. START";
    return `<svg viewBox="0 0 160 124" class="guide-svg" aria-label="${label}">
      <rect x="0" y="0" width="160" height="124" rx="14" fill="#f8fafc"/>
      <rect x="0.75" y="0.75" width="158.5" height="122.5" rx="13.5" fill="none" stroke="rgba(15,23,42,0.12)" stroke-width="1.2"/>
      ${body}
      <rect x="8" y="8" width="52" height="17" rx="8.5" fill="${isPeak ? PRIMARY : "#1e293b"}"/>
      <text x="34" y="19.5" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800" font-family="system-ui, -apple-system, sans-serif">${label}</text>
    </svg>`;
  }

  function renderDualGuide(exercise) {
    const pattern = exercise.pattern || inferPattern(exercise.name, exercise.focusArea);
    return `
      <div class="dual-guide-grid">
        <div class="guide-frame">${drawFrame(pattern, 0, exercise.focusArea, exercise.equipment)}</div>
        <div class="guide-frame">${drawFrame(pattern, 1, exercise.focusArea, exercise.equipment)}</div>
      </div>
    `;
  }

  function renderThumb(exercise) {
    const pattern = exercise.pattern || inferPattern(exercise.name, exercise.focusArea);
    return `<div class="ex-thumb-svg">${drawFrame(pattern, 1, exercise.focusArea, exercise.equipment)}</div>`;
  }

  function inferPattern(name = "", focusArea = "") {
    const n = name.toLowerCase();
    if (n.includes("push-up") || n.includes("pushup")) return n.includes("pike") ? "pike_pushup" : "pushup";
    if (n.includes("pull-up") || n.includes("chin-up") || n.includes("hang")) return "pullup";
    if (n.includes("pulldown")) return "pulldown";
    if (n.includes("row")) return n.includes("inverted") || n.includes("ring") ? "inverted_row" : n.includes("seated") ? "seated_row" : "row";
    if (n.includes("dip")) return "dip";
    if (n.includes("squat")) return "squat";
    if (n.includes("lunge") || n.includes("split")) return "lunge";
    if (n.includes("deadlift") || n.includes("rdl") || n.includes("hinge")) return "deadlift";
    if (n.includes("thrust") || n.includes("bridge")) return "hip_thrust";
    if (n.includes("curl")) return n.includes("leg") ? "leg_curl" : n.includes("wrist") ? "wrist_curl" : "curl";
    if (n.includes("plank")) return n.includes("side") ? "side_plank" : "plank";
    if (n.includes("crunch") || n.includes("sit-up")) return "crunch";
    if (n.includes("raise") && (n.includes("leg") || n.includes("knee"))) return "leg_raise";
    if (n.includes("calf")) return "calf_raise";
    if (n.includes("press")) return focusArea === "Shoulders" ? "overhead_press" : "bench_press";
    if (n.includes("fly")) return focusArea === "Shoulders" ? "rear_delt_fly" : "chest_fly";
    if (n.includes("lateral")) return "lateral_raise";
    if (n.includes("pushdown")) return "pushdown";
    const map = {
      Chest: "bench_press",
      Back: "row",
      Shoulders: "overhead_press",
      Biceps: "curl",
      Triceps: "pushdown",
      Forearms: "wrist_curl",
      Core: "plank",
      Quads: "squat",
      Hamstrings: "deadlift",
      Glutes: "hip_thrust",
      Calves: "calf_raise",
      "Full Body": "burpee",
    };
    return map[focusArea] || "squat";
  }

  window.ExerciseIllustrations = {
    AREA_COLORS,
    getAccent,
    renderDualGuide,
    renderThumb,
    inferPattern,
  };
})();
