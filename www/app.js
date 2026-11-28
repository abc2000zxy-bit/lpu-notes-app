const STORAGE_KEY = "lpu_robotics_notes_all_sems_v1";

const DEFAULT_CURRICULUM = {
  "Term 1": [
    { code: "CHE110", title: "Environmental Studies" },
    { code: "CSE111", title: "Orientation to Computing" },
    { code: "ECE112", title: "Hands on Robotics Laboratory" },
    { code: "ECE131", title: "Basic Electrical and Electronics Engineering" },
    { code: "ECE132", title: "Basic Electrical and Electronics Engineering Laboratory" },
    { code: "ECE181", title: "Introduction to Python" },
    { code: "MEC136", title: "Engineering Drawing with AutoCAD" },
    { code: "MEC139", title: "Design Fabrication Lab" },
    { code: "MTH165", title: "Mathematics for Engineers" }
  ],
  "Term 2": [
    { code: "CSE101", title: "Computer Programming" },
    { code: "ECE182", title: "Electronics for Robots" },
    { code: "ECE213", title: "Digital Electronics" },
    { code: "ECE233", title: "Digital Logic Design Lab" },
    { code: "INT306", title: "Database Management Systems" },
    { code: "MTH166", title: "Differential Equations and Vector Calculus" },
    { code: "PHY109", title: "Engineering Physics" },
    { code: "LE_BASKET_1", title: "Language Elective 1" }
  ],
  "Term 3": [
    { code: "CSE205", title: "Data Structures and Algorithms" },
    { code: "CSE252", title: "Introduction to AI and Machine Learning" },
    { code: "CSE253", title: ".NET Programming" },
    { code: "ECE183", title: "Mathematics for Robotics" },
    { code: "ECE244", title: "Elements of Robotics" },
    { code: "ECE245", title: "Elements of Robotics Laboratory" },
    { code: "ECE246", title: "Sensors for Robotics" },
    { code: "GEN231", title: "Community Development Project" },
    { code: "LE_BASKET_2", title: "Language Elective 2" }
  ],
  "Term 4": [
    { code: "CSE258", title: "Introduction to Machine Vision" },
    { code: "CSE260", title: "Elements of Robotics and AI Integration" },
    { code: "CSE316", title: "Operating Systems" },
    { code: "CSE325", title: "Operating Systems Laboratory" },
    { code: "ECE305", title: "Control Systems" },
    { code: "ECE310", title: "Fundamentals of Microprocessors and Microcontrollers" },
    { code: "ECE322", title: "Microcontroller and Applications Laboratory" },
    { code: "ECE325", title: "Control System Laboratory" },
    { code: "MEC219", title: "Theory of Machines" }
  ],
  "Term 5": [
    { code: "CSE398", title: "Deep Learning for Robotics" },
    { code: "CSE399", title: "Reinforcement Learning for Robotics" },
    { code: "ECE247", title: "Robot Kinematics and Dynamics" },
    { code: "ECE327", title: "Soft Computing Techniques for Robotics" },
    { code: "ECE400", title: "Seminar on Industrial Training" },
    { code: "OM_BASKET_1", title: "Open Minor / Open Elective 1" },
    { code: "LE_BASKET_3", title: "Language Elective 3" }
  ],
  "Term 6": [
    { code: "ECE248", title: "Robotic Actuators" },
    { code: "ECE489", title: "PLC and SCADA" },
    { code: "INT380", title: "Natural Language Processing for Robotics" },
    { code: "INT381", title: "Advanced Computer Vision" },
    { code: "INT382", title: "Edge Computing" },
    { code: "PES390", title: "Soft Skills" },
    { code: "OM_BASKET_2", title: "Open Minor / Open Elective 2" }
  ],
  "Term 7": [
    { code: "CSE339", title: "Capstone Project-I" },
    { code: "CSE454", title: "Artificial Intelligence for Robot Autonomy" },
    { code: "CSE460", title: "Advanced Robot Perception" },
    { code: "CSE496", title: "Foundations of Indian Knowledge Systems" },
    { code: "ELE318", title: "Power Electronics and Drives" },
    { code: "OM_BASKET_3", title: "Open Minor / Open Elective 3" },
    { code: "ECE501A", title: "Industry Co-op Project-1 (Internship Option)" }
  ],
  "Term 8": [
    { code: "CSE439", title: "Capstone Project-II" },
    { code: "CSE463", title: "Swarm Robotics and Multi-Agent Systems" },
    { code: "CSE464", title: "Advanced Motion Planning and Path Optimization" },
    { code: "OM_BASKET_4", title: "Open Minor / Open Elective 4" },
    { code: "TE_BASKET_1", title: "Training Elective 1 (Internship Option)" }
  ]
};

function loadState() {
  const fresh = {
    activeTerm: "Term 1",
    activeCourseCode: "CHE110",
    curriculum: DEFAULT_CURRICULUM,
    notes: []
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.curriculum && Array.isArray(saved.notes)) return saved;
  } catch (e) {
    console.error("Could not read saved notes:", e);
  }
  return fresh;
}

let state = loadState();
let editingNoteId = null;
let showOnlyStarred = false;
let activeUnitFilter = "All";

const PAD_W = 1000;
const PAD_MAX_H = 6000;
const RULE_GAP = 60;

let ink = { strokes: [], h: 1400 };
let undoStack = [];
let pad = {
  tool: "pen", color: "#111827", size: 5, penOnly: false, scale: 1, dpr: 1,
  drawing: null, pointerId: null, activeTool: "pen", erased: false,
  eraseSnapshot: null, scrollPtr: null
};

function getTodayDate() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().split("T")[0];
}

document.getElementById("noteDate").value = getTodayDate();
document.getElementById("termSelect").value = state.activeTerm;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Could not save notes:", e);
    alert("Could not save. Phone storage may be full.");
  }
}

function changeTerm(newTerm) {
  state.activeTerm = newTerm;
  const termCourses = state.curriculum[newTerm] || [];
  state.activeCourseCode = termCourses.length > 0 ? termCourses[0].code : "";
  activeUnitFilter = "All";
  cancelEdit();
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
      state.activeCourseCode = course.code;
      activeUnitFilter = "All";
      cancelEdit();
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

function saveNote() {
  const titleInput = document.getElementById("noteTitle");
  const unitInput = document.getElementById("noteUnit");
  const examInput = document.getElementById("noteExamTag");
  const dateInput = document.getElementById("noteDate");
  const contentInput = document.getElementById("noteContent");

  const title = titleInput.value.trim();
  const unit = unitInput.value;
  const examTag = examInput.value;
  const date = dateInput.value || getTodayDate();
  const content = contentInput.value.trim();

  const hasInk = ink.strokes.length > 0;
  if (!title && !content && !hasInk) return;
  const inkData = hasInk ? { h: ink.h, strokes: ink.strokes.slice() } : null;

  if (editingNoteId) {
    const index = state.notes.findIndex((n) => n.id === editingNoteId);
    if (index !== -1) {
      state.notes[index].title = title || "Untitled Lecture";
      state.notes[index].unit = unit;
      state.notes[index].examTag = examTag;
      state.notes[index].date = date;
      state.notes[index].content = content;
      state.notes[index].ink = inkData;
    }
    cancelEdit();
  } else {
    state.notes.unshift({
      id: Date.now(),
      term: state.activeTerm,
      subject: state.activeCourseCode,
      title: title || "Untitled Lecture",
      unit: unit,
      examTag: examTag,
      date: date,
      content: content,
      ink: inkData,
      starred: examTag !== "Regular"
    });
    titleInput.value = "";
    contentInput.value = "";
    dateInput.value = getTodayDate();
    resetInk();
  }

  saveState();
  renderNotes();
}

function editNote(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;

  editingNoteId = id;
  document.getElementById("noteTitle").value = note.title;
  document.getElementById("noteUnit").value = note.unit || "Unit 1";
  document.getElementById("noteExamTag").value = note.examTag || "Regular";
  document.getElementById("noteDate").value = note.date || getTodayDate();
  document.getElementById("noteContent").value = note.content;
  if (note.ink && note.ink.strokes) {
    ink = { h: note.ink.h || 1400, strokes: note.ink.strokes.slice() };
  } else {
    ink = { strokes: [], h: 1400 };
  }
  undoStack = [];
  renderInkPreview();
  document.getElementById("saveBtn").textContent = "Update Note";
  document.getElementById("cancelEditBtn").style.display = "inline-block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cancelEdit() {
  editingNoteId = null;
  document.getElementById("noteTitle").value = "";
  document.getElementById("noteUnit").value = "Unit 1";
  document.getElementById("noteExamTag").value = "Regular";
  document.getElementById("noteDate").value = getTodayDate();
  document.getElementById("noteContent").value = "";
  resetInk();
  document.getElementById("saveBtn").textContent = "Save Note";
  document.getElementById("cancelEditBtn").style.display = "none";
}

function toggleStar(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;
  note.starred = !note.starred;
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
  state.notes = state.notes.filter((note) => note.id !== id);
  if (editingNoteId === id) cancelEdit();
  saveState();
  renderNotes();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function renderNotes() {
  const listEl = document.getElementById("notesList");
  const query = document.getElementById("searchInput").value.trim().toLowerCase();

  let filtered = state.notes.filter(
    (n) => n.term === state.activeTerm && n.subject === state.activeCourseCode
  );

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
        ? '<div class="note-ink">' + inkSvg(note.ink) + "</div>"
        : "";
      const textMarkup = note.content
        ? '<p class="note-body">' + escapeHtml(note.content) + "</p>"
        : "";
      const examBadge =
        note.examTag && note.examTag !== "Regular"
          ? '<span class="badge badge-exam">' + escapeHtml(note.examTag) + "</span>"
          : "";
      return (
        '<article class="note-card ' + (note.starred ? "starred" : "") + '">' +
        '<div class="note-header">' +
        '<h3 class="note-title">' + escapeHtml(note.title) + "</h3>" +
        '<div class="note-actions">' +
        '<button class="icon-btn btn-star" onclick="toggleStar(' + note.id + ')">' +
        (note.starred ? "★" : "☆") + "</button>" +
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
        "</div>" +
        textMarkup +
        inkMarkup +
        "</article>"
      );
    })
    .join("");
}

/* ---------- Pen / handwriting pad ---------- */

function resetInk() {
  ink = { strokes: [], h: 1400 };
  undoStack = [];
  renderInkPreview();
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function safeColor(c) {
  return /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#111827";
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
  let out = '<svg class="ink-svg" viewBox="0 0 ' + PAD_W + " " + h + '">';
  out += '<rect width="' + PAD_W + '" height="' + h + '" fill="#ffffff"/>';
  for (let y = RULE_GAP; y < h; y += RULE_GAP) {
    out += '<line x1="0" x2="' + PAD_W + '" y1="' + y + '" y2="' + y +
      '" stroke="#e2e8f0" stroke-width="2"/>';
  }
  data.strokes.forEach((s) => {
    out += '<path d="' + strokePath(s.p) + '" fill="none" stroke="' +
      safeColor(s.c) + '" stroke-width="' + (Number(s.w) || 4) +
      '" stroke-linecap="round" stroke-linejoin="round"/>';
  });
  return out + "</svg>";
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

function padCanvasEl() {
  return document.getElementById("padCanvas");
}

function padCtx() {
  const canvas = padCanvasEl();
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / PAD_W, 0, 0, canvas.height / ink.h, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return ctx;
}

function resizePad() {
  const canvas = padCanvasEl();
  const scroll = document.getElementById("padScroll");
  const cssW = Math.max(200, scroll.clientWidth - 16);
  pad.scale = cssW / PAD_W;
  pad.dpr = window.devicePixelRatio || 1;
  const cssH = Math.round(ink.h * pad.scale);
  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";
  canvas.width = Math.round(cssW * pad.dpr);
  canvas.height = Math.round(cssH * pad.dpr);
  redrawPad();
}

function drawStroke(ctx, s) {
  ctx.strokeStyle = safeColor(s.c);
  ctx.lineWidth = Number(s.w) || 4;
  ctx.stroke(new Path2D(strokePath(s.p)));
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

function padPoint(e) {
  const rect = padCanvasEl().getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * PAD_W;
  const y = ((e.clientY - rect.top) / rect.height) * ink.h;
  return [
    round1(Math.min(PAD_W, Math.max(0, x))),
    round1(Math.min(ink.h, Math.max(0, y)))
  ];
}

function distToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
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

function pushUndoSnapshot(snap) {
  undoStack.push(snap);
  if (undoStack.length > 60) undoStack.shift();
  updatePadUI();
}

function liveSegment(a, b) {
  const ctx = padCtx();
  ctx.strokeStyle = safeColor(pad.drawing.c);
  ctx.lineWidth = pad.drawing.w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function padDown(e) {
  if (pad.tool === "hand" || pad.pointerId !== null || pad.scrollPtr) return;
  const canvas = padCanvasEl();
  if (pad.penOnly && e.pointerType === "touch") {
    const scroll = document.getElementById("padScroll");
    canvas.setPointerCapture(e.pointerId);
    pad.scrollPtr = { id: e.pointerId, y: e.clientY, top: scroll.scrollTop };
    return;
  }
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  pad.pointerId = e.pointerId;
  const pt = padPoint(e);
  const eraserEnd = e.pointerType === "pen" && (e.buttons & 32) !== 0;
  pad.activeTool = pad.tool === "eraser" || eraserEnd ? "eraser" : "pen";
  if (pad.activeTool === "eraser") {
    pad.erased = false;
    pad.eraseSnapshot = ink.strokes.slice();
    eraseAt(pt);
  } else {
    pad.drawing = { c: pad.color, w: pad.size, p: [pt] };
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
  liveSegment(last, pt);
}

function padMove(e) {
  if (pad.scrollPtr && e.pointerId === pad.scrollPtr.id) {
    const scroll = document.getElementById("padScroll");
    scroll.scrollTop = pad.scrollPtr.top - (e.clientY - pad.scrollPtr.y);
    return;
  }
  if (e.pointerId !== pad.pointerId) return;
  e.preventDefault();
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  (list.length ? list : [e]).forEach((ev) => padAddPoint(padPoint(ev)));
}

function padUp(e) {
  if (pad.scrollPtr && e.pointerId === pad.scrollPtr.id) {
    pad.scrollPtr = null;
    return;
  }
  if (e.pointerId !== pad.pointerId) return;
  pad.pointerId = null;
  if (pad.activeTool === "eraser") {
    if (pad.erased) pushUndoSnapshot(pad.eraseSnapshot);
  } else if (pad.drawing) {
    pushUndoSnapshot(ink.strokes.slice());
    ink.strokes.push(pad.drawing);
    pad.drawing = null;
    redrawPad();
  }
}

function padCancel(e) {
  if (pad.scrollPtr && e.pointerId === pad.scrollPtr.id) {
    pad.scrollPtr = null;
    return;
  }
  if (e.pointerId !== pad.pointerId) return;
  pad.pointerId = null;
  if (pad.activeTool === "eraser") {
    if (pad.erased) pushUndoSnapshot(pad.eraseSnapshot);
  } else {
    pad.drawing = null;
  }
  redrawPad();
}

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
  padCanvasEl().style.touchAction = pad.tool === "hand" ? "pan-y" : "none";
}

function setTool(tool) {
  pad.tool = tool;
  updatePadUI();
}

function setColor(color) {
  pad.color = color;
  pad.tool = "pen";
  updatePadUI();
}

function setSize(size) {
  pad.size = size;
  pad.tool = "pen";
  updatePadUI();
}

function togglePenOnly() {
  pad.penOnly = !pad.penOnly;
  updatePadUI();
}

function padUndo() {
  if (undoStack.length === 0) return;
  ink.strokes = undoStack.pop();
  redrawPad();
  updatePadUI();
}

function padClear() {
  if (ink.strokes.length === 0) return;
  if (!confirm("Clear everything written on this page?")) return;
  pushUndoSnapshot(ink.strokes.slice());
  ink.strokes = [];
  redrawPad();
}

function padMoreSpace() {
  if (ink.h >= PAD_MAX_H) return;
  ink.h = Math.min(PAD_MAX_H, ink.h + 800);
  resizePad();
  const scroll = document.getElementById("padScroll");
  scroll.scrollTop = scroll.scrollHeight;
}

function openPad() {
  document.getElementById("padOverlay").style.display = "flex";
  document.body.style.overflow = "hidden";
  resizePad();
  updatePadUI();
  document.getElementById("padScroll").scrollTop = 0;
}

function closePad() {
  document.getElementById("padOverlay").style.display = "none";
  document.body.style.overflow = "";
  pad.drawing = null;
  pad.pointerId = null;
  renderInkPreview();
}

(function initPad() {
  const canvas = padCanvasEl();
  canvas.addEventListener("pointerdown", padDown);
  canvas.addEventListener("pointermove", padMove);
  canvas.addEventListener("pointerup", padUp);
  canvas.addEventListener("pointercancel", padCancel);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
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

render();
