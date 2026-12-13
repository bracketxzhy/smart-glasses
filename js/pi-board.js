import * as THREE from "./three.module.min.js";

const stage = document.querySelector("#pi-board");
const canvas = stage.querySelector("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, 1, 400);
camera.position.z = 160;
const board = new THREE.Group();
scene.add(board, new THREE.HemisphereLight(0xffffff, 0xb5c4cf, 1.9));
const key = new THREE.DirectionalLight(0xfff9ef, 2.1);
key.position.set(-3, 5, 7);
scene.add(key);

// Millimetres from the upper left of the PCB, with the GPIO header at the top.
const ink = 0x191d20, silver = 0xbac0c4, gold = 0xeab754;
const cube = new THREE.BoxGeometry();
const materials = new Map();
function add(geometry, color, x, y, z) {
  if (!materials.has(color)) {
    materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  }
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x - 42.5, 28 - y, z);
  board.add(mesh);
  return mesh;
}
function box(x, y, base, w, h, depth, color) {
  const mesh = add(cube, color, x, y, base + depth / 2);
  mesh.scale.set(w, h, depth);
  return mesh;
}
function print(text, x, y, z, width, color = "#fff") {
  const label = document.createElement("canvas");
  label.width = 512;
  label.height = 96;
  const ctx = label.getContext("2d");
  ctx.fillStyle = color;
  ctx.font = "bold 74px monospace";
  ctx.textAlign = "center";
  ctx.fillText(text, 256, 74, 504);
  const map = new THREE.CanvasTexture(label);
  map.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 96 / 512),
    new THREE.MeshBasicMaterial({ map, transparent: true }));
  plane.position.set(x - 42.5, 28 - y, z + 0.05);
  board.add(plane);
}

const pcb = new THREE.Shape();
pcb.moveTo(3, 0);
pcb.lineTo(82, 0);
pcb.quadraticCurveTo(85, 0, 85, 3);
pcb.lineTo(85, 53);
pcb.quadraticCurveTo(85, 56, 82, 56);
pcb.lineTo(3, 56);
pcb.quadraticCurveTo(0, 56, 0, 53);
pcb.lineTo(0, 3);
pcb.quadraticCurveTo(0, 0, 3, 0);
for (const x of [3.5, 61.5]) {
  for (const y of [3.5, 52.5]) {
    const hole = new THREE.Path();
    hole.absarc(x, y, 1.4, 0, Math.PI * 2, true);
    pcb.holes.push(hole);
    add(new THREE.RingGeometry(1.4, 2.8, 32), gold, x, y, 0.02);
  }
}
add(new THREE.ExtrudeGeometry(pcb, { depth: 1.6, bevelEnabled: false }), 0x087e50, 0, 56, -1.6);

// Dual-row expansion header and surface components.
box(32.5, 3.5, 0, 51, 5, 2.5, ink);
for (let i = 0; i < 20; i++) {
  for (const y of [2.23, 4.77]) box(8.37 + i * 2.54, y, 2.5, 0.65, 0.65, 6, gold);
}
for (const [x, y, count] of [[20, 9, 12], [20, 20, 14], [43, 27, 5], [6, 24, 11],
  [5, 33, 9], [6, 47, 7], [23, 44, 10], [45, 12, 11], [53, 31, 7], [24, 22, 10]]) {
  for (let i = 0; i < count; i++) {
    const px = x + i * 1.55;
    box(px, y, 0, 0.85, 1.9, 0.48, silver);
    box(px, y, 0.48, 0.85, 1, 0.1, i % 3 ? 0xb8a581 : ink);
  }
}
box(12.4, 13.5, 0, 10.6, 13.2, 1.8, silver);
print("Wi-Fi", 12.4, 13.5, 1.8, 9, "#383d40");
box(33, 17, 0, 14.5, 10, 1.3, ink);
print("LPDDR4X", 33, 17, 1.3, 11);
box(33, 33, 0, 17, 17, 1, 0x21382e);
box(33, 33, 1, 15.8, 14, 1.1, silver);
print("BCM2712", 33, 33, 2.1, 12, "#303436");
box(58, 21, 0, 12, 12, 1.4, ink);
print("RP1", 58, 21, 1.4, 9);
box(64, 32, 0, 6, 6, 1.3, ink).rotation.z = Math.PI / 4;
box(11, 41, 0, 6.5, 6.5, 1.2, ink);
for (const x of [6, 11, 16]) box(x, 35, 0, 3.3, 3, 1.6, 0x515556);
print("Raspberry Pi 5", 14, 29, 0, 17);
for (const x of [48.7, 55]) {
  box(x, 47, 0, 3.1, 15.5, 3.2, 0xe2dfd1);
  box(x + 1, 47, 3.2, 1, 15.5, 0.8, ink);
}
box(3, 27, 0, 3.4, 10, 3, 0xe2dfd1);
box(1, 38, 0, 3.5, 4, 2.2, silver);
box(67, 12, 0, 4, 6, 4, 0xe8e5db);
for (const [x, w] of [[11.2, 9], [25.8, 6.5], [39.2, 6.5]]) {
  box(x, 53, 0, w, 8, 3.4, silver);
  box(x, 57, 0.45, w - 1, 0.2, 2.5, ink);
  box(x, 57.1, 1.4, w - 2, 0.2, 0.48, 0x707476);
}
for (const y of [8.9, 26.9]) {
  box(79, y, 0, 17, 14, 15.5, silver);
  for (const z of [1.2, 9]) {
    box(87.5, y, z, 0.2, 12.7, 5.1, ink);
    box(87.6, y, z + 3, 0.25, 11.4, 1.4, y < 10 ? 0x303236 : 0x137bcd);
    box(83, y + z / 2 - 3, 15.5, 5, 1.5, 0.1, 0x7c8388);
  }
}
box(77, 45.75, 0, 21, 16, 13.5, silver);
box(87.5, 45.75, 1, 0.2, 13, 10.5, ink);
for (let i = 0; i < 8; i++) box(87.7, 42.2 + i, 2, 0.3, 0.5, 2.8, gold);

const anchors = {
  radio: [11, 17, 1.8], cpu: [29, 36, 2.1], power: [11.2, 53, 3.4],
  gpio: [48, 3.5, 8.5], usb: [79, 26.9, 15.5], lan: [77, 45.75, 13.5]
};
const svg = stage.querySelector("svg");
const labels = Array.from(stage.querySelectorAll("[data-part]"), label => {
  const [x, y, z] = anchors[label.dataset.part];
  const line = document.createElementNS(svg.namespaceURI, "polyline");
  const dot = document.createElementNS(svg.namespaceURI, "circle");
  dot.setAttribute("r", 4);
  svg.append(line, dot);
  return { label, line, dot, point: new THREE.Vector3(x - 42.5, 28 - y, z) };
});

let yaw = -0.32;
let tilt = -0.61;
function render() {
  const { width, height, left, top } = stage.getBoundingClientRect();
  const narrow = window.innerWidth <= 820;
  const scale = Math.min(width / (narrow ? 103 : 163), (height - (narrow ? 132 : 0)) / 87);
  camera.right = width / (2 * scale);
  camera.left = -camera.right;
  camera.top = height / (2 * scale);
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  board.rotation.set(tilt, yaw, -0.1, "ZXY");
  renderer.render(scene, camera);
  for (const { label, line, dot, point } of labels) {
    const p = point.clone().applyMatrix4(board.matrixWorld).project(camera);
    const x = (1 + p.x) * width / 2;
    const y = (1 - p.y) * height / 2;
    const rect = label.getBoundingClientRect();
    const cx = rect.left - left + rect.width / 2;
    const cy = rect.top - top + rect.height / 2;
    const startX = narrow ? cx : cx + Math.sign(width / 2 - cx) * (rect.width / 2 + 10);
    const startY = narrow ? cy + Math.sign(height / 2 - cy) * (rect.height / 2 + 6) : cy;
    const bend = narrow ? `${cx},${(startY + y) / 2}` : `${(startX + x) / 2},${cy}`;
    line.setAttribute("points", `${startX},${startY} ${bend} ${x},${y}`);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
  }
}

new ResizeObserver(() => {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  render();
}).observe(stage);
const labelObserver = new ResizeObserver(render);
labels.forEach(({ label }) => labelObserver.observe(label));

function rotate(dx, dy) {
  yaw = THREE.MathUtils.clamp(yaw + dx, -0.68, 0.55);
  tilt = THREE.MathUtils.clamp(tilt + dy, -0.93, -0.12);
  render();
}
canvas.addEventListener("pointerdown", event => canvas.setPointerCapture(event.pointerId));
canvas.addEventListener("pointermove", event => {
  if (canvas.hasPointerCapture(event.pointerId)) rotate(event.movementX * 0.006, event.movementY * 0.006);
});
canvas.addEventListener("keydown", event => {
  const step = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[event.key];
  if (step) {
    event.preventDefault();
    rotate(...step);
  }
});
