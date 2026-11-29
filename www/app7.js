// Part 7: colour wheel and pen style previews (loads before app6.js)
const WHEEL_SIZE = 440;
let wheel = { h: 262, s: 0.76, v: 1, hex: "#7c3aed", base: null, dragging: false };

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255)
  ];
}

function toHex(rgb) {
  return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
}

function hexToHsv(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: h, s: max ? d / max : 0, v: max };
}

function buildWheelBase() {
  const n = WHEEL_SIZE;
  const c = n / 2;
  const radius = c - 2;
  const ctx = document.getElementById("wheelCanvas").getContext("2d");
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const r = Math.hypot(dx, dy);
      const i = (y * n + x) * 4;
      if (r <= radius) {
        let h = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (h < 0) h += 360;
        const rgb = hsvToRgb(h, r / radius, 1);
        img.data[i] = rgb[0];
        img.data[i + 1] = rgb[1];
        img.data[i + 2] = rgb[2];
        img.data[i + 3] = 255;
      }
    }
  }
  wheel.base = img;
}

function drawWheel() {
  const n = WHEEL_SIZE;
  const ctx = document.getElementById("wheelCanvas").getContext("2d");
  if (!wheel.base) buildWheelBase();
  const src = wheel.base.data;
  const out = ctx.createImageData(n, n);
  for (let i = 0; i < src.length; i += 4) {
    out.data[i] = src[i] * wheel.v;
    out.data[i + 1] = src[i + 1] * wheel.v;
    out.data[i + 2] = src[i + 2] * wheel.v;
    out.data[i + 3] = src[i + 3];
  }
  ctx.putImageData(out, 0, 0);
  const c = n / 2;
  const ang = (wheel.h * Math.PI) / 180;
  const mx = c + Math.cos(ang) * wheel.s * (c - 2);
  const my = c + Math.sin(ang) * wheel.s * (c - 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#000000";
  ctx.beginPath();
  ctx.arc(mx, my, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(mx, my, 16, 0, Math.PI * 2);
  ctx.stroke();
  document.getElementById("wheelSwatch").style.background = wheel.hex;
  document.getElementById("wheelHex").textContent = wheel.hex;
}

function applyWheelColor() {
  wheel.hex = toHex(hsvToRgb(wheel.h, wheel.s, wheel.v));
  drawWheel();
  setColor(wheel.hex);
}

function wheelPick(e) {
  const rect = document.getElementById("wheelCanvas").getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WHEEL_SIZE - WHEEL_SIZE / 2;
  const y = ((e.clientY - rect.top) / rect.height) * WHEEL_SIZE - WHEEL_SIZE / 2;
  let h = (Math.atan2(y, x) * 180) / Math.PI;
  if (h < 0) h += 360;
  wheel.h = h;
  wheel.s = Math.min(1, Math.hypot(x, y) / (WHEEL_SIZE / 2 - 2));
  applyWheelColor();
}

function wheelBrightness(value) {
  wheel.v = Number(value) / 100;
  applyWheelColor();
}

function addRecent(hex) {
  const list = (ui.recent || []).filter((c) => c !== hex);
  list.unshift(hex);
  ui.recent = list.slice(0, 8);
  saveUi();
}

function pickRecent(hex) {
  const hsv = hexToHsv(hex);
  wheel.h = hsv.h;
  wheel.s = hsv.s;
  wheel.v = Math.max(0.1, hsv.v);
  wheel.hex = hex;
  document.getElementById("wheelV").value = Math.round(wheel.v * 100);
  drawWheel();
  setColor(hex);
}

function renderRecent() {
  const row = document.getElementById("recentRow");
  row.innerHTML = "";
  (ui.recent || []).forEach((hex) => {
    const b = document.createElement("button");
    b.className = "dot";
    b.style.background = safeColor(hex);
    b.onclick = () => pickRecent(hex);
    row.appendChild(b);
  });
}

function openWheel() {
  if (/^#[0-9a-fA-F]{6}$/.test(pad.color)) {
    const hsv = hexToHsv(pad.color);
    if (hsv.s > 0.15 && hsv.v >= 0.3) {
      wheel.h = hsv.h;
      wheel.s = hsv.s;
      wheel.v = hsv.v;
      wheel.hex = pad.color;
    }
  }
  document.getElementById("wheelV").value = Math.round(wheel.v * 100);
  document.getElementById("wheelPanel").style.display = "block";
  renderRecent();
  drawWheel();
}

function closeWheel() {
  document.getElementById("wheelPanel").style.display = "none";
  if (/^#[0-9a-fA-F]{6}$/.test(pad.color)) addRecent(pad.color);
}

/* small live previews on the pen style buttons */

function sampleStroke(type, color) {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    pts.push([
      round1(8 + t * 104),
      round1(17 + Math.sin(t * 7) * 7),
      round2(0.25 + 0.65 * Math.sin(t * Math.PI))
    ]);
  }
  const s = { w: 3.2, c: color, p: pts };
  if (type !== "ball") s.t = type;
  if (type === "pencil") s.a = 0.8;
  return s;
}

function previewSvg(type, color) {
  const s = sampleStroke(type, color);
  let inner = "";
  if (isOutline(s)) {
    const op = s.a ? ' fill-opacity="' + s.a + '"' : "";
    inner = '<path d="' + outlinePath(s) + '" fill="' + color + '"' + op + "/>";
  } else {
    inner = '<path d="' + strokePath(s.p) + '" fill="none" stroke="' + color +
      '" stroke-width="3.2" stroke-linecap="round"/>';
  }
  return '<svg viewBox="0 0 120 34">' + inner + "</svg>";
}

function renderStylePreviews() {
  const color = /^#[0-9a-fA-F]{6}$/.test(pad.color) ? pad.color : "#111827";
  document.querySelectorAll("[data-prev]").forEach((el) => {
    el.innerHTML = previewSvg(el.dataset.prev, color);
  });
}

(function initWheel() {
  const canvas = document.getElementById("wheelCanvas");
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    wheel.dragging = true;
    wheelPick(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (wheel.dragging) wheelPick(e);
  });
  canvas.addEventListener("pointerup", () => {
    wheel.dragging = false;
  });
  canvas.addEventListener("pointercancel", () => {
    wheel.dragging = false;
  });
})();
