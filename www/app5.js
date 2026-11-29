// Part 5 of 6: pen pad drawing, zoom and pinch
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
  if (isOutline(s)) {
    ctx.fillStyle = strokeStyleFor(ctx, s);
    ctx.fill(new Path2D(outlinePath(s)));
  } else {
    ctx.strokeStyle = strokeStyleFor(ctx, s);
    ctx.lineWidth = Number(s.w) || 4;
    ctx.stroke(new Path2D(strokePath(s.p)));
  }
  ctx.restore();
}

function redrawPad() {
  const canvas = padCanvasEl();
  const ctx = padCtx();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  drawPage(ctx, ink.tpl, ink.bg, ink.h);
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

function pressureOf(e) {
  if (e.pointerType !== "pen") return 0.5;
  return e.pressure > 0 ? round2(e.pressure) : 0.5;
}

function padPoint(e) {
  const rect = padCanvasEl().getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * PAD_W;
  const y = ((e.clientY - rect.top) / rect.height) * ink.h;
  return [round1(clamp(x, 0, PAD_W)), round1(clamp(y, 0, ink.h)), pressureOf(e)];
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

function setZoom(z, cx, cy) {
  z = clampZoom(z);
  if (cx === undefined) {
    const r = padScrollEl().getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
  }
  previewZoom(z, cx, cy);
  pad.zoom = z;
  resizePad();
}

function zoomStep(dir) {
  setZoom(pad.zoom * (dir > 0 ? 1.25 : 0.8));
}

function zoomFit() {
  setZoom(1);
}

function touchList() {
  return Object.keys(pad.touches).map((k) => pad.touches[k]);
}

function startPinch() {
  const t = touchList();
  const d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
  pad.pinch = {
    d0: d, z0: pad.zoom, z: pad.zoom, engaged: false,
    mx: (t[0].x + t[1].x) / 2, my: (t[0].y + t[1].y) / 2
  };
  pad.pan = null;
}

function movePinch() {
  const t = touchList();
  if (t.length < 2 || !pad.pinch) return;
  const pc = pad.pinch;
  const mx = (t[0].x + t[1].x) / 2;
  const my = (t[0].y + t[1].y) / 2;
  const ratio = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) / pc.d0;
  if (!pc.engaged && Math.abs(ratio - 1) > 0.08) pc.engaged = true;
  const z = pc.engaged ? clampZoom(pc.z0 * ratio) : pc.z0;
  previewZoom(z, mx, my);
  const scroll = padScrollEl();
  scroll.scrollLeft -= mx - pc.mx;
  scroll.scrollTop -= my - pc.my;
  pc.mx = mx;
  pc.my = my;
  pc.z = z;
}

function endPinch() {
  pad.zoom = clampZoom(pad.pinch.z);
  pad.pinch = null;
  resizePad();
}

/* erasing and undo */

function distToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function strokeHit(s, pt, radius) {
  if (s.p.length === 1) {
    return Math.hypot(s.p[0][0] - pt[0], s.p[0][1] - pt[1]) <= radius;
  }
  for (let i = 0; i < s.p.length - 1; i++) {
    if (distToSegment(pt, s.p[i], s.p[i + 1]) <= radius) return true;
  }
  return false;
}

function eraseAt(pt) {
  const before = ink.strokes.length;
  ink.strokes = ink.strokes.filter((s) => !strokeHit(s, pt, 20 + s.w / 2));
  if (ink.strokes.length !== before) {
    pad.erased = true;
    redrawPad();
  }
}

function inkChanged() {
  scheduleAutoSave();
}

function pushUndoSnapshot(snap) {
  undoStack.push(snap);
  if (undoStack.length > 60) undoStack.shift();
  redoStack = [];
  updatePadUI();
}

function liveSegment(a, b) {
  const ctx = padCtx();
  ctx.strokeStyle = strokeStyleFor(ctx, pad.drawing);
  const t = pad.drawing.t;
  ctx.lineWidth = t ? segWidth(t, pad.drawing.w, b[2], a, b) : pad.drawing.w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

/* pointer handling: pen/mouse/finger drawing, pan, pinch zoom */
