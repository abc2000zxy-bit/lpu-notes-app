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
    { code: "CSE252", title: "Introduction to Artificial Intelligence and Machine Learning" },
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

function getTodayDate() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];
}

document.getElementById("noteDate").value = getTodayDate();
document.getElementById("termSelect").value = state.activeTerm;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Could not save notes:", e);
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
    chip.className = "tab-chip" + (course.code === state.activeCourseCode ? " active" : "");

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
    bannerEl.textContent = state.activeTerm + " • " + activeObj.code + ": " + activeObj.title;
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
  if (!confirm('Remove "' + code + '" and delete its notes from ' + state.activeTerm + "?")) return;

  state.curriculum[state.activeTerm] = state.curriculum[state.activeTerm].filter((c) => c.code !== code);
  state.notes = state.notes.filter((n) => !(n.term === state.activeTerm && n.subject === code));

  const remaining = state.curriculum[state.activeTerm];
  if (state.activeCourseCode === code) {
    state.activeCourseCode = remaining.length > 0 ? remaining[0].code : "";
  }
  saveState();
  render();
}

function renderUnitFilter() {
  const bar = document.getElementById("unitFilterBar");
  const units = ["All", "Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5", "Unit 6", "Lab / Practical"];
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

  if (!title && !content) return;

  if (editingNoteId) {
    const index = state.notes.findIndex((n) => n.id === editingNoteId);
    if (index !== -1) {
      state.notes[index].title = title || "Untitled Lecture";
      state.notes[index].unit = unit;
      state.notes[index].examTag = examTag;
      state.notes[index].date = date;
      state.notes[index].content = content;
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
      starred: examTag !== "Regular"
    });
    titleInput.value = "";
    contentInput.value = "";
    dateInput.value = getTodayDate();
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
  document.getElementById("filterStarredBtn").classList.toggle("active", showOnlyStarred);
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
      const examBadge =
        note.examTag && note.examTag !== "Regular"
          ? '<span class="badge badge-exam">' + escapeHtml(note.examTag) + "</span>"
          : "";
      return (
        '<article class="note-card ' + (note.starred ? "starred" : "") + '">' +
        '<div class="note-header">' +
        '<h3 class="note-title">' + escapeHtml(note.title) + "</h3>" +
        '<div class="note-actions">' +
        '<button class="icon-btn btn-star" onclick="toggleStar(' + note.id + ')">' + (note.starred ? "★" : "☆") + "</button>" +
        '<button class="icon-btn btn-edit" onclick="editNote(' + note.id + ')">Edit</button>' +
        '<button class="icon-btn btn-delete" onclick="deleteNote(' + note.id + ')">Delete</button>' +
        "</div></div>" +
        '<div class="badges">' +
        '<span class="badge badge-unit">' + escapeHtml(note.unit || "Unit 1") + "</span>" +
        examBadge +
        '<span class="badge badge-date">' + escapeHtml(note.date || "") + "</span>" +
        "</div>" +
        '<p class="note-body">' + escapeHtml(note.content) + "</p>" +
        "</article>"
      );
    })
    .join("");
}

function render() {
  renderTabs();
  renderUnitFilter();
  renderNotes();
}

render();
