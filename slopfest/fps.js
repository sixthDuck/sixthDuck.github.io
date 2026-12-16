export function createFpsGame(api) {
  const { THREE, scene, world, camera, raycaster, clock, keys, mouse, mats, fpsStructures,
    titleEl, kickerEl, instructionEl,
    fpsHud, fpsHealthValue, fpsHealthFill, fpsWaveLabel, fpsWaveProgress, fpsAmmo, fpsReload,
    fpsReloadFill, musicToggle, setStats, toast, updateHud, setAction, set2DView,
    disposeWorld, addGround, addTree, addFpsHouse, addCandyCane, addMesh, setCamera } = api;
  let modeState;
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
    fpsStructures.length = 0;
    modeState = {
      health: 100, score: 0, enemies: [], spawnClock: 0, elapsed: 0, wave: 0,
      waveActive: false, spawned: 0, waveTotal: 0, tracers: [], sparks: [],
      magazineSize: 8, ammo: 8, reserve: 56, reloading: false, reloadElapsed: 0, reloadDuration: 1.35,
      reloadPose: 0, nextWaveTimer: 0,
      jumpOffset: 0, verticalVelocity: 0, grounded: true, crouching: false
    };
    titleEl.textContent = "Blizzard Blaster";
    kickerEl.textContent = "FIRST-PERSON ACTION";
    instructionEl.textContent = "WASD move · mouse aim · click fire · R reload · C crouch · Space jump.";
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
    startFpsWave();
  }
  function startFpsWave() {
    if (api.mode !== "fps" || !modeState || modeState.health <= 0 || modeState.waveActive) return;
    modeState.wave++;
    modeState.waveActive = true;
    modeState.spawned = 0;
    modeState.waveTotal = 5 + modeState.wave * 2;
    modeState.spawnClock = .45;
    modeState.nextWaveTimer = 0;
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
        : modeState.nextWaveTimer > 0 ? `NEXT WAVE IN ${Math.ceil(modeState.nextWaveTimer)}`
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
    if (!modeState || api.mode !== "fps" || modeState.health <= 0 || modeState.reloading ||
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
    const forwardX = -Math.sin(mouse.yaw), forwardZ = -Math.cos(mouse.yaw);
    const rightX = -forwardZ, rightZ = forwardX;
    const distance = 7 + Math.random() * 1.5;
    const offset = (Math.random() - .5) * 4;
    group.position.set(
      THREE.MathUtils.clamp(camera.position.x + forwardX * distance + rightX * offset, -14, 14),
      0,
      THREE.MathUtils.clamp(camera.position.z + forwardZ * distance + rightZ * offset, -14, 14)
    );
    addMesh(new THREE.SphereGeometry(.57, 14, 12), mats.white, { x: 0, y: .67, z: 0 }, group);
    const head = addMesh(new THREE.SphereGeometry(.4, 12, 10), mats.white, { x: 0, y: 1.34, z: 0 }, group);
    head.userData.headshot = true;
    const leftEye = addMesh(new THREE.SphereGeometry(.09, 8, 8), mats.black, { x: -.15, y: 1.4, z: -.35 }, group);
    const rightEye = addMesh(new THREE.SphereGeometry(.09, 8, 8), mats.black, { x: .15, y: 1.4, z: -.35 }, group);
    leftEye.userData.headshot = true;
    rightEye.userData.headshot = true;
    addMesh(new THREE.ConeGeometry(.15, .36, 7), mats.candy, { x: 0, y: 1.12, z: -.42 }, group).rotation.x = Math.PI / 2;
    addMesh(new THREE.BoxGeometry(.82, .58, .7), mats.red, { x: 0, y: .72, z: 0 }, group);
    addMesh(new THREE.BoxGeometry(.86, .13, .72), mats.gold, { x: 0, y: .94, z: 0 }, group);
    addMesh(new THREE.CylinderGeometry(.07, .1, .34, 8), mats.wood, { x: -.2, y: .35, z: -.33 }, group).rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(.07, .1, .34, 8), mats.wood, { x: .2, y: .35, z: -.33 }, group).rotation.x = Math.PI / 2;
    const maxHealth = 3;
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
      const reloadPose = modeState.reloadPose || 0;
      fpsWeapon.position.set(
        effects.basePosition.x + sway,
        effects.basePosition.y + Math.abs(sway) * .4 - reloadPose * .2,
        effects.basePosition.z + effects.recoil * .7 + reloadPose * .06
      );
      fpsWeapon.rotation.x = -.48 * reloadPose;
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
    if (!modeState || api.mode !== "fps") return;
    if (modeState.health <= 0) return;
    if (!modeState.waveActive) return;
    if (modeState.reloading) return;
    if (modeState.ammo <= 0) {
      startFpsReload();
      toast("Magazine empty — reloading.");
      return;
    }
    modeState.ammo--;
    if (modeState.ammo === 0) startFpsReload();
    else renderFpsHud();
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
        enemy.health = Math.max(0, enemy.health - (hit.object.userData.headshot ? 1.5 : 1));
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
    modeState.reloadPose = THREE.MathUtils.damp(modeState.reloadPose, modeState.reloading ? 1 : 0, 8, dt);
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
      if (!modeState.grounded) {
        modeState.verticalVelocity -= 14 * dt;
        modeState.jumpOffset += modeState.verticalVelocity * dt;
        if (modeState.jumpOffset <= 0) {
          modeState.jumpOffset = 0;
          modeState.verticalVelocity = 0;
          modeState.grounded = true;
        }
      }
      camera.position.y = (modeState.crouching ? 1.05 : 1.7) + modeState.jumpOffset;
      camera.rotation.order = "YXZ";
      camera.rotation.y = mouse.yaw;
      camera.rotation.x = mouse.pitch - modeState.cameraKick;
    }
    for (let i = modeState.enemies.length - 1; i >= 0; i--) {
      if (modeState.health <= 0) break;
      if (!mouse.locked) continue;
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
      modeState.nextWaveTimer = 3;
      setAction("NEXT WAVE IN 3", () => {});
      toast(`Wave ${modeState.wave} cleared! +8 health and ammo.`);
    }
    if (!modeState.waveActive && modeState.nextWaveTimer > 0) {
      modeState.nextWaveTimer = Math.max(0, modeState.nextWaveTimer - dt);
      if (modeState.nextWaveTimer === 0 && modeState.health > 0) startFpsWave();
    }
    updateShotEffects(dt);
    renderFpsHud();
  }


  function click() {
    if (!modeState?.waveActive && modeState?.health > 0) startFpsWave();
    shootFps();
  }
  function keyDown(event) {
    if (api.mode !== "fps") return;
    if (event.code === "KeyR") {
      event.preventDefault();
      startFpsReload();
    }
    if (event.code === "KeyC" && !event.repeat && modeState) {
      modeState.crouching = !modeState.crouching;
    }
    if (event.code === "Space" && !event.repeat && modeState?.grounded && !modeState.crouching) {
      modeState.grounded = false;
      modeState.verticalVelocity = 5.5;
      event.preventDefault();
    }
  }
  return {
    setup: setupFps,
    update: updateFps,
    click,
    keyDown,
    reload: startFpsReload,
    cleanup() { clearFpsWeapon(); fpsStructures.length = 0; },
    toggleCarols() { return musicPlaying ? stopCarols() : startCarols(); },
    stopCarolsIfPlaying() { if (musicPlaying) stopCarols(); }
  };
}
