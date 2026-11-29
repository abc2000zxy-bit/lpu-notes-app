// Part 4 of 6
/* ---------- Ink helpers (strokes, gradients, SVG) ---------- */

function resetInk() {
  ink = { strokes: [], h: 1400 };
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
  let body = '<rect width="' + PAD_W + '" height="' + h + '" fill="#ffffff"/>';
  for (let y = RULE_GAP; y < h; y += RULE_GAP) {
    body += '<line x1="0" x2="' + PAD_W + '" y1="' + y + '" y2="' + y +
      '" stroke="#e2e8f0" stroke-width="2"/>';
  }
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
    body += '<path d="' + strokePath(s.p) + '" fill="none" stroke="' + paint +
      '" stroke-width="' + (Number(s.w) || 4) + '"' + alpha +
      ' stroke-linecap="round" stroke-linejoin="round"/>';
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

/* ---------- Pen pad: canvas, zoom, pinch, tools ---------- */

function padCanvasEl() {
  return document.getElementById("padCanvas");
}

function padScrollEl() {
  return document.getElementById("padScroll");
}

function padCtx() {
  const canvas = padCanvasEl();
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / PAD_W, 0, 0, canvas.height / ink.h, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return ctx;
}

function baseWidth() {
  return Math.max(200, padScrollEl().clientWidth - 16);
}

function updateZoomLabel(z) {
  document.getElementById("zoomVal").textContent = Math.round(z * 100) + "%";
}

function resizePad() {
  const canvas = padCanvasEl();
  const cssW = baseWidth() * pad.zoom;
  const cssH = (ink.h / PAD_W) * cssW;
  pad.scale = cssW / PAD_W;
  let px = window.devicePixelRatio || 1;
  while (cssW * px * cssH * px > MAX_PIXELS && px > 0.5) px *= 0.9;
  pad.dpr = px;
  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";
  canvas.width = Math.max(1, Math.round(cssW * px));
  canvas.height = Math.max(1, Math.round(cssH * px));
  redrawPad();
  updateZoomLabel(pad.zoom);
}

function drawStroke(ctx, s) {
  ctx.save();
  const a = Number(s.a);
  if (a > 0 && a < 1) {
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = "multiply";
  }
  ctx.strokeStyle = strokeStyleFor(ctx, s);
  ctx.lineWidth = Number(s.w) || 4;
  ctx.stroke(new Path2D(strokePath(s.p)));
  ctx.restore();
}

function redrawPad() {
  const canvas = padCanvasEl();
  const ctx = padCtx();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAD_W, ink.h);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  for (let y = RULE_GAP; y < ink.h; y += RULE_GAP) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(PAD_W, y);
    ctx.stroke();
  }
  ink.strokes.forEach((s) => drawStroke(ctx, s));
  if (pad.drawing) drawStroke(ctx, pad.drawing);
}

function scheduleRedraw() {
  if (pad.raf) return;
  pad.raf = requestAnimationFrame(() => {
    pad.raf = 0;
    redrawPad();
  });
}

function padPoint(e) {
  const rect = padCanvasEl().getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * PAD_W;
  const y = ((e.clientY - rect.top) / rect.height) * ink.h;
  return [round1(clamp(x, 0, PAD_W)), round1(clamp(y, 0, ink.h))];
}

/* zoom */

function clampZoom(z) {
  return clamp(Math.round(z * 100) / 100, 0.5, 3);
}

function previewZoom(z, cx, cy) {
  const canvas = padCanvasEl();
  const scroll = padScrollEl();
  const cr = canvas.getBoundingClientRect();
  const fx = (cx - cr.left) / cr.width;
  const fy = (cy - cr.top) / cr.height;
  const cssW = baseWidth() * z;
  canvas.style.width = cssW + "px";
  canvas.style.height = (ink.h / PAD_W) * cssW + "px";
  const nr = canvas.getBoundingClientRect();
  scroll.scrollLeft += nr.left + fx * nr.width - cx;
  scroll.scrollTop += nr.top + fy * nr.height - cy;
  updateZoomLabel(z);
}
