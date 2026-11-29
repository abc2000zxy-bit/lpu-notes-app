// Part 5 of 6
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
  pad.pinch = { d0: d, z0: pad.zoom, z: pad.zoom };
  pad.pan = null;
}

function movePinch() {
  const t = touchList();
  if (t.length < 2 || !pad.pinch) return;
  const d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y);
  const z = clampZoom((pad.pinch.z0 * d) / pad.pinch.d0);
  previewZoom(z, (t[0].x + t[1].x) / 2, (t[0].y + t[1].y) / 2);
  pad.pinch.z = z;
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
  ctx.lineWidth = pad.drawing.w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

/* pointer handling: pen/mouse/finger drawing, pan, pinch zoom */

function startPan(e) {
  const scroll = padScrollEl();
  pad.pan = {
    id: e.pointerId, x: e.clientX, y: e.clientY,
    left: scroll.scrollLeft, top: scroll.scrollTop
  };
}

function cancelStroke() {
  if (pad.activeTool === "eraser") {
    if (pad.erased) {
      pushUndoSnapshot(pad.eraseSnapshot);
      inkChanged();
    }
  } else {
    pad.drawing = null;
  }
  pad.pointerId = null;
  redrawPad();
}

function padDown(e) {
  const canvas = padCanvasEl();
  e.preventDefault();
  if (e.pointerType === "touch") {
    pad.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (touchList().length >= 2) {
      if (pad.pointerId !== null) cancelStroke();
      if (!pad.pinch) startPinch();
      return;
    }
    if (pad.tool === "hand" || pad.penOnly) {
      startPan(e);
      return;
    }
  } else if (pad.tool === "hand") {
    canvas.setPointerCapture(e.pointerId);
    startPan(e);
    return;
  }
  if (pad.pointerId !== null || pad.pinch) return;
  canvas.setPointerCapture(e.pointerId);
  pad.pointerId = e.pointerId;
  const pt = padPoint(e);
  const eraserEnd = e.pointerType === "pen" && (e.buttons & 32) !== 0;
  pad.activeTool = pad.tool === "eraser" || eraserEnd ? "eraser" : pad.tool;
  if (pad.activeTool === "eraser") {
    pad.erased = false;
    pad.eraseSnapshot = ink.strokes.slice();
    eraseAt(pt);
    return;
  }
  const marker = pad.activeTool === "marker";
  pad.drawing = { c: pad.color, w: marker ? 24 : pad.size, p: [pt] };
  if (marker) {
    pad.drawing.a = 0.35;
    scheduleRedraw();
  } else {
    liveSegment(pt, [pt[0] + 0.1, pt[1]]);
  }
}

function padAddPoint(pt) {
  if (pad.activeTool === "eraser") {
    eraseAt(pt);
    return;
  }
  const d = pad.drawing;
  if (!d) return;
  const last = d.p[d.p.length - 1];
  if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 1.5) return;
  d.p.push(pt);
  if (d.a) scheduleRedraw();
  else liveSegment(last, pt);
}

function padMove(e) {
  if (e.pointerType === "touch" && pad.touches[e.pointerId]) {
    pad.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
  }
  if (pad.pinch) {
    e.preventDefault();
    movePinch();
    return;
  }
  if (pad.pan && e.pointerId === pad.pan.id) {
    const scroll = padScrollEl();
    scroll.scrollLeft = pad.pan.left - (e.clientX - pad.pan.x);
    scroll.scrollTop = pad.pan.top - (e.clientY - pad.pan.y);
    return;
  }
  if (e.pointerId !== pad.pointerId) return;
  e.preventDefault();
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  (list.length ? list : [e]).forEach((ev) => padAddPoint(padPoint(ev)));
}

function padEnd(e, cancelled) {
  if (e.pointerType === "touch") delete pad.touches[e.pointerId];
  if (pad.pinch) {
    if (touchList().length < 2) endPinch();
    return;
  }
  if (pad.pan && e.pointerId === pad.pan.id) {
    pad.pan = null;
    return;
  }
  if (e.pointerId !== pad.pointerId) return;
  pad.pointerId = null;
  if (pad.activeTool === "eraser") {
    if (pad.erased) {
      pushUndoSnapshot(pad.eraseSnapshot);
      inkChanged();
    }
    return;
  }
  if (pad.drawing && !cancelled) {
    pushUndoSnapshot(ink.strokes.slice());
    ink.strokes.push(pad.drawing);
    inkChanged();
  }
  pad.drawing = null;
  redrawPad();
}

/* toolbar */

function updatePadUI() {
  document.querySelectorAll("[data-tool]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tool === pad.tool);
  });
  document.querySelectorAll("[data-color]").forEach((b) => {
    b.classList.toggle("active", b.dataset.color === pad.color);
  });
  document.querySelectorAll("[data-size]").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.size) === pad.size);
  });
  const penBtn = document.getElementById("penOnlyBtn");
  penBtn.textContent = "Pen only: " + (pad.penOnly ? "ON" : "OFF");
  penBtn.classList.toggle("active", pad.penOnly);
  document.getElementById("undoBtn").disabled = undoStack.length === 0;
  document.getElementById("redoBtn").disabled = redoStack.length === 0;
}

function setTool(tool) {
  pad.tool = tool;
  updatePadUI();
}
