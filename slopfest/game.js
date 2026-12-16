import { createDefenseGame } from "./defense.js";
import { createFpsGame } from "./fps.js";
import { createChessGame } from "./chess.js";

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
let worldMeshes = [];
let snow;
let toastTimer;
let view2d = false;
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
const gameRuntime = {
  THREE, scene, world, camera, raycaster, clock, keys, mouse, mats, fpsStructures,
  stage, titleEl, kickerEl, instructionEl, defense2dEl, chess2dEl, fpsHud, fpsHealthValue, fpsHealthFill, fpsWaveLabel,
  fpsWaveProgress, fpsAmmo, fpsReload, fpsReloadFill, musicToggle,
  setStats, toast, updateHud, setAction, set2DView, setCamera, disposeWorld,
  addMesh, addGround, addTree, addCandyCane, addFpsHouse,
  get mode() { return mode; },
  get view2d() { return view2d; }
};
const defenseGame = createDefenseGame(gameRuntime);
const fpsGame = createFpsGame(gameRuntime);
const chessGame = createChessGame(gameRuntime);

function setMode(nextMode) {
  if (mouse.locked) document.exitPointerLock();
  if (nextMode !== "fps") {
    fpsGame.cleanup();
    fpsStructures.length = 0;
  }
  mode = nextMode;
  set2DView(false);
  viewToggle.hidden = mode === "fps";
  document.querySelectorAll(".mode-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.mode === mode));
  crosshair.classList.toggle("visible", mode === "fps");
  stage.classList.toggle("fps-mode", mode === "fps");
  fpsHud.hidden = mode !== "fps";
  if (mode === "defense") defenseGame.setup();
  if (mode === "fps") fpsGame.setup();
  if (mode === "chess") chessGame.setup();
}

function set2DView(enabled) {
  view2d = enabled && (mode === "defense" || mode === "chess");
  const defenseView = view2d && mode === "defense";
  const chessView = view2d && mode === "chess";
  renderer.domElement.hidden = view2d;
  defense2dEl.hidden = !defenseView;
  chess2dEl.hidden = !chessView;
  stage.classList.toggle("defense-2d-mode", defenseView);
  stage.classList.toggle("chess-2d-mode", chessView);
  viewToggle.hidden = mode === "fps";
  viewToggle.textContent = view2d ? "3D VIEW" : "2D VIEW";
  viewToggle.setAttribute("aria-label", view2d ? "Switch to 3D view" : "Switch to 2D view");
  if (defenseView) defenseGame.draw2D();
}

function onCanvasClick(event) {
  if (mode === "fps") {
    fpsGame.click();
    if (!mouse.locked) {
      try {
        const request = renderer.domElement.requestPointerLock();
        if (request && typeof request.catch === "function") {
          request.catch(error => {
            console.error("Could not lock mouse for FPS aiming:", error);
            toast("Mouse aim unavailable; you can still fire.");
          });
        }
      } catch (error) {
        console.error("Could not lock mouse for FPS aiming:", error);
        toast("Mouse aim unavailable; you can still fire.");
      }
    }
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (mode === "defense") {
    const groundHits = raycaster.intersectObjects(world.children, true).filter(hit => Math.abs(hit.point.y) < .24);
    if (groundHits.length) defenseGame.buildAt(groundHits[0].point);
  } else if (mode === "chess") {
    const hits = raycaster.intersectObjects(world.children, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj && !obj.userData?.chessSquare && !obj.userData?.chessPiece) obj = obj.parent;
      if (obj?.userData?.chessSquare) return chessGame.handleClick(obj.userData.row, obj.userData.col);
      if (obj?.userData?.chessPiece) return chessGame.handleClick(obj.userData.row, obj.userData.col);
    }
  }
}

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  defenseGame.draw2D();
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
  if (mode === "defense") defenseGame.update(dt);
  if (mode === "fps") fpsGame.update(dt);
  renderer.render(scene, camera);
}

document.querySelectorAll(".mode-tab").forEach(tab => tab.addEventListener("click", () => setMode(tab.dataset.mode)));
restartButton.addEventListener("click", () => setMode(mode));
viewToggle.addEventListener("click", () => set2DView(!view2d));
defense2dEl.addEventListener("click", event => defenseGame.on2DClick(event));
fpsReload.addEventListener("click", () => fpsGame.reload());
musicToggle.addEventListener("click", () => fpsGame.toggleCarols());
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
  fpsGame.keyDown(event);
  keys.add(event.code);
  if (mode === "fps" && ["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) event.preventDefault();
});
document.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resize);
window.addEventListener("pagehide", () => {
  fpsGame.stopCarolsIfPlaying();
});
addSnowfall();
setMode("defense");
resize();
loading.classList.add("hidden");
animate();
