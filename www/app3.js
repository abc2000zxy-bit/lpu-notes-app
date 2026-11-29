// Part 3 of 6: state, settings, backup, save and auto-save
let state = freshState();
let ui = loadUi();
let editingNoteId = null;
let showOnlyStarred = false;
let activeUnitFilter = "All";
let autoTimer = null;
let storageWarned = false;

const PAD_W = 1000;
const PAD_MAX_H = 6000;
const RULE_GAP = 60;
const GRID_GAP = 50;
const LINE_COL = "#d9e0ea";
const PAGE_COLORS = ["#ffffff", "#fffbeb", "#ecfdf5", "#eff6ff"];
const MAX_PIXELS = 12000000;

let ink = newInk();
let undoStack = [];
let redoStack = [];
let svgSeq = 0;
let viewer = { zoom: 1 };
let pad = {
  tool: "pen", style: "ball", color: "#111827", size: 5, penOnly: false,
  zoom: 1, scale: 1,
  dpr: 1, drawing: null, pointerId: null, activeTool: "pen", erased: false,
  eraseSnapshot: null, pan: null, touches: {}, pinch: null, raf: 0
};

function getTodayDate() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().split("T")[0];
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

/* ---------- Settings: theme, dark mode, text size, sort, backup ---------- */

function saveUi() {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(ui));
  } catch (e) {
    console.error("Could not save settings:", e);
  }
}

function applyUi() {
  const root = document.documentElement;
  root.setAttribute("data-theme", ui.theme);
  root.setAttribute("data-dark", ui.dark ? "1" : "0");
  root.style.setProperty("--fs", ui.fs + "px");
  document.getElementById("darkBtn").textContent = "Dark: " + (ui.dark ? "ON" : "OFF");
  document.getElementById("fontVal").textContent = ui.fs;
  document.getElementById("sortSelect").value = ui.sort;
  document.querySelectorAll(".theme-dot").forEach((b) => {
    b.classList.toggle("active", b.dataset.name === ui.theme);
  });
}

function toggleSettings() {
  const panel = document.getElementById("settingsPanel");
  panel.style.display = panel.style.display === "none" ? "block" : "none";
  if (panel.style.display === "block") updateStorageInfo();
}

function setTheme(name) {
  ui.theme = name;
  saveUi();
  applyUi();
}

function toggleDark() {
  ui.dark = !ui.dark;
  saveUi();
  applyUi();
}

function changeFont(delta) {
  ui.fs = clamp(ui.fs + delta, 12, 24);
  saveUi();
  applyUi();
}

function setSort(value) {
  ui.sort = value;
  saveUi();
  renderNotes();
}

function backupCopy() {
  const text = JSON.stringify({ app: "lpu-notes", version: 2, state: state });
  const box = document.getElementById("backupBox");
  const msg = document.getElementById("backupMsg");
  box.style.display = "block";
  box.value = text;
  box.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch (e) {
    copied = false;
  }
  msg.textContent = copied
    ? "Backup copied. Paste it into a safe chat or file."
    : "Select all text in the box and copy it.";
  document.getElementById("restoreGo").style.display = "none";
}

function showRestore() {
  const box = document.getElementById("backupBox");
  box.style.display = "block";
  box.value = "";
  document.getElementById("restoreGo").style.display = "inline-block";
  document.getElementById("backupMsg").textContent =
    "Paste your backup text, then tap Restore now.";
}

function restoreBackup() {
  const msg = document.getElementById("backupMsg");
  let data = null;
  try {
    data = JSON.parse(document.getElementById("backupBox").value);
  } catch (e) {
    msg.textContent = "That is not valid backup text.";
    return;
  }
  const next = data && data.state ? data.state : data;
  if (!next || !next.curriculum || !Array.isArray(next.notes)) {
    msg.textContent = "That backup is missing notes or courses.";
    return;
  }
  if (!confirm("Replace all notes on this phone with the backup?")) return;
  clearTimeout(autoTimer);
  autoTimer = null;
  state = next;
  state.activeTerm = state.activeTerm || "Term 1";
  saveState();
  resetForm();
  document.getElementById("termSelect").value = state.activeTerm;
  render();
  msg.textContent = "Restored " + state.notes.length + " notes.";
}

/* ---------- Saving and auto-save ---------- */

function saveState() {
  writeChain = writeChain.then(async () => {
    const db = await openDb();
    let ok = false;
    if (db && !dbBroken) ok = await idbPut(db, "state", state);
    if (!ok) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        ok = true;
      } catch (e) {
        console.error("Could not save notes:", e);
      }
    }
    if (!ok && !storageWarned) {
      storageWarned = true;
      alert("Could not save. Phone storage may be full.");
    }
    return ok;
  });
  return writeChain;
}

async function updateStorageInfo() {
  const el = document.getElementById("storageInfo");
  await openDb();
  const big = dbOpen && !dbBroken;
  let text = "Storage: " + (big ? "IndexedDB (large)" : "browser storage (limited)");
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      text += " · used " + (est.usage / 1048576).toFixed(1) + " MB";
    }
  } catch (e) {
    console.error("Could not read storage size:", e);
  }
  el.textContent = text;
}

function setStatus(msg) {
  ["saveStatus", "padStatus"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
  });
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function readForm() {
  return {
    title: document.getElementById("noteTitle").value.trim(),
    unit: document.getElementById("noteUnit").value,
    examTag: document.getElementById("noteExamTag").value,
    date: document.getElementById("noteDate").value || getTodayDate(),
    content: document.getElementById("noteContent").value.trim()
  };
}

function updateEditorUI() {
  document.getElementById("saveBtn").textContent = editingNoteId
    ? "✓ Done · start new note"
    : "✓ Save note";
}

function scheduleAutoSave() {
  setStatus("Saving...");
  clearTimeout(autoTimer);
  autoTimer = setTimeout(autoSave, 700);
}

function autoSave() {
  clearTimeout(autoTimer);
  autoTimer = null;
  const f = readForm();
  const hasInk = ink.strokes.length > 0;
  let note = editingNoteId ? state.notes.find((n) => n.id === editingNoteId) : null;
  if (!note && !f.title && !f.content && !hasInk) {
    setStatus("Auto-save on");
    return;
  }
  const inkData = hasInk
    ? { h: ink.h, tpl: ink.tpl, bg: ink.bg, strokes: ink.strokes.slice() }
    : null;
  if (note) {
    note.title = f.title || "Untitled Lecture";
    note.unit = f.unit;
    note.examTag = f.examTag;
    note.date = f.date;
    note.content = f.content;
    note.ink = inkData;
  } else {
    note = {
      id: Date.now(),
      term: state.activeTerm,
      subject: state.activeCourseCode,
      title: f.title || "Untitled Lecture",
      unit: f.unit,
      examTag: f.examTag,
      date: f.date,
      content: f.content,
      ink: inkData,
      starred: f.examTag !== "Regular",
      pinned: false
    };
    state.notes.unshift(note);
    editingNoteId = note.id;
  }
  saveState().then((ok) => {
    if (autoTimer) return;
    setStatus(ok ? "✓ Saved " + nowTime() : "⚠ Not saved");
  });
  updateEditorUI();
  renderNotes();
}

function flushAutoSave() {
  if (autoTimer) autoSave();
}

function resetForm() {
  clearTimeout(autoTimer);
  autoTimer = null;
  editingNoteId = null;
  document.getElementById("noteTitle").value = "";
  document.getElementById("noteUnit").value = "Unit 1";
  document.getElementById("noteExamTag").value = "Regular";
  document.getElementById("noteDate").value = getTodayDate();
  document.getElementById("noteContent").value = "";
  resetInk();
  updateEditorUI();
  setStatus("Auto-save on");
}

function cancelEdit() {
  flushAutoSave();
  resetForm();
}

function saveNote() {
  autoSave();
  resetForm();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushAutoSave();
});
window.addEventListener("pagehide", flushAutoSave);
