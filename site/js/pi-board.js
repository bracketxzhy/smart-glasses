import * as THREE from "./three.module.min.js";

const stage = document.querySelector("#pi-board");
const canvas = stage.querySelector("canvas");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-60, 60, 40, -40, 1, 400);
camera.position.z = 160;
const board = new THREE.Group();
scene.add(board, new THREE.HemisphereLight(0xffffff, 0xc0d0dc, 1.65));
const key = new THREE.DirectionalLight(0xfff9ef, 1.85);
key.position.set(-36, 48, 105);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -64, right: 64, top: 64, bottom: -64, near: 40, far: 200 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = 0.12;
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
  mesh.castShadow = true;
  mesh.position.set(x - 42.5, 28 - y, z);
  board.add(mesh);
  return mesh;
}
function box(x, y, base, w, h, depth, color) {
  const mesh = add(cube, color, x, y, base + depth / 2);
  mesh.scale.set(w, h, depth);
  return mesh;
}
// The upper 1530 x 1008 pixels are the rectified board. The lower strip
// holds the three connector lids, photographed from the same angle.
const texture = await new THREE.TextureLoader().loadAsync(new URL("../assets/images/pi5-surface.webp", import.meta.url).href);
texture.colorSpace = THREE.SRGBColorSpace;
texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const surface = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.65 });

// Brushed metal on the vertical faces of the stamped port housings.
const foil = document.createElement("canvas");
foil.width = foil.height = 256;
const brush = foil.getContext("2d");
const reflection = brush.createLinearGradient(0, 0, 256, 45);
["#77817c", "#e5e3dd", "#b2b1ab", "#fffdf4", "#797e79"].forEach((color, i) => {
  reflection.addColorStop(i / 4, color);
});
brush.fillStyle = reflection;
brush.fillRect(0, 0, 256, 256);
for (let y = 0; y < 256; y++) {
  brush.fillStyle = `rgba(32,39,41,${0.045 * (1 + Math.sin(y * 47))})`;
  brush.fillRect(0, y, 256, 1);
}
const metalMap = new THREE.CanvasTexture(foil);
metalMap.colorSpace = THREE.SRGBColorSpace;
materials.set(silver, new THREE.MeshStandardMaterial({ map: metalMap, roughness: 0.35 }));

function face(x, y, z, w, h, crop = [(x - w / 2) * 18, (y - h / 2) * 18, w * 18, h * 18]) {
  const [left, top, width, height] = crop;
  const plane = new THREE.PlaneGeometry(w, h);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (left + uv.getX(i) * width) / 1530, 1 - (top + (1 - uv.getY(i)) * height) / 1440);
  }
  const lid = new THREE.Mesh(plane, surface);
  lid.position.set(x - 42.5, 28 - y, z + 0.015);
  board.add(lid);
}

function component(x, y, w, h, depth, color, crop) {
  box(x, y, 0, w, h, depth, color);
  face(x, y, depth, w, h, crop);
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
    add(new THREE.RingGeometry(1.4, 2.8, 32), gold, x, y, 0.02).castShadow = false;
  }
}
add(new THREE.ExtrudeGeometry(pcb, { depth: 1.6, bevelEnabled: false }), 0x537341, 0, 56, -1.6);
const top = new THREE.ShapeGeometry(pcb);
const positions = top.attributes.position;
for (let i = 0; i < positions.count; i++) {
  top.attributes.uv.setXY(i, positions.getX(i) / 85, 1 - (56 - positions.getY(i)) / 80);
}
const mask = new THREE.Mesh(top, surface);
mask.receiveShadow = true;
mask.position.set(-42.5, -28, 0.005);
board.add(mask);

component(13, 12, 10.8, 12.8, 1.8, silver);
component(33.9, 16, 14.8, 10.5, 1.3, ink);
component(58.7, 20, 12, 12.5, 1.4, ink);
component(11.7, 40.2, 6.6, 6.6, 1.1, ink);
box(34, 32.3, 0, 17.8, 18.3, 0.7, 0x34372c);
component(34, 32.1, 17, 17.3, 2.1, silver);
for (const x of [50.1, 56.3]) component(x, 45.6, 3.6, 19.6, 3.1, 0xa1805a);
component(3.8, 23.8, 3.7, 15.8, 3, 0xb29169);
for (const [x, y] of [[20.5, 50.2], [34.3, 50.7], [67.7, 3.5]]) {
  component(x, y, 5, 6.1, 4, 0xece2cf);
}
for (const x of [7.1, 9.6, 13.5, 16.4]) component(x, 33.3, 2.1, 2.8, 1.4, silver);

function header(x, y, count) {
  for (let i = 0; i < count; i++) {
    for (const row of [y - 1.27, y + 1.27]) {
      const px = x + i * 2.54;
      box(px, row, 0, 2.49, 2.49, 2.5, ink);
      box(px, row, 2.5, 0.62, 0.62, 6, 0xd5c692);
    }
  }
}
header(9, 3.2, 20);
header(61.4, 46, 2);

for (const [x, w] of [[12.2, 9], [27.3, 6.6], [40.7, 6.6]]) {
  component(x, 51.95, w, 8.1, 3.2, silver);
  box(x, 56, 0.38, w - 0.7, 0.2, 2.4, ink);
  box(x, 56.12, 1.4, w - 2, 0.2, 0.4, 0x747576);
}
for (const y of [8.9, 26.9]) {
  component(79, y, 17, 14, 15.5, silver, [y < 10 ? 4 : 354, 1014, 332, 262]);
  for (const z of [1.2, 9]) {
    box(87.5, y, z, 0.2, 12.7, 5.1, ink);
    box(87.6, y, z + 3, 0.25, 11.4, 1.4, y < 10 ? 0x303236 : 0x137bcd);
    for (const offset of [-3.7, -1.2, 1.2, 3.7]) box(87.74, y + offset, z + 2.7, 0.1, 0.8, 0.32, gold);
    box(79, y + 7, z + 2, 17, 0.12, 0.25, 0x666866);
    box(84, y + 7, z + 0.4, 4, 0.16, 1.25, ink);
    box(83.5, y + 7.1, z + 0.5, 3, 0.16, 0.8, silver);
  }
}
component(77, 45.75, 21, 16, 13.5, silver, [705, 1015, 410, 310]);
box(87.5, 45.75, 2.6, 0.2, 12.5, 9.7, ink);
box(87.5, 45.75, 0.8, 0.2, 6, 3, ink);
for (let i = 0; i < 8; i++) box(87.7, 42.2 + i, 8.7, 0.3, 0.5, 2.8, gold);
for (const y of [40.8, 50.7]) box(87.6, y, 0.6, 0.3, 2.8, 1.6, y < 45 ? 0xb8cd48 : 0xe9ad34);

const anchors = {
  radio: [11, 15, 1.8], cpu: [29, 36, 2.1], power: [12.2, 53, 3.2],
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

let yaw = -0.37;
let tilt = -0.63;
function render() {
  const { width, height, left, top } = stage.getBoundingClientRect();
  const narrow = window.innerWidth <= 820;
  const scale = Math.min(width / (narrow ? 103 : 163), (height - (narrow ? 132 : 0)) / 87);
  camera.right = width / (2 * scale);
  camera.left = -camera.right;
  camera.top = height / (2 * scale);
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  board.rotation.set(tilt, yaw, 0.19, "ZYX");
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
