// Part 2 of 6: ink helpers (strokes, gradients, templates, SVG)
/* ---------- Ink helpers (strokes, gradients, SVG) ---------- */

function resetInk() {
  ink = newInk();
  undoStack = [];
  redoStack = [];
  renderInkPreview();
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function safeColor(c) {
  return /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#111827";
}

function gradKey(c) {
  if (typeof c !== "string" || c.indexOf("g:") !== 0) return null;
  return GRADIENTS[c.slice(2)] ? c.slice(2) : null;
}

function gradBox(pts) {
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  pts.forEach((p) => {
    if (p[0] < x1) x1 = p[0];
    if (p[1] < y1) y1 = p[1];
    if (p[0] > x2) x2 = p[0];
    if (p[1] > y2) y2 = p[1];
  });
  if (x2 - x1 < 1) x2 = x1 + 1;
  if (y2 - y1 < 1) y2 = y1 + 1;
  return [x1, y1, x2, y2];
}

function strokeStyleFor(ctx, s) {
  const k = gradKey(s.c);
  if (!k) return safeColor(s.c);
  const b = gradBox(s.p);
  const g = ctx.createLinearGradient(b[0], b[1], b[2], b[3]);
  const cols = GRADIENTS[k];
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
  return g;
}

function strokePath(pts) {
  if (pts.length === 0) return "";
  let d = "M" + pts[0][0] + " " + pts[0][1];
  if (pts.length === 1) return d + "l0.1 0";
  if (pts.length === 2) return d + "L" + pts[1][0] + " " + pts[1][1];
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = round1((pts[i][0] + pts[i + 1][0]) / 2);
    const my = round1((pts[i][1] + pts[i + 1][1]) / 2);
    d += "Q" + pts[i][0] + " " + pts[i][1] + " " + mx + " " + my;
  }
  const last = pts[pts.length - 1];
  return d + "L" + last[0] + " " + last[1];
}

function newInk() {
  return { strokes: [], h: 1400, tpl: ui.tpl || "lined", bg: ui.bg || "#ffffff" };
}

function safeBg(c) {
  return PAGE_COLORS.indexOf(c) >= 0 ? c : "#ffffff";
}

function drawPage(ctx, tpl, bg, h) {
  ctx.fillStyle = safeBg(bg);
  ctx.fillRect(0, 0, PAD_W, h);
  ctx.strokeStyle = LINE_COL;
  ctx.fillStyle = LINE_COL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (tpl === "lined") {
    for (let y = RULE_GAP; y < h; y += RULE_GAP) {
      ctx.moveTo(0, y);
      ctx.lineTo(PAD_W, y);
    }
    ctx.stroke();
  } else if (tpl === "grid") {
    for (let y = GRID_GAP; y < h; y += GRID_GAP) {
      ctx.moveTo(0, y);
      ctx.lineTo(PAD_W, y);
    }
    for (let x = GRID_GAP; x < PAD_W; x += GRID_GAP) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    ctx.stroke();
  } else if (tpl === "dots") {
    for (let y = GRID_GAP / 2; y < h; y += GRID_GAP) {
      for (let x = GRID_GAP / 2; x < PAD_W; x += GRID_GAP) {
        ctx.moveTo(x + 3, y);
        ctx.arc(x, y, 3, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }
}

function pageSvg(tpl, bg, h, seq) {
  let out = '<rect width="' + PAD_W + '" height="' + h + '" fill="' + safeBg(bg) + '"/>';
  if (tpl === "lined") {
    for (let y = RULE_GAP; y < h; y += RULE_GAP) {
      out += '<line x1="0" x2="' + PAD_W + '" y1="' + y + '" y2="' + y +
        '" stroke="' + LINE_COL + '" stroke-width="2"/>';
    }
  } else if (tpl === "grid") {
    out += '<pattern id="pt' + seq + '" width="' + GRID_GAP + '" height="' +
      GRID_GAP + '" patternUnits="userSpaceOnUse"><path d="M' + GRID_GAP +
      " 0V" + GRID_GAP + "M0 " + GRID_GAP + "H" + GRID_GAP + '" fill="none" stroke="' +
      LINE_COL + '" stroke-width="2"/></pattern>';
    out += '<rect width="' + PAD_W + '" height="' + h + '" fill="url(#pt' + seq + ')"/>';
  } else if (tpl === "dots") {
    const c = GRID_GAP / 2;
    out += '<pattern id="pt' + seq + '" width="' + GRID_GAP + '" height="' +
      GRID_GAP + '" patternUnits="userSpaceOnUse"><circle cx="' + c + '" cy="' + c +
      '" r="3" fill="' + LINE_COL + '"/></pattern>';
    out += '<rect width="' + PAD_W + '" height="' + h + '" fill="url(#pt' + seq + ')"/>';
  }
  return out;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function isOutline(s) {
  return s.t === "fountain" || s.t === "brush" || s.t === "pencil";
}

function penWidth(type, base, p) {
  const q = p > 0 ? Math.min(1, p) : 0.5;
  if (type === "fountain") return base * (0.35 + 1.6 * q);
  if (type === "brush") return base * (0.25 + 3.2 * Math.pow(q, 1.3));
  if (type === "pencil") return base * (0.6 + 0.8 * q);
  return base;
}

function polyPath(poly) {
  const m = poly.length;
  const mid = (a, b) => [round1((a[0] + b[0]) / 2), round1((a[1] + b[1]) / 2)];
  const first = mid(poly[m - 1], poly[0]);
  let d = "M" + first[0] + " " + first[1];
  for (let i = 0; i < m; i++) {
    const c = poly[i];
    const e = mid(c, poly[(i + 1) % m]);
    d += "Q" + round1(c[0]) + " " + round1(c[1]) + " " + e[0] + " " + e[1];
  }
  return d + "Z";
}

function outlinePath(s) {
  const pts = s.p;
  const n = pts.length;
  const base = Number(s.w) || 4;
  let w = pts.map((pt) => penWidth(s.t, base, pt[2]));
  for (let pass = 0; pass < 2; pass++) {
    const prev = w.slice();
    w = prev.map((v, i) => (prev[Math.max(0, i - 1)] + v * 2 +
      prev[Math.min(n - 1, i + 1)]) / 4);
  }
  if (s.t !== "pencil") {
    w = w.map((v, i) => v * (0.45 + 0.55 * Math.min(1, (i + 1) / 4, (n - i) / 4)));
  }
  if (n === 1) {
    const ring = [];
    for (let k = 0; k < 12; k++) {
      const t = (Math.PI * 2 * k) / 12;
      ring.push([pts[0][0] + Math.cos(t) * w[0] / 2, pts[0][1] + Math.sin(t) * w[0] / 2]);
    }
    return polyPath(ring);
  }
  const left = [];
  const right = [];
  const nx = [];
  const ny = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    nx.push(-dy / len);
    ny.push(dx / len);
    const r = w[i] / 2;
    left.push([pts[i][0] + nx[i] * r, pts[i][1] + ny[i] * r]);
    right.push([pts[i][0] - nx[i] * r, pts[i][1] - ny[i] * r]);
  }
  const poly = left.slice();
  const e = n - 1;
  const thEnd = Math.atan2(ny[e], nx[e]);
  for (let k = 1; k < 6; k++) {
    const t = thEnd - (Math.PI * k) / 6;
    poly.push([pts[e][0] + Math.cos(t) * w[e] / 2, pts[e][1] + Math.sin(t) * w[e] / 2]);
  }
  for (let i = n - 1; i >= 0; i--) poly.push(right[i]);
  const thStart = Math.atan2(ny[0], nx[0]);
  for (let k = 1; k < 6; k++) {
    const t = thStart + Math.PI - (Math.PI * k) / 6;
    poly.push([pts[0][0] + Math.cos(t) * w[0] / 2, pts[0][1] + Math.sin(t) * w[0] / 2]);
  }
  return polyPath(poly);
}

function inkContentHeight(data) {
  let maxY = 0;
  data.strokes.forEach((s) =>
    s.p.forEach((pt) => {
      if (pt[1] > maxY) maxY = pt[1];
    })
  );
  return Math.min(data.h || 1400, Math.max(300, Math.ceil(maxY + 80)));
}

function inkSvg(data) {
  const h = inkContentHeight(data);
  const seq = ++svgSeq;
  let defs = "";
  let body = pageSvg(data.tpl || "lined", data.bg, h, seq);
  data.strokes.forEach((s, i) => {
    let paint = safeColor(s.c);
    const k = gradKey(s.c);
    if (k) {
      const b = gradBox(s.p);
      const id = "g" + seq + "_" + i;
      defs += '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse"' +
        ' x1="' + b[0] + '" y1="' + b[1] + '" x2="' + b[2] + '" y2="' + b[3] + '">';
      GRADIENTS[k].forEach((col, j, arr) => {
        defs += '<stop offset="' + round1(j / (arr.length - 1)) +
          '" stop-color="' + col + '"/>';
      });
      defs += "</linearGradient>";
      paint = "url(#" + id + ")";
    }
    const a = Number(s.a);
    const alpha = a > 0 && a < 1
      ? ' stroke-opacity="' + a + '" style="mix-blend-mode:multiply"'
      : "";
    if (isOutline(s)) {
      const fa = alpha.replace("stroke-opacity", "fill-opacity");
      body += '<path d="' + outlinePath(s) + '" fill="' + paint + '"' + fa + "/>";
    } else {
      body += '<path d="' + strokePath(s.p) + '" fill="none" stroke="' + paint +
        '" stroke-width="' + (Number(s.w) || 4) + '"' + alpha +
        ' stroke-linecap="round" stroke-linejoin="round"/>';
    }
  });
  return '<svg class="ink-svg" viewBox="0 0 ' + PAD_W + " " + h + '">' +
    "<defs>" + defs + "</defs>" + body + "</svg>";
}

function renderInkPreview() {
  const box = document.getElementById("inkPreview");
  const btn = document.getElementById("openPadBtn");
  if (ink.strokes.length > 0) {
    box.innerHTML = inkSvg(ink);
    btn.textContent = "✍ Edit handwriting";
  } else {
    box.innerHTML = "";
    btn.textContent = "✍ Write with pen";
  }
}
