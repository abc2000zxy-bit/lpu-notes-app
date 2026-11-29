// Part 2 of 6
function toggleSettings() {
  const panel = document.getElementById("settingsPanel");
  panel.style.display = panel.style.display === "none" ? "block" : "none";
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.error("Could not save notes:", e);
    if (!storageWarned) {
      storageWarned = true;
      alert("Could not save. Phone storage may be full.");
    }
    return false;
  }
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
  const inkData = hasInk ? { h: ink.h, strokes: ink.strokes.slice() } : null;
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
  const ok = saveState();
  setStatus(ok ? "✓ Saved " + nowTime() : "⚠ Not saved");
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

/* ---------- Courses, tabs, notes ---------- */

function changeTerm(newTerm) {
  cancelEdit();
  state.activeTerm = newTerm;
  const termCourses = state.curriculum[newTerm] || [];
  state.activeCourseCode = termCourses.length > 0 ? termCourses[0].code : "";
  activeUnitFilter = "All";
  saveState();
  render();
}

function renderTabs() {
  const tabsEl = document.getElementById("tabs");
  const bannerEl = document.getElementById("activeCourseBanner");
  const termCourses = state.curriculum[state.activeTerm] || [];
  tabsEl.innerHTML = "";

  termCourses.forEach((course) => {
    const chip = document.createElement("div");
    const isActive = course.code === state.activeCourseCode;
    chip.className = "tab-chip" + (isActive ? " active" : "");

    const btn = document.createElement("button");
    btn.className = "tab-btn";
    btn.textContent = course.code;
    btn.onclick = () => {
      cancelEdit();
      state.activeCourseCode = course.code;
      activeUnitFilter = "All";
      saveState();
      render();
    };
    chip.appendChild(btn);

    if (termCourses.length > 1) {
      const delBtn = document.createElement("button");
      delBtn.className = "tab-del";
      delBtn.textContent = "×";
      delBtn.title = "Remove course";
      delBtn.onclick = (e) => {
        e.stopPropagation();
        deleteSubject(course.code);
      };
      chip.appendChild(delBtn);
    }
    tabsEl.appendChild(chip);
  });

  const activeObj = termCourses.find((c) => c.code === state.activeCourseCode);
  if (activeObj) {
    bannerEl.style.display = "block";
    bannerEl.textContent =
      state.activeTerm + " • " + activeObj.code + ": " + activeObj.title;
  } else {
    bannerEl.style.display = "none";
  }
}
