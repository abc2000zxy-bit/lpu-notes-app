// Part 1 of 6: settings keys, course list, gradients, storage layer
const STORAGE_KEY = "lpu_robotics_notes_all_sems_v1";
const UI_KEY = "lpu_notes_ui_v1";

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

const GRADIENTS = {
  sunset: ["#f97316", "#ec4899", "#8b5cf6"],
  ocean: ["#06b6d4", "#3b82f6", "#6366f1"],
  forest: ["#a3e635", "#16a34a", "#0d9488"],
  rainbow: ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#8b5cf6"]
};

function freshState() {
  return {
    activeTerm: "Term 1",
    activeCourseCode: "CHE110",
    curriculum: DEFAULT_CURRICULUM,
    notes: []
  };
}

function validState(x) {
  return !!(x && x.curriculum && Array.isArray(x.notes));
}

function readLegacyState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (validState(saved)) return saved;
  } catch (e) {
    console.error("Could not read old saved notes:", e);
  }
  return null;
}

/* IndexedDB: large, safe storage for notes and handwriting */

const DB_NAME = "lpu_notes_db";
const DB_STORE = "kv";
let dbPromise = null;
let dbOpen = false;
let dbBroken = false;
let writeChain = Promise.resolve(true);

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db) => {
      if (settled) return;
      settled = true;
      dbOpen = !!db;
      resolve(db);
    };
    if (!window.indexedDB) {
      finish(null);
      return;
    }
    setTimeout(() => finish(null), 4000);
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => finish(req.result);
      req.onerror = () => finish(null);
      req.onblocked = () => finish(null);
    } catch (e) {
      finish(null);
    }
  });
  return dbPromise;
}

function idbGet(db, key) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false }), 5000);
    try {
      const r = db.transaction(DB_STORE).objectStore(DB_STORE).get(key);
      r.onsuccess = () => {
        clearTimeout(timer);
        resolve({ ok: true, value: r.result });
      };
      r.onerror = () => {
        clearTimeout(timer);
        resolve({ ok: false });
      };
    } catch (e) {
      clearTimeout(timer);
      resolve({ ok: false });
    }
  });
}

function idbPut(db, key, value) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 8000);
    const done = (ok) => {
      clearTimeout(timer);
      resolve(ok);
    };
    try {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(value, key);
      tx.oncomplete = () => done(true);
      tx.onerror = () => done(false);
      tx.onabort = () => done(false);
    } catch (e) {
      done(false);
    }
  });
}

async function loadStateAsync() {
  const db = await openDb();
  if (!db) {
    dbBroken = true;
    return readLegacyState() || freshState();
  }
  const got = await idbGet(db, "state");
  if (!got.ok) {
    dbBroken = true;
    return readLegacyState() || freshState();
  }
  if (validState(got.value)) return got.value;
  const legacy = readLegacyState();
  if (!legacy) return freshState();
  const ok = await idbPut(db, "state", legacy);
  const check = ok ? await idbGet(db, "state") : { ok: false };
  if (check.ok && validState(check.value) &&
      check.value.notes.length === legacy.notes.length) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error("Could not clear old storage:", e);
    }
  }
  return legacy;
}

function loadUi() {
  const fresh = {
    theme: "sunset", dark: false, fs: 14, sort: "new",
    tpl: "lined", bg: "#ffffff"
  };
  try {
    const saved = JSON.parse(localStorage.getItem(UI_KEY));
    if (saved && typeof saved === "object") return Object.assign(fresh, saved);
  } catch (e) {
    console.error("Could not read settings:", e);
  }
  return fresh;
}
