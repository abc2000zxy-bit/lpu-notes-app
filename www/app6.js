// Part 6 of 6: pen tools, viewer and start-up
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
      if (pad.pointerId !== null && pad.strokeType === "pen") return;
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
  pad.strokeType = e.pointerType;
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
  } else if (pad.style !== "ball") {
    pad.drawing.t = pad.style;
    if (pad.style === "pencil") pad.drawing.a = 0.8;
  }
  if (pad.drawing.a) {
    scheduleRedraw();
  } else {
    liveSegment(pt, [pt[0] + 0.1, pt[1], pt[2]]);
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
  const lastP = last[2] === undefined ? 0.5 : last[2];
  pt[2] = round2(lastP * 0.5 + pt[2] * 0.5);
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
  document.querySelectorAll("[data-style]").forEach((b) => {
    b.classList.toggle("active", b.dataset.style === pad.style);
  });
  const known = Array.from(document.querySelectorAll("[data-color]"))
    .some((b) => b.dataset.color === pad.color);
  document.getElementById("wheelBtn").classList.toggle("active", !known);
  renderStylePreviews();
  document.querySelectorAll("[data-tpl]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tpl === ink.tpl);
  });
  document.querySelectorAll("[data-bg]").forEach((b) => {
    b.classList.toggle("active", b.dataset.bg === ink.bg);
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

function setStyle(style) {
  pad.style = style;
  pad.tool = "pen";
  ui.style = style;
  saveUi();
  updatePadUI();
}

function setColor(color) {
  pad.color = color;
  if (pad.tool !== "pen" && pad.tool !== "marker") pad.tool = "pen";
  updatePadUI();
}

function setSize(size) {
  pad.size = size;
  if (pad.tool !== "pen" && pad.tool !== "marker") pad.tool = "pen";
  updatePadUI();
}

function setTemplate(tpl) {
  ink.tpl = tpl;
  ui.tpl = tpl;
  saveUi();
  redrawPad();
  updatePadUI();
  inkChanged();
}

function setPageColor(bg) {
  ink.bg = bg;
  ui.bg = bg;
  saveUi();
  redrawPad();
  updatePadUI();
  inkChanged();
}

function togglePenOnly() {
  pad.penOnly = !pad.penOnly;
  updatePadUI();
}

function toggleTools() {
  const hidden = document.getElementById("padTools").classList.toggle("collapsed");
  document.getElementById("toolsBtn").textContent = hidden ? "Show tools" : "Hide tools";
}

function padUndo() {
  if (undoStack.length === 0) return;
  redoStack.push(ink.strokes);
  ink.strokes = undoStack.pop();
  redrawPad();
  updatePadUI();
  inkChanged();
}

function padRedo() {
  if (redoStack.length === 0) return;
  undoStack.push(ink.strokes);
  ink.strokes = redoStack.pop();
  redrawPad();
  updatePadUI();
  inkChanged();
}

function padClear() {
  if (ink.strokes.length === 0) return;
  if (!confirm("Clear everything written on this page?")) return;
  pushUndoSnapshot(ink.strokes.slice());
  ink.strokes = [];
  redrawPad();
  inkChanged();
}

function padMoreSpace() {
  if (ink.h >= PAD_MAX_H) return;
  ink.h = Math.min(PAD_MAX_H, ink.h + 800);
  resizePad();
  const scroll = padScrollEl();
  scroll.scrollTop = scroll.scrollHeight;
  inkChanged();
}

function openPad() {
  document.getElementById("padOverlay").style.display = "flex";
  document.body.style.overflow = "hidden";
  pad.zoom = 1;
  resizePad();
  updatePadUI();
  const scroll = padScrollEl();
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
}

function closePad() {
  autoSave();
  document.getElementById("padOverlay").style.display = "none";
  document.body.style.overflow = "";
  pad.drawing = null;
  pad.pointerId = null;
  pad.pinch = null;
  pad.pan = null;
  pad.touches = {};
  renderInkPreview();
}

/* ---------- Viewer for saved handwriting (zoom in / out) ---------- */

function applyViewZoom() {
  document.getElementById("viewBox").style.width = viewer.zoom * 100 + "%";
  document.getElementById("viewZoomVal").textContent =
    Math.round(viewer.zoom * 100) + "%";
}

function openViewer(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note || !note.ink || !note.ink.strokes) return;
  viewer.zoom = 1;
  document.getElementById("viewBox").innerHTML = inkSvg(note.ink);
  document.getElementById("viewOverlay").style.display = "flex";
  document.body.style.overflow = "hidden";
  applyViewZoom();
  const scroll = document.getElementById("viewScroll");
  scroll.scrollTop = 0;
  scroll.scrollLeft = 0;
}

function viewZoom(dir) {
  viewer.zoom = clamp(viewer.zoom * (dir > 0 ? 1.25 : 0.8), 0.5, 5);
  applyViewZoom();
}

function viewFit() {
  viewer.zoom = 1;
  applyViewZoom();
}

function closeViewer() {
  document.getElementById("viewOverlay").style.display = "none";
  document.body.style.overflow = "";
}

/* ---------- Start up ---------- */

(function initPad() {
  const canvas = padCanvasEl();
  canvas.addEventListener("pointerdown", padDown);
  canvas.addEventListener("pointermove", padMove);
  canvas.addEventListener("pointerup", (e) => padEnd(e, false));
  canvas.addEventListener("pointercancel", (e) => padEnd(e, true));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  padScrollEl().addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom(pad.zoom * (e.deltaY < 0 ? 1.1 : 0.9), e.clientX, e.clientY);
    },
    { passive: false }
  );
  window.addEventListener("resize", () => {
    const overlay = document.getElementById("padOverlay");
    if (overlay.style.display !== "none") resizePad();
  });
})();

function render() {
  renderTabs();
  renderUnitFilter();
  renderNotes();
  renderInkPreview();
}

function fatal(msg) {
  console.error(msg);
  if (typeof showFatal === "function") showFatal(msg);
}

async function boot() {
  try {
    state = await loadStateAsync();
  } catch (e) {
    fatal("Could not load saved notes: " + e);
    dbBroken = true;
    state = readLegacyState() || freshState();
  }
  if (!state.activeTerm) state.activeTerm = "Term 1";
  document.getElementById("termSelect").value = state.activeTerm;
  try {
    render();
  } catch (e) {
    fatal("Could not draw the screen: " + e);
  }
  window.bootDone = true;
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist();
    }
  } catch (e) {
    console.error("Could not request persistent storage:", e);
  }
}

document.getElementById("noteDate").value = getTodayDate();
pad.style = ui.style || "ball";
renderStylePreviews();
applyUi();
updateEditorUI();
boot();
