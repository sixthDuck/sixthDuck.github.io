let THREE;
try {
  THREE = await import("https://cdn.jsdelivr.net/npm/three@0.168.0/build/three.module.js");
} catch (error) {
  document.querySelector("#loading").innerHTML = "THE 3D GAME ENGINE COULD NOT LOAD<span>CHECK YOUR INTERNET CONNECTION AND REFRESH</span>";
  throw error;
}

const stage = document.querySelector("#stage");
const loading = document.querySelector("#loading");
const statsEl = document.querySelector("#stats");
const titleEl = document.querySelector("#mode-title");
const kickerEl = document.querySelector("#mode-kicker");
const instructionEl = document.querySelector("#instructions");
const actionButton = document.querySelector("#main-action");
const restartButton = document.querySelector("#restart");
const hud = document.querySelector("#stage-hud");
const crosshair = document.querySelector("#crosshair");
const toastEl = document.querySelector("#toast");
const chess2dEl = document.querySelector("#chess-2d");
const defense2dEl = document.querySelector("#defense-2d");
const viewToggle = document.querySelector("#view-toggle");
const fullscreenButton = document.querySelector("#fullscreen-button");
const fullscreenExit = document.querySelector("#fullscreen-exit");
const musicToggle = document.querySelector("#music-toggle");
const fpsHud = document.querySelector("#fps-hud");
const fpsHealthValue = document.querySelector("#fps-health-value");
const fpsHealthFill = document.querySelector("#fps-health-fill");
const fpsWaveLabel = document.querySelector("#fps-wave-label");
const fpsWaveProgress = document.querySelector("#fps-wave-progress");
const fpsAmmo = document.querySelector("#fps-ammo");
const fpsReload = document.querySelector("#fps-reload");
const fpsReloadFill = document.querySelector("#fps-reload-fill");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#b5d3d9");
scene.fog = new THREE.Fog("#c8dce0", 22, 52);
const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 120);
scene.add(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.prepend(renderer.domElement);
renderer.domElement.setAttribute("aria-label", "Interactive 3D holiday game");
renderer.domElement.tabIndex = 0;

scene.add(new THREE.HemisphereLight("#e7f6ff", "#596a55", 2.2));
const sun = new THREE.DirectionalLight("#fff5db", 3);
sun.position.set(-7, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
const world = new THREE.Group();
scene.add(world);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const clock = new THREE.Clock();

let mode = "defense";
let modeState;
let worldMeshes = [];
let snow;
let toastTimer;
let fpsWeapon;
let fpsRocks = [];
let audioContext;
let musicGain;
let musicTimer;
let musicStopTimer;
let musicNextTime = 0;
let musicStep = 0;
let musicMelody = [];
let musicPlaying = false;
let musicStarting = false;
let view2d = false;
let chessAiTimer;
let chessAiThinking = false;
let fpsStructures = [];
const keys = new Set();
const mouse = { locked: false, yaw: Math.PI, pitch: 0 };

function makePaintedTexture(kind) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const palettes = {
    snow: ["#e8f4f3", "#d4e5e3", "#ffffff"],
    pine: ["#104e3d", "#237454", "#62a47a"],
    red: ["#a83239", "#d5524b", "#f18368"],
    wood: ["#714b37", "#a6744e", "#d5a878"]
  };
  const colors = palettes[kind] || palettes.snow;
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, 256, 256);
  if (kind === "snow") {
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 4 === 0 ? "#ffffff" : "#c2d9d9";
      ctx.globalAlpha = .15 + Math.random() * .28;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 28, 2 + Math.random() * 6, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = .28 + Math.random() * .42;
      ctx.strokeStyle = colors[1 + Math.floor(Math.random() * (colors.length - 1))];
      ctx.lineWidth = 2 + Math.random() * 8;
      ctx.beginPath();
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.random() * 60 - 30, y + Math.random() * 36, x + Math.random() * 90 - 45, y + 18 + Math.random() * 30);
      ctx.stroke();
    }
    if (kind === "red") {
      ctx.globalAlpha = .42;
      ctx.fillStyle = "#f4d18c";
      for (let y = -50; y < 300; y += 42) {
        ctx.save();
        ctx.translate(0, y);
        ctx.rotate(-.16);
        ctx.fillRect(-20, 0, 300, 6);
        ctx.restore();
      }
    }
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

const textures = {
  snow: makePaintedTexture("snow"),
  pine: makePaintedTexture("pine"),
  red: makePaintedTexture("red"),
  wood: makePaintedTexture("wood")
};
const mats = {
  snow: new THREE.MeshStandardMaterial({ map: textures.snow, roughness: .93 }),
  pine: new THREE.MeshStandardMaterial({ map: textures.pine, roughness: .86 }),
  red: new THREE.MeshStandardMaterial({ map: textures.red, roughness: .58 }),
  wood: new THREE.MeshStandardMaterial({ map: textures.wood, roughness: .86 }),
  white: new THREE.MeshStandardMaterial({ color: "#f7f5e9", roughness: .72 }),
  dark: new THREE.MeshStandardMaterial({ color: "#26413c", roughness: .75 }),
  gold: new THREE.MeshStandardMaterial({ color: "#e5bd69", metalness: .35, roughness: .42 }),
  ice: new THREE.MeshStandardMaterial({ color: "#9bd8e1", roughness: .22, metalness: .14 }),
  black: new THREE.MeshStandardMaterial({ color: "#17262d", roughness: .55 }),
  candy: new THREE.MeshStandardMaterial({ color: "#d84c4a", roughness: .45 }),
  health: new THREE.MeshBasicMaterial({ color: "#79e3a8" })
};

function addMesh(geometry, material, position, parent = world) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x || 0, position.y || 0, position.z || 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function clearWorld() {
  while (world.children.length) {
    const obj = world.children.pop();
    obj.traverse?.(child => {
      if (child.geometry && child.geometry !== sharedPlane) child.geometry.dispose();
      if (child.material && !Object.values(mats).includes(child.material)) {
        for (const mat of Array.isArray(child.material) ? child.material : [child.material]) mat.dispose();
      }
    });
  }
  worldMeshes = [];
}
const sharedPlane = new THREE.PlaneGeometry(1, 1);
function addGround(size = 36) {
  const ground = addMesh(new THREE.PlaneGeometry(size, size), mats.snow, { y: -.16 });
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}
function addTree(x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  world.add(group);
  for (let tier = 0; tier < 3; tier++) {
    const cone = addMesh(new THREE.ConeGeometry(1.05 - tier * .18, 1.35, 7), mats.pine, { x: 0, y: 1 + tier * .63, z: 0 }, group);
    cone.rotation.y = Math.PI / 7;
  }
  addMesh(new THREE.CylinderGeometry(.16, .2, .65, 8), mats.wood, { x: 0, y: .32, z: 0 }, group);
  const star = addMesh(new THREE.IcosahedronGeometry(.2, 0), mats.gold, { x: 0, y: 2.95, z: 0 }, group);
  star.material.emissive = new THREE.Color("#b78028");
  for (let i = 0; i < 6; i++) {
    const orb = addMesh(new THREE.SphereGeometry(.075, 8, 8), i % 2 ? mats.candy : mats.gold, { x: Math.sin(i * 2.1) * .63, y: .9 + (i % 3) * .63, z: Math.cos(i * 2.1) * .63 }, group);
    orb.castShadow = false;
  }
}
function addCandyCane(x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  world.add(group);
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .08, 0),
    new THREE.Vector3(0, 1.15, 0),
    new THREE.Vector3(0, 1.55, 0),
    new THREE.Vector3(.12, 1.78, 0),
    new THREE.Vector3(.35, 1.78, 0),
    new THREE.Vector3(.52, 1.6, 0),
    new THREE.Vector3(.52, 1.35, 0)
  ]);
  addMesh(new THREE.TubeGeometry(path, 36, .095, 8, false), mats.white, { x: 0, y: 0, z: 0 }, group);
  const stripePoints = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const y = .14 + t * 1.17;
    const angle = t * Math.PI * 2 * 5.5;
    stripePoints.push(new THREE.Vector3(Math.cos(angle) * .096, y, Math.sin(angle) * .096));
  }
  const stripe = new THREE.CatmullRomCurve3(stripePoints);
  addMesh(new THREE.TubeGeometry(stripe, 160, .022, 5, false), mats.candy, { x: 0, y: 0, z: 0 }, group);
  fpsStructures.push({ x, z, radius: .3 * scale });
}
function addFpsHouse(x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  world.add(group);
  addMesh(new THREE.BoxGeometry(4.4, 3.1, 3.8), mats.wood, { x: 0, y: 1.55, z: 0 }, group);
  addMesh(new THREE.BoxGeometry(1.05, 2.05, .12), mats.red, { x: 0, y: 1.05, z: 1.96 }, group);
  addMesh(new THREE.SphereGeometry(.07, 8, 8), mats.gold, { x: .34, y: 1.1, z: 2.05 }, group);
  for (const windowX of [-1.35, 1.35]) {
    addMesh(new THREE.BoxGeometry(.78, .82, .13), mats.ice, { x: windowX, y: 2, z: 1.96 }, group);
    addMesh(new THREE.BoxGeometry(.09, .9, .16), mats.white, { x: windowX, y: 2, z: 2.04 }, group);
    addMesh(new THREE.BoxGeometry(.85, .09, .16), mats.white, { x: windowX, y: 2, z: 2.04 }, group);
  }
  const leftRoof = addMesh(new THREE.BoxGeometry(2.8, .28, 4.7), mats.red, { x: -1.02, y: 3.25, z: 0 }, group);
  leftRoof.rotation.z = -.63;
  const rightRoof = addMesh(new THREE.BoxGeometry(2.8, .28, 4.7), mats.red, { x: 1.02, y: 3.25, z: 0 }, group);
  rightRoof.rotation.z = .63;
  const snowCapLeft = addMesh(new THREE.BoxGeometry(2.84, .16, 4.75), mats.white, { x: -1.08, y: 3.43, z: 0 }, group);
  snowCapLeft.rotation.z = -.63;
  const snowCapRight = addMesh(new THREE.BoxGeometry(2.84, .16, 4.75), mats.white, { x: 1.08, y: 3.43, z: 0 }, group);
  snowCapRight.rotation.z = .63;
  addMesh(new THREE.BoxGeometry(.65, 1.35, .7), mats.wood, { x: 1.35, y: 4, z: -.7 }, group);
  addMesh(new THREE.BoxGeometry(.78, .16, .82), mats.white, { x: 1.35, y: 4.72, z: -.7 }, group);
  addMesh(new THREE.BoxGeometry(5.2, .2, 4.5), mats.white, { x: 0, y: .12, z: .1 }, group);
  fpsStructures.push({ x, z, halfWidth: 2.5 * scale, halfDepth: 2.3 * scale });
}
function addSnowfall() {
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - .5) * 48;
    positions[i * 3 + 1] = Math.random() * 18;
    positions[i * 3 + 2] = (Math.random() - .5) * 48;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: "#ffffff", size: .12, transparent: true, opacity: .82 });
  snow = new THREE.Points(geom, material);
  scene.add(snow);
}
function setCamera(pos, target) {
  camera.position.set(pos.x, pos.y, pos.z);
  camera.lookAt(target.x, target.y, target.z);
}
function disposeWorld() {
  for (const child of [...world.children]) {
    child.traverse?.(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material && !Object.values(mats).includes(obj.material)) {
        for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) mat.dispose();
      }
    });
    world.remove(child);
  }
  worldMeshes = [];
}

function setStats(items) {
  statsEl.innerHTML = items.map(([label, value, accent]) =>
    `<div class="stat">${label}<b${accent ? ' class="accent"' : ""}>${value}</b></div>`
  ).join("");
}
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1350);
}
function updateHud(message = "") { hud.textContent = message; }
function setAction(label, fn) {
  actionButton.innerHTML = `${label} <span>→</span>`;
  actionButton.onclick = fn;
}
function setMode(nextMode) {
  if (mouse.locked) document.exitPointerLock();
  mode = nextMode;
  set2DView(false);
  viewToggle.hidden = mode === "fps";
  document.querySelectorAll(".mode-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.mode === mode));
  crosshair.classList.toggle("visible", mode === "fps");
  document.querySelector("#stage").classList.toggle("fps-mode", mode === "fps");
  fpsHud.hidden = mode !== "fps";
  if (mode === "defense") setupDefense();
  if (mode === "fps") setupFps();
  if (mode === "chess") setupChess();
}

function set2DView(enabled) {
  view2d = enabled && (mode === "defense" || mode === "chess");
  const defenseView = view2d && mode === "defense";
  const chessView = view2d && mode === "chess";
  defense2dEl.hidden = !defenseView;
  chess2dEl.hidden = !chessView;
  stage.classList.toggle("defense-2d-mode", defenseView);
  stage.classList.toggle("chess-2d-mode", chessView);
  viewToggle.hidden = mode === "fps";
  viewToggle.textContent = view2d ? "3D VIEW" : "2D VIEW";
  viewToggle.setAttribute("aria-label", view2d ? "Switch to 3D view" : "Switch to 2D view");
  if (defenseView) drawDefense2D();
}

function defenseMapTransform(width, height) {
  const scale = Math.min((width - 32) / 24, (height - 32) / 14);
  return {
    scale,
    x0: (width - 24 * scale) / 2,
    y0: (height - 14 * scale) / 2,
    point(x, z) {
      return { x: this.x0 + (x + 12) * this.scale, y: this.y0 + (7 - z) * this.scale };
    }
  };
}
function drawDefense2D() {
  if (defense2dEl.hidden || !modeState) return;
  const width = Math.max(1, defense2dEl.clientWidth);
  const height = Math.max(1, defense2dEl.clientHeight);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (defense2dEl.width !== Math.round(width * ratio) || defense2dEl.height !== Math.round(height * ratio)) {
    defense2dEl.width = Math.round(width * ratio);
    defense2dEl.height = Math.round(height * ratio);
  }
  const ctx = defense2dEl.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const map = defenseMapTransform(width, height);
  const topLeft = map.point(-12, 7);
  const fieldWidth = 24 * map.scale;
  const fieldHeight = 14 * map.scale;

  const background = ctx.createLinearGradient(0, topLeft.y, 0, topLeft.y + fieldHeight);
  background.addColorStop(0, "#e9f2ee");
  background.addColorStop(1, "#b8d2d3");
  ctx.fillStyle = background;
  ctx.fillRect(topLeft.x, topLeft.y, fieldWidth, fieldHeight);
  ctx.strokeStyle = "#ffffff66";
  ctx.lineWidth = 1;
  for (let x = -12; x <= 12; x += 2) {
    const a = map.point(x, 7), b = map.point(x, -7);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let z = -6; z <= 6; z += 2) {
    const a = map.point(-12, z), b = map.point(12, z);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.fillStyle = "#ffffff88";
  for (let i = 0; i < 90; i++) {
    const x = topLeft.x + (i * 71 % Math.max(1, fieldWidth));
    const y = topLeft.y + (i * 47 % Math.max(1, fieldHeight));
    ctx.beginPath(); ctx.arc(x, y, i % 3 === 0 ? 1.6 : 1, 0, Math.PI * 2); ctx.fill();
  }

  const laneA = map.point(-9, 0), laneB = map.point(9, 0);
  ctx.strokeStyle = "#8b674b";
  ctx.lineWidth = map.scale * 2;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(laneA.x, laneA.y); ctx.lineTo(laneB.x, laneB.y); ctx.stroke();
  ctx.strokeStyle = "#e9d8bd";
  ctx.lineWidth = map.scale * 1.75;
  ctx.setLineDash([map.scale * .55, map.scale * .22]);
  ctx.beginPath(); ctx.moveTo(laneA.x, laneA.y); ctx.lineTo(laneB.x, laneB.y); ctx.stroke();
  ctx.setLineDash([]);

  const treePositions = [];
  for (const x of [-9, 9]) for (const z of [-5, -4, 4, 5]) treePositions.push([x, z]);
  for (const x of [-6, -2, 2, 6]) for (const z of [-4, 4]) treePositions.push([x, z]);
  for (const [x, z] of treePositions) {
    const p = map.point(x, z), radius = map.scale * .48;
    ctx.fillStyle = "#674c39";
    ctx.fillRect(p.x - radius * .18, p.y, radius * .36, radius * .85);
    ctx.fillStyle = "#1c5947";
    ctx.beginPath(); ctx.arc(p.x, p.y - radius * .3, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#66a17e";
    ctx.beginPath(); ctx.arc(p.x - radius * .23, p.y - radius * .46, radius * .48, 0, Math.PI * 2); ctx.fill();
  }

  for (const tower of modeState.towers) {
    const p = map.point(tower.x, tower.z);
    ctx.fillStyle = "#b98c43";
    ctx.beginPath(); ctx.arc(p.x, p.y, map.scale * .48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d94e49";
    ctx.beginPath(); ctx.arc(p.x, p.y - map.scale * .12, map.scale * .32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f6f0dc";
    ctx.beginPath(); ctx.arc(p.x, p.y - map.scale * .27, map.scale * .2, 0, Math.PI * 2); ctx.fill();
  }

  for (const projectile of modeState.projectiles || []) {
    const p = map.point(projectile.ball.position.x, projectile.ball.position.z);
    ctx.fillStyle = "#d84c4a";
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, map.scale * .13), 0, Math.PI * 2); ctx.fill();
  }
  for (const enemy of modeState.enemies) {
    const p = map.point(enemy.group.position.x, enemy.group.position.z);
    const radius = map.scale * .34;
    ctx.fillStyle = "#f8f6e8";
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2a3835";
    ctx.beginPath(); ctx.arc(p.x - radius * .3, p.y - radius * .1, Math.max(1.3, radius * .1), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + radius * .3, p.y - radius * .1, Math.max(1.3, radius * .1), 0, Math.PI * 2); ctx.fill();
    const barWidth = map.scale * .8;
    ctx.fillStyle = "#452e30";
    ctx.fillRect(p.x - barWidth / 2, p.y - radius - 7, barWidth, 4);
    ctx.fillStyle = "#7de0a5";
    ctx.fillRect(p.x - barWidth / 2, p.y - radius - 7, barWidth * Math.max(0, enemy.health / enemy.max), 4);
  }
  ctx.strokeStyle = "#ffffffcc";
  ctx.lineWidth = 2;
  ctx.strokeRect(topLeft.x, topLeft.y, fieldWidth, fieldHeight);
}

function setupDefense() {
  clearFpsWeapon();
  fpsRocks = [];
  fpsStructures = [];
  disposeWorld();
  modeState = { coins: 120, lives: 10, wave: 0, active: false, spawned: 0, enemies: [], towers: [], spawnClock: 0, selected: null };
  titleEl.textContent = "Frost Fortress";
  kickerEl.textContent = "DEFENSE SIMULATOR";
  instructionEl.textContent = "Click an empty snowy tile to place a peppermint turret. Keep the gift lane clear!";
  setStats([["WAVE", "0"], ["COCOA", "120", true], ["LIVES", "10"]]);
  updateHud("BUILD PHASE  /  PEPPERMINT TURRET: 60 COCOA");
  setAction("START WAVE", startWave);
  addGround(24);
  for (let x = -8; x <= 8; x += 2) {
    const tile = addMesh(new THREE.BoxGeometry(1.87, .04, 1.87), x % 4 ? mats.snow : mats.white, { x, y: -.12, z: 0 });
    tile.userData.path = true;
  }
  for (let x = -9; x <= 9; x += 1.5) {
    addMesh(new THREE.BoxGeometry(.045, .05, 2.2), mats.ice, { x, y: -.08, z: 0 });
  }
  for (let x = -10; x < -8; x += .5) addMesh(new THREE.BoxGeometry(.15, .12, 1.8), mats.gold, { x, y: -.08, z: 0 });
  for (const x of [-9, 9]) {
    for (const z of [-5, -4, 4, 5]) addTree(x, z, .65 + Math.random() * .2);
  }
  for (const x of [-6, -2, 2, 6]) {
    for (const z of [-4, 4]) addTree(x, z, .72);
  }
  setCamera({ x: 0, y: 15, z: 16 }, { x: 0, y: 0, z: 0 });
  updateStatsDefense();
  set2DView(true);
}
function updateStatsDefense() {
  setStats([["WAVE", modeState.wave], ["COCOA", modeState.coins, true], ["LIVES", modeState.lives]]);
  updateHud(modeState.active ? `WAVE ${modeState.wave}  /  ${modeState.enemies.length} INTRUDERS` : "BUILD PHASE  /  PEPPERMINT TURRET: 60 COCOA");
  drawDefense2D();
}
function startWave() {
  if (mode !== "defense" || modeState.active) return;
  modeState.wave++;
  modeState.active = true;
  modeState.spawned = 0;
  modeState.spawnClock = 0;
  setAction("WAVE IN PROGRESS", () => {});
  updateStatsDefense();
}
function buildTower(point) {
  const x = Math.round(point.x / 2) * 2;
  const z = Math.round(point.z / 2) * 2;
  if (Math.abs(x) > 8 || Math.abs(z) > 6 || z === 0) return toast("Keep the gift lane clear!");
  if (modeState.towers.some(t => t.x === x && t.z === z)) return toast("A turret is already there.");
  if (modeState.coins < 60) return toast("Not enough cocoa!");
  modeState.coins -= 60;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  world.add(group);
  addMesh(new THREE.CylinderGeometry(.47, .62, .4, 8), mats.gold, { x: 0, y: .12, z: 0 }, group);
  addMesh(new THREE.CylinderGeometry(.31, .45, .72, 8), mats.red, { x: 0, y: .66, z: 0 }, group);
  const head = addMesh(new THREE.SphereGeometry(.35, 12, 10), mats.wood, { x: 0, y: 1.12, z: 0 }, group);
  addMesh(new THREE.CylinderGeometry(.12, .15, .65, 8), mats.ice, { x: .3, y: 1.2, z: -.25 }, group).rotation.x = Math.PI / 2;
  const candy = addMesh(new THREE.TorusGeometry(.38, .08, 6, 16), mats.white, { x: 0, y: 1.15, z: 0 }, group);
  candy.rotation.x = Math.PI / 2;
  modeState.towers.push({ x, z, group, head, cooldown: 0 });
  updateStatsDefense();
  toast("Peppermint turret deployed!");
}
function spawnRaider() {
  const group = new THREE.Group();
  group.position.set(-9.5, 0, 0);
  world.add(group);
  addMesh(new THREE.SphereGeometry(.48, 12, 10), mats.white, { x: 0, y: .62, z: 0 }, group);
  addMesh(new THREE.SphereGeometry(.33, 10, 8), mats.white, { x: -.09, y: 1.12, z: 0 }, group);
  addMesh(new THREE.SphereGeometry(.085, 8, 8), mats.black, { x: -.24, y: 1.18, z: -.25 }, group);
  addMesh(new THREE.SphereGeometry(.085, 8, 8), mats.black, { x: .07, y: 1.18, z: -.25 }, group);
  addMesh(new THREE.BoxGeometry(.6, .13, .52), mats.red, { x: -.03, y: .9, z: 0 }, group);
  const hp = addMesh(new THREE.BoxGeometry(.7, .07, .04), mats.dark, { x: 0, y: 1.63, z: 0 }, group);
  return { group, hp, health: 1 + Math.floor((modeState.wave - 1) / 3), max: 1 + Math.floor((modeState.wave - 1) / 3), speed: .85 + Math.min(modeState.wave * .055, .65) };
}
function fireProjectile(from, enemy) {
  const ball = addMesh(new THREE.SphereGeometry(.13, 8, 8), mats.candy, { x: from.x, y: 1.2, z: from.z });
  const target = enemy.group.position.clone().add(new THREE.Vector3(0, .8, 0));
  const start = ball.position.clone();
  const duration = .28;
  modeState.projectiles ??= [];
  modeState.projectiles.push({ ball, start, target, elapsed: 0, duration, enemy });
}
function updateDefense(dt) {
  if (modeState.active) {
    modeState.spawnClock -= dt;
    const total = 6 + modeState.wave * 2;
    if (modeState.spawned < total && modeState.spawnClock <= 0) {
      modeState.enemies.push(spawnRaider());
      modeState.spawned++;
      modeState.spawnClock = Math.max(.38, 1.25 - modeState.wave * .035);
    }
  }
  for (const tower of modeState.towers) {
    tower.cooldown -= dt;
    if (tower.cooldown <= 0) {
      const target = modeState.enemies.find(enemy => enemy.group.position.x < tower.x + 5.2 && Math.abs(enemy.group.position.z - tower.z) < 3.4);
      if (target) {
        tower.cooldown = .72;
        const aim = new THREE.Vector3(target.group.position.x - tower.x, 0, target.group.position.z - tower.z);
        tower.group.rotation.y = Math.atan2(aim.x, aim.z);
        fireProjectile(tower, target);
      }
    }
  }
  for (const projectile of modeState.projectiles || []) {
    projectile.elapsed += dt;
    const t = Math.min(1, projectile.elapsed / projectile.duration);
    projectile.ball.position.lerpVectors(projectile.start, projectile.target, t);
    projectile.ball.position.y += Math.sin(t * Math.PI) * .7;
    if (t >= 1) {
      projectile.ball.parent?.remove(projectile.ball);
      const idx = modeState.enemies.indexOf(projectile.enemy);
      if (idx >= 0) {
        projectile.enemy.health--;
        projectile.enemy.hp.scale.x = Math.max(.08, projectile.enemy.health / projectile.enemy.max);
        if (projectile.enemy.health <= 0) {
          world.remove(projectile.enemy.group);
          modeState.enemies.splice(idx, 1);
          modeState.coins += 8;
        }
      }
    }
  }
  if (modeState.projectiles) modeState.projectiles = modeState.projectiles.filter(p => p.elapsed < p.duration);
  for (let i = modeState.enemies.length - 1; i >= 0; i--) {
    const enemy = modeState.enemies[i];
    enemy.group.position.x += enemy.speed * dt;
    enemy.group.position.y = Math.abs(Math.sin(clock.elapsedTime * 5 + i)) * .07;
    enemy.group.rotation.z = Math.sin(clock.elapsedTime * 3 + i) * .08;
    if (enemy.group.position.x > 9.5) {
      world.remove(enemy.group);
      modeState.enemies.splice(i, 1);
      modeState.lives--;
    }
  }
  if (modeState.active && modeState.spawned >= 6 + modeState.wave * 2 && modeState.enemies.length === 0 && !(modeState.projectiles || []).length) {
    modeState.active = false;
    modeState.coins += 25;
    setAction("START WAVE", startWave);
    toast("Wave cleared! +25 cocoa");
  }
  if (modeState.lives <= 0 && !modeState.gameOver) {
    modeState.gameOver = true;
    modeState.active = false;
    setAction("PLAY AGAIN", setupDefense);
    toast("The North Pole has fallen!");
  }
  updateStatsDefense();
}

function clearFpsWeapon() {
  if (fpsWeapon) {
    camera.remove(fpsWeapon);
    fpsWeapon.traverse(object => {
      object.geometry?.dispose();
      if (object.material) {
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
      }
    });
    fpsWeapon = null;
  }
  for (const effect of [...(modeState?.tracers || []), ...(modeState?.sparks || [])]) {
    scene.remove(effect.streak || effect.mesh);
    if (effect.streak) {
      for (const mesh of [effect.glow, effect.core]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    } else {
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
    }
  }
}
function createFpsWeapon() {
  const weapon = new THREE.Group();
  weapon.position.set(.38, -.31, -.62);
  const materials = {
    red: new THREE.MeshStandardMaterial({ color: "#b83c3b", metalness: .48, roughness: .34 }),
    ivory: new THREE.MeshStandardMaterial({ color: "#f5ead1", metalness: .22, roughness: .4 }),
    steel: new THREE.MeshStandardMaterial({ color: "#4b6269", metalness: .82, roughness: .23 }),
    gold: new THREE.MeshStandardMaterial({ color: "#e5bd69", metalness: .72, roughness: .26 }),
    grip: new THREE.MeshStandardMaterial({ color: "#293c3d", roughness: .77 }),
    glove: new THREE.MeshStandardMaterial({ color: "#dbc7a2", roughness: .9 }),
    flash: new THREE.MeshBasicMaterial({ color: "#fff2b0", transparent: true, opacity: .98, depthWrite: false }),
    smoke: new THREE.MeshBasicMaterial({ color: "#d9e7e2", transparent: true, opacity: .3, depthWrite: false })
  };
  const part = (geometry, material, position, rotation = [0, 0, 0], parent = weapon) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.renderOrder = 10;
    parent.add(mesh);
    return mesh;
  };
  part(new THREE.BoxGeometry(.34, .2, .48), materials.red, [0, 0, -.12]);
  part(new THREE.BoxGeometry(.23, .15, .12), materials.gold, [0, .005, -.2]);
  part(new THREE.CylinderGeometry(.065, .075, .58, 12), materials.steel, [0, .02, -.48], [Math.PI / 2, 0, 0]);
  part(new THREE.CylinderGeometry(.078, .078, .09, 12), materials.gold, [0, .02, -.76], [Math.PI / 2, 0, 0]);
  part(new THREE.CylinderGeometry(.052, .052, .08, 12), materials.grip, [0, .02, -.81], [Math.PI / 2, 0, 0]);
  for (const z of [-.32, -.49, -.66]) {
    part(new THREE.TorusGeometry(.074, .012, 6, 16), materials.ivory, [0, .02, z], [Math.PI / 2, 0, 0]);
  }
  part(new THREE.BoxGeometry(.15, .31, .19), materials.grip, [-.015, -.2, .02], [-.24, 0, -.08]);
  part(new THREE.BoxGeometry(.18, .16, .21), materials.red, [0, -.09, .16]);
  part(new THREE.BoxGeometry(.09, .08, .1), materials.gold, [0, -.12, -.15]);
  part(new THREE.BoxGeometry(.055, .05, .07), materials.ivory, [0, .135, -.07]);
  part(new THREE.BoxGeometry(.045, .045, .06), materials.ivory, [0, .13, -.57]);
  part(new THREE.BoxGeometry(.12, .26, .13), materials.grip, [.19, -.04, -.03], [0, 0, -.18]);
  part(new THREE.SphereGeometry(.12, 12, 10), materials.glove, [.18, -.12, -.06]);
  part(new THREE.BoxGeometry(.12, .23, .12), materials.grip, [-.16, -.25, -.28], [0, 0, .18]);
  part(new THREE.SphereGeometry(.11, 12, 10), materials.glove, [-.15, -.31, -.31]);

  const flash = new THREE.Group();
  part(new THREE.OctahedronGeometry(.11, 0), materials.flash, [0, 0, -.08], [0, 0, Math.PI / 4], flash).scale.set(.8, .8, 2.8);
  part(new THREE.ConeGeometry(.075, .28, 8), materials.flash, [0, 0, -.2], [-Math.PI / 2, 0, 0], flash);
  flash.visible = false;
  flash.position.set(0, .02, -.82);
  weapon.add(flash);
  const muzzleLight = new THREE.PointLight("#ffb75a", 0, 2.2);
  muzzleLight.position.set(0, .02, -.82);
  weapon.add(muzzleLight);
  const smoke = part(new THREE.SphereGeometry(.1, 8, 8), materials.smoke, [0, .02, -.9]);
  smoke.visible = false;
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, .02, -.84);
  weapon.add(muzzle);
  weapon.userData = {
    basePosition: weapon.position.clone(),
    recoil: 0,
    flashTime: 0,
    smokeTime: 0,
    flash,
    muzzleLight,
    smoke,
    muzzle
  };
  camera.add(weapon);
  fpsWeapon = weapon;
}

function setupFps() {
  clearFpsWeapon();
  disposeWorld();
  fpsRocks = [];
  fpsStructures = [];
  modeState = {
    health: 100, score: 0, enemies: [], spawnClock: 0, elapsed: 0, wave: 0,
    waveActive: false, spawned: 0, waveTotal: 0, tracers: [], sparks: [],
    magazineSize: 8, ammo: 8, reserve: 56, reloading: false, reloadElapsed: 0, reloadDuration: 1.35
  };
  titleEl.textContent = "Blizzard Blaster";
  kickerEl.textContent = "FIRST-PERSON ACTION";
  instructionEl.textContent = "WASD to move · mouse to aim · click to fire · R to reload · survive each wave.";
  updateStatsFps();
  updateHud("WASD MOVE  /  CLICK TO FIRE  /  R RELOAD");
  fpsHud.hidden = false;
  set2DView(false);
  setAction("START WAVE", startFpsWave);
  addGround(36);
  for (const [x, z, s] of [[-10,-9,1.4],[-8,10,1.3],[10,-7,1.3],[9,9,1.5],[-3,-12,1],[4,12,1.2],[-13,0,1.1],[13,1,1.1]]) addTree(x, z, s);
  addFpsHouse(-1, 14.2, .88);
  for (const [x, z] of [[-12,-6],[12,-6],[-12,6],[12,6]]) addCandyCane(x, z, .85);
  for (let i = 0; i < 8; i++) {
    const x = Math.sin(i * 5.1) * 10;
    const z = Math.cos(i * 7.3) * 10;
    const radius = .5 + Math.random() * .4;
    const rock = addMesh(new THREE.IcosahedronGeometry(radius, 0), mats.ice, { x, y: radius * .65, z });
    fpsRocks.push({ x, z, radius: radius * .9, mesh: rock });
  }
  mouse.yaw = Math.PI;
  mouse.pitch = 0;
  setCamera({ x: 0, y: 1.7, z: 6 }, { x: 0, y: 1.7, z: 5 });
  createFpsWeapon();
  renderFpsHud();
}
function startFpsWave() {
  if (mode !== "fps" || !modeState || modeState.health <= 0 || modeState.waveActive) return;
  modeState.wave++;
  modeState.waveActive = true;
  modeState.spawned = 0;
  modeState.waveTotal = 5 + modeState.wave * 2;
  modeState.spawnClock = .45;
  setAction("WAVE IN PROGRESS", () => {});
  updateHud(`WAVE ${modeState.wave}  /  BLIZZARD INCOMING`);
  renderFpsHud();
  toast(`Wave ${modeState.wave} incoming!`);
}
function renderFpsHud() {
  if (!modeState) return;
  const healthRatio = THREE.MathUtils.clamp(modeState.health / 100, 0, 1);
  fpsHealthValue.textContent = `${Math.ceil(modeState.health)}%`;
  fpsHealthFill.style.width = `${healthRatio * 100}%`;
  fpsHealthFill.classList.toggle("low", healthRatio <= .3);
  fpsWaveLabel.textContent = modeState.wave ? `WAVE ${modeState.wave}` : "READY";
  fpsWaveProgress.textContent = modeState.waveActive
    ? `INTRUDERS ${modeState.spawned} / ${modeState.waveTotal}`
    : modeState.health <= 0 ? "MISSION FAILED"
      : modeState.wave ? `WAVE ${modeState.wave} CLEARED`
        : "READY FOR WAVE 1";
  fpsAmmo.textContent = modeState.reloading
    ? "RELOADING..."
    : `${modeState.ammo} / ${modeState.reserve}`;
  fpsReloadFill.style.width = modeState.reloading
    ? `${Math.min(1, modeState.reloadElapsed / modeState.reloadDuration) * 100}%`
    : "0%";
  fpsReload.disabled = modeState.reloading || modeState.reserve <= 0 || modeState.ammo >= modeState.magazineSize;
  updateStatsFps();
}
function startFpsReload() {
  if (!modeState || mode !== "fps" || modeState.health <= 0 || modeState.reloading ||
      modeState.reserve <= 0 || modeState.ammo >= modeState.magazineSize) return;
  modeState.reloading = true;
  modeState.reloadElapsed = 0;
  renderFpsHud();
}
function updateStatsFps() {
  setStats([["WAVE", modeState.wave], ["SCORE", modeState.score, true], ["HEALTH", `${Math.max(0, modeState.health)}%`]]);
}
function spawnFpsEnemy() {
  const group = new THREE.Group();
  const edge = Math.floor(Math.random() * 4);
  group.position.set(edge === 0 ? -13 : edge === 1 ? 13 : Math.random() * 22 - 11, 0, edge === 2 ? -13 : edge === 3 ? 13 : Math.random() * 20 - 10);
  addMesh(new THREE.SphereGeometry(.57, 14, 12), mats.white, { x: 0, y: .67, z: 0 }, group);
  addMesh(new THREE.SphereGeometry(.4, 12, 10), mats.white, { x: 0, y: 1.34, z: 0 }, group);
  addMesh(new THREE.SphereGeometry(.09, 8, 8), mats.black, { x: -.15, y: 1.4, z: -.35 }, group);
  addMesh(new THREE.SphereGeometry(.09, 8, 8), mats.black, { x: .15, y: 1.4, z: -.35 }, group);
  addMesh(new THREE.ConeGeometry(.15, .36, 7), mats.candy, { x: 0, y: 1.12, z: -.42 }, group).rotation.x = Math.PI / 2;
  addMesh(new THREE.BoxGeometry(.78, .16, .64), mats.red, { x: 0, y: .96, z: 0 }, group);
  addMesh(new THREE.CylinderGeometry(.07, .1, .34, 8), mats.wood, { x: -.2, y: .35, z: -.33 }, group).rotation.x = Math.PI / 2;
  addMesh(new THREE.CylinderGeometry(.07, .1, .34, 8), mats.wood, { x: .2, y: .35, z: -.33 }, group).rotation.x = Math.PI / 2;
  const maxHealth = 1 + Math.floor((modeState.wave - 1) / 3);
  addMesh(new THREE.BoxGeometry(.8, .075, .05), mats.black, { x: 0, y: 1.9, z: 0 }, group);
  const healthBar = addMesh(new THREE.BoxGeometry(.72, .045, .06), mats.health, { x: 0, y: 1.9, z: -.035 }, group);
  world.add(group);
  modeState.enemies.push({ group, health: maxHealth, maxHealth, healthBar, speed: .7 + Math.random() * .35 + modeState.wave * .035 });
}
function getAudioContext() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return null;
  audioContext ||= new AudioContextType();
  return audioContext;
}
function playShotSound() {
  const context = getAudioContext();
  if (!context) return;
  if (context.state === "suspended") {
    context.resume().catch(error => console.error("Could not resume shot audio:", error));
  }
  const now = context.currentTime;
  const noise = context.createBuffer(1, Math.floor(context.sampleRate * .13), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  const noiseSource = context.createBufferSource();
  noiseSource.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(4200, now);
  filter.frequency.exponentialRampToValueAtTime(700, now + .11);
  const crack = context.createGain();
  crack.gain.setValueAtTime(.42, now);
  crack.gain.exponentialRampToValueAtTime(.001, now + .12);
  noiseSource.connect(filter).connect(crack).connect(context.destination);
  noiseSource.start(now);
  noiseSource.stop(now + .13);
  const thumpOscillator = context.createOscillator();
  const thumpGain = context.createGain();
  thumpOscillator.type = "triangle";
  thumpOscillator.frequency.setValueAtTime(105, now);
  thumpOscillator.frequency.exponentialRampToValueAtTime(38, now + .15);
  thumpGain.gain.setValueAtTime(.36, now);
  thumpGain.gain.exponentialRampToValueAtTime(.001, now + .16);
  thumpOscillator.connect(thumpGain).connect(context.destination);
  thumpOscillator.start(now);
  thumpOscillator.stop(now + .17);
}
function createShotTracer(origin, direction, distance) {
  const streak = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(.055, .025, 1, 8),
    new THREE.MeshBasicMaterial({
      color: "#ff9d35",
      transparent: true,
      opacity: .85,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    })
  );
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(.022, .012, 1, 8),
    new THREE.MeshBasicMaterial({
      color: "#fff4b0",
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    })
  );
  streak.add(glow, core);
  streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  streak.renderOrder = 20;
  scene.add(streak);
  modeState.tracers.push({ streak, glow, core, origin: origin.clone(), direction: direction.clone(), distance, elapsed: 0 });
}
function createShotSparks(point, color) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  for (let i = 0; i < 7; i++) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.035 + Math.random() * .035, 0), material);
    mesh.position.copy(point);
    scene.add(mesh);
    const velocity = new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(1.4 + Math.random() * 2.8);
    modeState.sparks.push({ mesh, material, velocity, elapsed: 0, duration: .22 + Math.random() * .12 });
  }
}
function updateShotEffects(dt) {
  for (let i = modeState.tracers.length - 1; i >= 0; i--) {
    const tracer = modeState.tracers[i];
    tracer.elapsed += dt;
    const speed = 90;
    const segmentLength = Math.min(3.6, tracer.distance);
    const head = Math.min(tracer.distance, tracer.elapsed * speed);
    const tail = Math.max(0, head - segmentLength);
    const visibleLength = Math.max(.06, head - tail);
    const completedAt = tracer.distance / speed;
    const fade = Math.max(0, 1 - Math.max(0, tracer.elapsed - completedAt) / .16);
    tracer.streak.position.copy(tracer.origin).addScaledVector(tracer.direction, (tail + visibleLength / 2));
    tracer.streak.scale.y = visibleLength;
    tracer.glow.material.opacity = .85 * fade;
    tracer.core.material.opacity = fade;
    if (tracer.elapsed > completedAt + .16) {
      scene.remove(tracer.streak);
      for (const mesh of [tracer.glow, tracer.core]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      modeState.tracers.splice(i, 1);
    }
  }
  for (let i = modeState.sparks.length - 1; i >= 0; i--) {
    const spark = modeState.sparks[i];
    spark.elapsed += dt;
    spark.mesh.position.addScaledVector(spark.velocity, dt);
    spark.velocity.y -= 4 * dt;
    spark.mesh.scale.setScalar(Math.max(.01, 1 - spark.elapsed / spark.duration));
    spark.material.opacity = Math.max(0, 1 - spark.elapsed / spark.duration);
    if (spark.elapsed >= spark.duration) {
      scene.remove(spark.mesh);
      spark.mesh.geometry.dispose();
      modeState.sparks.splice(i, 1);
      if (!modeState.sparks.some(item => item.material === spark.material)) spark.material.dispose();
    }
  }
  if (fpsWeapon) {
    const effects = fpsWeapon.userData;
    effects.recoil = Math.max(0, effects.recoil - dt * .72);
    effects.flashTime = Math.max(0, effects.flashTime - dt);
    effects.smokeTime = Math.max(0, effects.smokeTime - dt);
    effects.flash.visible = effects.flashTime > 0;
    effects.muzzleLight.intensity = effects.flashTime > 0 ? 8 * Math.min(1, effects.flashTime * 35) : 0;
    effects.smoke.visible = effects.smokeTime > 0;
    if (effects.smoke.visible) {
      const progress = 1 - effects.smokeTime / .28;
      effects.smoke.scale.setScalar(.8 + progress * 2.2);
      effects.smoke.material.opacity = .3 * effects.smokeTime / .28;
    }
    const walking = keys.has("KeyW") || keys.has("KeyA") || keys.has("KeyS") || keys.has("KeyD");
    const sway = walking && mouse.locked ? Math.sin(modeState.elapsed * 9) * .008 : 0;
    fpsWeapon.position.set(effects.basePosition.x + sway, effects.basePosition.y + Math.abs(sway) * .4, effects.basePosition.z + effects.recoil * .7);
  }
}
const carolScale = [392, 440, 494, 587, 659];
function makeCarolsMelody() {
  let note = 2;
  return Array.from({ length: 16 }, (_, step) => {
    if (step === 0 || step === 8) note = 2;
    else note = THREE.MathUtils.clamp(note + [-2, -1, 1, 2][Math.floor(Math.random() * 4)], 0, carolScale.length - 1);
    return carolScale[note] * (step % 8 === 7 ? 2 : 1);
  });
}
function playMusicTone(frequency, start, duration, volume, type = "sine") {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + .025);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(musicGain);
  oscillator.start(start);
  oscillator.stop(start + duration + .02);
}
function scheduleCarols() {
  if (!musicPlaying) return;
  const context = audioContext;
  if (!context || context.state !== "running" || !musicGain) return;
  while (musicNextTime < context.currentTime + .32) {
    const step = musicStep % 16;
    const frequency = musicMelody[step];
    if (frequency) {
      playMusicTone(frequency, musicNextTime, .27, .17);
      playMusicTone(frequency * 2.01, musicNextTime, .16, .025);
    }
    if (step % 4 === 0) {
      const bass = [196, 146.83, 130.81, 146.83][Math.floor(step / 4)];
      playMusicTone(bass, musicNextTime, .62, .095, "triangle");
      playMusicTone(bass * 1.5, musicNextTime, .42, .025);
    }
    musicNextTime += .34;
    musicStep++;
    if (step === 15) musicMelody = makeCarolsMelody();
  }
}
async function startCarols() {
  if (musicStarting) return;
  musicStarting = true;
  musicToggle.disabled = true;
  let context;
  try {
    context = getAudioContext();
    if (!context) {
      toast("Audio is not available in this browser.");
      return;
    }
    if (context.state !== "running") await context.resume();
  } catch (error) {
    console.error("Could not start holiday music:", error);
    toast("Audio could not start. Check your browser sound settings.");
    return;
  } finally {
    musicStarting = false;
    musicToggle.disabled = false;
  }
  clearTimeout(musicStopTimer);
  musicGain?.disconnect();
  musicGain = context.createGain();
  musicGain.gain.setValueAtTime(.0001, context.currentTime);
  musicGain.gain.linearRampToValueAtTime(.72, context.currentTime + .3);
  musicGain.connect(context.destination);
  musicPlaying = true;
  musicMelody = makeCarolsMelody();
  musicStep = 0;
  musicNextTime = context.currentTime + .04;
  musicToggle.textContent = "♫ STOP CAROLS";
  musicToggle.setAttribute("aria-pressed", "true");
  musicTimer = setInterval(scheduleCarols, 100);
  scheduleCarols();
}
function stopCarols() {
  musicPlaying = false;
  clearInterval(musicTimer);
  if (musicGain) {
    const stoppingGain = musicGain;
    stoppingGain.gain.setTargetAtTime(.0001, audioContext.currentTime, .06);
    musicStopTimer = setTimeout(() => {
      stoppingGain.disconnect();
      if (musicGain === stoppingGain) musicGain = null;
    }, 350);
  }
  musicToggle.textContent = "♫ PLAY CAROLS";
  musicToggle.setAttribute("aria-pressed", "false");
}
function shootFps() {
  if (!modeState || mode !== "fps") return;
  if (modeState.health <= 0) return;
  if (!modeState.waveActive) return;
  if (modeState.reloading) return;
  if (modeState.ammo <= 0) {
    startFpsReload();
    toast("Magazine empty — reloading.");
    return;
  }
  modeState.ammo--;
  renderFpsHud();
  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  raycaster.set(camera.position, direction);
  raycaster.far = 35;
  const targets = [...modeState.enemies.flatMap(e => e.group.children), ...fpsRocks.map(rock => rock.mesh)];
  const hit = raycaster.intersectObjects(targets, false)[0];
  const muzzle = fpsWeapon?.userData.muzzle;
  camera.updateMatrixWorld(true);
  const origin = muzzle ? muzzle.getWorldPosition(new THREE.Vector3()) : camera.position.clone();
  const hitPoint = hit?.point || camera.position.clone().addScaledVector(direction, 35);
  createShotTracer(origin, direction, origin.distanceTo(hitPoint));
  playShotSound();
  if (fpsWeapon) {
    fpsWeapon.userData.recoil = .14;
    fpsWeapon.userData.flashTime = .075;
    fpsWeapon.userData.smokeTime = .28;
  }
  modeState.cameraKick = .055;
  if (hit) {
    const rockHit = fpsRocks.some(rock => rock.mesh === hit.object);
    createShotSparks(hit.point, rockHit ? "#b9f4ff" : "#ffd47b");
  }
  if (hit && !fpsRocks.some(rock => rock.mesh === hit.object)) {
    const enemy = modeState.enemies.find(e => e.group === hit.object.parent);
    if (enemy) {
      enemy.health--;
      const ratio = THREE.MathUtils.clamp(enemy.health / enemy.maxHealth, 0, 1);
      enemy.healthBar.scale.x = ratio;
      enemy.healthBar.position.x = -.36 * (1 - ratio);
      if (enemy.health <= 0) {
        world.remove(enemy.group);
        modeState.enemies.splice(modeState.enemies.indexOf(enemy), 1);
        modeState.score += 100;
        toast("Snow gremlin iced! +100");
      }
      renderFpsHud();
    }
  }
}
function updateFps(dt) {
  modeState.elapsed += dt;
  modeState.cameraKick = Math.max(0, (modeState.cameraKick || 0) - dt * 1.7);
  if (modeState.reloading) {
    modeState.reloadElapsed += dt;
    if (modeState.reloadElapsed >= modeState.reloadDuration) {
      const rounds = Math.min(modeState.magazineSize - modeState.ammo, modeState.reserve);
      modeState.ammo += rounds;
      modeState.reserve -= rounds;
      modeState.reloading = false;
      toast("Reloaded.");
    }
  }
  if (modeState.health > 0 && modeState.waveActive) {
    modeState.spawnClock -= dt;
    if (modeState.spawned < modeState.waveTotal && modeState.enemies.length < Math.min(3 + modeState.wave, 8) && modeState.spawnClock <= 0) {
      spawnFpsEnemy();
      modeState.spawned++;
      modeState.spawnClock = Math.max(.42, 1.15 - modeState.wave * .035);
    }
  }
  if (mouse.locked) {
    const forward = new THREE.Vector3(-Math.sin(mouse.yaw), 0, -Math.cos(mouse.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = new THREE.Vector3();
    if (keys.has("KeyW")) move.add(forward);
    if (keys.has("KeyS")) move.sub(forward);
    if (keys.has("KeyD")) move.add(right);
    if (keys.has("KeyA")) move.sub(right);
    if (move.lengthSq()) {
      move.normalize().multiplyScalar(5.5 * dt);
      const collidesAt = (x, z) => fpsRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + .38) ||
        fpsStructures.some(structure => {
          if ("halfWidth" in structure) {
            return Math.abs(x - structure.x) < structure.halfWidth + .4 &&
              Math.abs(z - structure.z) < structure.halfDepth + .4;
          }
          return Math.hypot(x - structure.x, z - structure.z) < structure.radius + .38;
        });
      const nextX = THREE.MathUtils.clamp(camera.position.x + move.x, -15, 15);
      const nextZ = THREE.MathUtils.clamp(camera.position.z + move.z, -15, 15);
      if (!collidesAt(nextX, camera.position.z)) camera.position.x = nextX;
      if (!collidesAt(camera.position.x, nextZ)) camera.position.z = nextZ;
    }
    camera.position.y = 1.7;
    camera.rotation.order = "YXZ";
    camera.rotation.y = mouse.yaw;
    camera.rotation.x = mouse.pitch - modeState.cameraKick;
  }
  for (let i = modeState.enemies.length - 1; i >= 0; i--) {
    if (modeState.health <= 0) break;
    const enemy = modeState.enemies[i];
    const target = new THREE.Vector3(camera.position.x, 0, camera.position.z);
    const delta = target.sub(enemy.group.position);
    if (delta.length() < .9) {
      modeState.health = Math.max(0, modeState.health - 12);
      world.remove(enemy.group);
      modeState.enemies.splice(i, 1);
      if (modeState.health <= 0) {
        modeState.health = 0;
        modeState.waveActive = false;
        setAction("TRY AGAIN", setupFps);
        toast("The gremlins got you. Reset to fight again.");
      }
    } else {
      delta.normalize();
      enemy.group.position.addScaledVector(delta, enemy.speed * dt);
      enemy.group.lookAt(camera.position.x, .6, camera.position.z);
      enemy.group.position.y = Math.abs(Math.sin(clock.elapsedTime * 5 + i)) * .09;
    }
  }
  if (modeState.waveActive && modeState.spawned >= modeState.waveTotal && modeState.enemies.length === 0) {
    modeState.waveActive = false;
    modeState.health = Math.min(100, modeState.health + 8);
    modeState.reserve += 8;
    setAction(`START WAVE ${modeState.wave + 1}`, startFpsWave);
    toast(`Wave ${modeState.wave} cleared! +8 health and ammo.`);
  }
  updateShotEffects(dt);
  renderFpsHud();
}

const files = [
  ["rook", "♜"], ["knight", "♞"], ["bishop", "♝"], ["queen", "♛"],
  ["king", "♚"], ["bishop", "♝"], ["knight", "♞"], ["rook", "♜"]
];
let chessBoard, chessMeshes, chessSelection, chessTargets, chessTurn, chessEnPassant, chessOver;
const chessGlyphs = {
  white: { king: "♔", queen: "♕", rook: "♖", bishop: "♗", knight: "♘", pawn: "♙" },
  black: { king: "♚", queen: "♛", rook: "♜", bishop: "♝", knight: "♞", pawn: "♟" }
};
function updateChessBoard2D() {
  if (!chessBoard) return;
  const cells = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const piece = chessBoard[r][c];
    const square = document.createElement("button");
    const name = piece ? `${piece.color} ${piece.type}` : "empty";
    square.type = "button";
    square.className = `chess-cell ${(r + c) % 2 ? "dark" : "light"}${piece ? ` ${piece.color}-piece` : ""}`;
    square.setAttribute("role", "gridcell");
    square.setAttribute("aria-label", `${String.fromCharCode(97 + c)}${8 - r}, ${name}`);
    square.textContent = piece ? chessGlyphs[piece.color][piece.type] : "";
    if (chessSelection?.r === r && chessSelection.c === c) square.classList.add("selected");
    if (chessTargets.some(move => move.r === r && move.c === c)) {
      square.classList.add(piece ? "capture-target" : "target");
    }
    square.addEventListener("click", () => handleChessClick(r, c));
    cells.push(square);
  }
  chess2dEl.replaceChildren(...cells);
}
function setupChess() {
  clearFpsWeapon();
  fpsRocks = [];
  fpsStructures = [];
  disposeWorld();
  mode = "chess";
  clearTimeout(chessAiTimer);
  chessAiThinking = false;
  chessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
  chessMeshes = new Map();
  chessSelection = null;
  chessTargets = [];
  chessTurn = "white";
  chessEnPassant = null;
  chessOver = false;
  titleEl.textContent = "Checkmate & Mistletoe";
  kickerEl.textContent = "HOLIDAY CHESS";
  instructionEl.textContent = "Play White against the computer. Select a piece, then a glowing square. Pawns promote to queens.";
  setAction("NEW GAME", setupChess);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const color = (r + c) % 2 ? mats.dark : mats.white;
      const square = addMesh(new THREE.BoxGeometry(1, .22, 1), color, { x: c - 3.5, y: 0, z: r - 3.5 });
      square.userData = { row: r, col: c, chessSquare: true };
      chessMeshes.set(`s${r},${c}`, square);
    }
  }
  addMesh(new THREE.BoxGeometry(8.35, .28, .18), mats.gold, { x: 0, y: -.12, z: -4.08 });
  addMesh(new THREE.BoxGeometry(8.35, .28, .18), mats.gold, { x: 0, y: -.12, z: 4.08 });
  addMesh(new THREE.BoxGeometry(.18, .28, 8), mats.gold, { x: -4.08, y: -.12, z: 0 });
  addMesh(new THREE.BoxGeometry(.18, .28, 8), mats.gold, { x: 4.08, y: -.12, z: 0 });
  for (let c = 0; c < 8; c++) {
    chessBoard[0][c] = { type: files[c][0], color: "black", moved: false };
    chessBoard[1][c] = { type: "pawn", color: "black", moved: false };
    chessBoard[6][c] = { type: "pawn", color: "white", moved: false };
    chessBoard[7][c] = { type: files[c][0], color: "white", moved: false };
  }
  renderChessPieces();
  setCamera({ x: 0, y: 9.7, z: 10.8 }, { x: 0, y: .1, z: 0 });
  updateChessStatus();
  set2DView(true);
}
function renderChessPieces() {
  for (const key of [...chessMeshes.keys()]) if (key.startsWith("p")) {
    const mesh = chessMeshes.get(key);
    mesh.parent?.remove(mesh);
    chessMeshes.delete(key);
  }
  const pieceColors = { white: mats.gold, black: mats.dark };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const piece = chessBoard[r][c];
    if (!piece) continue;
    const group = new THREE.Group();
    group.position.set(c - 3.5, .15, r - 3.5);
    group.userData = { row: r, col: c, chessPiece: true };
    world.add(group);
    const mat = pieceColors[piece.color];
    addMesh(new THREE.CylinderGeometry(.28, .36, .18, 12), mat, { x: 0, y: .08, z: 0 }, group);
    addMesh(new THREE.CylinderGeometry(.13, .22, .45, 10), mat, { x: 0, y: .38, z: 0 }, group);
    if (piece.type === "pawn") {
      addMesh(new THREE.SphereGeometry(.19, 12, 10), mat, { x: 0, y: .72, z: 0 }, group);
    } else if (piece.type === "rook") {
      addMesh(new THREE.CylinderGeometry(.25, .22, .24, 8), mat, { x: 0, y: .72, z: 0 }, group);
      addMesh(new THREE.CylinderGeometry(.27, .27, .11, 8), mats.red, { x: 0, y: .87, z: 0 }, group);
    } else if (piece.type === "knight") {
      const horse = addMesh(new THREE.ConeGeometry(.26, .62, 5), mat, { x: 0, y: .82, z: -.06 }, group);
      horse.rotation.x = -.3;
    } else if (piece.type === "bishop") {
      addMesh(new THREE.SphereGeometry(.24, 10, 10), mat, { x: 0, y: .72, z: 0 }, group);
      addMesh(new THREE.ConeGeometry(.12, .28, 7), mats.red, { x: 0, y: .99, z: 0 }, group);
    } else {
      addMesh(new THREE.SphereGeometry(.24, 10, 10), mat, { x: 0, y: .77, z: 0 }, group);
      addMesh(new THREE.CylinderGeometry(.07, .07, .32, 6), mats.red, { x: 0, y: 1.08, z: 0 }, group);
      addMesh(new THREE.CylinderGeometry(.2, .2, .06, 8), mats.red, { x: 0, y: 1.08, z: 0 }, group);
    }
    chessMeshes.set(`p${r},${c}`, group);
  }
  updateChessHighlights();
}
function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
function pseudoMoves(board, r, c, ep = chessEnPassant) {
  const p = board[r][c];
  if (!p) return [];
  const moves = [];
  const add = (rr, cc, extra = {}) => {
    if (inside(rr, cc) && (!board[rr][cc] || board[rr][cc].color !== p.color)) moves.push({ r: rr, c: cc, ...extra });
  };
  const dirs = p.color === "white" ? -1 : 1;
  if (p.type === "pawn") {
    const next = r + dirs;
    if (inside(next, c) && !board[next][c]) {
      moves.push({ r: next, c });
      if (!p.moved && !board[r + 2 * dirs][c]) moves.push({ r: r + 2 * dirs, c, double: true });
    }
    for (const dc of [-1, 1]) {
      const rr = r + dirs, cc = c + dc;
      if (inside(rr, cc) && board[rr][cc] && board[rr][cc].color !== p.color) moves.push({ r: rr, c: cc });
      if (ep && ep.r === rr && ep.c === cc) moves.push({ r: rr, c: cc, ep: true });
    }
  } else if (p.type === "knight") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) add(r + dr, c + dc);
  } else if (p.type === "king") {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
    if (!p.moved && !isInCheck(board, p.color)) {
      for (const side of [-1, 1]) {
        const rookCol = side < 0 ? 0 : 7;
        const rook = board[r][rookCol];
        const gapCols = side < 0 ? [1, 2, 3] : [5, 6];
        const transitCols = side < 0 ? [3, 2] : [5, 6];
        if (rook?.type !== "rook" || rook.color !== p.color || rook.moved || gapCols.some(cc => board[r][cc])) continue;
        if (transitCols.some(cc => isSquareAttacked(board, r, cc, p.color === "white" ? "black" : "white"))) continue;
        moves.push({ r, c: side < 0 ? 2 : 6, castle: side });
      }
    }
  } else {
    const directions = p.type === "bishop" ? [[1,1],[1,-1],[-1,1],[-1,-1]]
      : p.type === "rook" ? [[1,0],[-1,0],[0,1],[0,-1]]
      : [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
    for (const [dr, dc] of directions) {
      let rr = r + dr, cc = c + dc;
      while (inside(rr, cc)) {
        if (!board[rr][cc]) moves.push({ r: rr, c: cc });
        else {
          if (board[rr][cc].color !== p.color) moves.push({ r: rr, c: cc });
          break;
        }
        rr += dr; cc += dc;
      }
    }
  }
  return moves;
}
function isSquareAttacked(board, r, c, byColor) {
  for (let pr = 0; pr < 8; pr++) for (let pc = 0; pc < 8; pc++) {
    const piece = board[pr][pc];
    if (!piece || piece.color !== byColor) continue;
    const dr = r - pr;
    const dc = c - pc;
    if (piece.type === "pawn") {
      const dir = piece.color === "white" ? -1 : 1;
      if (dr === dir && Math.abs(dc) === 1) return true;
    } else if (piece.type === "king") {
      if (Math.max(Math.abs(dr), Math.abs(dc)) === 1) return true;
    } else if (piece.type === "knight") {
      if (Math.abs(dr) * Math.abs(dc) === 2) return true;
    } else {
      const diagonal = Math.abs(dr) === Math.abs(dc);
      const straight = dr === 0 || dc === 0;
      if ((piece.type === "bishop" && !diagonal) ||
          (piece.type === "rook" && !straight) ||
          (piece.type === "queen" && !diagonal && !straight) ||
          (!diagonal && !straight)) continue;
      const stepR = Math.sign(dr);
      const stepC = Math.sign(dc);
      let row = pr + stepR;
      let col = pc + stepC;
      while (row !== r || col !== c) {
        if (board[row][col]) break;
        row += stepR;
        col += stepC;
      }
      if (row === r && col === c) return true;
    }
  }
  return false;
}
function isInCheck(board, color) {
  let king = null;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c]?.type === "king" && board[r][c].color === color) king = { r, c };
  return king ? isSquareAttacked(board, king.r, king.c, color === "white" ? "black" : "white") : true;
}
function simulateMove(board, from, move) {
  const next = board.map(row => row.map(piece => piece && { ...piece }));
  const piece = next[from.r][from.c];
  next[from.r][from.c] = null;
  if (move.ep) next[from.r][move.c] = null;
  if (move.castle) {
    const rookFrom = move.castle < 0 ? 0 : 7;
    const rookTo = move.castle < 0 ? 3 : 5;
    next[from.r][rookTo] = next[from.r][rookFrom];
    next[from.r][rookFrom] = null;
    if (next[from.r][rookTo]) next[from.r][rookTo].moved = true;
  }
  next[move.r][move.c] = { ...piece, moved: true, ...(piece.type === "pawn" && (move.r === 0 || move.r === 7) ? { type: "queen" } : {}) };
  return next;
}
function legalMoves(board, r, c, enPassant = chessEnPassant) {
  const piece = board[r][c];
  if (!piece) return [];
  return pseudoMoves(board, r, c, enPassant).filter(move => !isInCheck(simulateMove(board, { r, c }, move), piece.color));
}
function allLegalChessMoves(board, color, enPassant) {
  const moves = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (board[r][c]?.color !== color) continue;
    for (const move of legalMoves(board, r, c, enPassant)) moves.push({ from: { r, c }, move });
  }
  return moves;
}
function evaluateChessPosition(board) {
  const value = { pawn: 100, knight: 320, bishop: 335, rook: 500, queen: 900, king: 20000 };
  let score = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const piece = board[r][c];
    if (!piece) continue;
    const sign = piece.color === "white" ? 1 : -1;
    const centerBonus = piece.type === "king" ? 0 : (3.5 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) / 2) * 5;
    score += sign * (value[piece.type] + centerBonus);
  }
  return score;
}
function searchChess(board, enPassant, depth, color, alpha, beta, ply = 0) {
  if (depth === 0) {
    if (isInCheck(board, color)) {
      if (!allLegalChessMoves(board, color, enPassant).length) {
        return color === "white" ? -100000 + ply : 100000 - ply;
      }
      return evaluateChessPosition(board) + (color === "white" ? -60 : 60);
    }
    return evaluateChessPosition(board);
  }
  const moves = allLegalChessMoves(board, color, enPassant);
  if (!moves.length) {
    if (!isInCheck(board, color)) return 0;
    return color === "white" ? -100000 + ply : 100000 - ply;
  }
  moves.sort((a, b) => Number(Boolean(board[b.move.r][b.move.c])) - Number(Boolean(board[a.move.r][a.move.c])));
  const maximizing = color === "white";
  let best = maximizing ? -Infinity : Infinity;
  for (const { from, move } of moves) {
    const piece = board[from.r][from.c];
    const nextBoard = simulateMove(board, from, move);
    const nextEnPassant = piece.type === "pawn" && move.double
      ? { r: (from.r + move.r) / 2, c: from.c }
      : null;
    const value = searchChess(nextBoard, nextEnPassant, depth - 1, maximizing ? "black" : "white", alpha, beta, ply + 1);
    best = maximizing ? Math.max(best, value) : Math.min(best, value);
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}
function chooseComputerChessMove() {
  const moves = allLegalChessMoves(chessBoard, "black", chessEnPassant);
  let bestMove = null;
  let bestScore = Infinity;
  for (const candidate of moves) {
    const piece = chessBoard[candidate.from.r][candidate.from.c];
    const board = simulateMove(chessBoard, candidate.from, candidate.move);
    const enPassant = piece.type === "pawn" && candidate.move.double
      ? { r: (candidate.from.r + candidate.move.r) / 2, c: candidate.from.c }
      : null;
    const score = searchChess(board, enPassant, 1, "white", -Infinity, Infinity, 1);
    if (score < bestScore) {
      bestScore = score;
      bestMove = candidate;
    }
  }
  return bestMove;
}
function scheduleComputerChessMove() {
  if (chessAiThinking || chessOver || mode !== "chess" || chessTurn !== "black") return;
  chessAiThinking = true;
  chessAiTimer = setTimeout(() => {
    if (chessOver || mode !== "chess" || chessTurn !== "black") {
      chessAiThinking = false;
      return;
    }
    const choice = chooseComputerChessMove();
    chessAiThinking = false;
    if (choice) applyChessMove(choice.from, choice.move);
    else updateChessStatus();
  }, 180);
}
function applyChessMove(from, move) {
  const piece = chessBoard[from.r][from.c];
  chessBoard = simulateMove(chessBoard, from, move);
  chessEnPassant = piece.type === "pawn" && move.double ? { r: (from.r + move.r) / 2, c: from.c } : null;
  chessTurn = chessTurn === "white" ? "black" : "white";
  chessSelection = null;
  chessTargets = [];
  renderChessPieces();
  updateChessStatus();
}
function hasLegalMove(color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (chessBoard[r][c]?.color === color && legalMoves(chessBoard, r, c).length) return true;
  }
  return false;
}
function updateChessStatus() {
  const checked = isInCheck(chessBoard, chessTurn);
  const canMove = hasLegalMove(chessTurn);
  if (!canMove) {
    chessOver = true;
    if (checked) {
      const winner = chessTurn === "white" ? "BLACK" : "WHITE";
      setStats([["GAME", "OVER"], ["WINNER", winner, true]]);
      updateHud(`CHECKMATE  /  ${winner} WINS`);
    } else {
      setStats([["GAME", "OVER"], ["RESULT", "DRAW", true]]);
      updateHud("STALEMATE  /  IT'S A DRAW");
    }
  } else {
    const turnLabel = chessTurn === "white" ? "YOUR TURN" : "COMPUTER";
    setStats([["TURN", turnLabel, true], ["STATUS", checked ? "CHECK!" : "IN PLAY"]]);
    updateHud(chessTurn === "white"
      ? `YOUR TURN${checked ? "  /  CHECK!" : ""}`
      : `COMPUTER THINKING${checked ? "  /  CHECK!" : ""}`);
    if (chessTurn === "black") scheduleComputerChessMove();
  }
}
function updateChessHighlights() {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const square = chessMeshes.get(`s${r},${c}`);
    const base = (r + c) % 2 ? mats.dark : mats.white;
    square.material = base;
    square.material.emissive?.set(0x000000);
    square.material = base;
  }
  if (chessSelection) chessMeshes.get(`s${chessSelection.r},${chessSelection.c}`).material = mats.gold;
  for (const move of chessTargets) chessMeshes.get(`s${move.r},${move.c}`).material = mats.ice;
  updateChessBoard2D();
}
function handleChessClick(row, col) {
  if (chessOver || chessTurn !== "white" || chessAiThinking) return;
  const piece = chessBoard[row][col];
  if (chessSelection) {
    const move = chessTargets.find(m => m.r === row && m.c === col);
    if (move) return applyChessMove(chessSelection, move);
  }
  if (piece?.color === chessTurn) {
    chessSelection = { r: row, c: col };
    chessTargets = legalMoves(chessBoard, row, col);
    updateChessHighlights();
  } else if (chessSelection) {
    chessSelection = null;
    chessTargets = [];
    updateChessHighlights();
  }
}

function onCanvasClick(event) {
  if (mode === "fps") {
    if (!mouse.locked) renderer.domElement.requestPointerLock();
    else shootFps();
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (mode === "defense") {
    const groundHits = raycaster.intersectObjects(world.children, true).filter(hit => Math.abs(hit.point.y) < .24);
    if (groundHits.length) buildTower(groundHits[0].point);
  } else if (mode === "chess") {
    const hits = raycaster.intersectObjects(world.children, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj && !obj.userData?.chessSquare && !obj.userData?.chessPiece) obj = obj.parent;
      if (obj?.userData?.chessSquare) return handleChessClick(obj.userData.row, obj.userData.col);
      if (obj?.userData?.chessPiece) return handleChessClick(obj.userData.row, obj.userData.col);
    }
  }
}

function onDefense2DClick(event) {
  if (mode !== "defense" || !view2d) return;
  const rect = defense2dEl.getBoundingClientRect();
  const map = defenseMapTransform(rect.width, rect.height);
  const x = (event.clientX - rect.left - map.x0) / map.scale - 12;
  const z = 7 - (event.clientY - rect.top - map.y0) / map.scale;
  buildTower({ x, z });
}

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  drawDefense2D();
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  if (snow) {
    const positions = snow.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      positions.array[i * 3 + 1] -= dt * (1.2 + (i % 4) * .24);
      positions.array[i * 3] += Math.sin(clock.elapsedTime + i) * dt * .12;
      if (positions.array[i * 3 + 1] < -.2) {
        positions.array[i * 3 + 1] = 18;
        positions.array[i * 3 + 2] = (Math.random() - .5) * 48;
      }
    }
    positions.needsUpdate = true;
  }
  if (mode === "defense" && modeState) updateDefense(dt);
  if (mode === "fps" && modeState) updateFps(dt);
  renderer.render(scene, camera);
}

document.querySelectorAll(".mode-tab").forEach(tab => tab.addEventListener("click", () => setMode(tab.dataset.mode)));
restartButton.addEventListener("click", () => setMode(mode));
viewToggle.addEventListener("click", () => set2DView(!view2d));
defense2dEl.addEventListener("click", onDefense2DClick);
fpsReload.addEventListener("click", startFpsReload);
musicToggle.addEventListener("click", () => musicPlaying ? stopCarols() : startCarols());
function syncFullscreenControls() {
  const isFullscreen = document.fullscreenElement === stage || stage.classList.contains("css-fullscreen");
  fullscreenExit.hidden = !isFullscreen;
  fullscreenButton.textContent = isFullscreen ? "EXIT FULLSCREEN" : "⛶ FULLSCREEN";
  if (isFullscreen) requestAnimationFrame(resize);
}
function enterCssFullscreen() {
  stage.classList.add("css-fullscreen");
  syncFullscreenControls();
  toast("Expanded game view enabled. Press Escape to return.");
}
function exitGameFullscreen() {
  if (document.fullscreenElement === stage) {
    document.exitFullscreen().catch(() => toast("Use Escape to leave fullscreen."));
    return;
  }
  stage.classList.remove("css-fullscreen");
  syncFullscreenControls();
  resize();
}
fullscreenButton.addEventListener("click", async () => {
  if (document.fullscreenElement === stage || stage.classList.contains("css-fullscreen")) {
    exitGameFullscreen();
    return;
  }
  if (!stage.requestFullscreen) {
    enterCssFullscreen();
    return;
  }
  try {
    await stage.requestFullscreen();
  } catch {
    enterCssFullscreen();
  }
});
fullscreenExit.addEventListener("click", exitGameFullscreen);
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement === stage) stage.classList.remove("css-fullscreen");
  syncFullscreenControls();
});
renderer.domElement.addEventListener("click", onCanvasClick);
document.addEventListener("pointerlockchange", () => {
  mouse.locked = document.pointerLockElement === renderer.domElement;
  if (mode === "fps") {
    setAction(mouse.locked ? "BLIZZARD ACTIVE" : "ENTER THE BLIZZARD", () => renderer.domElement.requestPointerLock());
    if (!mouse.locked) toast("Click the game to jump back in.");
  }
});
document.addEventListener("mousemove", event => {
  if (!mouse.locked || mode !== "fps") return;
  mouse.yaw -= event.movementX * .0024;
  mouse.pitch = THREE.MathUtils.clamp(mouse.pitch - event.movementY * .002, -1.25, 1.25);
});
document.addEventListener("keydown", event => {
  if (event.code === "Escape" && stage.classList.contains("css-fullscreen")) exitGameFullscreen();
  if (mode === "fps" && event.code === "KeyR") {
    event.preventDefault();
    startFpsReload();
  }
  keys.add(event.code);
  if (mode === "fps" && ["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) event.preventDefault();
});
document.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resize);
window.addEventListener("pagehide", () => {
  if (musicPlaying) stopCarols();
});
addSnowfall();
setupDefense();
resize();
loading.classList.add("hidden");
animate();
