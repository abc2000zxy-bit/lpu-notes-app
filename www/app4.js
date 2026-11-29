// Part 4 of 6: courses, tabs and note cards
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

function addSubject() {
  const input = document.getElementById("newSubjectInput");
  const raw = input.value.trim().toUpperCase();
  if (!raw) return;
  cancelEdit();

  if (!state.curriculum[state.activeTerm]) state.curriculum[state.activeTerm] = [];
  const termCourses = state.curriculum[state.activeTerm];

  if (termCourses.some((c) => c.code === raw)) {
    state.activeCourseCode = raw;
    input.value = "";
    saveState();
    render();
    return;
  }

  termCourses.push({ code: raw, title: "Elective / Custom Course" });
  state.activeCourseCode = raw;
  activeUnitFilter = "All";
  input.value = "";
  saveState();
  render();
}

function deleteSubject(code) {
  const msg = 'Remove "' + code + '" and delete its notes from ' + state.activeTerm + "?";
  if (!confirm(msg)) return;
  cancelEdit();

  state.curriculum[state.activeTerm] =
    state.curriculum[state.activeTerm].filter((c) => c.code !== code);
  state.notes =
    state.notes.filter((n) => !(n.term === state.activeTerm && n.subject === code));

  const remaining = state.curriculum[state.activeTerm];
  if (state.activeCourseCode === code) {
    state.activeCourseCode = remaining.length > 0 ? remaining[0].code : "";
  }
  saveState();
  render();
}

function renderUnitFilter() {
  const bar = document.getElementById("unitFilterBar");
  const units = [
    "All", "Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5", "Unit 6",
    "Lab / Practical"
  ];
  bar.innerHTML = "";
  units.forEach((u) => {
    const b = document.createElement("button");
    b.className = "unit-pill" + (activeUnitFilter === u ? " active" : "");
    b.textContent = u;
    b.onclick = () => setUnitFilter(u);
    bar.appendChild(b);
  });
}

function setUnitFilter(unit) {
  activeUnitFilter = unit;
  renderUnitFilter();
  renderNotes();
}

function editNote(id) {
  flushAutoSave();
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;

  editingNoteId = id;
  document.getElementById("noteTitle").value = note.title;
  document.getElementById("noteUnit").value = note.unit || "Unit 1";
  document.getElementById("noteExamTag").value = note.examTag || "Regular";
  document.getElementById("noteDate").value = note.date || getTodayDate();
  document.getElementById("noteContent").value = note.content;
  if (note.ink && note.ink.strokes) {
    ink = {
      h: note.ink.h || 1400,
      tpl: note.ink.tpl || "lined",
      bg: note.ink.bg || "#ffffff",
      strokes: note.ink.strokes.slice()
    };
  } else {
    ink = newInk();
  }
  undoStack = [];
  redoStack = [];
  renderInkPreview();
  updateEditorUI();
  setStatus("Editing · auto-save on");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function toggleStar(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;
  note.starred = !note.starred;
  saveState();
  renderNotes();
}

function togglePin(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;
  note.pinned = !note.pinned;
  saveState();
  renderNotes();
}

function toggleStarFilter() {
  showOnlyStarred = !showOnlyStarred;
  document
    .getElementById("filterStarredBtn")
    .classList.toggle("active", showOnlyStarred);
  renderNotes();
}

function deleteNote(id) {
  if (!confirm("Delete this note?")) return;
  if (editingNoteId === id) resetForm();
  state.notes = state.notes.filter((note) => note.id !== id);
  saveState();
  renderNotes();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function countWords(text) {
  const t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

function renderNotes() {
  const listEl = document.getElementById("notesList");
  const statsEl = document.getElementById("statsLine");
  const query = document.getElementById("searchInput").value.trim().toLowerCase();

  const courseNotes = state.notes.filter(
    (n) => n.term === state.activeTerm && n.subject === state.activeCourseCode
  );
  const inkCount = courseNotes.filter((n) => n.ink && n.ink.strokes).length;
  statsEl.textContent =
    courseNotes.length + " notes · " +
    courseNotes.filter((n) => n.starred).length + " starred · " +
    inkCount + " with handwriting";

  let filtered = courseNotes.slice();
  if (activeUnitFilter !== "All") {
    filtered = filtered.filter((n) => n.unit === activeUnitFilter);
  }
  if (showOnlyStarred) {
    filtered = filtered.filter((n) => n.starred);
  }
  if (query) {
    filtered = filtered.filter(
      (n) =>
        (n.title || "").toLowerCase().includes(query) ||
        (n.content || "").toLowerCase().includes(query) ||
        (n.unit && n.unit.toLowerCase().includes(query))
    );
  }
  filtered.sort((a, b) => {
    const p = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (p !== 0) return p;
    return ui.sort === "old" ? a.id - b.id : b.id - a.id;
  });

  if (filtered.length === 0) {
    listEl.innerHTML =
      '<p class="empty-state">No notes in <strong>' +
      escapeHtml(state.activeCourseCode) +
      "</strong> (" +
      escapeHtml(activeUnitFilter) +
      ").</p>";
    return;
  }

  listEl.innerHTML = filtered
    .map((note) => {
      const hasInk = note.ink && note.ink.strokes && note.ink.strokes.length;
      const inkMarkup = hasInk
        ? '<div class="note-ink" onclick="openViewer(' + note.id + ')">' +
          inkSvg(note.ink) + '<div class="ink-hint">Tap to zoom</div></div>'
        : "";
      const textMarkup = note.content
        ? '<p class="note-body">' + escapeHtml(note.content) + "</p>"
        : "";
      const examBadge =
        note.examTag && note.examTag !== "Regular"
          ? '<span class="badge badge-exam">' + escapeHtml(note.examTag) + "</span>"
          : "";
      const words = countWords(note.content);
      const wordBadge = words
        ? '<span class="badge badge-date">' + words + " words</span>"
        : "";
      const inkBadge = hasInk ? '<span class="badge badge-ink">handwritten</span>' : "";
      const cls = (note.starred ? " starred" : "") + (note.pinned ? " pinned" : "");
      return (
        '<article class="note-card' + cls + '">' +
        '<div class="note-header">' +
        '<h3 class="note-title">' + escapeHtml(note.title) + "</h3>" +
        '<div class="note-actions">' +
        '<button class="icon-btn btn-star" onclick="toggleStar(' + note.id + ')">' +
        (note.starred ? "★" : "☆") + "</button>" +
        '<button class="icon-btn btn-pin" onclick="togglePin(' + note.id + ')">' +
        (note.pinned ? "Unpin" : "Pin") + "</button>" +
        '<button class="icon-btn btn-edit" onclick="editNote(' + note.id + ')">' +
        "Edit</button>" +
        '<button class="icon-btn btn-delete" onclick="deleteNote(' + note.id + ')">' +
        "Delete</button>" +
        "</div></div>" +
        '<div class="badges">' +
        '<span class="badge badge-unit">' + escapeHtml(note.unit || "Unit 1") +
        "</span>" +
        examBadge +
        '<span class="badge badge-date">' + escapeHtml(note.date || "") + "</span>" +
        wordBadge +
        inkBadge +
        "</div>" +
        textMarkup +
        inkMarkup +
        "</article>"
      );
    })
    .join("");
}
