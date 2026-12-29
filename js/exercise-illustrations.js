// Redesigned Human-Like Anatomical Exercise Illustrations
// Clean modern fitness textbook line-art style with natural proportions,
// warm athletic skin tones, far-limb depth shading, tapered muscles, seamless joints,
// athletic shorts/sneakers, accurate equipment, and dedicated poses for EVERY
// strength, running, plyometric, warm-up & stretching movement.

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

  // Human-like athletic textbook palette
  const INK = "#1e293b";
  const INK_SOFT = "#475569";
  const SKIN = "#f0cfb6";
  const SKIN_BACK = "#ddae8f";
  const SHORTS = "#253244";
  const SHORTS_BACK = "#1b2635";
  const HAIR = "#272326";
  const SHOE = "#0f172a";
  const SHOE_SOLE = "#e2e8f0";
  const EQUIP_DARK = "#334155";
  const EQUIP_MID = "#64748b";
  const EQUIP_LIGHT = "#94a3b8";
  const BAND = "#0ea5e9";
  const PRIMARY = "#ef4444";

  function getAccent(focusArea) {
    return AREA_COLORS[focusArea] || PRIMARY;
  }

  function segPath(x1, y1, x2, y2, r1, r2, bulge = 1.14) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const b = Math.max(r1, r2) * bulge;
    const p1x = (x1 + nx * r1).toFixed(1), p1y = (y1 + ny * r1).toFixed(1);
    const p2x = (x2 + nx * r2).toFixed(1), p2y = (y2 + ny * r2).toFixed(1);
    const p3x = (x2 - nx * r2).toFixed(1), p3y = (y2 - ny * r2).toFixed(1);
    const p4x = (x1 - nx * r1).toFixed(1), p4y = (y1 - ny * r1).toFixed(1);
    const c1x = (mx + nx * b).toFixed(1), c1y = (my + ny * b).toFixed(1);
    const c2x = (mx - nx * b).toFixed(1), c2y = (my - ny * b).toFixed(1);
    return `M ${p1x} ${p1y} Q ${c1x} ${c1y} ${p2x} ${p2y} L ${p3x} ${p3y} Q ${c2x} ${c2y} ${p4x} ${p4y} Z`;
  }

  // Smooth anatomical limb with seamless joint caps (no harsh black rings at joints)
  function limb(x1, y1, x2, y2, r1, r2, fill = SKIN, stroke = INK, bulge = 1.13) {
    const d = segPath(x1, y1, x2, y2, r1, r2, bulge);
    return `<g>
      <circle cx="${x1}" cy="${y1}" r="${(r1 + 0.95).toFixed(1)}" fill="${stroke}"/>
      <circle cx="${x2}" cy="${y2}" r="${(r2 + 0.95).toFixed(1)}" fill="${stroke}"/>
      <path d="${d}" fill="${stroke}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <circle cx="${x1}" cy="${y1}" r="${r1.toFixed(1)}" fill="${fill}"/>
      <circle cx="${x2}" cy="${y2}" r="${r2.toFixed(1)}" fill="${fill}"/>
      <path d="${d}" fill="${fill}"/>
    </g>`;
  }

  // Seamless 2-segment limb chain (e.g. thigh+shin or upper-arm+forearm) — merges knee/elbow smoothly!
  function limbChain(x1, y1, x2, y2, x3, y3, r1, r2, r3, fill = SKIN, stroke = INK, bulge1 = 1.14, bulge2 = 1.12) {
    const d1 = segPath(x1, y1, x2, y2, r1, r2, bulge1);
    const d2 = segPath(x2, y2, x3, y3, r2, r3, bulge2);
    return `<g>
      <circle cx="${x1}" cy="${y1}" r="${(r1 + 0.95).toFixed(1)}" fill="${stroke}"/>
      <circle cx="${x2}" cy="${y2}" r="${(r2 + 0.95).toFixed(1)}" fill="${stroke}"/>
      <circle cx="${x3}" cy="${y3}" r="${(r3 + 0.95).toFixed(1)}" fill="${stroke}"/>
      <path d="${d1}" fill="${stroke}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="${d2}" fill="${stroke}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <circle cx="${x1}" cy="${y1}" r="${r1.toFixed(1)}" fill="${fill}"/>
      <circle cx="${x2}" cy="${y2}" r="${r2.toFixed(1)}" fill="${fill}"/>
      <circle cx="${x3}" cy="${y3}" r="${r3.toFixed(1)}" fill="${fill}"/>
      <path d="${d1}" fill="${fill}"/>
      <path d="${d2}" fill="${fill}"/>
    </g>`;
  }

  // Curved anatomical torso/spine segment for Cat-Cow, Child's Pose, Cobra, T-Spine!
  function curvedTorso(x1, y1, cx, cy, x2, y2, wStart = 8.6, wEnd = 7.4, fill = SKIN) {
    // Sample quadratic curve to build clean outer border + smooth inner fill
    const pts = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const x = mt * mt * x1 + 2 * mt * t * cx + t * t * x2;
      const y = mt * mt * y1 + 2 * mt * t * cy + t * t * y2;
      const tx = 2 * mt * (cx - x1) + 2 * t * (x2 - cx);
      const ty = 2 * mt * (cy - y1) + 2 * t * (y2 - cy);
      const l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l;
      const ny = tx / l;
      const w = wStart + (wEnd - wStart) * t;
      pts.push({ x, y, nx, ny, w });
    }
    const upper = pts.map((p) => `${(p.x + p.nx * p.w).toFixed(1)} ${(p.y + p.ny * p.w).toFixed(1)}`);
    const lower = pts.slice().reverse().map((p) => `${(p.x - p.nx * p.w).toFixed(1)} ${(p.y - p.ny * p.w).toFixed(1)}`);
    const d = `M ${upper[0]} L ${upper.slice(1).join(" L ")} L ${lower.join(" L ")} Z`;
    return `<g>
      <circle cx="${x1}" cy="${y1}" r="${(wStart + 0.95).toFixed(1)}" fill="${INK}"/>
      <circle cx="${x2}" cy="${y2}" r="${(wEnd + 0.95).toFixed(1)}" fill="${INK}"/>
      <path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x1}" cy="${y1}" r="${wStart.toFixed(1)}" fill="${fill}"/>
      <circle cx="${x2}" cy="${y2}" r="${wEnd.toFixed(1)}" fill="${fill}"/>
      <path d="${d}" fill="${fill}"/>
    </g>`;
  }

  // Highlight strip along a curved spine or muscle
  function mCurve(x1, y1, cx, cy, x2, y2, width = 5.4, color = PRIMARY, alpha = 0.72) {
    return `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-opacity="${alpha}"/>`;
  }

  // Soft anatomical coral muscle heat overlay with subtle fiber feel
  function mZone(x1, y1, x2, y2, r1, r2, color = PRIMARY, alpha = 0.62) {
    const d = segPath(x1, y1, x2, y2, r1 * 0.85, r2 * 0.85, 1.08);
    return `<g fill="${color}" fill-opacity="${alpha}">
      <circle cx="${x1}" cy="${y1}" r="${(r1 * 0.78).toFixed(1)}"/>
      <circle cx="${x2}" cy="${y2}" r="${(r2 * 0.78).toFixed(1)}"/>
      <path d="${d}"/>
    </g>`;
  }

  function mSpot(cx, cy, rx, ry, rot = 0, color = PRIMARY, alpha = 0.68) {
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="${color}" fill-opacity="${alpha}"/>`;
  }

  // Compact rounded athletic shorts pelvis/waistband cap (never protrudes or forms sharp spikes!)
  function shortsCap(hipX, hipY, r = 7.4, angle = 0, back = false) {
    const c = back ? SHORTS_BACK : SHORTS;
    const w = (r * 0.98).toFixed(1);
    const hTop = (r * 0.46).toFixed(1);
    const hBot = (r * 0.56).toFixed(1);
    const wbBot = (r * 0.14).toFixed(1);
    return `<g transform="translate(${hipX} ${hipY}) rotate(${angle})">
      <path d="M -${w} -${hTop} L ${w} -${hTop} L ${w} ${hBot} Q 0 ${(r * 0.92).toFixed(1)} -${w} ${hBot} Z" fill="${c}" stroke="${INK}" stroke-width="1.0" stroke-linejoin="round"/>
      <path d="M -${w} -${hTop} L ${w} -${hTop} L ${w} -${wbBot} L -${w} -${wbBot} Z" fill="${SHOE}"/>
    </g>`;
  }

  // Fitted athletic shorts leg drawn directly along the femur (hip -> knee) so shorts ALWAYS hug the thigh smoothly!
  function shortsThigh(hx, hy, kx, ky, r1 = 7.2, r2 = 5.9, frac = 0.56, fill = SHORTS) {
    const ex = hx + (kx - hx) * frac;
    const ey = hy + (ky - hy) * frac;
    const dx = ex - hx;
    const dy = ey - hy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const p1x = (hx + nx * r1).toFixed(1), p1y = (hy + ny * r1).toFixed(1);
    const p2x = (ex + nx * r2).toFixed(1), p2y = (ey + ny * r2).toFixed(1);
    const p3x = (ex - nx * r2).toFixed(1), p3y = (ey - ny * r2).toFixed(1);
    const p4x = (hx - nx * r1).toFixed(1), p4y = (hy - ny * r1).toFixed(1);
    const d = `M ${p1x} ${p1y} L ${p2x} ${p2y} L ${p3x} ${p3y} L ${p4x} ${p4y} Z`;
    return `<g>
      <circle cx="${hx}" cy="${hy}" r="${(r1 + 0.4).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="0.95"/>
      <path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1.05" stroke-linejoin="round"/>
      <circle cx="${hx}" cy="${hy}" r="${(r1 - 0.5).toFixed(1)}" fill="${fill}"/>
    </g>`;
  }

  // Leg helper: draws seamless thigh+shin AND automatically hugs the upper thigh with fitted athletic shorts!
  function legChain(hx, hy, kx, ky, ax, ay, r1, r2, r3, fill = SKIN, sFill = null) {
    const sf = sFill || (fill === SKIN_BACK ? SHORTS_BACK : SHORTS);
    return limbChain(hx, hy, kx, ky, ax, ay, r1, r2, r3, fill)
      + shortsThigh(hx, hy, kx, ky, r1 + 0.8, Math.max(r2 + 0.7, r1 - 0.6), 0.56, sf);
  }

  // Realistic athletic human head with neck, ear, nose, brow, sculpted hair, and optional rotation (e.g. -90° for supine lying!)
  function athleteHead(cx, cy, r = 7.5, nx = cx, ny = cy + 8, facing = "right", rot = 0) {
    const dir = facing === "left" ? -1 : 1;
    let face = "";
    let hair = "";
    if (facing === "front") {
      face = `<circle cx="${(cx - r * 0.95).toFixed(1)}" cy="${(cy + 0.5).toFixed(1)}" r="1.6" fill="${SKIN}" stroke="${INK}" stroke-width="0.9"/>
              <circle cx="${(cx + r * 0.95).toFixed(1)}" cy="${(cy + 0.5).toFixed(1)}" r="1.6" fill="${SKIN}" stroke="${INK}" stroke-width="0.9"/>
              <circle cx="${(cx - 2.6).toFixed(1)}" cy="${(cy + 0.4).toFixed(1)}" r="0.85" fill="${INK}"/>
              <circle cx="${(cx + 2.6).toFixed(1)}" cy="${(cy + 0.4).toFixed(1)}" r="0.85" fill="${INK}"/>
              <path d="M ${(cx - 1.8).toFixed(1)} ${(cy + 3.6).toFixed(1)} Q ${cx} ${(cy + 4.4).toFixed(1)} ${(cx + 1.8).toFixed(1)} ${(cy + 3.6).toFixed(1)}" fill="none" stroke="${INK_SOFT}" stroke-width="0.7" stroke-linecap="round"/>`;
      hair = `<path d="M ${(cx - r * 0.96).toFixed(1)} ${(cy - 0.6).toFixed(1)} Q ${(cx - r * 0.85).toFixed(1)} ${(cy - r * 1.28).toFixed(1)} ${cx} ${(cy - r * 1.28).toFixed(1)} Q ${(cx + r * 0.85).toFixed(1)} ${(cy - r * 1.28).toFixed(1)} ${(cx + r * 0.96).toFixed(1)} ${(cy - 0.6).toFixed(1)} Q ${(cx + r * 0.4).toFixed(1)} ${(cy - r * 0.58).toFixed(1)} ${cx} ${(cy - r * 0.72).toFixed(1)} Q ${(cx - r * 0.4).toFixed(1)} ${(cy - r * 0.58).toFixed(1)} ${(cx - r * 0.96).toFixed(1)} ${(cy - 0.6).toFixed(1)} Z" fill="${HAIR}"/>`;
    } else {
      face = `<path d="M ${(cx + dir * r * 0.82).toFixed(1)} ${(cy - 1.6).toFixed(1)} L ${(cx + dir * (r + 1.8)).toFixed(1)} ${(cy + 1.1).toFixed(1)} L ${(cx + dir * r * 0.84).toFixed(1)} ${(cy + 2.2).toFixed(1)}" fill="${SKIN}" stroke="${INK}" stroke-width="0.95" stroke-linejoin="round"/>
              <circle cx="${(cx + dir * r * 0.42).toFixed(1)}" cy="${(cy - 0.8).toFixed(1)}" r="0.85" fill="${INK}"/>
              <circle cx="${(cx - dir * r * 0.25).toFixed(1)}" cy="${(cy + 1.1).toFixed(1)}" r="1.45" fill="${SKIN}" stroke="${INK}" stroke-width="0.8"/>`;
      hair = `<path d="M ${(cx - dir * r * 0.98).toFixed(1)} ${(cy + 2.2).toFixed(1)} C ${(cx - dir * r * 1.08).toFixed(1)} ${(cy - r * 0.9).toFixed(1)}, ${(cx + dir * r * 0.1).toFixed(1)} ${(cy - r * 1.38).toFixed(1)}, ${(cx + dir * r * 0.94).toFixed(1)} ${(cy - 2.3).toFixed(1)} Q ${(cx + dir * r * 0.15).toFixed(1)} ${(cy - r * 0.62).toFixed(1)} ${(cx - dir * r * 0.48).toFixed(1)} ${(cy - 0.1).toFixed(1)} Q ${(cx - dir * r * 0.58).toFixed(1)} ${(cy + 1.8).toFixed(1)} ${(cx - dir * r * 0.98).toFixed(1)} ${(cy + 2.2).toFixed(1)} Z" fill="${HAIR}"/>`;
    }
    const headCore = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SKIN}" stroke="${INK}" stroke-width="1.15"/>${face}${hair}`;
    return `<g>
      ${limb(cx, cy + (rot ? 0 : 2.8), nx, ny, 3.6, 4.3, SKIN)}
      ${rot ? `<g transform="rotate(${rot} ${cx} ${cy})">${headCore}</g>` : headCore}
    </g>`;
  }

  // Front sculpted athletic torso with pec/abs subtle anatomy + fitted athletic shorts
  function torsoFront(cx, shY, hipY, wSh = 16.0, wWaist = 10.6, wHip = 13.0, focusArea = "") {
    const midY = (shY + hipY) * 0.58;
    const body = `M ${cx - wSh} ${shY}
      C ${cx - wSh - 1.2} ${shY + 7}, ${cx - wWaist - 1.4} ${midY}, ${cx - wWaist} ${hipY - 3}
      L ${cx + wWaist} ${hipY - 3}
      C ${cx + wWaist + 1.4} ${midY}, ${cx + wSh + 1.2} ${shY + 7}, ${cx + wSh} ${shY}
      Q ${cx} ${shY - 5.2} ${cx - wSh} ${shY} Z`;
    const shorts = `M ${cx - wWaist - 0.4} ${hipY - 3.8} L ${cx + wWaist + 0.4} ${hipY - 3.8} L ${cx + wHip} ${hipY + 8.5} L ${cx + 1.8} ${hipY + 8.5} L ${cx} ${hipY + 3.4} L ${cx - 1.8} ${hipY + 8.5} L ${cx - wHip} ${hipY + 8.5} Z`;
    const waistband = `M ${cx - wWaist - 0.4} ${hipY - 3.8} L ${cx + wWaist + 0.4} ${hipY - 3.8} L ${cx + wWaist + 0.5} ${hipY - 1.2} L ${cx - wWaist - 0.5} ${hipY - 1.2} Z`;

    let hl = "";
    if (focusArea === "Chest") {
      hl = `<path d="M ${cx - 1.2} ${shY + 3.5} C ${cx - 7.5} ${shY + 2}, ${cx - 13.8} ${shY + 5}, ${cx - 13.5} ${shY + 11.5} C ${cx - 11.2} ${shY + 16.5}, ${cx - 4.2} ${shY + 16.5}, ${cx - 1.2} ${shY + 13.8} Z" fill="${PRIMARY}" fill-opacity="0.7"/>
            <path d="M ${cx + 1.2} ${shY + 3.5} C ${cx + 7.5} ${shY + 2}, ${cx + 13.8} ${shY + 5}, ${cx + 13.5} ${shY + 11.5} C ${cx + 11.2} ${shY + 16.5}, ${cx + 4.2} ${shY + 16.5}, ${cx + 1.2} ${shY + 13.8} Z" fill="${PRIMARY}" fill-opacity="0.7"/>`;
    } else if (focusArea === "Core") {
      hl = `<rect x="${cx - 6.8}" y="${shY + 14}" width="13.6" height="${Math.max(9, hipY - shY - 17)}" rx="3.2" fill="${PRIMARY}" fill-opacity="0.65"/>`;
    } else if (focusArea === "Shoulders") {
      hl = mSpot(cx - 14.5, shY + 3.2, 5.4, 5.0, -18) + mSpot(cx + 14.5, shY + 3.2, 5.4, 5.0, 18);
    } else if (focusArea === "Back") {
      hl = `<path d="M ${cx - 12.6} ${shY + 5.5} L ${cx - 7.5} ${shY + 20} L ${cx - 9.8} ${shY + 24.5} L ${cx - 14.8} ${shY + 11} Z" fill="${PRIMARY}" fill-opacity="0.66"/>
            <path d="M ${cx + 12.6} ${shY + 5.5} L ${cx + 7.5} ${shY + 20} L ${cx + 9.8} ${shY + 24.5} L ${cx + 14.8} ${shY + 11} Z" fill="${PRIMARY}" fill-opacity="0.66"/>`;
    }

    const lines = `<path d="M ${cx - 11.5} ${shY + 12.5} Q ${cx - 6} ${shY + 15.2} ${cx - 1.2} ${shY + 12.5} M ${cx + 11.5} ${shY + 12.5} Q ${cx + 6} ${shY + 15.2} ${cx + 1.2} ${shY + 12.5} M ${cx} ${shY + 13} L ${cx} ${hipY - 5} M ${cx - 3.6} ${shY + 19.5} L ${cx + 3.6} ${shY + 19.5}" fill="none" stroke="${INK_SOFT}" stroke-width="0.75" stroke-opacity="0.45"/>`;

    return `<g>
      <path d="${body}" fill="${SKIN}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
      ${hl}
      ${lines}
      <path d="${shorts}" fill="${SHORTS}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="${waistband}" fill="${SHOE}"/>
    </g>`;
  }

  // Side athletic torso + auto-rotated fitted shorts (accepts optional shortsAngle override for deep hip-hinge poses!)
  function torsoSide(shX, shY, hipX, hipY, wSh = 8.9, wHip = 6.9, fill = SKIN, shortsAngle = null) {
    const ang = shortsAngle !== null ? shortsAngle : (Math.atan2(hipY - shY, hipX - shX) * 180) / Math.PI - 90;
    return `${limb(shX, shY, hipX, hipY, wSh, wHip, fill)}
            ${shortsCap(hipX, hipY, wHip + 0.5, Math.round(ang), false)}`;
  }

  // Minimal resting foot (socked/barefoot) for kneeling or lying yoga mat drills
  function matFoot(x, y, dir = -1, angle = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M ${-3 * dir} -2.4 L ${6.5 * dir} -1.4 Q ${8.2 * dir} 0 ${6.5 * dir} 1.8 L ${-3.4 * dir} 2.0 Z" fill="${SKIN}" stroke="${INK}" stroke-width="0.85" stroke-linejoin="round"/>
    </g>`;
  }

  // Detailed running sneaker (side view)
  function shoe(x, y, dir = 1, angle = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M ${-4.2 * dir} -3.4 L ${3.8 * dir} -3.4 Q ${7.5 * dir} -2.0 ${11.2 * dir} -0.3 Q ${12.2 * dir} 0.9 ${11.0 * dir} 2.2 L ${-4.8 * dir} 2.2 Z" fill="${SHOE}" stroke="${INK}" stroke-width="0.85"/>
      <path d="M ${-4.7 * dir} 1.4 L ${11.2 * dir} 1.4" stroke="${SHOE_SOLE}" stroke-width="1.35" stroke-linecap="round"/>
      <path d="M ${1.5 * dir} -2.8 L ${5.2 * dir} -1.1" stroke="#64748b" stroke-width="0.7"/>
    </g>`;
  }

  function hand(x, y, r = 2.8, fill = SKIN) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="0.9"/>`;
  }

  function arrow(x1, y1, x2, y2, color = PRIMARY) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const l = 6.6;
    const ax1 = x2 - l * Math.cos(a - Math.PI / 6);
    const ay1 = y2 - l * Math.sin(a - Math.PI / 6);
    const ax2 = x2 - l * Math.cos(a + Math.PI / 6);
    const ay2 = y2 - l * Math.sin(a + Math.PI / 6);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="3.2 2.8"/>
            <path d="M ${ax1.toFixed(1)} ${ay1.toFixed(1)} L ${x2} ${y2} L ${ax2.toFixed(1)} ${ay2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function arcArrow(cx, cy, rx, ry, startDeg, endDeg, color = PRIMARY) {
    const s = (startDeg * Math.PI) / 180;
    const e = (endDeg * Math.PI) / 180;
    const x1 = cx + Math.cos(s) * rx;
    const y1 = cy + Math.sin(s) * ry;
    const x2 = cx + Math.cos(e) * rx;
    const y2 = cy + Math.sin(e) * ry;
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    const sweep = endDeg > startDeg ? 1 : 0;
    const tang = e + (sweep ? Math.PI / 2 : -Math.PI / 2);
    const l = 5.5;
    const ax1 = x2 - l * Math.cos(tang - 0.55);
    const ay1 = y2 - l * Math.sin(tang - 0.55);
    const ax2 = x2 - l * Math.cos(tang + 0.55);
    const ay2 = y2 - l * Math.sin(tang + 0.55);
    return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rx} ${ry} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="3 2.5"/>
            <path d="M ${ax1.toFixed(1)} ${ay1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${ax2.toFixed(1)} ${ay2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // Props
  function propFloor() {
    return `<line x1="12" y1="112" x2="148" y2="112" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/>`;
  }

  function propMat() {
    return `<rect x="18" y="109" width="124" height="4.2" rx="2.1" fill="#dbeafe" stroke="#93c5fd" stroke-width="0.9"/>`;
  }

  function propWall(x = 132) {
    return `<g>
      <rect x="${x}" y="14" width="6" height="98" rx="1.5" fill="#cbd5e1" stroke="${INK_SOFT}" stroke-width="0.9"/>
      <line x1="${x + 6}" y1="26" x2="${x + 12}" y2="20" stroke="#cbd5e1" stroke-width="0.9"/>
      <line x1="${x + 6}" y1="42" x2="${x + 12}" y2="36" stroke="#cbd5e1" stroke-width="0.9"/>
      <line x1="${x + 6}" y1="58" x2="${x + 12}" y2="52" stroke="#cbd5e1" stroke-width="0.9"/>
      <line x1="${x + 6}" y1="74" x2="${x + 12}" y2="68" stroke="#cbd5e1" stroke-width="0.9"/>
      <line x1="${x + 6}" y1="90" x2="${x + 12}" y2="84" stroke="#cbd5e1" stroke-width="0.9"/>
    </g>`;
  }

  function propBarbellFront(x, y, w = 44) {
    return `<g>
      <rect x="${x - w / 2 - 11}" y="${y - 1.6}" width="${w + 22}" height="3.2" rx="1.6" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.6"/>
      <rect x="${x - w / 2 - 5}" y="${y - 10}" width="6.2" height="20" rx="1.5" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="${x - w / 2 - 9}" y="${y - 7}" width="3.4" height="14" rx="1" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="${x + w / 2 - 1.2}" y="${y - 10}" width="6.2" height="20" rx="1.5" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>
      <rect x="${x + w / 2 + 5.6}" y="${y - 7}" width="3.4" height="14" rx="1" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
    </g>`;
  }

  function propBarbellSide(x, y, r = 10.5) {
    return `<g>
      <circle cx="${x}" cy="${y}" r="${r}" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.7).toFixed(1)}" fill="none" stroke="${EQUIP_LIGHT}" stroke-width="0.9"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.34).toFixed(1)}" fill="#e2e8f0" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="${x}" cy="${y}" r="${(r * 0.14).toFixed(1)}" fill="${INK}"/>
    </g>`;
  }

  function propDumbbell(x, y, angle = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <rect x="-8.5" y="-1.4" width="17" height="2.8" rx="1" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.5"/>
      <rect x="-11.5" y="-5.2" width="5.2" height="10.4" rx="1.4" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.85"/>
      <rect x="6.3" y="-5.2" width="5.2" height="10.4" rx="1.4" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.85"/>
    </g>`;
  }

  function propKettlebell(x, y) {
    return `<g>
      <path d="M ${x - 3.8} ${y - 3.8} A 4 4 0 0 1 ${x + 3.8} ${y - 3.8}" fill="none" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="${x}" cy="${y + 2.5}" r="6.2" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="1"/>
      <circle cx="${x - 2}" cy="${y + 0.6}" r="1.3" fill="rgba(255,255,255,0.28)"/>
    </g>`;
  }

  function propBench(x1, y1, x2, y2) {
    return `<g>
      <line x1="${x1 + 12}" y1="${y1 + 2}" x2="${x1 + 12}" y2="111" stroke="${EQUIP_MID}" stroke-width="4" stroke-linecap="round"/>
      <line x1="${x2 - 12}" y1="${y2 + 2}" x2="${x2 - 12}" y2="111" stroke="${EQUIP_MID}" stroke-width="4" stroke-linecap="round"/>
      <line x1="${x1 + 6}" y1="111" x2="${x1 + 18}" y2="111" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <line x1="${x2 - 18}" y1="111" x2="${x2 - 6}" y2="111" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${SHORTS}" stroke-width="8" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>
    </g>`;
  }

  function propPullupBar(y = 18) {
    return `<g>
      <rect x="20" y="${y}" width="3.5" height="${112 - y}" rx="1.5" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="136.5" y="${y}" width="3.5" height="${112 - y}" rx="1.5" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>
      <rect x="18" y="${y - 2}" width="124" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>
    </g>`;
  }

  function propCableHandle(x, y, px = 22, py = 92) {
    return `<g>
      <line x1="${px}" y1="${py}" x2="${x}" y2="${y}" stroke="${INK_SOFT}" stroke-width="1.2"/>
      <polygon points="${x - 3.5},${y - 3} ${x + 3.5},${y - 3} ${x},${y + 3.5}" fill="none" stroke="${INK}" stroke-width="1.5"/>
      <line x1="${x - 3.5}" y1="${y - 3}" x2="${x + 3.5}" y2="${y - 3}" stroke="${EQUIP_DARK}" stroke-width="2.2" stroke-linecap="round"/>
    </g>`;
  }

  // Draws the right hand-held equipment (never draws a Dumbbell for Kettlebell or Cable!)
  function propHandEquip(equipment, x, y, angle = 0, pulleyX = 22, pulleyY = 92) {
    if (equipment === "Kettlebell") return propKettlebell(x, y);
    if (equipment === "Cable") return propCableHandle(x, y, pulleyX, pulleyY);
    if (equipment === "Bodyweight" || equipment === "Resistance Band") return "";
    return propDumbbell(x, y, angle);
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

  function holdBadge(text = "HOLD") {
    return `<text x="128" y="21" text-anchor="middle" fill="${INK_SOFT}" font-size="8.2" font-weight="800" letter-spacing="1" font-family="system-ui, -apple-system, sans-serif">${text}</text>`;
  }

  function drawFrame(pattern, phase, focusArea, equipment, exName = "") {
    const isPeak = phase === 1;
    let body = propFloor();

    switch (pattern) {
      // =====================================================================
      // NEW DEDICATED WARM-UP & STRETCHING POSES (Human-Like & Pose-Accurate)
      // =====================================================================
      case "cat_cow": {
        body = propMat();
        // START = COW (belly dropped, spine concave, chest & head lifted)
        // PEAK  = CAT (spine domed high convex, chin tucked, pelvis tucked)
        const shX = 104, shY = isPeak ? 67 : 76;
        const hipX = 56, hipY = isPeak ? 69 : 74;
        const midX = 80, midY = isPeak ? 47 : 90;
        // Back leg + near leg (kneeling on mat!)
        body += legChain(hipX - 2, hipY + 1, 52, 102, 26, 105, 5.8, 4.4, 3.0, SKIN_BACK);
        body += legChain(hipX, hipY, 56, 104, 29, 107, 6.4, 4.6, 3.2, SKIN);
        body += matFoot(28, 106, -1);
        body += shortsCap(hipX, hipY, 7.0, isPeak ? 82 : 102);
        // Back arm + curved torso + near arm
        body += limb(shX - 2, shY + 2, 102, 107, 4.0, 2.8, SKIN_BACK);
        body += curvedTorso(hipX, hipY, midX, midY, shX, shY, 7.0, 8.2, SKIN);
        body += mCurve(hipX + 4, isPeak ? hipY - 5 : hipY + 1, midX, isPeak ? midY - 4 : midY - 2, shX - 4, isPeak ? shY - 5 : shY + 1, 4.5, PRIMARY, 0.7);
        body += limb(shX, shY + 1, 106, 107, 4.4, 3.0, SKIN);
        body += hand(109, 108, 2.7);
        // Head lifts in Cow, tucks down in Cat
        body += isPeak
          ? athleteHead(117, 79, 6.9, 107, 71, "right")
          : athleteHead(119, 63, 6.9, 107, 72, "right");
        body += isPeak ? arrow(80, 74, 80, 50) : arrow(80, 62, 80, 84);
        body += `<text x="128" y="21" text-anchor="middle" fill="${INK_SOFT}" font-size="8.2" font-weight="800" letter-spacing="0.8" font-family="system-ui">${isPeak ? "CAT" : "COW"}</text>`;
        break;
      }

      case "cat_cow_tspine": {
        body = propMat();
        if (!isPeak) {
          // START: Quadruped Cat-Cow arch
          const shX = 104, shY = 74, hipX = 56, hipY = 73;
          body += legChain(hipX - 2, hipY + 1, 52, 102, 26, 105, 5.8, 4.4, 3.0, SKIN_BACK);
          body += legChain(hipX, hipY, 56, 104, 29, 107, 6.4, 4.6, 3.2, SKIN);
          body += matFoot(28, 106, -1);
          body += shortsCap(hipX, hipY, 7.0, 96);
          body += limb(shX - 2, shY + 2, 102, 107, 4.0, 2.8, SKIN_BACK);
          body += curvedTorso(hipX, hipY, 80, 86, shX, shY, 7.0, 8.2, SKIN);
          body += mCurve(60, 74, 80, 82, 100, 75, 4.4, PRIMARY, 0.68);
          body += limb(shX, shY + 1, 106, 107, 4.4, 3.0, SKIN);
          body += hand(109, 108, 2.7);
          body += athleteHead(118, 63, 6.9, 107, 71, "right");
          body += arrow(80, 62, 80, 82);
          body += `<text x="124" y="21" text-anchor="middle" fill="${INK_SOFT}" font-size="7.6" font-weight="800" letter-spacing="0.6" font-family="system-ui">CAT-COW</text>`;
        } else {
          // PEAK: Open-Book T-Spine Rotation on all fours (one hand behind head, elbow skyward!)
          const shX = 102, shY = 72, hipX = 56, hipY = 76;
          body += legChain(hipX - 2, hipY + 1, 52, 103, 26, 106, 5.8, 4.4, 3.0, SKIN_BACK);
          body += legChain(hipX, hipY, 56, 105, 29, 107, 6.4, 4.6, 3.2, SKIN);
          body += matFoot(28, 106, -1);
          body += shortsCap(hipX, hipY, 7.0, 88);
          body += limb(shX, shY + 2, 104, 107, 4.2, 2.9, SKIN_BACK);
          body += hand(107, 108, 2.6, SKIN_BACK);
          body += curvedTorso(hipX, hipY, 80, 73, shX, shY, 7.0, 8.8, SKIN);
          body += mSpot(91, 69, 9.5, 5.5, -18);
          // Rotating arm reaching elbow high upward, hand behind head!
          body += limbChain(shX - 2, shY - 2, 92, 42, 109, 54, 4.5, 3.7, 2.8, SKIN);
          body += athleteHead(114, 62, 6.9, 104, 69, "right");
          body += arcArrow(100, 68, 24, 24, -10, -105);
          body += `<text x="124" y="21" text-anchor="middle" fill="${INK_SOFT}" font-size="7.6" font-weight="800" letter-spacing="0.6" font-family="system-ui">T-SPINE</text>`;
        }
        break;
      }

      case "bird_dog": {
        body = propMat();
        const shX = 96, shY = 73, hipX = 58, hipY = 75;
        body += legChain(hipX - 2, hipY + 1, 52, 104, 28, 107, 5.8, 4.4, 3.0, SKIN_BACK);
        body += limb(shX - 2, shY + 2, 95, 107, 4.0, 2.8, SKIN_BACK);
        if (isPeak) {
          // Extend back leg straight behind + opposite arm straight ahead
          body += limb(hipX, hipY, 22, 66, 6.2, 3.4, SKIN);
          body += shoe(20, 66, -1, 14);
        } else {
          body += legChain(hipX, hipY, 58, 104, 34, 107, 6.3, 4.5, 3.1, SKIN);
          body += matFoot(33, 106, -1);
        }
        body += shortsCap(hipX, hipY, 7.0, 88);
        body += curvedTorso(hipX, hipY, 77, 74, shX, shY, 6.8, 8.0, SKIN);
        body += mCurve(62, 76, 77, 76, 92, 75, 4.8, PRIMARY, 0.65);
        if (isPeak) {
          body += limb(shX, shY - 1, 134, 61, 4.2, 2.8, SKIN);
          body += hand(136, 61, 2.5);
          body += arrow(118, 52, 138, 52);
          body += arrow(40, 56, 20, 56);
        } else {
          body += limb(shX, shY + 1, 99, 107, 4.3, 2.9, SKIN);
          body += hand(102, 108, 2.6);
        }
        body += athleteHead(109, 67, 6.8, 99, 71, "right");
        break;
      }

      case "dead_bug": {
        body = propMat();
        // Lying flat on back (supine)
        body += limb(52, 101, 88, 101, 8.0, 6.8, SKIN);
        body += mZone(58, 97, 83, 98, 4.6, 4.2);
        body += shortsCap(88, 100, 6.9, -90);
        body += athleteHead(39, 98, 6.8, 49, 100, "right", -90);
        if (!isPeak) {
          // Tabletop 90° knees up, arms straight vertical
          body += legChain(88, 100, 90, 74, 114, 74, 6.2, 4.6, 3.2, SKIN_BACK);
          body += shortsThigh(88, 100, 90, 74, 7.0, 6.1, 0.52, SHORTS_BACK);
          body += legChain(90, 100, 94, 76, 118, 76, 6.5, 4.7, 3.3, SKIN);
          body += shortsThigh(90, 100, 94, 76, 7.3, 6.3, 0.52, SHORTS);
          body += shoe(119, 76, 1, -78);
          body += limb(53, 98, 53, 66, 4.1, 2.8, SKIN);
          body += hand(53, 64, 2.5);
        } else {
          // Extend one leg low + opposite arm overhead while keeping back flat!
          body += legChain(88, 100, 90, 75, 114, 75, 6.2, 4.6, 3.2, SKIN_BACK);
          body += shortsThigh(88, 100, 90, 75, 7.0, 6.1, 0.52, SHORTS_BACK);
          body += limb(90, 101, 134, 92, 6.4, 3.4, SKIN);
          body += shortsThigh(90, 101, 134, 92, 7.3, 6.0, 0.4, SHORTS);
          body += shoe(136, 91, 1, -80);
          body += limb(53, 98, 22, 86, 4.1, 2.8, SKIN);
          body += hand(20, 85, 2.5);
          body += arrow(46, 68, 24, 78);
          body += arrow(104, 70, 130, 84);
        }
        break;
      }

      case "childs_pose": {
        body = propMat();
        // Kneeling sitting hips back onto heels, arms stretched long forward!
        body += legChain(50, 88, 68, 104, 36, 106, 6.5, 4.6, 3.2, SKIN_BACK);
        body += legChain(48, 86, 66, 105, 34, 107, 6.8, 4.8, 3.4, SKIN);
        body += matFoot(33, 106, -1);
        body += shortsCap(46, 86, 7.6, 72);
        const reachX = isPeak ? 132 : 118;
        const chestY = isPeak ? 98 : 92;
        body += curvedTorso(47, 87, 69, chestY - 6, 86, chestY, 7.4, 7.6, SKIN);
        body += mCurve(54, 83, 72, chestY - 10, 86, chestY - 4, 5.2, PRIMARY, 0.65);
        body += limb(86, chestY + 1, reachX, 106, 4.1, 2.7, SKIN);
        body += hand(reachX + 2, 107, 2.4);
        body += athleteHead(97, isPeak ? 101 : 96, 6.7, 88, chestY + 1, "right");
        if (isPeak) body += arrow(112, 90, 134, 90);
        break;
      }

      case "cobra_stretch": {
        body = propMat();
        // Prone hips flat on mat, pressing chest up smoothly
        body += legChain(76, 104, 48, 105, 24, 106, 6.4, 4.5, 3.1, SKIN);
        body += matFoot(23, 105, -1);
        body += shortsCap(76, 102, 6.9, 86);
        const shY = isPeak ? 74 : 92;
        const shX = isPeak ? 108 : 110;
        body += curvedTorso(77, 103, 98, isPeak ? 98 : 100, shX, shY, 7.0, 8.1, SKIN);
        body += mCurve(82, 101, 98, isPeak ? 96 : 99, shX - 4, shY + 6, 4.6, PRIMARY, 0.66);
        body += limb(shX, shY + 2, 111, 107, 4.2, 2.8, SKIN);
        body += hand(114, 108, 2.5);
        body += athleteHead(shX + 6, shY - 11, 6.8, shX + 1, shY - 2, "right");
        if (isPeak) body += arrow(130, 96, 130, 68);
        break;
      }

      case "worlds_greatest": {
        body = propMat();
        // Deep runner's lunge, inside hand planted, opposite hand rotating skyward!
        body += legChain(72, 74, 46, 91, 24, 106, 6.0, 4.4, 3.0, SKIN_BACK);
        body += shoe(24, 107, -1, 12);
        body += legChain(74, 74, 106, 78, 106, 106, 6.8, 4.8, 3.4, SKIN);
        body += shoe(106, 107, 1);
        body += shortsCap(72, 74, 7.2, 32);
        body += curvedTorso(72, 74, 86, 66, 97, 60, 7.0, 8.2, SKIN);
        body += mSpot(87, 66, 8.5, 5.2, -28);
        body += limb(96, 62, 92, 106, 4.0, 2.7, SKIN_BACK);
        body += hand(92, 107, 2.5, SKIN_BACK);
        if (!isPeak) {
          body += limb(97, 60, 97, 90, 4.2, 2.8, SKIN);
          body += hand(97, 92, 2.5);
        } else {
          body += limb(97, 60, 97, 22, 4.2, 2.8, SKIN);
          body += hand(97, 20, 2.6);
          body += arcArrow(97, 60, 22, 24, 30, -82);
        }
        body += athleteHead(107, 52, 6.8, 99, 58, "right");
        break;
      }

      case "leg_swing": {
        body += propWall(38);
        body += legChain(78, 66, 78, 86, 78, 108, 6.4, 4.5, 3.2, SKIN_BACK);
        body += shoe(78, 109, 1);
        if (!isPeak) {
          body += legChain(80, 66, 64, 86, 52, 104, 6.8, 4.7, 3.2, SKIN);
          body += shoe(50, 105, 1, 28);
        } else {
          body += legChain(80, 66, 104, 62, 128, 56, 6.8, 4.7, 3.2, SKIN);
          body += shoe(130, 56, 1, -24);
          body += arcArrow(80, 66, 40, 38, 120, -10);
        }
        body += mSpot(82, 66, 6.5, 5.2);
        body += torsoSide(78, 38, 79, 66, 8.6, 6.8);
        body += athleteHead(78, 25, 6.9, 78, 35, "right");
        body += limb(76, 40, 44, 52, 3.9, 2.7, SKIN);
        body += hand(44, 52, 2.5);
        break;
      }

      case "doorway_stretch": {
        body += `<rect x="108" y="12" width="12" height="100" rx="2" fill="#cbd5e1" stroke="${INK}" stroke-width="1"/>`;
        body += legChain(72, 68, 66, 88, 62, 108, 6.2, 4.4, 3.1, SKIN_BACK);
        body += shoe(62, 109, 1);
        body += legChain(75, 68, 86, 88, 88, 108, 6.7, 4.6, 3.2, SKIN);
        body += shoe(88, 109, 1);
        body += torsoSide(76, 40, 74, 68, 8.9, 6.9);
        body += mSpot(81, 46, 7.6, 5.5);
        body += athleteHead(77, 26, 7.0, 76, 36, "right");
        // Forearm braced against doorframe
        const elbowX = isPeak ? 98 : 93;
        body += limbChain(78, 42, elbowX, 46, 108, 30, 4.3, 3.5, 2.7, SKIN);
        if (isPeak) body += arrow(62, 44, 82, 44);
        break;
      }

      case "behind_chest_clasp": {
        body += legChain(74, 68, 72, 88, 71, 108, 6.2, 4.3, 3.0, SKIN_BACK, SHORTS_BACK);
        body += shoe(71, 109, 1);
        body += legChain(80, 68, 82, 88, 83, 108, 6.6, 4.5, 3.1, SKIN, SHORTS);
        body += shoe(83, 109, 1);
        body += torsoSide(78, 40, 77, 70, 9.0, 6.9);
        body += mSpot(83, 45, 7.6, 5.2, -12);
        body += athleteHead(80, 26, 7.0, 78, 36, "right");
        const hx = isPeak ? 48 : 59;
        const hy = isPeak ? 62 : 70;
        body += limb(74, 43, hx, hy, 4.2, 2.9, SKIN);
        body += hand(hx, hy, 2.8);
        if (isPeak) body += arrow(66, 62, 46, 54);
        break;
      }

      case "seated_twist": {
        body = propMat();
        body += legChain(76, 98, 98, 90, 98, 107, 6.2, 4.5, 3.1, SKIN_BACK);
        body += legChain(76, 99, 108, 103, 126, 105, 6.6, 4.6, 3.2, SKIN);
        body += shoe(127, 106, 1, -78);
        body += shortsCap(76, 98, 7.3, 0);
        body += torsoFront(76, 62, 98, 14.5, 10.0, 11.8, isPeak ? "Back" : "Core");
        body += athleteHead(76, 48, 7.0, 76, 58, isPeak ? "left" : "front");
        if (isPeak) {
          body += limbChain(62, 65, 58, 86, 52, 104, 4.2, 3.4, 2.6, SKIN_BACK);
          body += limbChain(90, 65, 84, 82, 74, 86, 4.3, 3.4, 2.7, SKIN);
          body += arcArrow(76, 64, 22, 9, 15, 165);
        } else {
          body += limb(62, 65, 56, 92, 4.2, 2.8, SKIN);
          body += limb(90, 65, 96, 92, 4.2, 2.8, SKIN);
        }
        break;
      }

      case "supine_twist": {
        body = propMat();
        // Lying on back, hugging knee across torso
        body += limb(52, 101, 90, 101, 8.2, 7.0, SKIN);
        body += mSpot(82, 96, 9.0, 5.2, -16);
        body += shortsCap(90, 100, 7.0, -90);
        body += athleteHead(39, 98, 6.8, 49, 100, "right", -90);
        body += limb(90, 102, 134, 105, 6.2, 3.3, SKIN_BACK);
        body += shortsThigh(90, 102, 134, 105, 7.0, 5.8, 0.36, SHORTS_BACK);
        body += shoe(136, 104, 1, -82);
        const kx = isPeak ? 80 : 86;
        const ky = isPeak ? 74 : 78;
        body += legChain(90, 99, kx, ky, 104, isPeak ? 98 : 88, 6.5, 4.7, 3.2, SKIN);
        body += shortsThigh(90, 99, kx, ky, 7.2, 6.2, 0.56, SHORTS);
        body += limb(56, 99, kx - 2, ky + 4, 4.0, 2.7, SKIN);
        if (isPeak) body += arcArrow(90, 96, 20, 22, -40, -130);
        break;
      }

      case "cross_shoulder_stretch": {
        body += legChain(74, 70, 72, 90, 71, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 88, 90, 89, 108, 6.5, 4.5, 3.2);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 42, 70, 15.6, 10.4, 12.2, "Shoulders");
        body += athleteHead(80, 28, 7.2, 80, 38, "front");
        // Stretched arm pulled across chest
        body += limb(95, 44, isPeak ? 54 : 66, 48, 4.2, 2.8, SKIN);
        body += hand(isPeak ? 52 : 64, 48, 2.5);
        // Opposite forearm hooks it
        body += limbChain(65, 44, 70, 58, 74, 48, 4.1, 3.4, 2.6, SKIN);
        if (isPeak) body += arrow(74, 36, 52, 36);
        break;
      }

      case "overhead_tricep_stretch": {
        body += legChain(74, 70, 72, 90, 71, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 88, 90, 89, 108, 6.5, 4.5, 3.2);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 45, 72, 15.6, 10.4, 12.2);
        body += athleteHead(80, 32, 7.2, 80, 41, "front");
        // Left arm bent behind head
        body += limbChain(65, 46, 62, 19, 80, 30, 4.2, 3.5, 2.6, SKIN);
        body += mZone(65, 46, 62, 19, 4.6, 3.4);
        // Right hand gently pulls elbow
        body += limbChain(95, 46, 94, 26, 66, 18, 4.0, 3.3, 2.5, SKIN);
        if (isPeak) body += arrow(52, 20, 72, 20);
        break;
      }

      case "reverse_tabletop": {
        body = propMat();
        const hipY = isPeak ? 74 : 98;
        const shY = isPeak ? 68 : 74;
        body += legChain(94, hipY, 120, 76, 122, 106, 6.6, 4.6, 3.3, SKIN);
        body += shoe(122, 107, 1);
        body += curvedTorso(94, hipY, 74, (hipY + shY) / 2, 54, shY, 7.0, 8.2, SKIN);
        body += mSpot(60, shY - 2, 9.0, 5.0, -10);
        body += limb(54, shY + 2, 46, 106, 4.2, 2.9, SKIN);
        body += hand(44, 107, 2.5);
        body += athleteHead(44, shY - 9, 6.8, 52, shY - 2, "right");
        if (isPeak) body += arrow(76, 98, 76, 70);
        break;
      }

      case "hip_flexor_stretch": {
        body = propMat();
        const shift = isPeak ? 10 : 0;
        // Back kneeling leg
        body += legChain(68 + shift, 70, 54, 104, 28, 106, 6.4, 4.6, 3.2, SKIN_BACK);
        body += mSpot(66 + shift, 78, 5.8, 9.0, 22);
        // Front bent leg
        body += legChain(70 + shift, 70, 106, 76, 106, 106, 6.9, 4.8, 3.4, SKIN);
        body += shoe(106, 107, 1);
        body += torsoSide(72 + shift, 38, 69 + shift, 70, 8.8, 6.9);
        body += athleteHead(74 + shift, 24, 7.0, 72 + shift, 34, "right");
        body += limb(72 + shift, 42, 92 + shift, 62, 4.0, 2.8, SKIN);
        if (isPeak) body += arrow(52, 58, 76, 58);
        break;
      }

      case "quad_stretch": {
        body += propWall(38);
        // Far arm reaching wall MUST draw behind torso
        body += limb(76, 40, 44, 52, 3.8, 2.6, SKIN_BACK);
        body += hand(44, 52, 2.4, SKIN_BACK);
        body += legChain(78, 66, 78, 86, 78, 108, 6.4, 4.5, 3.2, SKIN_BACK);
        body += shoe(78, 109, 1);
        // Bent leg pulled behind to glute!
        body += legChain(80, 66, 78, 90, isPeak ? 58 : 66, isPeak ? 74 : 92, 6.8, 4.6, 3.2, SKIN);
        body += mZone(80, 68, 79, 89, 6.2, 4.4);
        body += torsoSide(78, 38, 79, 66, 8.6, 6.8);
        body += athleteHead(78, 25, 6.9, 78, 35, "right");
        body += limb(79, 41, isPeak ? 58 : 66, isPeak ? 74 : 88, 4.1, 2.7, SKIN);
        if (isPeak) body += arrow(50, 90, 50, 68);
        break;
      }

      case "hamstring_hinge": {
        const lean = isPeak ? 26 : 12;
        const hipX = 72, hipY = 66;
        const shX = hipX + lean * 0.9, shY = 38 + lean * 0.45;
        body += legChain(hipX, hipY, 72, 88, 72, 108, 6.4, 4.5, 3.1, SKIN_BACK);
        body += shoe(72, 109, 1);
        // Straight front heel extended with toes lifted!
        body += legChain(hipX + 2, hipY, 96, 86, 118, 106, 6.8, 4.6, 3.2, SKIN);
        body += shoe(119, 105, 1, -28);
        body += mZone(hipX + 2, hipY + 3, 96, 85, 6.0, 4.2);
        body += torsoSide(shX, shY, hipX, hipY, 8.6, 6.8, SKIN, isPeak ? 22 : 12);
        body += athleteHead(shX + 7, shY - 10, 6.8, shX + 1, shY - 2, "right");
        body += limb(shX, shY + 3, hipX + 12, 82, 4.0, 2.7, SKIN);
        if (isPeak) body += arrow(120, 48, 120, 74);
        break;
      }

      case "figure4_stretch": {
        body = propMat();
        // Lying flat on back, ankle crossed over opposite knee pulling thigh closer
        body += torsoSide(48, 101, 88, 101, 8.0, 6.9);
        body += athleteHead(36, 97, 6.8, 46, 100, "right", -90);
        const pull = isPeak ? 12 : 0;
        body += legChain(88, 100, 96 - pull, 76, 118 - pull, 84, 6.5, 4.6, 3.2, SKIN_BACK);
        body += shortsThigh(88, 100, 96 - pull, 76, 7.0, 6.0, 0.54, SHORTS_BACK);
        body += matFoot(119 - pull, 84, 1, 70);
        // Crossed leg (ankle on top of knee)
        body += legChain(88, 100, 108 - pull, 90, 96 - pull, 76, 6.6, 4.7, 3.2, SKIN);
        body += shortsThigh(88, 100, 108 - pull, 90, 7.2, 6.2, 0.56, SHORTS);
        body += matFoot(96 - pull, 75, -1, 15);
        body += mSpot(86, 98, 7.6, 5.8);
        body += limb(52, 99, 92 - pull, 82, 4.0, 2.7, SKIN);
        if (isPeak) body += arrow(104, 64, 78, 64);
        break;
      }

      case "wall_calf_stretch": {
        body += propWall(122);
        const bentBack = isPeak;
        body += legChain(76, 68, bentBack ? 64 : 60, bentBack ? 86 : 89, 44, 108, 6.2, 4.5, 3.2, SKIN);
        body += shoe(44, 109, 1);
        body += mZone(bentBack ? 62 : 59, bentBack ? 88 : 90, 45, 106, 4.2, 3.2);
        body += legChain(78, 68, 98, 86, 94, 108, 6.7, 4.6, 3.2, SKIN_BACK);
        body += shoe(94, 109, 1);
        body += torsoSide(88, 41, 77, 68, 8.7, 6.8);
        body += athleteHead(94, 28, 6.9, 89, 38, "right");
        body += limb(90, 44, 121, 52, 4.0, 2.7, SKIN);
        body += hand(121, 52, 2.4);
        break;
      }

      case "wrist_rocks": {
        body = propMat();
        const shift = isPeak ? 12 : -4;
        body += legChain(54, 76, 54, 104, 28, 107, 6.3, 4.6, 3.2, SKIN);
        body += matFoot(27, 106, -1);
        body += shortsCap(54, 76, 7.0, 88);
        body += curvedTorso(54, 76, 78, 75, 98 + shift * 0.4, 75, 6.9, 8.1, SKIN);
        body += limb(98 + shift * 0.4, 76, 104, 107, 4.3, 2.9, SKIN);
        body += mSpot(104, 104, 5.2, 4.2);
        body += hand(108, 108, 2.8);
        body += athleteHead(112 + shift * 0.4, 66, 6.9, 101 + shift * 0.4, 73, "right");
        body += arrow(isPeak ? 90 : 112, 54, isPeak ? 120 : 88, 54);
        break;
      }

      case "wrist_stretch": {
        body += legChain(74, 70, 72, 90, 71, 108, 6.4, 4.5, 3.2, SKIN_BACK);
        body += legChain(80, 70, 82, 90, 83, 108, 6.7, 4.6, 3.2, SKIN);
        body += shoe(71, 109, 1);
        body += shoe(83, 109, 1);
        body += torsoSide(77, 42, 77, 70, 8.8, 6.8);
        body += athleteHead(78, 28, 7.0, 77, 38, "right");
        // Arm extended straight forward with palm bent gently back by other hand
        body += limb(79, 44, 118, 48, 4.2, 2.8, SKIN);
        body += mZone(98, 46, 116, 48, 3.4, 2.8);
        body += limbChain(79, 48, 100, 62, 119, isPeak ? 40 : 54, 3.8, 3.0, 2.5, SKIN_BACK);
        if (isPeak) body += arcArrow(118, 48, 12, 12, 0, -90);
        break;
      }

      case "band_pull_apart": {
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 44, 70, 15.6, 10.4, 12.2, "Shoulders");
        body += athleteHead(80, 30, 7.2, 80, 40, "front");
        const hx = isPeak ? 36 : 64;
        body += `<line x1="${hx}" y1="48" x2="${160 - hx}" y2="48" stroke="${BAND}" stroke-width="3.2" stroke-linecap="round"/>`;
        body += limb(65, 46, hx, 48, 4.2, 2.9, SKIN);
        body += limb(95, 46, 160 - hx, 48, 4.2, 2.9, SKIN);
        body += hand(hx, 48, 2.7);
        body += hand(160 - hx, 48, 2.7);
        if (isPeak) {
          body += arrow(60, 34, 36, 34);
          body += arrow(100, 34, 124, 34);
        }
        break;
      }

      case "band_ext_rotation": {
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 44, 70, 15.6, 10.4, 12.2, "Shoulders");
        body += athleteHead(80, 30, 7.2, 80, 40, "front");
        body += `<line x1="22" y1="62" x2="${isPeak ? 116 : 82}" y2="62" stroke="${BAND}" stroke-width="2.6" stroke-linecap="round"/>`;
        body += limb(65, 46, 62, 66, 4.2, 3.2, SKIN);
        body += limb(95, 46, 98, 64, 4.2, 3.2, SKIN);
        body += limb(98, 64, isPeak ? 116 : 80, 62, 3.3, 2.6, SKIN);
        if (isPeak) body += arrow(84, 76, 114, 76);
        break;
      }

      case "arm_circles": {
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 44, 70, 15.6, 10.4, 12.2, "Shoulders");
        body += athleteHead(80, 30, 7.2, 80, 40, "front");
        body += limb(65, 46, 34, isPeak ? 42 : 48, 4.1, 2.8, SKIN);
        body += limb(95, 46, 126, isPeak ? 48 : 42, 4.1, 2.8, SKIN);
        body += hand(32, isPeak ? 42 : 48, 2.6);
        body += hand(128, isPeak ? 48 : 42, 2.6);
        body += arcArrow(32, 45, 9, 9, isPeak ? 180 : 0, isPeak ? 470 : 290);
        body += arcArrow(128, 45, 9, 9, isPeak ? 0 : 180, isPeak ? 290 : 470);
        break;
      }

      case "chest_openers": {
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 44, 70, 15.6, 10.4, 12.2, "Chest");
        body += athleteHead(80, 30, 7.2, 80, 40, "front");
        if (!isPeak) {
          // Crossed in front hug
          body += limb(65, 46, 94, 52, 4.1, 2.8, SKIN);
          body += limb(95, 46, 66, 56, 4.1, 2.8, SKIN);
        } else {
          // Wide open chest sweep
          body += limb(65, 46, 32, 46, 4.1, 2.8, SKIN);
          body += limb(95, 46, 128, 46, 4.1, 2.8, SKIN);
          body += arrow(58, 34, 34, 34);
          body += arrow(102, 34, 126, 34);
        }
        break;
      }

      case "wall_slides": {
        body += propWall(60);
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 46, 72, 15.6, 10.4, 12.2, "Shoulders");
        body += athleteHead(80, 32, 7.2, 80, 42, "front");
        const hy = isPeak ? 18 : 34;
        const ey = isPeak ? 34 : 50;
        body += limbChain(65, 47, 56, ey, 56, hy, 4.1, 3.3, 2.6, SKIN);
        body += limbChain(95, 47, 104, ey, 104, hy, 4.1, 3.3, 2.6, SKIN);
        if (isPeak) body += arrow(118, 52, 118, 20);
        break;
      }

      case "torso_rotation": {
        body += legChain(74, 70, 71, 90, 70, 108, 6.5, 4.5, 3.2);
        body += legChain(86, 70, 89, 90, 90, 108, 6.5, 4.5, 3.2);
        body += shoe(70, 109, -1);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 44, 70, 15.6, 10.4, 12.2, "Core");
        body += athleteHead(80, 30, 7.2, 80, 40, isPeak ? "right" : "left");
        const dx = isPeak ? 14 : -14;
        body += limb(65, 46, 68 + dx, 54, 4.1, 2.8, SKIN);
        body += limb(95, 46, 92 + dx, 54, 4.1, 2.8, SKIN);
        body += arcArrow(80, 56, 28, 9, isPeak ? 200 : 340, isPeak ? 340 : 200);
        break;
      }

      case "scapular_pushup": {
        const drop = isPeak ? -5 : 4;
        body = propMat();
        body += shoe(26, 107, -1);
        body += limbChain(30, 104, 52, 95, 68, 86, 3.6, 5.2, 6.6, SKIN);
        body += curvedTorso(68, 86, 86, 79 + drop, 104, 74 + drop * 0.5, 6.9, 8.3, SKIN);
        body += mSpot(96, 75 + drop * 0.5, 7.5, 4.6);
        body += athleteHead(117, 68 + drop * 0.5, 6.9, 107, 73 + drop * 0.5, "right");
        body += limb(104, 76 + drop * 0.5, 106, 107, 4.2, 2.8, SKIN);
        body += arrow(128, isPeak ? 82 : 66, 128, isPeak ? 64 : 84);
        break;
      }

      case "scapular_hang": {
        body += propPullupBar(16);
        const yOff = isPeak ? -6 : 0;
        body += legChain(74, 80 + yOff, 73, 95 + yOff, 72, 109 + yOff, 6.1, 4.3, 3.1, SKIN_BACK);
        body += legChain(86, 80 + yOff, 87, 95 + yOff, 88, 109 + yOff, 6.1, 4.3, 3.1, SKIN);
        body += torsoFront(80, 50 + yOff, 78 + yOff, 15.2, 10.2, 11.8, "Back");
        body += athleteHead(80, 38 + yOff, 7.0, 80, 48 + yOff, "front");
        body += limb(66, 52 + yOff, 64, 18, 4.1, 2.7, SKIN);
        body += limb(94, 52 + yOff, 96, 18, 4.1, 2.7, SKIN);
        if (isPeak) body += arrow(118, 62, 118, 44);
        break;
      }

      // =====================================================================
      // NEW RUNNING & PLYOMETRIC POSES (Single-Leg Pogos, Skips, Strides!)
      // =====================================================================
      case "stairmaster": {
        const swap = isPeak;
        // Machine frame, angled staircase body & handrails
        body += `<polygon points="36,109 114,109 114,48 92,48 48,96" fill="#e2e8f0" stroke="${INK}" stroke-width="1.3"/>`;
        // Moving stair treads
        const stepShift = swap ? 4 : 0;
        for (let s = 0; s < 4; s++) {
          const sx = 46 + s * 13 + stepShift * 0.5;
          const sy = 100 - s * 11 - stepShift * 0.4;
          body += `<polyline points="${sx},${sy} ${sx + 16},${sy} ${sx + 16},${sy + 10}" fill="none" stroke="${EQUIP_DARK}" stroke-width="2.6" stroke-linejoin="round"/>`;
        }
        // Console tower & screen
        body += `<path d="M110,50 L118,30" stroke="${EQUIP_DARK}" stroke-width="5" stroke-linecap="round"/>`;
        body += `<polygon points="104,24 128,28 126,36 102,32" fill="#1e293b" stroke="${INK}" stroke-width="1.3"/>`;
        body += `<line x1="108" y1="28.5" x2="122" y2="31" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>`;
        // Handrail
        body += `<path d="M112,42 L84,52" stroke="${EQUIP_MID}" stroke-width="2.8" stroke-linecap="round"/>`;

        const hipX = 72, hipY = 56;
        const shX = 78, shY = 31;
        // Far leg
        body += legChain(hipX, hipY, swap ? 82 : 91, swap ? 78 : 69, swap ? 66 : 82, swap ? 94 : 83, 5.6, 4.1, 2.9, SKIN_BACK);
        body += shoe(swap ? 67 : 83, swap ? 95 : 84, 1);
        // Near leg (muscles highlighted)
        body += legChain(hipX, hipY, swap ? 91 : 82, swap ? 69 : 78, swap ? 82 : 66, swap ? 83 : 94, 5.8, 4.2, 3.0, SKIN);
        body += mZone(hipX, hipY, swap ? 91 : 82, swap ? 69 : 78, 4.8, 3.6);
        body += shoe(swap ? 83 : 67, swap ? 84 : 95, 1);
        // Torso + head + light rail grip
        body += torsoSide(shX, shY + 2, hipX, hipY, 7.9, 6.1);
        body += athleteHead(82, 19, 6.3, 79, 28, "right");
        body += limbChain(shX, shY + 4, 86, 46, 98, 47, 3.6, 2.9, 2.3, SKIN);
        body += hand(99, 47, 2.2);
        if (isPeak) body += arrow(40, 82, 48, 66);
        break;
      }

      case "cycling": {
        const swap = isPeak;
        // Stationary bike frame, flywheel, seat post, console
        body += `<rect x="38" y="106" width="84" height="4.5" rx="2" fill="#cbd5e1" stroke="${INK}" stroke-width="1.2"/>`;
        body += `<circle cx="106" cy="88" r="16" fill="#e2e8f0" stroke="${EQUIP_DARK}" stroke-width="3"/>`;
        body += `<circle cx="106" cy="88" r="4" fill="${EQUIP_DARK}"/>`;
        // Frame tubes
        body += `<line x1="56" y1="74" x2="78" y2="94" stroke="${EQUIP_DARK}" stroke-width="4" stroke-linecap="round"/>`;
        body += `<line x1="78" y1="94" x2="106" y2="88" stroke="${EQUIP_MID}" stroke-width="3.2" stroke-linecap="round"/>`;
        body += `<line x1="106" y1="88" x2="100" y2="48" stroke="${EQUIP_DARK}" stroke-width="4" stroke-linecap="round"/>`;
        // Seat & handlebars
        body += `<line x1="48" y1="68" x2="64" y2="68" stroke="${EQUIP_DARK}" stroke-width="4.5" stroke-linecap="round"/>`;
        body += `<path d="M94,48 L108,45" stroke="${EQUIP_DARK}" stroke-width="3.6" stroke-linecap="round"/>`;
        body += `<polygon points="98,37 115,40 113,46 96,43" fill="#1e293b" stroke="${INK}" stroke-width="1.2"/>`;

        const hipX = 56, hipY = 63;
        const shX = 72, shY = 39;
        // Pedal crank positions (swap 180 deg)
        const p1X = swap ? 70 : 86, p1Y = swap ? 90 : 98;
        const p2X = swap ? 86 : 70, p2Y = swap ? 98 : 90;
        body += `<line x1="${p1X}" y1="${p1Y}" x2="${p2X}" y2="${p2Y}" stroke="${INK}" stroke-width="2.2"/>`;
        body += `<circle cx="78" cy="94" r="3" fill="${EQUIP_DARK}"/>`;
        // Far leg
        body += legChain(hipX, hipY, swap ? 74 : 79, swap ? 72 : 80, p2X, p2Y, 5.5, 4.0, 2.8, SKIN_BACK);
        body += shoe(p2X + 1, p2Y + 1, 1);
        // Near leg (highlighted quads)
        body += legChain(hipX, hipY, swap ? 79 : 74, swap ? 80 : 72, p1X, p1Y, 5.8, 4.2, 3.0, SKIN);
        body += mZone(hipX, hipY, swap ? 79 : 74, swap ? 80 : 72, 4.8, 3.6);
        body += shoe(p1X + 1, p1Y + 1, 1);
        // Torso leaning gently toward handlebars
        body += torsoSide(shX, shY + 2, hipX, hipY, 7.8, 6.0);
        body += athleteHead(78, 26, 6.3, 73, 35, "right");
        body += limbChain(shX, shY + 4, 86, 46, 101, 46, 3.6, 2.9, 2.3, SKIN);
        body += hand(101, 46, 2.2);
        if (isPeak) body += arrow(118, 72, 124, 86);
        break;
      }

      case "treadmill": {
        const swap = isPeak;
        const deckX1 = 36, deckY1 = 104;
        const deckX2 = 118, deckY2 = 97;
        const beltY = (x) => deckY1 + ((deckY2 - deckY1) * (x - deckX1)) / (deckX2 - deckX1);
        const hipX = 73, hipY = 60;
        const shX = 77, shY = 34;

        // Treadmill rear/side structure (drawn behind athlete)
        body += `<rect x="34" y="106" width="88" height="4.5" rx="2" fill="#cbd5e1" stroke="#334155" stroke-width="1.3"/>`;
        body += `<polygon points="${deckX1},${deckY1} ${deckX2},${deckY2} ${deckX2},${deckY2 + 7} ${deckX1},${deckY1 + 7}" fill="#334155" stroke="#0f172a" stroke-width="1.4"/>`;
        body += `<line x1="${deckX1 + 6}" y1="${deckY1 + 2.5}" x2="${deckX2 - 6}" y2="${deckY2 + 2.5}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="6 5"/>`;
        body += `<circle cx="${deckX1 + 2}" cy="${deckY1 + 3.5}" r="3.4" fill="#94a3b8" stroke="#0f172a" stroke-width="1.2"/>`;
        body += `<circle cx="${deckX2 - 2}" cy="${deckY2 + 3.5}" r="3.4" fill="#94a3b8" stroke="#0f172a" stroke-width="1.2"/>`;
        // Front upright column & console
        body += `<path d="M114,98 L122,42" stroke="#334155" stroke-width="5.5" stroke-linecap="round"/>`;
        body += `<path d="M114,98 L122,42" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>`;
        // Console screen housing
        body += `<polygon points="108,34 133,40 131,49 106,43" fill="#1e293b" stroke="#0f172a" stroke-width="1.4"/>`;
        body += `<line x1="112" y1="39" x2="126" y2="42.5" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>`;
        // Back handrail (behind athlete)
        body += `<path d="M118,52 L96,54" stroke="#64748b" stroke-width="3.2" stroke-linecap="round"/>`;

        // 1. Far arm BEHIND torso
        const faEX = swap ? 82 : 66, faEY = swap ? 49 : 48;
        const faHX = swap ? 94 : 74, faHY = swap ? 43 : 56;
        body += limbChain(shX, shY + 3, faEX, faEY, faHX, faHY, 3.6, 2.9, 2.3, SKIN_BACK);
        body += hand(faHX, faHY, 2.2, SKIN_BACK);

        // 2. Far leg (alternating stride)
        const bFX = swap ? 88 : 54;
        const bKX = swap ? 86 : 66;
        const bKY = swap ? 79 : 81;
        const bFY = beltY(bFX) - 2;
        body += legChain(hipX, hipY, bKX, bKY, bFX, bFY, 5.6, 4.1, 2.9, SKIN_BACK);
        body += shoe(bFX + 1, bFY + 1, 1, swap ? -6 : 18);

        // 3. Near leg (alternating stride with muscle highlight)
        const fFX = swap ? 54 : 88;
        const fKX = swap ? 66 : 86;
        const fKY = swap ? 81 : 79;
        const fFY = beltY(fFX) - 2;
        body += legChain(hipX, hipY, fKX, fKY, fFX, fFY, 5.8, 4.2, 3.0, SKIN);
        body += mZone(hipX, hipY, fKX, fKY, 4.8, 3.6);
        body += mZone(fKX, fKY, fFX, fFY, 3.6, 2.6);
        body += shoe(fFX + 1, fFY + 1, 1, swap ? 18 : -6);

        // 4. Torso + shorts over hip + head (facing console on right)
        body += torsoSide(shX, shY + 2, hipX, hipY, 7.9, 6.1);
        body += athleteHead(80, 21, 6.4, 77, 31, "right");

        // 5. Near arm swinging naturally IN FRONT
        const naEX = swap ? 66 : 82, naEY = swap ? 48 : 49;
        const naHX = swap ? 76 : 94, naHY = swap ? 56 : 43;
        body += limbChain(shX, shY + 3, naEX, naEY, naHX, naHY, 3.7, 3.0, 2.4, SKIN);
        body += hand(naHX, naHY, 2.2);

        // Subtle forward motion & belt direction indicator
        body += arrow(58, 92, 42, 93.5);
        if (isPeak) body += arrow(102, 27, 114, 27);
        break;
      }

      case "pogo_hop": {
        // Anatomically accurate human running elbow & shorts layering!
        const lift = isPeak ? -12 : 0;
        let fig = "";
        // Ground shadow to emphasize vertical jump height
        fig += `<ellipse cx="80" cy="111" rx="${isPeak ? 13 : 18}" ry="2.6" fill="rgba(15,23,42,0.16)"/>`;
        // 1. Far arm BEHIND torso swinging down-back (natural elbow angle)
        fig += limbChain(79, 46 + lift, 69, 58 + lift, 64, 67 + lift, 3.7, 2.9, 2.4, SKIN_BACK);
        fig += hand(63, 68 + lift, 2.2, SKIN_BACK);
        // 2. Far off-leg bent forward up
        fig += legChain(79, 71 + lift, 99, 71 + lift, 95, 90 + lift, 5.7, 4.1, 2.9, SKIN_BACK);
        fig += shoe(96, 91 + lift, 1, 22);
        // 3. Springing near stance leg (straight elastic ankle)
        fig += limbChain(78, 72 + lift, 79, 89 + lift, 79, (isPeak ? 105 : 107) + lift, 5.9, 4.3, 3.1, SKIN);
        fig += mZone(79, 89 + lift, 79, (isPeak ? 104 : 106) + lift, 3.8, 2.9);
        fig += shoe(80, (isPeak ? 106 : 108) + lift, 1, isPeak ? -26 : -6);
        // 4. Torso + fitted athletic shorts (drawn OVER hip joint so shorts read properly, not briefs!)
        fig += torsoSide(79, 44 + lift, 78, 70 + lift, 8.0, 6.2);
        // 5. Head
        fig += athleteHead(80, 31 + lift, 6.5, 79, 41 + lift, "right");
        // 6. Near arm bent 90° clearly IN FRONT (elbow by ribs, forearm forward-up)
        fig += limbChain(79, 46 + lift, 79, 59 + lift, 95, 53 + lift, 3.8, 3.0, 2.4, SKIN);
        fig += hand(96, 52 + lift, 2.3);
        body += `<g transform="translate(80 110) scale(0.84) translate(-80 -110)">${fig}</g>`;
        if (isPeak) {
          body += arrow(120, 100, 120, 68);
          body += arrow(52, 96, 52, 70);
        }
        break;
      }

      case "high_knees": {
        const swap = isPeak;
        // 1. Far arm BEHIND torso swinging down-back (natural elbow angle)
        body += limbChain(80, 42, 68, 54, 62, 64, 3.8, 3.0, 2.4, SKIN_BACK);
        body += hand(61, 65, 2.3, SKIN_BACK);
        // 2. Grounded leg
        body += legChain(78, 69, 76, 89, 74, 107, 6.0, 4.3, 3.1, swap ? SKIN_BACK : SKIN);
        body += shoe(75, 108, 1, -8);
        // 3. Driven high knee (90° hip & knee flexion!)
        body += legChain(80, 69, 104, 65, 103, 91, 6.4, 4.5, 3.2, swap ? SKIN : SKIN_BACK);
        body += mZone(80, 69, 103, 65, 5.7, 4.1);
        body += shoe(104, 92, 1, -24);
        // 4. Torso + shorts over hip + head
        body += torsoSide(80, 39, 78, 68, 8.3, 6.4);
        body += athleteHead(82, 25, 6.8, 80, 36, "right");
        // 5. Near arm bent 90° clearly IN FRONT
        body += limbChain(80, 42, 81, 56, 98, 49, 4.0, 3.1, 2.5, SKIN);
        body += hand(99, 48, 2.4);
        if (isPeak) body += arrow(122, 86, 122, 56);
        break;
      }

      case "butt_kicks": {
        // 1. Far arm behind torso swinging down-back
        body += limbChain(81, 42, 69, 54, 63, 64, 3.8, 3.0, 2.4, SKIN_BACK);
        body += legChain(78, 69, 84, 88, 88, 107, 6.1, 4.3, 3.1, SKIN_BACK);
        body += shoe(89, 108, 1);
        // Rear leg kicks heel sharply toward glute
        const kY = isPeak ? 74 : 92;
        const kX = isPeak ? 54 : 60;
        body += legChain(78, 69, 74, 92, kX, kY, 6.4, 4.5, 3.1, SKIN);
        body += mZone(75, 90, kX, kY, 4.2, 3.2);
        body += shoe(kX - 2, kY, -1, 32);
        body += torsoSide(81, 39, 78, 68, 8.3, 6.4);
        body += athleteHead(84, 25, 6.8, 82, 36, "right");
        // Near arm bent 90° in front
        body += limbChain(81, 42, 82, 56, 99, 49, 4.0, 3.1, 2.5, SKIN);
        if (isPeak) body += arcArrow(74, 92, 24, 22, 110, 195);
        break;
      }

      case "ankling": {
        const up = isPeak ? -6 : 0;
        // 1. Far arm behind torso swinging down-back
        body += limbChain(81, 42 + up, 70, 54 + up, 65, 63 + up, 3.8, 2.9, 2.4, SKIN_BACK);
        body += legChain(76, 69 + up, 70, 88 + up, 62, 108, 6.0, 4.3, 3.1, SKIN_BACK);
        body += shoe(63, 109, 1, -18);
        body += legChain(80, 69 + up, 94, 84 + up, 96, 104 + up, 6.4, 4.5, 3.2, SKIN);
        body += mZone(94, 84 + up, 96, 103 + up, 3.9, 2.9);
        body += shoe(97, 105 + up, 1, 22);
        body += torsoSide(82, 39 + up, 78, 68 + up, 8.3, 6.4);
        body += athleteHead(84, 25 + up, 6.8, 82, 36 + up, "right");
        body += limbChain(82, 42 + up, 84, 56 + up, 100, 49 + up, 4.0, 3.1, 2.5, SKIN);
        if (isPeak) body += arrow(118, 96, 118, 74);
        break;
      }

      case "running_stride": {
        // Dynamic athletic running stride with natural elbow angles & shorts layering
        const air = isPeak;
        if (air) body += `<ellipse cx="80" cy="111" rx="22" ry="2.6" fill="rgba(15,23,42,0.12)"/>`;
        const lift = air ? -7 : 0;
        // 1. Far arm BEHIND torso swinging down-back
        body += limbChain(86, 42 + lift, 71, 53 + lift, 63, 62 + lift, 3.9, 3.0, 2.4, SKIN_BACK);
        body += hand(62, 63 + lift, 2.3, SKIN_BACK);
        // 2. Trailing drive leg
        body += legChain(76, 68 + lift, 54, 82 + lift, 32, 92 + lift, 6.1, 4.3, 3.1, SKIN_BACK);
        body += shoe(30, 93 + lift, 1, 58);
        // 3. Lead stride leg
        body += legChain(78, 68 + lift, 106, 69 + lift, air ? 120 : 108, air ? 92 + lift : 106, 6.5, 4.5, 3.2, SKIN);
        body += mZone(78, 68 + lift, 105, 69 + lift, 5.8, 4.2);
        body += shoe(air ? 121 : 109, air ? 93 + lift : 107, 1, air ? -20 : 0);
        // 4. Torso + shorts + head
        body += torsoSide(88, 39 + lift, 77, 67 + lift, 8.3, 6.4);
        body += athleteHead(93, 25 + lift, 6.8, 89, 36 + lift, "right");
        // 5. Near arm bent 90° clearly IN FRONT
        body += limbChain(89, 42 + lift, 92, 56 + lift, 110, 48 + lift, 4.0, 3.1, 2.5, SKIN);
        body += hand(111, 47 + lift, 2.4);
        if (isPeak) body += arrow(48, 32, 76, 32);
        break;
      }

      case "bounding": {
        const lift = isPeak ? -9 : 0;
        let fig = "";
        fig += `<ellipse cx="80" cy="111" rx="${isPeak ? 24 : 18}" ry="2.5" fill="rgba(15,23,42,0.12)"/>`;
        // Far arm swinging down-back
        fig += limbChain(86, 46 + lift, 69, 56 + lift, 62, 65 + lift, 3.8, 2.9, 2.3, SKIN_BACK);
        fig += legChain(72, 71 + lift, 44, 86 + lift, 20, 102 + lift, 6.0, 4.3, 3.1, SKIN_BACK);
        fig += mSpot(69, 71 + lift, 7.0, 5.0);
        fig += shoe(19, 103 + lift, 1, 56);
        fig += legChain(74, 71 + lift, 106, 64 + lift, 112, 92 + lift, 6.4, 4.5, 3.2, SKIN);
        fig += shoe(113, 93 + lift, 1, -22);
        fig += torsoSide(88, 44 + lift, 73, 70 + lift, 8.2, 6.3);
        fig += athleteHead(94, 31 + lift, 6.5, 89, 41 + lift, "right");
        fig += limbChain(89, 47 + lift, 102, 55 + lift, 118, 43 + lift, 3.9, 3.0, 2.4, SKIN);
        body += `<g transform="translate(80 110) scale(0.86) translate(-80 -110)">${fig}</g>`;
        if (isPeak) body += arrow(46, 30, 84, 22);
        break;
      }

      case "lateral_bound": {
        const shift = isPeak ? 16 : -14;
        body += `<ellipse cx="${80 + shift}" cy="111" rx="16" ry="2.5" fill="rgba(15,23,42,0.12)"/>`;
        body += legChain(80 + shift, 70, 74 + shift, 88, 72 + shift, 106, 6.6, 4.6, 3.2, SKIN);
        body += mSpot(82 + shift, 70, 7.0, 5.6);
        body += shoe(72 + shift, 107, isPeak ? 1 : -1);
        // Trailing off-leg lifted out to side
        body += legChain(78 + shift, 70, 52 + shift * 0.6, 80, 42 + shift * 0.5, 96, 6.0, 4.2, 3.0, SKIN_BACK);
        body += torsoFront(80 + shift, 44, 70, 15.0, 10.2, 12.0, "Glutes");
        body += athleteHead(80 + shift, 30, 7.0, 80 + shift, 40, "front");
        body += limb(66 + shift, 46, 52 + shift, 54, 4.0, 2.8, SKIN);
        body += limb(94 + shift, 46, 108 + shift, 42, 4.0, 2.8, SKIN);
        if (isPeak) body += arrow(50, 32, 92, 32);
        break;
      }

      case "cossack_squat": {
        const shift = isPeak ? 22 : 0;
        const hipY = isPeak ? 82 : 68;
        // Extended straight leg opposite side
        body += legChain(80 + shift, hipY, 60, isPeak ? 94 : 88, 38, 107, 6.4, 4.6, 3.2, SKIN_BACK);
        body += shoe(38, 107, -1, isPeak ? -24 : 0);
        // Deep bent working leg
        body += legChain(80 + shift, hipY, 114, isPeak ? 82 : 88, 112, 108, 6.9, 4.8, 3.3, SKIN);
        body += mZone(80 + shift, hipY + 1, 112, isPeak ? 82 : 88, 6.0, 4.4);
        body += shoe(112, 109, 1);
        body += torsoFront(80 + shift * 0.85, hipY - 29, hipY, 15.0, 10.2, 12.0, "Quads");
        body += athleteHead(80 + shift * 0.85, hipY - 43, 7.0, 80 + shift * 0.85, hipY - 33, "front");
        body += limb(66 + shift * 0.85, hipY - 26, 80 + shift * 0.85, hipY - 12, 4.0, 2.7, SKIN);
        if (isPeak) body += arrow(66, 56, 102, 56);
        break;
      }

      // =====================================================================
      // STRENGTH & CALISTHENICS POSES (Human-Like Upgraded Renderings)
      // =====================================================================
      case "pullover": {
        const shX = 50, shY = 78, hipX = 90, hipY = 78;
        body += propBench(34, 87, 106, 87);
        body += legChain(hipX, hipY, 114, 84, 120, 108, 6.4, 4.6, 3.2, SKIN_BACK);
        body += shoe(120, 109, 1);
        body += torsoSide(shX, shY, hipX, hipY, 8.9, 6.9);
        body += shortsThigh(hipX, hipY, 114, 84, 7.4, 6.1, 0.56, SHORTS);
        body += mSpot(60, 72, 10.0, 5.2, -16);
        body += athleteHead(shX - 12, shY - 2, 6.9, shX - 4, shY, "right", -90);
        const hx = isPeak ? shX + 12 : shX - 28;
        const hy = isPeak ? shY - 34 : shY - 12;
        body += limb(shX + 2, shY - 2, hx, hy, 4.5, 3.0, SKIN);
        body += propDumbbell(hx, hy);
        if (isPeak) body += arcArrow(shX + 2, shY - 2, 34, 34, -155, -75);
        break;
      }

      case "bench_press":
      case "incline_press":
      case "decline_press":
      case "floor_press": {
        const isFloor = pattern === "floor_press";
        const tilt = pattern === "incline_press" ? -16 : pattern === "decline_press" ? 12 : 0;
        const shX = 48, shY = isFloor ? 100 : 78 + tilt / 2;
        const hipX = 88, hipY = isFloor ? 101 : 78 - tilt / 2;
        const kneeY = isFloor ? 82 : 85;
        if (!isFloor) body += propBench(34, 88 + tilt / 2, 106, 88 - tilt / 2);

        body += legChain(hipX, hipY, 114, kneeY, isFloor ? 126 : 120, 108, 6.6, 4.6, 3.2, SKIN_BACK);
        body += shoe(isFloor ? 126 : 120, 109, 1);
        body += torsoSide(shX, shY, hipX, hipY, 9.0, 7.0);
        // Shorts sleeve drawn ALONG the bent thigh so shorts hug the upper leg seamlessly!
        body += shortsThigh(hipX, hipY, 114, kneeY, 7.6, 6.2, 0.56, SHORTS);
        if (focusArea === "Triceps") body += mSpot(shX + 9, shY - 12, 5.5, 4.2, -35);
        else body += mSpot(shX + 7, shY - 4.5, 10.5, 5.2, -tilt / 2);
        // Head rotated -90° so nose & eyes look straight UP toward the barbell/ceiling!
        const headRot = pattern === "incline_press" ? -68 : pattern === "decline_press" ? -102 : -90;
        body += athleteHead(shX - 13, shY - 2, 7.0, shX - 4, shY, "right", headRot);

        const handY = isPeak ? shY - 40 : shY - 14;
        const elbX = isPeak ? shX + 9 : shX + 16;
        const elbY = isPeak ? shY - 20 : shY + (isFloor ? 3 : 7);
        body += limbChain(shX + 3, shY - 2, elbX, elbY, shX + 6, handY, 4.9, 3.8, 2.9, SKIN);
        if (focusArea === "Triceps") body += mZone(shX + 3, shY - 2, elbX, elbY, 4.4, 3.5);
        body += equipment === "Dumbbell" ? propDumbbell(shX + 6, handY - 2) : propBarbellSide(shX + 6, handY - 2, 10.2);
        if (isPeak) body += arrow(shX + 26, shY - 12, shX + 26, shY - 42);
        break;
      }

      case "chest_press_seated":
      case "pec_deck": {
        body += `<rect x="44" y="46" width="8" height="46" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += `<rect x="44" y="84" width="34" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += legChain(62, 82, 88, 86, 92, 108, 6.8, 4.8, 3.3, SKIN);
        body += shoe(92, 109, 1);
        body += torsoSide(61, 56, 62, 82, 9.2, 7.2);
        body += mSpot(67, 61, 7.5, 5.8);
        body += athleteHead(60, 42, 7.2, 60, 52, "right");
        const reach = isPeak ? 108 : 78;
        const elbX = isPeak ? 86 : 68;
        const elbY = isPeak ? 59 : 68;
        body += limbChain(62, 57, elbX, elbY, reach, 58, 4.8, 3.7, 2.8, SKIN);
        body += hand(reach, 58, 3.2);
        if (isPeak) body += arrow(78, 46, 108, 46);
        break;
      }

      case "chest_press_standing":
      case "cable_fly":
      case "chest_fly": {
        const lowName = String(exName || "").toLowerCase();
        const isBenchDbFly = pattern === "chest_fly" && (equipment === "Dumbbell" || lowName.includes("dumbbell") || lowName.includes("incline") || lowName.includes("decline"));
        if (isBenchDbFly) {
          const tilt = lowName.includes("incline") ? -16 : lowName.includes("decline") ? 12 : 0;
          const shX = 48, shY = 78 + tilt / 2;
          const hipX = 88, hipY = 78 - tilt / 2;
          const kneeY = 85;
          body += propBench(34, 88 + tilt / 2, 106, 88 - tilt / 2);
          body += legChain(hipX, hipY, 114, kneeY, 120, 108, 6.6, 4.6, 3.2, SKIN, SHORTS);
          body += shoe(120, 109, 1);
          body += torsoSide(shX, shY, hipX, hipY, 8.8, 6.8);
          body += shortsThigh(hipX, hipY, 114, kneeY, 7.5, 6.2, 0.56, SHORTS);
          body += mSpot(shX + 7, shY - 4.5, 10.2, 5.0, -tilt / 2);
          const headRot = lowName.includes("incline") ? -68 : lowName.includes("decline") ? -102 : -90;
          body += athleteHead(shX - 13, shY - 2, 6.9, shX - 4, shY, "right", headRot);
          // Fly arc: START = dumbbells opened wide low beside chest, PEAK = swept together high overhead
          if (!isPeak) {
            body += limbChain(shX + 2, shY - 2, shX - 2, shY - 12, shX + 12, shY - 16, 4.5, 3.5, 2.7, SKIN_BACK);
            body += propDumbbell(shX + 12, shY - 17, 15);
            body += limbChain(shX + 4, shY + 1, shX + 18, shY + 9, shX + 26, shY - 4, 4.7, 3.6, 2.8, SKIN);
            body += propDumbbell(shX + 26, shY - 5, -15);
          } else {
            body += limbChain(shX + 3, shY - 2, shX + 5, shY - 22, shX + 7, shY - 40, 4.6, 3.5, 2.8, SKIN);
            body += propDumbbell(shX + 7, shY - 42, 0);
            body += arcArrow(shX + 5, shY - 4, 30, 32, -10, -78);
          }
        } else {
          // Standing Cable / Band / Bodyweight Chest Fly — BOTH feet facing RIGHT, arrow below chin!
          if (equipment === "Cable" || equipment === "Resistance Band") body += propCable(24, 52, isPeak ? 104 : 68, 50);
          body += legChain(74, 68, 70, 88, 66, 108, 6.1, 4.2, 3.0, SKIN_BACK, SHORTS_BACK);
          body += shoe(66, 109, 1);
          body += legChain(76, 68, 84, 88, 90, 108, 6.5, 4.4, 3.1, SKIN, SHORTS);
          body += shoe(90, 109, 1);
          body += torsoSide(76, 43, 75, 68, 8.6, 6.5);
          body += mSpot(81, 49, 7.0, 5.2);
          body += athleteHead(76, 29, 6.8, 76, 39, "right");
          const hx = isPeak ? 108 : 62;
          body += limbChain(76, 46, (76 + hx) / 2, isPeak ? 49 : 55, hx, 49, 4.3, 3.3, 2.6, SKIN);
          if (equipment === "Dumbbell") body += propDumbbell(hx, 49);
          else body += hand(hx, 49, 2.7);
          if (isPeak) body += arrow(72, 62, 108, 62);
        }
        break;
      }

      case "pushup":
      case "ab_wheel": {
        if (pattern === "ab_wheel") {
          body = propMat();
          const hx = isPeak ? 124 : 84;
          const hipX = isPeak ? 74 : 54;
          const shY = isPeak ? 89 : 60;
          body += limbChain(32, 106, 52, 106, hipX, isPeak ? 95 : 80, 3.5, 4.8, 6.5, SKIN);
          body += torsoSide(hx - 20, shY, hipX, isPeak ? 95 : 80, 8.6, 6.9);
          body += mZone(hx - 22, shY + 5, hipX + 4, (isPeak ? 95 : 80) + 3, 4.4, 3.9);
          body += athleteHead(hx - 28, shY - 8, 6.9, hx - 20, shY - 1, "right");
          body += limb(hx - 18, shY + 2, hx, 102, 4.2, 2.9, SKIN);
          body += `<circle cx="${hx}" cy="105" r="5.6" fill="none" stroke="${INK}" stroke-width="3"/>`;
          if (isPeak) body += arrow(88, 72, 122, 86);
        } else {
          body = propMat();
          const drop = isPeak ? 15 : 0;
          const shY = 74 + drop;
          body += shoe(26, 107, -1);
          body += limbChain(30, 104, 49, 97 + drop * 0.15, 68, 90 + drop * 0.35, 3.6, 5.2, 6.6, SKIN);
          body += torsoSide(106, shY, 68, 90 + drop * 0.35, 8.8, 6.8);
          if (focusArea === "Core") body += mZone(102, shY + 5, 72, 92 + drop * 0.35, 4.4, 3.9);
          else if (focusArea === "Triceps") body += mSpot(101, shY + 12, 5.6, 3.8, -40);
          else body += mSpot(101, shY + 5, 8.4, 4.8, -20);
          body += athleteHead(118, shY - 5, 6.9, 108, shY - 1, "right");
          body += limbChain(104, shY + 2, isPeak ? 95 : 107, isPeak ? 92 : 91, 108, 107, 4.6, 3.6, 2.8, SKIN);
          if (isPeak) body += arrow(132, 68, 132, 95);
        }
        break;
      }

      case "dip": {
        body += `<rect x="56" y="60" width="48" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>`;
        body += `<rect x="58" y="64" width="3.5" height="48" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        body += `<rect x="98.5" y="64" width="3.5" height="48" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        const yOff = isPeak ? 18 : 0;
        body += legChain(76, 70 + yOff, 74, 84 + yOff * 0.7, 72, 96 + yOff * 0.4, 6.2, 4.4, 3.2, SKIN_BACK);
        body += shoe(72, 97 + yOff * 0.4, 1, 20);
        body += torsoSide(80, 44 + yOff, 76, 70 + yOff, 8.9, 6.9);
        body += mSpot(81, 49 + yOff, 7.2, 5.2);
        body += athleteHead(83, 31 + yOff, 7.0, 81, 41 + yOff, "right");
        body += limbChain(78, 46 + yOff, 63, 52 + yOff * 0.4, 72, 62, 4.4, 3.4, 2.7, SKIN);
        if (isPeak) body += arrow(120, 42, 120, 68);
        break;
      }

      case "pullup":
      case "front_lever": {
        body += propPullupBar(18);
        if (pattern === "front_lever") {
          body += limb(62, 20, 68, 54, 4.0, 3.0, SKIN_BACK);
          body += limb(94, 20, 72, 54, 4.0, 3.0, SKIN);
          body += torsoSide(68, 56, 108, isPeak ? 56 : 74, 8.6, 6.7);
          body += mZone(72, 57, 102, isPeak ? 57 : 72, 5.6, 4.6);
          body += limb(108, isPeak ? 56 : 74, isPeak ? 136 : 122, isPeak ? 56 : 90, 5.9, 3.2, SKIN);
          body += athleteHead(55, 55, 6.9, 65, 56, "left");
          if (isPeak) body += arrow(120, 78, 120, 50);
        } else {
          const yOff = isPeak ? -24 : 0;
          body += legChain(74, 82 + yOff, 73, 94 + yOff, 72, 106 + yOff, 6.0, 4.2, 3.1, SKIN_BACK);
          body += legChain(86, 82 + yOff, 87, 94 + yOff, 88, 106 + yOff, 6.0, 4.2, 3.1, SKIN);
          body += torsoFront(80, 52 + yOff, 80 + yOff, 15.2, 10.2, 11.6, focusArea === "Biceps" ? "" : "Back");
          body += athleteHead(80, 39 + yOff, 7.1, 80, 49 + yOff, "front");
          body += limbChain(65, 53 + yOff, 60, 38 + yOff * 0.4, 65, 20, 4.2, 3.3, 2.6, SKIN);
          body += limbChain(95, 53 + yOff, 100, 38 + yOff * 0.4, 95, 20, 4.2, 3.3, 2.6, SKIN);
          if (focusArea === "Biceps") {
            body += mZone(65, 53 + yOff, 60, 38 + yOff * 0.4, 3.9, 3.0);
            body += mZone(95, 53 + yOff, 100, 38 + yOff * 0.4, 3.9, 3.0);
          }
          if (isPeak) body += arrow(120, 74, 120, 42);
        }
        break;
      }

      case "inverted_row": {
        body += `<rect x="48" y="58" width="60" height="4.2" rx="2.1" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.8"/>`;
        body += `<rect x="50" y="62" width="3.5" height="50" fill="${EQUIP_LIGHT}" stroke="${INK}" stroke-width="0.7"/>`;
        const up = isPeak ? -18 : 0;
        body += limbChain(124, 108, 105, 101 + up * 0.2, 86, 94 + up * 0.4, 3.6, 5.2, 6.6, SKIN);
        body += shoe(126, 109, 1);
        body += torsoSide(58, 84 + up, 86, 94 + up * 0.4, 8.6, 6.7);
        body += mSpot(67, 84 + up, 9.6, 5.0, 18);
        body += athleteHead(46, 79 + up, 6.9, 56, 83 + up, "left");
        body += limbChain(60, 82 + up, 68, 72 + up * 0.4, 76, 60, 4.3, 3.3, 2.6, SKIN);
        if (isPeak) body += arrow(112, 86, 112, 62);
        break;
      }

      case "pulldown": {
        body += `<rect x="56" y="12" width="48" height="4" rx="2" fill="${EQUIP_DARK}"/>`;
        const barY = isPeak ? 45 : 27;
        body += `<line x1="80" y1="16" x2="80" y2="${barY}" stroke="${INK}" stroke-width="1.5"/>`;
        body += `<rect x="64" y="76" width="32" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += legChain(74, 75, 72, 91, 70, 108, 6.0, 4.2, 3.0, SKIN_BACK);
        body += shoe(70, 109, -1);
        body += legChain(86, 75, 88, 91, 90, 108, 6.0, 4.2, 3.0, SKIN);
        body += shoe(90, 109, 1);
        body += torsoFront(80, 49, 73, 14.8, 9.8, 11.4, "Back");
        body += athleteHead(80, 36, 6.8, 80, 45, "front");
        body += propBarbellFront(80, barY, 38);
        body += limbChain(65, 50, 58, isPeak ? 58 : 38, 62, barY, 4.1, 3.1, 2.5, SKIN);
        body += limbChain(95, 50, 102, isPeak ? 58 : 38, 98, barY, 4.1, 3.1, 2.5, SKIN);
        if (isPeak) body += arrow(124, 28, 124, 56);
        break;
      }

      case "seated_row":
      case "face_pull": {
        const isFP = pattern === "face_pull";
        body += propCable(24, isFP ? 44 : 62, isPeak ? 78 : 52, isFP ? 44 : 64);
        if (isFP) {
          // Standing face pull (was wrongly seated!)
          body += legChain(76, 70, 74, 89, 70, 108, 6.1, 4.2, 3.0, SKIN_BACK, SHORTS_BACK);
          body += shoe(70, 109, -1);
          body += legChain(80, 70, 86, 89, 90, 108, 6.5, 4.4, 3.1, SKIN, SHORTS);
          body += shoe(90, 109, -1);
          body += torsoSide(80, 44, 78, 74, 8.8, 6.8);
          body += mSpot(82, 47, 7.4, 5.2);
          body += athleteHead(80, 30, 7.0, 80, 40, "left");
          const hx = isPeak ? 74 : 46;
          body += limbChain(80, 46, isPeak ? 95 : 64, 44, hx, 44, 4.3, 3.3, 2.6, SKIN);
          if (isPeak) body += arrow(48, 34, 74, 34);
        } else {
          // Seated cable row WITH visible bench & footrest!
          body += `<rect x="68" y="88" width="32" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
          body += `<line x1="84" y1="95" x2="84" y2="111" stroke="${EQUIP_MID}" stroke-width="4" stroke-linecap="round"/>`;
          body += `<line x1="42" y1="94" x2="48" y2="111" stroke="${EQUIP_DARK}" stroke-width="4" stroke-linecap="round"/>`;
          body += legChain(86, 86, 62, 89, 46, 104, 6.4, 4.5, 3.2, SKIN_BACK);
          body += shoe(45, 104, -1, 30);
          body += legChain(86, 86, 60, 91, 47, 106, 6.6, 4.6, 3.2, SKIN);
          body += shoe(46, 106, -1, 30);
          body += torsoSide(86, 56, 86, 86, 8.8, 6.8);
          body += mSpot(88, 64, 8.0, 5.6);
          body += athleteHead(86, 41, 7.0, 86, 52, "left");
          const hx = isPeak ? 82 : 52;
          body += limbChain(86, 56, isPeak ? 99 : 68, 70, hx, 66, 4.4, 3.4, 2.6, SKIN);
          if (isPeak) body += arrow(52, 54, 79, 54);
        }
        break;
      }

      case "row": {
        // Athletic human ratio: legs ~41px (hip y=69 -> ankle y=108), torso ~29px (hip (82,69) -> shoulder (58,52)) => 1.41x!
        body += legChain(80, 69, 78, 88, 76, 108, 6.0, 4.2, 3.0, SKIN_BACK);
        body += shoe(76, 109, -1);
        body += legChain(83, 69, 88, 88, 93, 108, 6.4, 4.4, 3.1, SKIN);
        body += shoe(93, 109, -1);
        body += torsoSide(58, 52, 82, 69, 8.2, 6.3, SKIN, -14);
        body += shortsThigh(80, 69, 78, 88, 6.7, 5.6, 0.56, SHORTS_BACK);
        body += shortsThigh(83, 69, 88, 88, 7.1, 6.0, 0.56, SHORTS);
        body += mSpot(69, 57, 8.8, 4.6, 34);
        body += athleteHead(47, 43, 6.5, 56, 50, "left", -22);
        const handY = isPeak ? 64 : 88;
        const elbX = isPeak ? 77 : 59;
        const elbY = isPeak ? 45 : 70;
        body += limbChain(60, 54, elbX, elbY, 61, handY, 4.2, 3.3, 2.6, SKIN);
        body += equipment === "Dumbbell" ? propDumbbell(61, handY + 2) : equipment === "Kettlebell" ? propKettlebell(61, handY + 2) : propBarbellSide(61, handY + 2, 10.0);
        if (isPeak) body += arrow(36, 86, 36, 56);
        break;
      }

      case "deadlift":
      case "kettlebell_swing": {
        // Proper FORWARD hip-hinge (facing RIGHT: hips push BACK left, chest/shoulders lean FORWARD right over the weight!)
        const isSwing = pattern === "kettlebell_swing";
        const hipX = isPeak ? 74 : 62;
        const hipY = isPeak ? 69 : 73;
        const shX = isPeak ? 76 : 96;
        const shY = isPeak ? 41 : 57;
        const kneeX = isPeak ? 76 : 75;
        const kneeY = isPeak ? 89 : 90;
        const footX = 76;
        // Legs + shoes
        body += legChain(hipX, hipY, kneeX, kneeY, footX, 108, 6.9, 4.8, 3.3, SKIN);
        body += shoe(footX + 1, 109, 1);
        // Torso hinging FORWARD toward right
        body += torsoSide(shX, shY, hipX, hipY, 8.9, 7.0, SKIN);
        body += shortsThigh(hipX, hipY, kneeX, kneeY, 7.6, 6.4, 0.58, SHORTS);
        if (focusArea === "Hamstrings") body += mZone(hipX - 1, hipY + 3, kneeX - 1, kneeY, 5.6, 4.3);
        else if (focusArea === "Glutes") body += mSpot(hipX - 3, hipY, 7.2, 6.0);
        else body += mZone(shX - 2, shY + 5, hipX + 2, hipY - 2, 5.4, 5.0);
        // Head aligned naturally with neutral spine facing right-forward
        body += athleteHead(isPeak ? 78 : 104, isPeak ? 28 : 49, 6.9, isPeak ? 76 : 98, isPeak ? 38 : 55, "right");
        // Arms hanging straight down over the bar/bell at START, swinging up/forward on PEAK for KB swing
        const hx = isSwing && isPeak ? 116 : isPeak ? 80 : 94;
        const hy = isSwing && isPeak ? 48 : isPeak ? 75 : 98;
        body += limb(shX, shY + 4, hx, hy, 4.3, 2.9, SKIN);
        body += isSwing || equipment === "Kettlebell"
          ? propKettlebell(hx, hy)
          : equipment === "Dumbbell"
            ? propDumbbell(hx, hy)
            : propBarbellSide(hx, hy, 10.5);
        if (isPeak) body += arrow(120, 88, 120, 50);
        break;
      }

      case "shrug": {
        const lift = isPeak ? -4.5 : 0;
        body += legChain(74, 68, 72, 88, 71, 108, 6.1, 4.3, 3.0);
        body += legChain(86, 68, 88, 88, 89, 108, 6.1, 4.3, 3.0);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 42 + lift, 68, 14.8, 9.8, 11.4);
        body += mSpot(80, 39 + lift, 11.0, 4.2);
        body += athleteHead(80, 27, 6.8, 80, 38, "front");
        body += limb(66, 44 + lift, 63, 74 + lift, 4.0, 2.7, SKIN);
        body += limb(94, 44 + lift, 97, 74 + lift, 4.0, 2.7, SKIN);
        if (equipment !== "Bodyweight") {
          body += propHandEquip(equipment, 63, 76 + lift, 0, 63, 106);
          body += propHandEquip(equipment, 97, 76 + lift, 0, 97, 106);
        }
        if (isPeak) body += arrow(118, 56, 118, 34);
        break;
      }

      case "hyperextension": {
        body = propMat();
        const lift = isPeak ? -16 : 4;
        body += shoe(28, 105, -1);
        body += limbChain(32, 104, 54, 103, 76, 101, 3.6, 5.2, 6.6, SKIN);
        body += torsoSide(118, 95 + lift, 76, 101, 8.3, 6.7);
        body += mSpot(94, 99 + lift * 0.4, 11.0, 4.4, lift * 0.5);
        body += athleteHead(128, 90 + lift, 6.8, 119, 95 + lift, "right");
        if (isPeak) body += arrow(132, 100, 132, 72);
        break;
      }

      case "overhead_press": {
        body += legChain(74, 68, 72, 88, 71, 108, 6.2, 4.3, 3.0);
        body += legChain(86, 68, 88, 88, 89, 108, 6.2, 4.3, 3.0);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 43, 68, 14.8, 9.8, 11.4, "Shoulders");
        body += athleteHead(80, 29, 6.8, 80, 39, "front");
        const handY = isPeak ? 15 : 39;
        const elbY = isPeak ? 27 : 52;
        body += limbChain(66, 45, 58, elbY, 64, handY, 4.1, 3.2, 2.5, SKIN);
        body += limbChain(94, 45, 102, elbY, 96, handY, 4.1, 3.2, 2.5, SKIN);
        if (equipment === "Kettlebell") {
          body += propKettlebell(64, handY - 2) + propKettlebell(96, handY - 2);
        } else if (equipment === "Cable") {
          body += `<circle cx="38" cy="106" r="3.4" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="1"/>`;
          body += `<circle cx="122" cy="106" r="3.4" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="1"/>`;
          body += propCableHandle(64, handY - 2, 38, 106) + propCableHandle(96, handY - 2, 122, 106);
        } else if (equipment === "Dumbbell") {
          body += propDumbbell(64, handY - 2) + propDumbbell(96, handY - 2);
        } else if (equipment !== "Bodyweight" && equipment !== "Resistance Band") {
          body += propBarbellFront(80, handY - 2, 42);
        }
        if (isPeak) body += arrow(120, 42, 120, 14);
        break;
      }

      case "lateral_raise":
      case "rear_delt_fly":
      case "raise": {
        body += legChain(74, 68, 72, 88, 71, 108, 6.2, 4.3, 3.0);
        body += legChain(86, 68, 88, 88, 89, 108, 6.2, 4.3, 3.0);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 43, 68, 14.8, 9.8, 11.4, "Shoulders");
        body += athleteHead(80, 29, 6.8, 80, 39, "front");
        const hx = isPeak ? 38 : 63;
        const hy = isPeak ? 45 : 72;
        body += limb(66, 45, hx, hy, 4.0, 2.8, SKIN);
        body += limb(94, 45, 160 - hx, hy, 4.0, 2.8, SKIN);
        if (equipment !== "Bodyweight" && equipment !== "Resistance Band") {
          body += propHandEquip(equipment, hx, hy, 0, 80, 106);
          if (equipment !== "Cable") body += propHandEquip(equipment, 160 - hx, hy, 0, 80, 106);
        }
        if (isPeak) body += arrow(52, 70, 36, 44);
        break;
      }

      case "pike_pushup":
      case "handstand": {
        if (pattern === "handstand") {
          body += limb(80, 84, 80, 109, 3.9, 2.8, SKIN);
          body += torsoSide(80, 82, 80, 54, 8.8, 6.8);
          body += mSpot(80, 80, 8.2, 4.6);
          body += limb(80, 54, 79, 20, 5.9, 3.2, SKIN);
          body += athleteHead(80, 93, 6.9, 80, 83, "right");
          if (isPeak) body += arrow(112, 88, 112, 60);
        } else {
          const drop = isPeak ? 16 : 0;
          body += shoe(40, 109, -1);
          body += limbChain(44, 106, 58, 82, 72, 58, 3.7, 5.2, 6.7, SKIN);
          body += torsoSide(104, 76 + drop, 72, 58, 8.8, 6.8);
          body += mSpot(100, 76 + drop, 7.2, 5.0);
          body += athleteHead(110, 87 + drop, 6.8, 104, 77 + drop, "right");
          body += limb(104, 76 + drop, 115, 109, 4.2, 2.9, SKIN);
          if (isPeak) body += arrow(128, 66, 128, 94);
        }
        break;
      }

      case "kettlebell_halo": {
        body += legChain(74, 68, 72, 88, 71, 108, 6.2, 4.3, 3.0);
        body += legChain(86, 68, 88, 88, 89, 108, 6.2, 4.3, 3.0);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 43, 68, 14.8, 9.8, 11.4, "Shoulders");
        body += athleteHead(80, 29, 6.8, 80, 39, "front");
        const kbX = isPeak ? 98 : 80;
        const kbY = isPeak ? 20 : 48;
        body += limbChain(66, 45, isPeak ? 68 : 62, isPeak ? 26 : 56, kbX - 4, kbY, 4.0, 3.1, 2.4, SKIN);
        body += limbChain(94, 45, isPeak ? 108 : 98, isPeak ? 30 : 56, kbX + 4, kbY, 4.0, 3.1, 2.4, SKIN);
        body += propKettlebell(kbX, kbY);
        if (isPeak) {
          body += `<path d="M58,24 A24,11 0 0,1 102,24" fill="none" stroke="#ef4444" stroke-width="1.8" stroke-dasharray="3 2"/>`;
        }
        break;
      }

      case "rice_bucket": {
        // Bucket filled with rice on table/stool beside seated/standing athlete
        body += legChain(58, 68, 56, 88, 54, 108, 6.0, 4.2, 3.0, SKIN_BACK);
        body += shoe(54, 109, 1);
        body += legChain(62, 68, 66, 88, 69, 108, 6.3, 4.3, 3.1, SKIN);
        body += shoe(69, 109, 1);
        body += torsoSide(62, 43, 60, 68, 8.5, 6.3);
        body += athleteHead(64, 29, 6.6, 62, 39, "right");
        // Stand + Bucket
        body += `<rect x="88" y="84" width="38" height="27" rx="2" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>`;
        body += `<polygon points="90,62 124,62 120,86 94,86" fill="#cbd5e1" stroke="${EQUIP_DARK}" stroke-width="1.4"/>`;
        body += `<ellipse cx="107" cy="62" rx="17" ry="3.8" fill="#f8fafc" stroke="${INK}" stroke-width="1.2"/>`;
        // Arm dipping hand straight into rice bucket
        const hx = isPeak ? 109 : 105;
        const hy = isPeak ? 67 : 62;
        body += limbChain(65, 46, 88, 51, hx, hy, 4.2, 3.3, 2.5, SKIN);
        body += mZone(88, 51, hx, hy, 3.4, 2.6);
        if (isPeak) body += `<path d="M97,53 A11,5 0 1,1 117,53" fill="none" stroke="#ef4444" stroke-width="1.8" stroke-dasharray="3 2"/>`;
        break;
      }

      case "cable_preacher_curl": {
        // Seated at preacher curl bench facing low cable pulley
        body += `<rect x="38" y="76" width="26" height="5" rx="2" fill="${EQUIP_DARK}"/>`;
        body += `<line x1="51" y1="81" x2="51" y2="110" stroke="${EQUIP_MID}" stroke-width="3.5"/>`;
        // Angled preacher pad
        body += `<polygon points="68,54 88,78 82,82 62,58" fill="${SHORTS}" stroke="${INK}" stroke-width="1.2"/>`;
        body += `<line x1="76" y1="70" x2="76" y2="110" stroke="${EQUIP_MID}" stroke-width="3.5"/>`;
        // Low pulley tower on right
        body += `<rect x="122" y="88" width="12" height="22" rx="2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>`;
        body += `<circle cx="122" cy="102" r="3.4" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="1"/>`;
        // Athlete seated
        body += legChain(52, 74, 68, 86, 68, 108, 6.2, 4.3, 3.0, SKIN);
        body += shoe(69, 109, 1);
        body += torsoSide(54, 48, 52, 74, 8.4, 6.3);
        body += athleteHead(58, 34, 6.5, 55, 44, "right");
        // Upper arm resting on pad, forearm curling cable handle
        const hx = isPeak ? 74 : 96;
        const hy = isPeak ? 45 : 74;
        body += limbChain(58, 51, 79, 68, hx, hy, 4.3, 3.3, 2.5, SKIN);
        body += mZone(58, 51, 79, 68, 4.1, 3.1);
        body += propCableHandle(hx, hy, 122, 102);
        if (isPeak) body += arrow(104, 70, 88, 44);
        break;
      }

      case "lying_cable_curl": {
        // Lying flat on mat facing low cable pulley on right
        body = propFloor() + propMat();
        body += `<rect x="122" y="88" width="12" height="22" rx="2" fill="#e2e8f0" stroke="${INK}" stroke-width="1.1"/>`;
        body += `<circle cx="122" cy="102" r="3.4" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="1"/>`;
        // Athlete lying supine, head on left, feet toward right
        body += athleteHead(32, 99, 6.3, 41, 101, "right");
        body += torsoSide(43, 102, 72, 102, 8.0, 6.2);
        body += legChain(72, 102, 94, 92, 106, 107, 6.0, 4.2, 2.9, SKIN);
        body += shoe(107, 108, 1);
        const hx = isPeak ? 54 : 84;
        const hy = isPeak ? 76 : 94;
        body += limbChain(47, 100, 62, 97, hx, hy, 4.2, 3.2, 2.5, SKIN);
        body += mZone(47, 100, 62, 97, 3.8, 3.0);
        body += propCableHandle(hx, hy, 122, 102);
        if (isPeak) body += arrow(82, 84, 58, 70);
        break;
      }

      case "curl":
      case "wrist_curl": {
        body += legChain(74, 68, 72, 88, 70, 108, 6.1, 4.2, 3.0, SKIN_BACK);
        body += shoe(70, 109, 1);
        body += legChain(78, 68, 82, 88, 86, 108, 6.4, 4.4, 3.1, SKIN);
        body += shoe(86, 109, 1);
        body += torsoSide(76, 43, 76, 68, 8.6, 6.4);
        body += athleteHead(76, 29, 6.8, 76, 39, "right");
        const hx = isPeak ? 98 : 87;
        const hy = isPeak ? 47 : 84;
        body += limbChain(79, 46, 85, 65, hx, hy, 4.4, 3.4, 2.6, SKIN);
        if (pattern === "wrist_curl") body += mZone(85, 65, hx, hy, 3.4, 2.6);
        else body += mZone(79, 46, 85, 65, 4.2, 3.3);
        if (equipment !== "Bodyweight" && equipment !== "Resistance Band") {
          if (equipment === "Cable") {
            body += `<rect x="126" y="86" width="10" height="24" rx="2" fill="#e2e8f0" stroke="${INK}" stroke-width="1"/>`;
            body += `<circle cx="126" cy="102" r="3.2" fill="${EQUIP_MID}" stroke="${INK}" stroke-width="0.9"/>`;
          }
          body += equipment === "Barbell" ? propBarbellSide(hx, hy, 8.2) : propHandEquip(equipment, hx, hy, 0, 126, 102);
        }
        if (isPeak) body += arrow(116, 80, 116, 48);
        break;
      }

      case "tricep_ext":
      case "pushdown": {
        body += legChain(74, 68, 72, 88, 70, 108, 6.1, 4.2, 3.0, SKIN_BACK);
        body += shoe(70, 109, 1);
        body += legChain(78, 68, 82, 88, 86, 108, 6.4, 4.4, 3.1, SKIN);
        body += shoe(86, 109, 1);
        body += torsoSide(76, 43, 76, 68, 8.6, 6.4);
        body += athleteHead(76, 29, 6.8, 76, 39, "right");
        if (pattern === "pushdown") {
          body += propCable(120, 24, 98, isPeak ? 80 : 50);
          body += limbChain(79, 46, 85, 63, 98, isPeak ? 80 : 50, 4.4, 3.4, 2.6, SKIN);
          body += mZone(79, 46, 85, 63, 4.2, 3.3);
          if (isPeak) body += arrow(107, 50, 107, 78);
        } else {
          body += limbChain(76, 43, 78, 26, isPeak ? 78 : 63, isPeak ? 12 : 35, 4.3, 3.3, 2.6, SKIN);
          body += mZone(76, 43, 78, 26, 4.2, 3.3);
          if (equipment !== "Bodyweight") body += propHandEquip(equipment, isPeak ? 78 : 63, isPeak ? 12 : 35, 0, 126, 26);
          if (isPeak) body += arrow(104, 34, 104, 14);
        }
        break;
      }

      case "carry": {
        body += legChain(74, 68, isPeak ? 70 : 73, 88, isPeak ? 66 : 72, 108, 6.2, 4.3, 3.0, SKIN_BACK);
        body += legChain(86, 68, isPeak ? 91 : 87, 88, isPeak ? 96 : 88, 108, 6.4, 4.4, 3.0, SKIN);
        body += shoe(isPeak ? 96 : 88, 109, 1);
        body += torsoFront(80, 43, 68, 14.8, 9.8, 11.4, focusArea === "Core" ? "Core" : "Shoulders");
        body += athleteHead(80, 29, 6.8, 80, 39, "front");
        body += limb(66, 45, 63, 74, 4.0, 2.7, SKIN);
        body += limb(94, 45, 97, 74, 4.0, 2.7, SKIN);
        if (equipment !== "Bodyweight") {
          body += propHandEquip(equipment, 63, 78, 0, 63, 106);
          body += propHandEquip(equipment, 97, 78, 0, 97, 106);
        }
        if (isPeak) body += arrow(108, 56, 136, 56);
        break;
      }

      case "plank":
      case "side_plank": {
        // Athletic human ratio: legs ~43px, torso ~29px => 1.48x!
        body = propMat();
        body += shoe(30, 105, -1);
        body += limbChain(34, 103, 55, 96, 75, 89, 3.4, 4.9, 6.1, SKIN);
        body += torsoSide(103, 82, 75, 89, 8.0, 6.3);
        body += mZone(100, 85, 78, 91, 4.2, 3.7);
        body += athleteHead(114, 77, 6.6, 105, 82, "right");
        body += limbChain(102, 84, 104, 106, 118, 106, 3.9, 3.1, 2.5, SKIN);
        if (pattern === "side_plank") body += limb(88, 85, 88, 56, 3.2, 2.5, SKIN);
        body += holdBadge("HOLD");
        break;
      }

      case "hollow":
      case "crunch": {
        body = propMat();
        const up = isPeak ? 18 : 0;
        body += legChain(82, 101, 105, isPeak ? 80 : 88, 124, isPeak ? 96 : 106, 6.4, 4.6, 3.2, SKIN);
        body += shoe(125, isPeak ? 97 : 107, 1);
        body += torsoSide(52 - up * 0.1, 100 - up, 82, 101, 8.5, 6.8);
        body += shortsThigh(82, 101, 105, isPeak ? 80 : 88, 7.4, 6.1, 0.55, SHORTS);
        body += mZone(56, 98 - up * 0.7, 79, 98, 4.4, 4.0);
        body += athleteHead(46 - up * 0.1, 87 - up, 6.9, 52, 97 - up, "right", isPeak ? -55 : -90);
        if (isPeak) body += arrow(34, 94, 56, 72);
        break;
      }

      case "leg_raise":
      case "l_sit": {
        body += propPullupBar(pattern === "l_sit" ? 104 : 18);
        if (pattern === "l_sit") {
          body += limb(70, 82, 70, 104, 3.8, 2.7, SKIN);
          body += torsoSide(70, 58, 70, 84, 8.6, 6.7);
          body += mSpot(76, 78, 8.0, 5.6);
          body += athleteHead(70, 44, 7.0, 70, 54, "right");
          body += limb(70, 84, 118, isPeak ? 82 : 98, 5.8, 3.2, SKIN);
          body += shoe(119, isPeak ? 82 : 98, 1, -78);
        } else {
          body += limb(72, 20, 72, 48, 3.9, 2.9, SKIN);
          body += torsoSide(72, 48, 72, 76, 8.6, 6.7);
          body += mSpot(77, 72, 8.0, 5.6);
          body += athleteHead(72, 36, 7.0, 72, 46, "right");
          body += limb(72, 76, isPeak ? 114 : 76, isPeak ? 74 : 107, 5.9, 3.2, SKIN);
          body += shoe(isPeak ? 115 : 76, isPeak ? 74 : 108, 1, isPeak ? -78 : 0);
          if (isPeak) body += arrow(100, 102, 116, 72);
        }
        break;
      }

      case "squat":
      case "wall_sit": {
        if (pattern === "wall_sit") body += propWall(52);
        const deep = pattern === "wall_sit" || isPeak;
        const hipX = deep ? 68 : 78, hipY = deep ? 80 : 68;
        const shX = deep ? (pattern === "wall_sit" ? 64 : 84) : 78;
        const shY = deep ? 49 : 39;
        body += legChain(hipX, hipY, deep ? 95 : 83, deep ? 82 : 90, 93, 108, 7.2, 4.9, 3.4, SKIN);
        body += shoe(93, 109, 1);
        if (focusArea === "Glutes") body += mSpot(hipX - 2, hipY, 7.4, 5.8);
        else body += mZone(hipX + 2, hipY + 1, deep ? 94 : 82, deep ? 82 : 90, 6.4, 4.6);
        body += torsoSide(shX, shY, hipX, hipY, 8.9, 7.1);
        body += athleteHead(shX, shY - 12, 7.0, shX, shY - 2, "right");
        if (equipment === "Barbell") {
          body += propBarbellSide(shX, shY, 10.2);
          body += limbChain(shX, shY + 2, shX - 4, shY + 11, shX + 3, shY + 1, 4.0, 3.1, 2.4, SKIN);
        } else if (equipment === "Dumbbell" || equipment === "Kettlebell") {
          // Goblet hold: arm bent cleanly holding dumbbell/kettlebell at chest height
          const hx = shX + 14, hy = shY + 12;
          body += limbChain(shX, shY + 3, shX + 6, shY + 16, hx, hy, 4.2, 3.3, 2.5, SKIN);
          body += hand(hx, hy, 2.3);
          body += equipment === "Kettlebell" ? propKettlebell(hx + 2, hy + 2) : propDumbbell(hx + 2, hy + 1);
        } else {
          // Bodyweight counter-balance arms forward
          body += limbChain(shX, shY + 3, shX + 13, shY + 4, shX + 24, shY + 5, 4.0, 3.1, 2.4, SKIN);
        }
        if (pattern === "squat" && isPeak) body += arrow(120, 44, 120, 82);
        else if (pattern === "wall_sit") body += holdBadge("HOLD");
        break;
      }

      case "lunge": {
        const deep = isPeak;
        const hipY = deep ? 80 : 68;
        const shY = hipY - 28;
        body += legChain(76, hipY, deep ? 60 : 64, deep ? 102 : 90, 42, 108, 6.4, 4.4, 3.1, SKIN_BACK, SHORTS_BACK);
        body += shoe(42, 109, 1, deep ? 35 : 22);
        body += legChain(76, hipY, deep ? 102 : 92, deep ? 82 : 90, 104, 108, 6.9, 4.7, 3.2, SKIN, SHORTS);
        body += shoe(104, 109, 1);
        body += mZone(76, hipY, deep ? 101 : 91, deep ? 82 : 89, 6.4, 4.4);
        body += torsoSide(76, shY, 76, hipY, 8.8, 6.9);
        body += athleteHead(76, hipY - 40, 7.0, 76, hipY - 30, "right");
        if (equipment === "Barbell") {
          body += propBarbellSide(76, shY, 10.0);
          body += limbChain(76, shY + 2, 72, shY + 11, 78, shY + 2, 4.0, 3.1, 2.4, SKIN);
        } else if (equipment === "Dumbbell" || equipment === "Kettlebell") {
          // Arm hanging straight down at side holding dumbbell or kettlebell clearly
          const hx = 78, hy = hipY + 3;
          body += limb(76, shY + 4, hx, hy, 4.2, 3.0, SKIN);
          body += hand(hx, hy, 2.3);
          body += equipment === "Kettlebell" ? propKettlebell(hx, hy + 2) : propDumbbell(hx, hy + 1);
        } else {
          // Bodyweight hands on hips/bent slightly
          body += limbChain(76, shY + 4, 71, shY + 15, 76, hipY - 2, 3.9, 3.0, 2.3, SKIN);
        }
        if (isPeak) body += arrow(124, 52, 124, 84);
        break;
      }

      case "leg_press": {
        body += `<line x1="36" y1="88" x2="72" y2="108" stroke="${SHORTS}" stroke-width="8" stroke-linecap="round"/>`;
        body += torsoSide(44, 72, 68, 92, 8.9, 7.0);
        body += athleteHead(36, 61, 6.9, 44, 71, "right");
        const fx = isPeak ? 114 : 92, fy = isPeak ? 48 : 66;
        body += legChain(68, 92, isPeak ? 94 : 74, isPeak ? 68 : 64, fx, fy, 7.2, 4.9, 3.4, SKIN);
        body += shoe(fx, fy, 1, -60);
        body += mZone(68, 92, isPeak ? 94 : 74, isPeak ? 68 : 64, 6.4, 4.6);
        body += `<line x1="${fx - 6}" y1="${fy + 15}" x2="${fx + 10}" y2="${fy - 15}" stroke="${EQUIP_DARK}" stroke-width="5.2" stroke-linecap="round"/>`;
        if (isPeak) body += arrow(88, 42, 114, 28);
        break;
      }

      case "leg_ext": {
        body += `<rect x="44" y="54" width="8" height="40" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += `<rect x="44" y="84" width="38" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        body += torsoSide(58, 56, 58, 82, 8.9, 7.0);
        body += athleteHead(58, 42, 7.1, 58, 53, "right");
        const ax = isPeak ? 118 : 88, ay = isPeak ? 82 : 108;
        body += legChain(58, 82, 86, 82, ax, ay, 7.1, 4.8, 3.3, SKIN);
        body += shoe(ax, ay, 1, isPeak ? -80 : 0);
        body += mZone(60, 81, 84, 81, 6.4, 4.4);
        body += `<circle cx="${ax}" cy="${ay}" r="4.6" fill="${EQUIP_DARK}" stroke="${INK}" stroke-width="0.9"/>`;
        if (isPeak) body += arrow(96, 106, 118, 90);
        break;
      }

      case "leg_curl":
      case "nordic": {
        if (pattern === "nordic") {
          body = propMat();
          // Kneeling pad under knees, anchored feet at left, hips rising vertically above knees!
          const rad = ((isPeak ? 62 : 12) * Math.PI) / 180;
          const hipX = 62 + Math.sin(rad) * 26;
          const hipY = 104 - Math.cos(rad) * 26;
          const shX = hipX + Math.sin(rad) * 28;
          const shY = hipY - Math.cos(rad) * 28;
          body += limb(32, 105, 62, 105, 3.8, 5.2, SKIN);
          body += shoe(30, 104, -1, 85);
          body += limb(62, 105, hipX, hipY, 5.8, 6.4, SKIN);
          body += mZone(62, 104, hipX, hipY, 4.8, 4.6);
          body += torsoSide(shX, shY, hipX, hipY, 8.2, 6.5);
          body += athleteHead(shX + 7, shY - 8, 6.6, shX + 1, shY - 1, "right");
          if (isPeak) body += arrow(92, 52, 116, 78);
        } else {
          body += `<rect x="42" y="84" width="54" height="7" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
          body += torsoSide(46, 78, 86, 80, 8.4, 6.7);
          body += athleteHead(36, 72, 6.8, 45, 78, "left");
          const fx = isPeak ? 104 : 124, fy = isPeak ? 54 : 84;
          body += legChain(86, 80, 106, 84, fx, fy, 6.8, 4.6, 3.2, SKIN);
          body += shoe(fx, fy, 1, isPeak ? 80 : 75);
          body += mZone(86, 79, 105, 83, 6.0, 4.2);
          if (isPeak) body += arrow(126, 74, 110, 50);
        }
        break;
      }

      case "hip_thrust": {
        body += `<rect x="28" y="82" width="24" height="30" rx="2.5" fill="${SHORTS}" stroke="${INK}" stroke-width="1"/>`;
        const hipY = isPeak ? 74 : 100;
        body += torsoSide(46, 78, 82, hipY, 8.8, 7.0);
        body += legChain(82, hipY, 112, 80, 114, 108, 7.0, 4.8, 3.3, SKIN);
        body += shortsThigh(82, hipY, 112, 80, 7.8, 6.4, 0.56, SHORTS);
        body += shoe(114, 109, 1);
        body += mSpot(82, hipY, 8.8, 6.0);
        body += athleteHead(37, 69, 6.9, 46, 77, "right", -65);
        if (equipment === "Barbell") body += propBarbellSide(82, hipY - 4, 10.2);
        if (isPeak) body += arrow(128, 98, 128, 72);
        break;
      }

      case "kickback": {
        body += legChain(70, 68, 71, 88, 72, 108, 6.1, 4.2, 3.0, SKIN_BACK);
        body += shoe(72, 109, 1);
        body += limb(70, 68, isPeak ? 112 : 68, isPeak ? 74 : 108, 6.3, 3.4, SKIN);
        body += shoe(isPeak ? 113 : 68, isPeak ? 74 : 109, 1, isPeak ? 70 : 0);
        body += torsoSide(70, 43, 70, 68, 8.5, 6.4);
        body += mSpot(75, 68, 7.6, 5.4);
        body += athleteHead(70, 29, 6.8, 70, 39, "right");
        if (isPeak) body += arrow(94, 98, 116, 76);
        break;
      }

      case "calf_raise": {
        const lift = isPeak ? -10 : 0;
        body += `<rect x="64" y="106" width="32" height="6" rx="2" fill="${EQUIP_DARK}"/>`;
        body += legChain(74, 76 + lift, 74, 91 + lift * 0.6, 74, 105, 6.5, 4.5, 3.3, SKIN);
        body += legChain(86, 76 + lift, 86, 91 + lift * 0.6, 86, 105, 6.5, 4.5, 3.3, SKIN);
        body += mSpot(74, 96 + lift * 0.4, 4.0, 6.6);
        body += mSpot(86, 96 + lift * 0.4, 4.0, 6.6);
        body += torsoFront(80, 48 + lift, 74 + lift, 15.2, 10.2, 11.8);
        body += athleteHead(80, 33 + lift, 7.1, 80, 44 + lift, "front");
        if (isPeak) body += arrow(116, 72, 116, 44);
        break;
      }

      case "burpee": {
        if (!isPeak) {
          body = propMat();
          body += shoe(30, 105, -1);
          body += limbChain(34, 103, 56, 95, 78, 88, 3.4, 4.9, 6.2, SKIN);
          body += torsoSide(106, 80, 78, 88, 8.1, 6.3);
          body += mSpot(91, 86, 9.4, 4.6, -15);
          body += athleteHead(117, 74, 6.5, 107, 79, "right");
          body += limb(105, 82, 110, 106, 3.9, 2.7, SKIN);
        } else {
          body += legChain(74, 56, 72, 76, 70, 96, 6.0, 4.2, 3.0);
          body += legChain(86, 56, 88, 76, 90, 96, 6.0, 4.2, 3.0);
          body += shoe(70, 97, -1);
          body += shoe(90, 97, 1);
          body += torsoFront(80, 34, 56, 14.2, 9.5, 11.0, "Core");
          body += limb(66, 36, 56, 14, 3.8, 2.6, SKIN);
          body += limb(94, 36, 104, 14, 3.8, 2.6, SKIN);
          body += athleteHead(80, 21, 6.6, 80, 31, "front");
          body += arrow(122, 84, 122, 34);
        }
        break;
      }

      default: {
        body += legChain(74, 68, 72, 88, 71, 108, 6.1, 4.2, 3.0);
        body += legChain(86, 68, 88, 88, 89, 108, 6.1, 4.2, 3.0);
        body += shoe(71, 109, -1);
        body += shoe(89, 109, 1);
        body += torsoFront(80, 43, 68, 14.8, 9.8, 11.4, focusArea || "Core");
        body += athleteHead(80, 29, 6.8, 80, 39, "front");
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

  // High-detail textbook line-art pose illustrations — STRICT matching:
  // same equipment (dumbbell != barbell != cable), same attachment (rope != straight/v-bar),
  // and same stance (single-arm/single-leg != bilateral).
  const POSE_IMAGES_BY_ID = {
    "barbell-bench-press": "assets/poses/bench_press.jpg?v=117",
    "paused-barbell-bench-press": "assets/poses/bench_press.jpg?v=117",
    "spoto-press": "assets/poses/bench_press.jpg?v=117",
    "flat-dumbbell-bench-press": "assets/poses/flat_db_bench_press.jpg?v=119",
    "neutral-grip-dumbbell-bench-press": "assets/poses/flat_db_bench_press.jpg?v=119",
    "incline-dumbbell-bench-press": "assets/poses/incline_db_press.jpg?v=120",
    "standing-cable-chest-fly": "assets/poses/cable_chest_fly.jpg?v=117",
    "high-to-low-cable-fly": "assets/poses/high_to_low_cable_fly.jpg?v=119",
    "low-to-high-cable-fly": "assets/poses/low_to_high_cable_fly.jpg?v=120",
    "chest-dip": "assets/poses/chest_dip.jpg?v=119",
    "standard-push-up": "assets/poses/push_up.jpg?v=121",
    "pull-up": "assets/poses/pull_up.jpg?v=121",
    "dead-hang": "assets/poses/dead_hang.jpg?v=119",
    "towel-pull-up-hang": "assets/poses/dead_hang.jpg?v=119",
    "lat-pulldown-wide-grip": "assets/poses/lat_pulldown.jpg?v=120",
    "close-grip-lat-pulldown": "assets/poses/lat_pulldown.jpg?v=120",
    "underhand-lat-pulldown": "assets/poses/lat_pulldown.jpg?v=120",
    "neutral-grip-lat-pulldown": "assets/poses/lat_pulldown.jpg?v=120",
    "seated-cable-row": "assets/poses/seated_cable_row.jpg?v=121",
    "standing-barbell-overhead-press": "assets/poses/overhead_press.jpg?v=120",
    "arnold-press": "assets/poses/arnold_press.jpg?v=117",
    "reverse-pec-deck-fly": "assets/poses/reverse_pec_deck.jpg?v=121",
    "pike-push-up": "assets/poses/pike_push_up.jpg?v=121",
    "barbell-back-squat": "assets/poses/back_squat.jpg?v=118",
    "barbell-romanian-deadlift": "assets/poses/barbell_rdl.jpg?v=118",
    "conventional-barbell-deadlift": "assets/poses/conventional_barbell_deadlift.jpg?v=119",
    "incline-barbell-bench-press": "assets/poses/incline_barbell_bench_press.jpg?v=119",
    "chest-supported-dumbbell-row": "assets/poses/chest_supported_dumbbell_row.jpg?v=120",
    "flat-dumbbell-chest-fly": "assets/poses/flat_dumbbell_chest_fly.jpg?v=119",
    "two-arm-bent-over-dumbbell-row": "assets/poses/two_arm_bent_over_dumbbell_row.jpg?v=124",
    "standing-dumbbell-shoulder-press": "assets/poses/standing_dumbbell_shoulder_press.jpg?v=123",
    "standing-dumbbell-curl": "assets/poses/standing_dumbbell_curl.jpg?v=123",
    "dumbbell-shrug": "assets/poses/dumbbell_shrug.jpg?v=119",
    "dumbbell-front-raise": "assets/poses/dumbbell_front_raise.jpg?v=119",
    "a-skips": "assets/poses/a_skips.jpg?v=117",
    "b-skips": "assets/poses/b_skips.jpg?v=117",
    "high-knees-drill": "assets/poses/high_knees_drill.jpg?v=119",
    "treadmill-incline-walk": "assets/poses/treadmill_incline_walk.jpg?v=124",
    "tempo-run": "assets/poses/tempo_run.jpg?v=124",
    "hill-sprints": "assets/poses/hill_sprints.jpg?v=119",
    "easy-recovery-run": "assets/poses/easy_recovery_run.jpg?v=119",
    "running-strides": "assets/poses/running_strides.jpg?v=121",
    "diamond-push-up": "assets/poses/diamond_push_up.jpg?v=119",
    "wide-grip-push-up": "assets/poses/wide_grip_push_up.jpg?v=124",
    "sumo-deadlift": "assets/poses/sumo_deadlift.jpg?v=124",
    "trap-bar-deadlift": "assets/poses/trap_bar_deadlift.jpg?v=124",
    "t-bar-row": "assets/poses/t_bar_row.jpg?v=124",
    "leg-press-machine": "assets/poses/leg_press_machine.jpg?v=120",
    "machine-chest-press": "assets/poses/machine_chest_press.jpg?v=120",
    "pec-deck-fly": "assets/poses/pec_deck_fly.jpg?v=121",
    "seated-leg-curl-machine": "assets/poses/seated_leg_curl_machine.jpg?v=122",
    "ab-wheel-rollout": "assets/poses/ab_wheel_rollout.jpg?v=117",
    "dead-bug": "assets/poses/warmup_dead_bug.jpg?v=124",
    "incline-push-up": "assets/poses/warmup_incline_pushup.jpg?v=124",
    "butt-kicks": "assets/poses/warmup_butt_kicks.jpg?v=124",
    "scapular-pull-up": "assets/poses/warmup_scapular_pullup.jpg?v=124",
    "scapular-push-up": "assets/poses/warmup_scapular_pushup.jpg?v=124",
    "bird-dog": "assets/poses/warmup_bird_dog.jpg?v=124",
    "treadmill-easy-walk": "assets/poses/treadmill_easy_walk.jpg?v=124",
    "treadmill-jogging": "assets/poses/treadmill_jogging.jpg?v=124",
    "treadmill-tempo-run": "assets/poses/treadmill_tempo_run.jpg?v=124",
    "treadmill-sprint-intervals": "assets/poses/treadmill_sprint_intervals.jpg?v=124",
    "chin-up": "assets/poses/chin_up.jpg?v=119",
    "neutral-grip-pull-up": "assets/poses/neutral_grip_pull_up.jpg?v=120",
    "parallel-bar-tricep-dip": "assets/poses/parallel_bar_tricep_dip.jpg?v=121",
    "bench-dip": "assets/poses/bench_dip.jpg?v=117",
    "high-plank": "assets/poses/high_plank.jpg?v=119",
    "side-plank-left": "assets/poses/side_plank.jpg?v=122",
    "side-plank-right": "assets/poses/side_plank.jpg?v=122",
    "plank-shoulder-tap": "assets/poses/plank_shoulder_tap.jpg?v=121",
    "superman-hold": "assets/poses/superman_hold.jpg?v=124",
    "barbell-hip-thrust": "assets/poses/barbell_hip_thrust.jpg?v=118",
    "standing-calf-raise-machine": "assets/poses/standing_calf_raise.jpg?v=123",
    "single-arm-dumbbell-row": "assets/poses/single_arm_db_row.jpg?v=122",
    "forearm-plank": "assets/poses/forearm_plank.jpg?v=119",
    "cable-face-pull": "assets/poses/cable_face_pull.jpg?v=117",
    "barbell-upright-row": "assets/poses/barbell_upright_row.jpg?v=117",
    "barbell-shrug": "assets/poses/barbell_shrug.jpg?v=118",
    "cable-rope-pushdown": "assets/poses/cable_rope_pushdown.jpg?v=117",
    "cable-lateral-raise": "assets/poses/cable_lateral_raise.jpg?v=117",
    "behind-the-back-cable-lateral-raise": "assets/poses/cable_lateral_raise.jpg?v=117",
    "bulgarian-split-squat-dumbbell": "assets/poses/bulgarian_split_squat_db.jpg?v=117",
    "single-leg-kettlebell-rdl": "assets/poses/single_leg_kb_rdl.jpg?v=123",
    "seated-hip-adduction-machine": "assets/poses/seated_hip_adduction.jpg?v=122",
    "seated-calf-raise-machine": "assets/poses/seated_calf_raise.jpg?v=121",
    "straight-arm-cable-pulldown": "assets/poses/straight_arm_cable_pulldown.jpg?v=123",
    "bent-over-dumbbell-rear-delt-fly": "assets/poses/bent_over_db_rear_delt_fly.jpg?v=117",
    "chest-supported-rear-delt-fly": "assets/poses/chest_supported_rear_delt_fly.jpg?v=120",
    "incline-dumbbell-curl": "assets/poses/incline_db_curl.jpg?v=120",
    "dumbbell-preacher-curl": "assets/poses/dumbbell_preacher_curl.jpg?v=119",
    "hanging-leg-raise": "assets/poses/hanging_leg_raise.jpg?v=119",
    "cable-kneeling-crunch": "assets/poses/cable_kneeling_crunch.jpg?v=117",
    "cable-rope-hammer-curl": "assets/poses/cable_rope_hammer_curl.jpg?v=117",
    "rope-cable-pullover": "assets/poses/rope_cable_pullover.jpg?v=121",
    "tibialis-anterior-wall-raise": "assets/poses/tibialis_wall_raise.jpg?v=124",
    "tibialis-wall-raises": "assets/poses/tibialis_wall_raise.jpg?v=124",
    "single-leg-pogo-hops": "assets/poses/pogo_hop.jpg?v=121",
    "wall-assisted-handstand-push-up": "assets/poses/wall_assisted_handstand_push_up.jpg?v=125",
    "parallel-bar-l-sit-hold": "assets/poses/parallel_bar_l_sit_hold.jpg?v=125",
    "overhead-cable-rope-extension": "assets/poses/overhead_cable_rope_extension.jpg?v=125",
    "ankling-drill": "assets/poses/ankling_drill.jpg?v=125",
    "dumbbell-hammer-curl": "assets/poses/dumbbell_hammer_curl.jpg?v=125",
  };

  const POSE_IMAGES_BY_NAME = {
    "cat-cow & t-spine openers": "assets/poses/cat_cow_tspine.jpg?v=117",
    "arm circles": "assets/poses/warmup_arm_circles.jpg?v=124",
    "arm circles (forward & back)": "assets/poses/warmup_arm_circles.jpg?v=124",
    "arm circles & cross swings": "assets/poses/warmup_arm_circles.jpg?v=124",
    "arm circles & chest openers": "assets/poses/warmup_arm_circles.jpg?v=124",
    "dynamic chest openers": "assets/poses/warmup_chest_openers.jpg?v=124",
    "band pull-aparts": "assets/poses/warmup_band_pull_aparts.jpg?v=124",
    "leg swings": "assets/poses/warmup_leg_swings.jpg?v=124",
    "leg swings (front-back & side)": "assets/poses/warmup_leg_swings.jpg?v=124",
    "world's greatest stretch": "assets/poses/warmup_worlds_greatest_stretch.jpg?v=124",
    "bodyweight tempo squats": "assets/poses/warmup_tempo_squats.jpg?v=124",
    "doorway / wall chest stretch": "assets/poses/stretch_doorway_chest.jpg?v=123",
    "doorway pec & delt stretch": "assets/poses/stretch_doorway_chest.jpg?v=123",
    "kneeling hip flexor stretch": "assets/poses/stretch_kneeling_hip_flexor.jpg?v=123",
    "standing quad stretch": "assets/poses/stretch_standing_quad.jpg?v=124",
    "figure-4 glute stretch": "assets/poses/stretch_figure_4_glute.jpg?v=123",
    "child's pose": "assets/poses/stretch_childs_pose_overhead.jpg?v=123",
    "child's pose reach": "assets/poses/stretch_childs_pose_overhead.jpg?v=123",
    "child's pose overhead stretch": "assets/poses/stretch_childs_pose_overhead.jpg?v=123",
    "child's pose lateral reach": "assets/poses/stretch_childs_pose_overhead.jpg?v=123",
    "cross-body shoulder stretch": "assets/poses/stretch_cross_body_shoulder.jpg?v=123",
    "cobra / seal ab stretch": "assets/poses/stretch_cobra_seal.jpg?v=123",
    "wall calf stretch": "assets/poses/stretch_wall_calf.jpg?v=124",
    "dead bug activation": "assets/poses/warmup_dead_bug.jpg?v=124",
    "bird dog holds": "assets/poses/warmup_bird_dog.jpg?v=124",
    "wall angels / slides": "assets/poses/warmup_wall_angels.jpg?v=124",
    "band or scapular wall slides": "assets/poses/warmup_wall_angels.jpg?v=124",
    "torso rotations": "assets/poses/warmup_torso_rotations.jpg?v=124",
    "light scapular push-ups": "assets/poses/warmup_scapular_pushup.jpg?v=124",
    "light incline push-ups": "assets/poses/warmup_incline_pushup.jpg?v=124",
    "scapular pull-up / dead hang": "assets/poses/warmup_scapular_pullup.jpg?v=124",
    "light band external rotations": "assets/poses/warmup_band_ext_rotation.jpg?v=124",
    "high knees march": "assets/poses/warmup_high_knees_march.jpg?v=124",
    "bodyweight good mornings": "assets/poses/warmup_good_mornings.jpg?v=124",
    "glute bridge activations": "assets/poses/warmup_glute_bridge.jpg?v=124",
    "butt kicks": "assets/poses/warmup_butt_kicks.jpg?v=124",
    "behind-back chest clasp": "assets/poses/stretch_behind_back_clasp.jpg?v=123",
    "reverse tabletop chest open": "assets/poses/stretch_reverse_tabletop.jpg?v=123",
    "overhead tricep & lat stretch": "assets/poses/stretch_overhead_tricep_lat.jpg?v=123",
    "seated spinal twist": "assets/poses/stretch_seated_spinal_twist.jpg?v=124",
    "standing hamstring hinge": "assets/poses/stretch_standing_hamstring.jpg?v=124",
    "supine knee-to-chest twist": "assets/poses/stretch_supine_twist.jpg?v=124",
    "bent-knee soleus wall stretch": "assets/poses/stretch_soleus_wall.jpg?v=124",
    "forearm & wrist flexor stretch": "assets/poses/stretch_wrist_flexor.jpg?v=124",
    "cat-cow spine flow": "assets/poses/cat_cow_tspine.jpg?v=117",
    "cat-cow mobility": "assets/poses/cat_cow_tspine.jpg?v=117",
    "wrist mobility rocks": "assets/poses/warmup_wrist_mobility_rocks.jpg?v=124",
    "ankle circles & rocks": "assets/poses/warmup_ankle_rocks.jpg?v=124",
    "doorway bicep & chest stretch": "assets/poses/stretch_doorway_bicep.jpg?v=123",
    "lat hang / bar decompression": "assets/poses/stretch_lat_hang.jpg?v=123",
    "scapular shrugs & depressions": "assets/poses/warmup_scapular_shrugs.jpg?v=116",
    "light band hammer curls": "assets/poses/warmup_band_hammer_curls.jpg?v=116",
    "overhead tricep reach flow": "assets/poses/warmup_overhead_tricep_flow.jpg?v=116",
    "light double-leg pogo hops": "assets/poses/warmup_double_leg_pogo.jpg?v=116",
    "ankling warm-up drill": "assets/poses/ankling_drill.jpg?v=125",
    "ankling drill": "assets/poses/ankling_drill.jpg?v=125",
  };

  // Offline Everkinetic line-art (CC BY-SA 3.0, via wger.de) — two real frames per exercise, compressed JPG (~18 KB each)
  const POSE_FRAMES_BY_ID = {
    "barbell-bent-over-row": ["assets/poses/ek/ek_83_0.jpg?v=34", "assets/poses/ek/ek_83_1.jpg?v=34"],
    "dumbbell-lateral-raise": ["assets/poses/ek/ek_348_0.jpg?v=34", "assets/poses/ek/ek_348_1.jpg?v=34"],
    "seated-dumbbell-shoulder-press": ["assets/poses/ek/ek_567_0.jpg?v=34", "assets/poses/ek/ek_567_1.jpg?v=34"],
    "ez-bar-preacher-curl": ["assets/poses/ek/ek_465_0.jpg?v=44", "assets/poses/ek/ek_465_1.jpg?v=44"],
    "preacher-barbell-curl": ["assets/poses/ek/ek_465_0.jpg?v=44", "assets/poses/ek/ek_465_1.jpg?v=44"],
  };

  function getPoseFrames(exercise) {
    return exercise && exercise.id ? POSE_FRAMES_BY_ID[exercise.id] || null : null;
  }

  function getPoseImage(exercise) {
    if (!exercise) return null;
    if (exercise.id && POSE_IMAGES_BY_ID[exercise.id]) return POSE_IMAGES_BY_ID[exercise.id];
    const nameKey = String(exercise.name || "").trim().toLowerCase();
    if (nameKey && POSE_IMAGES_BY_NAME[nameKey]) return POSE_IMAGES_BY_NAME[nameKey];
    return null;
  }

  function renderDualGuide(exercise) {
    const pattern = exercise.pattern || inferPattern(exercise.name, exercise.focusArea);
    const frames = getPoseFrames(exercise);
    if (frames) {
      const safeName = String(exercise.name || "Exercise").replace(/"/g, "&quot;");
      return `
        <div class="pose-frames-grid">
          <div class="pose-frame"><img src="${frames[0]}" alt="${safeName} — start" decoding="async" /><span class="pose-pill pose-pill-start">1. START</span></div>
          <div class="pose-frame"><img src="${frames[1]}" alt="${safeName} — peak" decoding="async" /><span class="pose-pill pose-pill-peak" style="left:8px">2. PEAK</span></div>
        </div>
        <div class="pose-credit">Illustration: Everkinetic via wger.de (CC BY-SA 3.0)</div>
      `;
    }
    const imgUrl = getPoseImage(exercise);
    if (imgUrl) {
      const safeName = String(exercise.name || "Exercise").replace(/"/g, "&quot;");
      return `
        <div class="pose-img-card">
          <img src="${imgUrl}" alt="${safeName} — Start and Peak form" class="pose-img-dual" decoding="async" />
          <span class="pose-pill pose-pill-start">1. START</span>
          <span class="pose-pill pose-pill-peak">2. PEAK</span>
        </div>
      `;
    }
    return `
      <div class="dual-guide-grid">
        <div class="guide-frame">${drawFrame(pattern, 0, exercise.focusArea, exercise.equipment, exercise.name)}</div>
        <div class="guide-frame">${drawFrame(pattern, 1, exercise.focusArea, exercise.equipment, exercise.name)}</div>
      </div>
    `;
  }

  function renderThumb(exercise) {
    const pattern = exercise.pattern || inferPattern(exercise.name, exercise.focusArea);
    const frames = getPoseFrames(exercise);
    if (frames) {
      const safeName = String(exercise.name || "Exercise").replace(/"/g, "&quot;");
      return `<div class="ex-thumb-svg ex-thumb-ek"><img src="${frames[1]}" alt="${safeName}" loading="lazy" decoding="async" /></div>`;
    }
    const imgUrl = getPoseImage(exercise);
    if (imgUrl) {
      const safeName = String(exercise.name || "Exercise").replace(/"/g, "&quot;");
      return `<div class="ex-thumb-svg ex-thumb-pose-img"><img src="${imgUrl}" alt="${safeName}" loading="lazy" decoding="async" /></div>`;
    }
    return `<div class="ex-thumb-svg">${drawFrame(pattern, 1, exercise.focusArea, exercise.equipment, exercise.name)}</div>`;
  }

  function inferPattern(name = "", focusArea = "") {
    const n = name.toLowerCase();
    // Mobility & stretching patterns
    if (n.includes("cat-cow") && (n.includes("t-spine") || n.includes("opener"))) return "cat_cow_tspine";
    if (n.includes("cat-cow") || n.includes("cat cow")) return "cat_cow";
    if (n.includes("bird dog")) return "bird_dog";
    if (n.includes("dead bug")) return "dead_bug";
    if (n.includes("child")) return "childs_pose";
    if (n.includes("cobra") || n.includes("seal")) return "cobra_stretch";
    if (n.includes("world's greatest")) return "worlds_greatest";
    if (n.includes("leg swing")) return "leg_swing";
    if (n.includes("doorway")) return "doorway_stretch";
    if (n.includes("chest clasp")) return "behind_chest_clasp";
    if (n.includes("seated spinal twist")) return "seated_twist";
    if (n.includes("supine") && n.includes("twist")) return "supine_twist";
    if (n.includes("cross-body")) return "cross_shoulder_stretch";
    if (n.includes("overhead tricep")) return "overhead_tricep_stretch";
    if (n.includes("reverse tabletop")) return "reverse_tabletop";
    if (n.includes("hip flexor")) return "hip_flexor_stretch";
    if (n.includes("quad stretch")) return "quad_stretch";
    if (n.includes("hamstring hinge")) return "hamstring_hinge";
    if (n.includes("figure-4") || n.includes("figure 4")) return "figure4_stretch";
    if (n.includes("calf stretch") || n.includes("soleus wall") || n.includes("tibialis")) return "wall_calf_stretch";
    if (n.includes("wrist") && n.includes("rock")) return "wrist_rocks";
    if (n.includes("wrist") && n.includes("stretch")) return "wrist_stretch";
    if (n.includes("pull-apart") || n.includes("pull apart")) return "band_pull_apart";
    if (n.includes("external rotation")) return "band_ext_rotation";
    if (n.includes("arm circle")) return "arm_circles";
    if (n.includes("chest opener")) return "chest_openers";
    if (n.includes("wall slide") || n.includes("wall angel")) return "wall_slides";
    if (n.includes("torso rotation")) return "torso_rotation";
    if (n.includes("scapular push")) return "scapular_pushup";
    if (n.includes("dead hang") || n.includes("lat hang") || n.includes("scapular pull")) return "scapular_hang";
    // Special tool / cable / kettlebell poses
    if (n.includes("kettlebell halo") || (n.includes("halo") && n.includes("kettlebell"))) return "kettlebell_halo";
    if (n.includes("rice bucket")) return "rice_bucket";
    if (n.includes("cable preacher curl")) return "cable_preacher_curl";
    if (n.includes("lying cable curl")) return "lying_cable_curl";
    // Running, cardio machines & plyo patterns
    if (n.includes("treadmill")) return "treadmill";
    if (n.includes("stairmaster") || n.includes("stair climber")) return "stairmaster";
    if (n.includes("stationary bike") || n.includes("cycling") || n.includes("spin bike")) return "cycling";
    if (n.includes("pogo")) return "pogo_hop";
    if (n.includes("high knee") || n.includes("a-skip") || n.includes("knee drive")) return "high_knees";
    if (n.includes("butt kick")) return "butt_kicks";
    if (n.includes("ankl")) return "ankling";
    if (n.includes("lateral") && (n.includes("bound") || n.includes("skater") || n.includes("carioca"))) return "lateral_bound";
    if (n.includes("bound") || n.includes("broad jump")) return "bounding";
    if (n.includes("b-skip") || n.includes("stride") || n.includes("sprint") || n.includes("run")) return "running_stride";
    if (n.includes("cossack")) return "cossack_squat";
    // Strength & calisthenics patterns
    if (n.includes("pullover")) return "pullover";
    if (n.includes("push-up") || n.includes("pushup")) return n.includes("pike") ? "pike_pushup" : "pushup";
    if (n.includes("pull-up") || n.includes("chin-up") || n.includes("hang")) return "pullup";
    if (n.includes("pulldown")) return "pulldown";
    if (n.includes("row")) return n.includes("inverted") || n.includes("ring") ? "inverted_row" : n.includes("seated") ? "seated_row" : "row";
    if (n.includes("dip")) return "dip";
    if (n.includes("squat")) return "squat";
    if (n.includes("lunge") || n.includes("split")) return "lunge";
    if (n.includes("deadlift") || n.includes("rdl") || n.includes("hinge") || n.includes("good morning")) return "deadlift";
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
