export function createDefenseGame(api) {
  const { THREE, world, mats, camera, clock, defense2dEl, titleEl, kickerEl, instructionEl, setStats, toast, updateHud, setAction,
    addGround, addMesh, addTree, setCamera, disposeWorld, set2DView } = api;
  let modeState;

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
    if (api.mode !== "defense" || modeState.active) return;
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

  function onDefense2DClick(event) {
    if (api.mode !== "defense" || !api.view2d) return;
    const rect = defense2dEl.getBoundingClientRect();
    const map = defenseMapTransform(rect.width, rect.height);
    const x = (event.clientX - rect.left - map.x0) / map.scale - 12;
    const z = 7 - (event.clientY - rect.top - map.y0) / map.scale;
    buildTower({ x, z });
  }

  return {
    setup: setupDefense,
    update: updateDefense,
    draw2D: drawDefense2D,
    on2DClick: onDefense2DClick,
    buildAt: buildTower
  };
}
