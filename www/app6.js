// Part 6 of 6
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

document.getElementById("noteDate").value = getTodayDate();
document.getElementById("termSelect").value = state.activeTerm;
applyUi();
updateEditorUI();
render();
