import * as THREE from "three";

// --- Constants ---
const ARENA_RADIUS = 22;
const ARENA_HEIGHT = 10;
const PLAYER_SPEED = 14;
const TURN_SPEED = 2.4;
const MOUSE_SENSITIVITY = 0.0025;
const PITCH_LIMIT = 0.4;
const BULLET_SPEED = 55;
const BULLET_LIFETIME = 1.8;
const DIFFICULTIES = {
  easy: {
    label: "Easy",
    playerMaxHp: 120,
    enemyMaxHp: 80,
    playerDamage: 22,
    enemyDamage: 12,
    enemySpeed: 6,
    enemyFireCooldown: 1.35,
    enemyShootRange: 22,
    enemyChaseRange: 28,
    fireCooldown: 0.28,
  },
  normal: {
    label: "Normal",
    playerMaxHp: 100,
    enemyMaxHp: 100,
    playerDamage: 18,
    enemyDamage: 18,
    enemySpeed: 9,
    enemyFireCooldown: 0.9,
    enemyShootRange: 28,
    enemyChaseRange: 35,
    fireCooldown: 0.35,
  },
  hard: {
    label: "Hard",
    playerMaxHp: 80,
    enemyMaxHp: 120,
    playerDamage: 14,
    enemyDamage: 24,
    enemySpeed: 12,
    enemyFireCooldown: 0.55,
    enemyShootRange: 32,
    enemyChaseRange: 40,
    fireCooldown: 0.42,
  },
};

// --- DOM ---
const canvas = document.getElementById("game-canvas");
const uiRoot = document.getElementById("ui");
const startScreen = document.getElementById("start-screen");
const endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud");
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const playerHpBar = document.getElementById("player-hp");
const enemyHpBar = document.getElementById("enemy-hp");
const playerHpText = document.getElementById("player-hp-text");
const enemyHpText = document.getElementById("enemy-hp-text");
const weaponStatus = document.getElementById("weapon-status");
const reloadFill = document.getElementById("reload-fill");
const hudDifficulty = document.getElementById("hud-difficulty");
const hudTimer = document.getElementById("hud-timer");
const hudDistance = document.getElementById("hud-distance");
const endTitle = document.getElementById("end-title");
const endMessage = document.getElementById("end-message");
const diffHint = document.getElementById("diff-hint");

// --- State ---
let selectedDifficulty = "normal";
let gameRunning = false;
let playerHp = 100;
let enemyHp = 100;
let playerMaxHp = 100;
let enemyMaxHp = 100;
let matchTime = 0;
let playerFireTimer = 0;
let enemyFireTimer = 0;
const keys = { up: false, down: false, left: false, right: false, space: false };

function getDiff() {
  return DIFFICULTIES[selectedDifficulty];
}

const bullets = [];
const bulletGeo = new THREE.SphereGeometry(0.12, 8, 8);
const playerBulletMat = new THREE.MeshBasicMaterial({ color: 0x6ec4ff });
const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0x55bbff });

// --- Three.js setup ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c1018);
scene.fog = new THREE.Fog(0x0c1018, 45, 90);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.7, 0);

// Lighting
const ambient = new THREE.AmbientLight(0x445566, 0.55);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffeedd, 1.1);
sun.position.set(12, 28, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 80;
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
scene.add(sun);

const rim = new THREE.PointLight(0x3d9eff, 0.6, 50);
rim.position.set(-10, 6, -10);
scene.add(rim);

const rim2 = new THREE.PointLight(0xff6b4a, 0.5, 50);
rim2.position.set(10, 6, 10);
scene.add(rim2);

// --- Arena ---
function buildArena() {
  const floorGeo = new THREE.CircleGeometry(ARENA_RADIUS, 64);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1a2235,
    roughness: 0.85,
    metalness: 0.15,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(ARENA_RADIUS * 2, 32, 0x2a3a55, 0x1e2a40);
  grid.position.y = 0.02;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2a3548,
    roughness: 0.7,
    metalness: 0.2,
  });
  const wallHeight = ARENA_HEIGHT;
  const segments = 24;
  const wallGroup = new THREE.Group();

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const nextAngle = ((i + 1) / segments) * Math.PI * 2;
    const midAngle = (angle + nextAngle) / 2;
    const chord = 2 * ARENA_RADIUS * Math.sin((nextAngle - angle) / 2);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.2, wallHeight, 1.2), wallMat);
    wall.position.set(
      Math.cos(midAngle) * (ARENA_RADIUS - 0.6),
      wallHeight / 2,
      Math.sin(midAngle) * (ARENA_RADIUS - 0.6)
    );
    wall.rotation.y = -midAngle + Math.PI / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    wallGroup.add(wall);
  }
  scene.add(wallGroup);

  // Cover pillars
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a4a62, roughness: 0.6 });
  const pillarPositions = [
    [8, 0, 6], [-7, 0, -8], [-5, 0, -14], [-10, 0, 5], [12, 0, -4],
  ];
  pillarPositions.forEach(([x, y, z]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 3.5, 12), pillarMat);
    pillar.position.set(x, 1.75, z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
  });
}

buildArena();

// --- Player ---
const player = {
  x: 0,
  z: 12,
  yaw: 0,
  pitch: 0,
  height: 1.7,
};

// --- Enemy: Ryu (Street Fighter stylized low-poly) ---
function buildRyu() {
  const ryu = new THREE.Group();

  const mat = {
    gi: new THREE.MeshStandardMaterial({ color: 0xf2f0e8, roughness: 0.8 }),
    giDark: new THREE.MeshStandardMaterial({ color: 0xd8d6ce, roughness: 0.85 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xc49a62, roughness: 0.65 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.9 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.5 }),
    red: new THREE.MeshStandardMaterial({ color: 0xcc1f1f, roughness: 0.5 }),
    energy: new THREE.MeshBasicMaterial({
      color: 0x66ccff,
      transparent: true,
      opacity: 0.75,
    }),
  };

  const box = THREE.BoxGeometry;
  const part = (geo, material, x, y, z, opts = {}) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.ry = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    if (opts.sx) mesh.scale.set(opts.sx, opts.sy ?? opts.sx, opts.sz ?? opts.sx);
    mesh.castShadow = true;
    ryu.add(mesh);
    return mesh;
  };

  // Gi torso & skirt
  part(new box(0.72, 0.95, 0.42), mat.gi, 0, 1.08, 0);
  part(new box(0.88, 0.42, 0.5), mat.gi, 0, 0.58, 0);
  part(new box(0.78, 0.12, 0.46), mat.belt, 0, 0.88, 0);

  // Head & face
  part(new THREE.SphereGeometry(0.34, 14, 14), mat.skin, 0, 1.88, 0);
  part(new box(0.52, 0.28, 0.38), mat.hair, 0, 2.12, -0.04);
  part(new box(0.36, 0.1, 0.06), mat.hair, 0, 2.02, 0.3);

  // Red headband
  part(new box(0.56, 0.09, 0.08), mat.red, 0, 1.98, 0.3);
  part(new box(0.34, 0.06, 0.05), mat.red, -0.22, 1.94, 0.12, { ry: 0.35 });
  part(new box(0.34, 0.06, 0.05), mat.red, 0.22, 1.94, 0.12, { ry: -0.35 });

  // Fighting stance — lead arm extended (+Z), guard arm pulled back
  part(new box(0.2, 0.38, 0.2), mat.gi, 0.12, 1.22, 0.38, { rx: -0.9 });
  part(new box(0.17, 0.3, 0.17), mat.skin, 0.12, 0.98, 0.62, { rx: -0.35 });
  part(new box(0.22, 0.22, 0.22), mat.red, 0.12, 0.82, 0.82);

  part(new box(0.2, 0.36, 0.2), mat.gi, -0.38, 1.28, -0.08, { rx: -1.4, ry: 0.25 });
  part(new box(0.17, 0.28, 0.17), mat.skin, -0.52, 1.02, -0.22, { rx: -0.6, ry: 0.2 });
  part(new box(0.2, 0.2, 0.2), mat.red, -0.58, 0.9, -0.32);

  // Torn gi sleeves (short white cuffs)
  part(new box(0.14, 0.14, 0.14), mat.giDark, 0.28, 1.38, 0.2);
  part(new box(0.14, 0.14, 0.14), mat.giDark, -0.42, 1.42, -0.02);

  // Legs — wide karate stance
  part(new box(0.26, 0.52, 0.28), mat.gi, 0.22, 0.38, 0.28, { rx: 0.15 });
  part(new box(0.26, 0.52, 0.28), mat.gi, -0.22, 0.38, -0.18, { rx: -0.1 });
  part(new box(0.2, 0.1, 0.32), mat.skin, 0.22, 0.08, 0.42);
  part(new box(0.2, 0.1, 0.32), mat.skin, -0.22, 0.08, -0.28);

  // Ground ring (dojo target)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.2, 32),
    new THREE.MeshBasicMaterial({
      color: 0xcc1f1f,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ryu.add(ring);

  // Subtle hadouken-ready glow
  const aura = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    mat.energy
  );
  aura.position.set(0.12, 0.78, 0.95);
  ryu.add(aura);

  const light = new THREE.PointLight(0xffeedd, 0.9, 10);
  light.position.set(0, 1.8, 0.5);
  ryu.add(light);

  return { group: ryu, aura, ring };
}

const enemyGroup = new THREE.Group();
enemyGroup.scale.set(1.35, 1.35, 1.35);
const ryuParts = buildRyu();
enemyGroup.add(ryuParts.group);
const enemyAura = ryuParts.aura;

scene.add(enemyGroup);

const enemy = {
  x: 0,
  z: -14,
  yaw: 0,
  strafeDir: 1,
  strafeTimer: 0,
};

function syncEnemyVisual() {
  enemyGroup.position.set(enemy.x, 0, enemy.z);
  enemyGroup.rotation.y = enemy.yaw;
  if (enemyAura) {
    enemyAura.material.opacity = 0.55 + Math.sin(Date.now() * 0.006) * 0.2;
    enemyAura.scale.setScalar(0.9 + Math.sin(Date.now() * 0.008) * 0.15);
  }
}

// Obstacle collision (pillars + walls)
function getObstacles() {
  return [
    { x: 8, z: 6, r: 1.5 },
    { x: -7, z: -8, r: 1.5 },
    { x: -5, z: -14, r: 1.5 },
    { x: -10, z: 5, r: 1.5 },
    { x: 12, z: -4, r: 1.5 },
  ];
}

function clampToArena(x, z) {
  const dist = Math.hypot(x, z);
  const maxDist = ARENA_RADIUS - 1.5;
  if (dist > maxDist) {
    const scale = maxDist / dist;
    return { x: x * scale, z: z * scale };
  }
  return { x, z };
}

function resolveObstacles(x, z, radius = 0.5) {
  let nx = x;
  let nz = z;
  for (const obs of getObstacles()) {
    const dx = nx - obs.x;
    const dz = nz - obs.z;
    const dist = Math.hypot(dx, dz);
    const minDist = obs.r + radius;
    if (dist < minDist && dist > 0.001) {
      const push = (minDist - dist) / dist;
      nx += dx * push;
      nz += dz * push;
    }
  }
  const clamped = clampToArena(nx, nz);
  return clamped;
}

// --- Crosshair ---
const crosshair = document.createElement("div");
crosshair.className = "crosshair";
crosshair.classList.add("hidden");
document.body.appendChild(crosshair);

// --- Input ---
function onKey(e, down) {
  switch (e.code) {
    case "ArrowUp": keys.up = down; e.preventDefault(); break;
    case "ArrowDown": keys.down = down; e.preventDefault(); break;
    case "ArrowLeft": keys.left = down; e.preventDefault(); break;
    case "ArrowRight": keys.right = down; e.preventDefault(); break;
    case "Space":
      if (down && gameRunning) firePlayerBullet();
      e.preventDefault();
      break;
    default: break;
  }
}

window.addEventListener("keydown", (e) => onKey(e, true));
window.addEventListener("keyup", (e) => onKey(e, false));

let pointerLocked = false;

function requestPointerLock() {
  if (!gameRunning) return;
  canvas.requestPointerLock();
}

function onPointerLockChange() {
  pointerLocked = document.pointerLockElement === canvas;
  document.body.classList.toggle("pointer-locked", pointerLocked);
  if (gameRunning) updateHud();
}

function onMouseMove(e) {
  if (!gameRunning || !pointerLocked) return;
  player.yaw -= e.movementX * MOUSE_SENSITIVITY;
  player.pitch = THREE.MathUtils.clamp(
    player.pitch - e.movementY * MOUSE_SENSITIVITY,
    -PITCH_LIMIT,
    PITCH_LIMIT
  );
}

function onMouseDown(e) {
  if (!gameRunning) return;
  if (e.button !== 0) return;
  if (!pointerLocked) {
    requestPointerLock();
    return;
  }
  firePlayerBullet();
}

document.addEventListener("pointerlockchange", onPointerLockChange);
canvas.addEventListener("mousemove", onMouseMove);
canvas.addEventListener("mousedown", onMouseDown);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// --- Shooting ---
function fireBullet(fromX, fromY, fromZ, dirX, dirZ, isPlayer) {
  const mesh = new THREE.Mesh(bulletGeo, isPlayer ? playerBulletMat : enemyBulletMat);
  mesh.position.set(fromX, fromY, fromZ);
  scene.add(mesh);
  bullets.push({
    mesh,
    vx: dirX * BULLET_SPEED,
    vz: dirZ * BULLET_SPEED,
    life: BULLET_LIFETIME,
    isPlayer,
  });
}

function firePlayerBullet() {
  if (playerFireTimer > 0) return;
  playerFireTimer = getDiff().fireCooldown;
  const cosPitch = Math.cos(player.pitch);
  const dirX = -Math.sin(player.yaw) * cosPitch;
  const dirZ = -Math.cos(player.yaw) * cosPitch;
  fireBullet(player.x, player.height - 0.15, player.z, dirX, dirZ, true);
  updateHud();
}

function fireEnemyBullet() {
  if (enemyFireTimer > 0) return;
  enemyFireTimer = getDiff().enemyFireCooldown;
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const len = Math.hypot(dx, dz) || 1;
  const dirX = dx / len;
  const dirZ = dz / len;
  fireBullet(enemy.x, 1.5, enemy.z, dirX, dirZ, false);
}

// --- Hit detection ---
function segmentHitsTarget(bx, bz, ox, oz, radius) {
  return Math.hypot(bx - ox, bz - oz) < radius;
}

function bulletHitsObstacle(x, z) {
  if (Math.hypot(x, z) > ARENA_RADIUS - 1) return true;
  for (const obs of getObstacles()) {
    if (Math.hypot(x - obs.x, z - obs.z) < obs.r + 0.2) return true;
  }
  return false;
}

function damagePlayer(amount) {
  playerHp = Math.max(0, playerHp - amount);
  updateHud();
  if (playerHp <= 0) endGame(false);
}

function damageEnemy(amount) {
  enemyHp = Math.max(0, enemyHp - amount);
  updateHud();
  if (enemyHp <= 0) endGame(true);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function updateHud() {
  const d = getDiff();
  playerHpBar.style.width = `${(playerHp / playerMaxHp) * 100}%`;
  enemyHpBar.style.width = `${(enemyHp / enemyMaxHp) * 100}%`;
  playerHpText.textContent = Math.ceil(playerHp);
  enemyHpText.textContent = Math.ceil(enemyHp);

  hudDifficulty.textContent = d.label;
  hudDifficulty.className = `hud-badge ${selectedDifficulty}`;
  hudTimer.textContent = formatTime(matchTime);

  const dist = Math.hypot(player.x - enemy.x, player.z - enemy.z);
  hudDistance.textContent = `${Math.round(dist)} m to Ryu`;

  const cooldown = d.fireCooldown;
  if (!pointerLocked && gameRunning) {
    weaponStatus.textContent = "Click to aim";
    weaponStatus.className = "weapon-label";
    reloadFill.style.transform = "scaleX(1)";
  } else if (playerFireTimer > 0) {
    weaponStatus.textContent = "Reloading";
    weaponStatus.className = "weapon-label reloading";
    reloadFill.style.transform = `scaleX(${1 - playerFireTimer / cooldown})`;
  } else {
    weaponStatus.textContent = "Ready";
    weaponStatus.className = "weapon-label ready";
    reloadFill.style.transform = "scaleX(1)";
  }
}

// --- Enemy AI ---
function updateEnemyAI(dt) {
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const dist = Math.hypot(dx, dz);

  enemy.strafeTimer -= dt;
  if (enemy.strafeTimer <= 0) {
    enemy.strafeDir *= -1;
    enemy.strafeTimer = 1.2 + Math.random() * 1.5;
  }

  enemy.yaw = Math.atan2(dx, dz);

  const diff = getDiff();
  if (dist < diff.enemyChaseRange) {
    const forward = dist > 6 ? 1 : 0.3;
    const strafeX = Math.cos(enemy.yaw) * enemy.strafeDir;
    const strafeZ = -Math.sin(enemy.yaw) * enemy.strafeDir;

    let moveX = (dx / dist) * diff.enemySpeed * forward * dt + strafeX * diff.enemySpeed * 0.5 * dt;
    let moveZ = (dz / dist) * diff.enemySpeed * forward * dt + strafeZ * diff.enemySpeed * 0.5 * dt;

    const resolved = resolveObstacles(enemy.x + moveX, enemy.z + moveZ, 0.55);
    enemy.x = resolved.x;
    enemy.z = resolved.z;
  }

  if (dist < diff.enemyShootRange && hasLineOfSight(enemy.x, enemy.z, player.x, player.z)) {
    fireEnemyBullet();
  }

  syncEnemyVisual();
}

function hasLineOfSight(x1, z1, x2, z2) {
  const steps = 12;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    for (const obs of getObstacles()) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.r + 0.3) return false;
    }
  }
  return true;
}

// --- Game flow ---
function resetGame() {
  const d = getDiff();
  playerMaxHp = d.playerMaxHp;
  enemyMaxHp = d.enemyMaxHp;
  playerHp = playerMaxHp;
  enemyHp = enemyMaxHp;
  matchTime = 0;
  player.x = 0;
  player.z = 12;
  player.yaw = 0;
  player.pitch = 0;
  enemy.x = 0;
  enemy.z = -14;
  enemy.yaw = 0;
  playerFireTimer = 0;
  enemyFireTimer = 0.5;

  bullets.forEach((b) => scene.remove(b.mesh));
  bullets.length = 0;

  syncEnemyVisual();
  syncPlayerCamera();
  updateHud();
}

function syncPlayerCamera() {
  camera.position.set(player.x, player.height, player.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

function startGame() {
  resetGame();
  gameRunning = true;
  startScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  uiRoot.classList.add("in-game");
  crosshair.classList.remove("hidden");
  document.body.classList.add("in-game");
  syncPlayerCamera();
  requestPointerLock();
}

function endGame(playerWon) {
  gameRunning = false;
  document.exitPointerLock();
  document.body.classList.remove("in-game", "pointer-locked");
  pointerLocked = false;
  uiRoot.classList.remove("in-game");
  crosshair.classList.add("hidden");
  endScreen.classList.remove("hidden");
  setDifficulty(selectedDifficulty);
  endScreen.classList.toggle("win", playerWon);
  endScreen.classList.toggle("lose", !playerWon);
  endTitle.textContent = playerWon ? "Victory!" : "Defeated";
  const d = getDiff();
  endMessage.textContent = playerWon
    ? `You defeated Ryu on ${d.label} in ${formatTime(matchTime)}.`
    : `Ryu won on ${d.label}. Try again!`;
}

function setDifficulty(diff) {
  if (!DIFFICULTIES[diff]) return;
  selectedDifficulty = diff;
  document.querySelectorAll(".diff-radio").forEach((radio) => {
    radio.checked = radio.value === diff;
  });
  if (diffHint) {
    diffHint.textContent = `Selected: ${DIFFICULTIES[diff].label}`;
  }
}

function initDifficultyControls() {
  document.querySelectorAll(".diff-radio").forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) setDifficulty(radio.value);
    });
    radio.addEventListener("click", (e) => e.stopPropagation());
  });

  document.querySelectorAll(".diff-option").forEach((label) => {
    label.addEventListener("click", (e) => {
      e.stopPropagation();
      const radio = label.querySelector(".diff-radio");
      if (radio) {
        radio.checked = true;
        setDifficulty(radio.value);
      }
    });
  });

  setDifficulty(selectedDifficulty);
}

initDifficultyControls();

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);

// --- Update loop ---
const clock = new THREE.Clock();

function updatePlayer(dt) {
  if (keys.left) player.yaw += TURN_SPEED * dt;
  if (keys.right) player.yaw -= TURN_SPEED * dt;

  let moveX = 0;
  let moveZ = 0;
  if (keys.up) {
    moveX -= Math.sin(player.yaw) * PLAYER_SPEED * dt;
    moveZ -= Math.cos(player.yaw) * PLAYER_SPEED * dt;
  }
  if (keys.down) {
    moveX += Math.sin(player.yaw) * PLAYER_SPEED * dt;
    moveZ += Math.cos(player.yaw) * PLAYER_SPEED * dt;
  }

  const resolved = resolveObstacles(player.x + moveX, player.z + moveZ, 0.45);
  player.x = resolved.x;
  player.z = resolved.z;

  syncPlayerCamera();
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    const prevX = b.mesh.position.x;
    const prevZ = b.mesh.position.z;

    b.mesh.position.x += b.vx * dt;
    b.mesh.position.z += b.vz * dt;
    b.life -= dt;

    const x = b.mesh.position.x;
    const z = b.mesh.position.z;

    if (b.life <= 0 || bulletHitsObstacle(x, z)) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
      continue;
    }

    const d = getDiff();
    if (b.isPlayer) {
      if (segmentHitsTarget(x, z, enemy.x, enemy.z, 0.9)) {
        damageEnemy(d.playerDamage);
        scene.remove(b.mesh);
        bullets.splice(i, 1);
      }
    } else {
      if (segmentHitsTarget(x, z, player.x, player.z, 0.7)) {
        damagePlayer(d.enemyDamage);
        scene.remove(b.mesh);
        bullets.splice(i, 1);
      }
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (gameRunning) {
    matchTime += dt;
    updatePlayer(dt);
    updateEnemyAI(dt);

    if (playerFireTimer > 0) playerFireTimer -= dt;
    if (enemyFireTimer > 0) enemyFireTimer -= dt;

    updateBullets(dt);
    updateHud();
  }

  if (!gameRunning) {
    syncEnemyVisual();
  }

  renderer.render(scene, camera);
}

syncEnemyVisual();
syncPlayerCamera();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
