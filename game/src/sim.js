// SKY DUEL simulation: arcade flight model, bandit AI (pursue / evade / attack),
// tracer guns with a lead-computed hit model, damage, waves, and the landing finish.
import { buildFighter, PLAYER_LIVERY, BANDIT_LIVERY, ACE_LIVERY } from './planes.js';
import { RUNWAY } from './world.js';

const THREE = window.THREE;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

export const PHASE = { TITLE: 0, PLAY: 1, PAUSED: 2, WON: 3, LOST: 4 };
const MAX_SPEED = 125;          // m/s at full throttle
const MIN_SPEED = 28;           // stall speed
const GUN_RANGE = 620;
const GUN_RATE = 0.085;         // seconds between shots
const AMMO_MAX = 600;
const FUEL_MAX = 420;           // seconds of flight

function tracerMat(color) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
}

export function createSim(scene, audio) {
  const state = {
    phase: PHASE.TITLE,
    time: 0,
    player: null,
    enemies: [],
    bullets: [],
    particles: [],
    wave: 0,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    spawnTimer: 0,
    toSpawn: 0,
    message: '',
    messageUntil: 0,
    reason: '',
    landed: false,
    stats: { time: 0, accuracy: 0 },
  };

  // ---- player ----
  const playerMesh = buildFighter(PLAYER_LIVERY);
  playerMesh.scale.setScalar(1.6);
  scene.add(playerMesh);
  const player = {
    mesh: playerMesh,
    pos: V3(RUNWAY.x, 2, RUNWAY.z + 150),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)),
    speed: 0,
    throttle: 0,
    fuel: FUEL_MAX,
    ammo: AMMO_MAX,
    hp: 100,
    gunTimer: 0,
    roll: 0,
    crashed: false,
  };
  state.player = player;

  // ---- helpers ----
  function forwardOf(q) { return V3(0, 0, -1).applyQuaternion(q); }
  function rightOf(q) { return V3(1, 0, 0).applyQuaternion(q); }
  function upOf(q) { return V3(0, 1, 0).applyQuaternion(q); }

  function showMessage(text, seconds = 3.5) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function spawnEnemy(ace, atPos) {
    const mesh = buildFighter(ace ? ACE_LIVERY : BANDIT_LIVERY);
    mesh.scale.setScalar(1.6);
    scene.add(mesh);
    const angle = rand(0, Math.PI * 2);
    const dist = rand(900, 1300);
    const pos = atPos ?? V3(
      clamp(player.pos.x + Math.cos(angle) * dist, -1800, 1800),
      rand(220, 460),
      clamp(player.pos.z + Math.sin(angle) * dist, -1800, 1800),
    );
    const e = {
      mesh, ace,
      pos,
      quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand(0, Math.PI * 2), 0)),
      speed: ace ? 108 : 92,
      hp: ace ? 55 : 30,
      mode: 'pursue',
      modeTimer: rand(4, 8),
      fireTimer: rand(0.5, 1.5),
      evadeDir: 1,
      hitFlash: 0,
      smoke: 0,
    };
    state.enemies.push(e);
    return e;
  }

  function startWave(n) {
    state.wave = n;
    state.toSpawn = n === 1 ? 8 : 4;
    state.spawnTimer = 0.5;
    showMessage(n === 1
      ? 'WAVE 1 — EIGHT BANDITS INBOUND'
      : 'WAVE 2 — ACES! FASTER, TOUGHER, DEADLIER', 4);
    audio.chime();
  }

  function explode(pos, big) {
    audio.explosion();
    const count = big ? 26 : 16;
    for (let i = 0; i < count; i += 1) {
      const p = {
        pos: pos.clone(),
        vel: V3(rand(-1, 1), rand(-0.4, 1), rand(-1, 1)).multiplyScalar(rand(18, big ? 70 : 45)),
        life: rand(0.5, big ? 1.6 : 1.1),
        maxLife: 1,
        size: rand(6, big ? 22 : 14),
        color: i % 3 === 0 ? 0x555555 : (i % 3 === 1 ? 0xff8a2a : 0xffd24a),
      };
      p.maxLife = p.life;
      state.particles.push(p);
    }
  }

  // Particles as sprites sharing one canvas texture.
  const puffTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const particleSprites = [];
  function syncParticles() {
    while (particleSprites.length < state.particles.length) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
      scene.add(s);
      particleSprites.push(s);
    }
    for (let i = 0; i < particleSprites.length; i += 1) {
      const s = particleSprites[i];
      if (i < state.particles.length) {
        const p = state.particles[i];
        s.visible = true;
        s.position.copy(p.pos);
        s.scale.setScalar(p.size * (1 + (1 - p.life / p.maxLife) * 2.2));
        s.material.color.setHex(p.color);
        s.material.opacity = clamp(p.life / p.maxLife, 0, 1);
      } else s.visible = false;
    }
  }

  function fireBullet(fromMesh, muzzleLocal, dir, speed, friendly, damage) {
    const from = muzzleLocal.clone().applyMatrix4(fromMesh.matrixWorld);
    const b = {
      from, to: from.clone(), dir: dir.clone(), speed, life: 1.4, friendly, damage,
      line: null,
    };
    const geo = new THREE.BufferGeometry().setFromPoints([from, from]);
    b.line = new THREE.Line(geo, tracerMat(friendly ? 0xffe08a : 0xff5a3a));
    scene.add(b.line);
    state.bullets.push(b);
    return b;
  }

  function damageEnemy(e, dmg) {
    e.hp -= dmg;
    e.hitFlash = 0.12;
    state.shotsHit += 1;
    audio.hit();
    if (e.hp <= 0) {
      explode(e.pos, true);
      scene.remove(e.mesh);
      state.enemies.splice(state.enemies.indexOf(e), 1);
      state.kills += 1;
      showMessage(state.kills === 1 ? 'SPLASH ONE!' : `SPLASH! ${state.kills} DOWN`, 2.2);
    } else if (e.hp < 15) {
      e.smoke = 1;
    }
  }

  function damagePlayer(dmg) {
    if (state.phase !== PHASE.PLAY) return;
    player.hp -= dmg;
    audio.hit();
    if (player.hp <= 0) {
      player.hp = 0;
      explode(player.pos, true);
      endGame(false, 'SHOT DOWN OVER THE COAST');
    }
  }

  function endGame(won, reason) {
    state.phase = won ? PHASE.WON : PHASE.LOST;
    state.reason = reason;
    state.stats.time = state.time;
    state.stats.accuracy = state.shotsFired ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
    audio.setEngine(0, 0, false);
  }

  function reset() {
    for (const e of state.enemies) scene.remove(e.mesh);
    for (const b of state.bullets) scene.remove(b.line);
    state.enemies.length = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    player.pos.set(RUNWAY.x, 2, RUNWAY.z + 150);
    player.quat.setFromEuler(new THREE.Euler(0, 0, 0));
    player.speed = 0;
    player.throttle = 0;
    player.fuel = FUEL_MAX;
    player.ammo = AMMO_MAX;
    player.hp = 100;
    player.gunTimer = 0;
    player.roll = 0;
    player.crashed = false;
    state.wave = 0;
    state.kills = 0;
    state.shotsFired = 0;
    state.shotsHit = 0;
    state.time = 0;
    state.toSpawn = 0;
    state.message = '';
    state.landed = false;
    state.clearAnnounced = false;
    playerMesh.visible = true;
    playerMesh.position.copy(player.pos);
    playerMesh.quaternion.copy(player.quat);
  }

  function start() {
    reset();
    state.phase = PHASE.PLAY;
    showMessage('TAKE OFF — FULL THROTTLE, THEN PULL UP', 4);
  }

  // ---- per-frame update ----
  function update(dt, input) {
    if (state.phase === PHASE.TITLE) {
      // Title orbit: camera drifts around the parked fighter on the runway.
      const t = state.time;
      player.pos.set(RUNWAY.x, 2, RUNWAY.z + 40);
      player.quat.setFromEuler(new THREE.Euler(0, Math.PI + Math.sin(t * 0.1) * 0.2, 0));
      playerMesh.position.copy(player.pos);
      playerMesh.quaternion.copy(player.quat);
      playerMesh.userData.prop.rotation.z += dt * 2;
      state.time += dt;
      return;
    }
    if (state.phase !== PHASE.PLAY) {
      // Wreck / victory idle: keep particles and clouds moving.
      updateParticles(dt);
      syncParticles();
      state.time += dt;
      return;
    }
    state.time += dt;

    // ---- player controls ----
    const stick = input.stick();
    if (input.throttleUp()) player.throttle = clamp(player.throttle + dt * 0.55, 0, 1);
    if (input.throttleDown()) player.throttle = clamp(player.throttle - dt * 0.7, 0, 1);
    const hasFuel = player.fuel > 0;
    if (hasFuel) player.fuel = Math.max(0, player.fuel - dt);
    const targetSpeed = (hasFuel ? player.throttle : 0) * MAX_SPEED;
    player.speed += clamp(targetSpeed - player.speed, -26 * dt, 18 * dt);
    // Dive adds speed, climb bleeds it.
    const fwd = forwardOf(player.quat);
    player.speed = clamp(player.speed + (-fwd.y) * 22 * dt, 0, 150);

    // Stick: roll commands a bank angle (not a spin rate), pitch pulls the nose.
    // Bank turns the nose through a coordinated turn.
    const q = player.quat;
    const pitchRate = 1.15;
    const fwd0 = forwardOf(q);
    const up0 = upOf(q);
    const rightLevel = V3(0, 0, 0);
    rightLevel.crossVectors(fwd0, V3(0, 1, 0));
    if (rightLevel.lengthSq() < 0.01) rightLevel.set(1, 0, 0);
    rightLevel.normalize();
    const bank = Math.asin(clamp(up0.dot(rightLevel), -1, 1));
    const bankTarget = stick.roll * 1.05;
    const rollRate = clamp((bankTarget - bank) * 3.0, -2.0, 2.0);
    const pitchDelta = stick.pitch * pitchRate * dt * clamp(player.speed / 60, 0.35, 1);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -rollRate * dt));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), pitchDelta));
    // Coordinated turn: bank yaws the nose.
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -bank * 0.9 * dt * clamp(player.speed / 60, 0.3, 1)));
    // Gentle auto-level of pitch when the stick is centred.
    if (Math.abs(stick.pitch) < 0.05) {
      const fwdNow = forwardOf(q);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -fwdNow.y * 0.25 * dt));
    }
    player.roll = bank;

    // Stall: too slow and the nose drops.
    if (player.speed < MIN_SPEED && player.pos.y > 3) {
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -0.35 * dt));
    }

    const fwd2 = forwardOf(player.quat);
    player.pos.addScaledVector(fwd2, player.speed * dt);
    player.pos.x = clamp(player.pos.x, -2050, 2050);
    player.pos.z = clamp(player.pos.z, -2050, 2050);
    playerMesh.position.copy(player.pos);
    playerMesh.quaternion.copy(player.quat);
    playerMesh.userData.prop.rotation.z += dt * (4 + player.throttle * 26);

    // ---- guns ----
    player.gunTimer -= dt;
    if (input.firing() && player.ammo > 0 && player.gunTimer <= 0 && player.speed > 5) {
      player.gunTimer = GUN_RATE;
      player.ammo -= 1;
      state.shotsFired += 1;
      audio.gun();
      for (const side of [-1, 1]) {
        const muzzle = (side < 0 ? playerMesh.userData.muzzleL : playerMesh.userData.muzzleR).clone();
        fireBullet(playerMesh, muzzle, fwd2, 520, true, 12);
      }
    }

    // ---- waves ----
    if (state.wave === 0 && player.speed > 40) startWave(1);
    if (state.toSpawn > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.enemies.length < 4) {
        spawnEnemy(state.wave === 2);
        state.toSpawn -= 1;
        state.spawnTimer = 2.2;
      }
    } else if (state.wave === 1 && state.enemies.length === 0 && state.kills >= 8) {
      startWave(2);
    } else if (state.wave === 2 && state.enemies.length === 0 && state.kills >= 12 && !state.clearAnnounced) {
      state.clearAnnounced = true;
      showMessage('SKY CLEAR — LAND ON THE RUNWAY', 6);
      audio.chime();
    }

    // ---- enemies ----
    for (const e of [...state.enemies]) updateEnemy(e, dt);
    // ---- bullets ----
    updateBullets(dt);
    // ---- particles ----
    updateParticles(dt);
    syncParticles();

    // ---- ground / sea / landing ----
    const onRunway = Math.abs(player.pos.x - RUNWAY.x) < RUNWAY.hw + 6
      && Math.abs(player.pos.z - RUNWAY.z) < RUNWAY.hl + 10;
    if (player.pos.y <= 1.2) {
      const vy = fwd2.y * player.speed;
      if (onRunway && vy > -4 && Math.abs(player.roll) < 0.5) {
        // Rolling on the strip: throttle governs speed, cut it to stop.
        player.pos.y = 1.2;
        if (state.kills >= 12 && state.wave === 2 && player.speed < 25) {
          state.landed = true;
          endGame(true, 'LANDED — SKY CLEAR, MISSION COMPLETE');
        }
      } else {
        endGame(false, player.pos.x > 320 ? 'DITCHED IN THE SEA'
          : (onRunway ? 'HARD LANDING — AIRFRAME BROKEN' : 'CRASHED INTO THE GROUND'));
        explode(player.pos, true);
        playerMesh.visible = false;
      }
    }
    if (player.pos.y > 900) player.pos.y = 900;

    // Engine sound follows throttle and speed.
    audio.setEngine(player.throttle, clamp(player.speed / MAX_SPEED, 0, 1), hasFuel && player.speed > 2);
  }

  function updateEnemy(e, dt) {
    const toPlayer = player.pos.clone().sub(e.pos);
    const dist = toPlayer.length();
    const dirToPlayer = toPlayer.clone().normalize();
    const eFwd = forwardOf(e.quat);
    const behindPlayer = forwardOf(player.quat).dot(e.pos.clone().sub(player.pos).normalize()) > 0.2;

    e.modeTimer -= dt;
    if (e.modeTimer <= 0) {
      // Evade when the player is on our tail; otherwise pursue.
      const playerBehind = eFwd.dot(player.pos.clone().sub(e.pos).normalize()) < -0.55
        && player.pos.distanceTo(e.pos) < 420;
      e.mode = playerBehind ? 'evade' : (dist < 500 && behindPlayer ? 'attack' : 'pursue');
      e.modeTimer = rand(2.5, 5);
      e.evadeDir = Math.random() < 0.5 ? -1 : 1;
    }

    let desired;
    if (e.mode === 'evade') {
      desired = V3(e.evadeDir, 0.55, 0).applyQuaternion(e.quat).normalize();
      desired.add(dirToPlayer.clone().multiplyScalar(-0.6)).normalize();
    } else if (e.mode === 'attack') {
      // Aim at where the player will be.
      const lead = player.pos.clone().add(forwardOf(player.quat).multiplyScalar(player.speed * clamp(dist / 480, 0, 1.2)));
      desired = lead.sub(e.pos).normalize();
    } else {
      // Pursue: intercept point ahead of the player.
      const lead = player.pos.clone().add(forwardOf(player.quat).multiplyScalar(player.speed * 0.55));
      desired = lead.sub(e.pos).normalize();
    }
    // Steer toward the desired direction (limited turn rate).
    const turnRate = (e.ace ? 1.5 : 1.15) * dt;
    const newFwd = eFwd.clone().lerp(desired, clamp(turnRate, 0, 1)).normalize();
    const m = new THREE.Matrix4().lookAt(V3(0, 0, 0), newFwd, V3(0, 1, 0));
    const targetQuat = new THREE.Quaternion().setFromRotationMatrix(m);
    e.quat.slerp(targetQuat, clamp(turnRate * 2.2, 0, 1));
    e.pos.addScaledVector(forwardOf(e.quat), e.speed * dt);
    e.pos.x = clamp(e.pos.x, -2000, 2000);
    e.pos.z = clamp(e.pos.z, -2000, 2000);
    if (e.pos.y < 40) e.pos.y = 40;
    if (e.pos.y > 850) e.pos.y = 850;
    e.mesh.position.copy(e.pos);
    e.mesh.quaternion.copy(e.quat);
    e.mesh.userData.prop.rotation.z += dt * 26;
    if (e.hitFlash > 0) {
      e.hitFlash -= dt;
      e.mesh.traverse((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.setHex(e.hitFlash > 0 ? 0xaa2200 : 0x000000); });
    }
    // Smoke trail when hurt.
    if (e.smoke > 0 && Math.random() < 0.5) {
      const p = { pos: e.pos.clone(), vel: V3(rand(-2, 2), rand(1, 4), rand(-2, 2)), life: rand(0.8, 1.4), maxLife: 1.4, size: 10, color: 0x666666 };
      state.particles.push(p);
    }

    // Enemy guns: only when roughly behind the player and in range.
    e.fireTimer -= dt;
    const aim = eFwd.dot(dirToPlayer);
    if (e.mode === 'attack' && aim > 0.985 && dist < 520 && e.fireTimer <= 0) {
      e.fireTimer = e.ace ? rand(0.5, 0.9) : rand(0.9, 1.6);
      const spread = e.ace ? 0.02 : 0.045;
      const dir = dirToPlayer.clone();
      dir.x += rand(-spread, spread); dir.y += rand(-spread, spread); dir.z += rand(-spread, spread);
      dir.normalize();
      fireBullet(e.mesh, V3(0, 0, -3.5), dir, 480, false, e.ace ? 7 : 5);
      audio.enemyGun();
    }
  }

  function updateBullets(dt) {
    for (const b of [...state.bullets]) {
      b.life -= dt;
      const step = b.dir.clone().multiplyScalar(b.speed * dt);
      const next = b.to.clone().add(step);
      let hit = false;
      if (b.friendly) {
        for (const e of [...state.enemies]) {
          const closest = closestPointOnSegment(e.pos, b.to, next);
          if (closest.distanceTo(e.pos) < 7) {
            damageEnemy(e, b.damage);
            // Spark at the hit.
            state.particles.push({ pos: closest.clone(), vel: V3(0, 0, 0), life: 0.25, maxLife: 0.25, size: 9, color: 0xffe08a });
            hit = true;
            break;
          }
        }
      } else {
        const closest = closestPointOnSegment(player.pos, b.to, next);
        if (closest.distanceTo(player.pos) < 6) {
          damagePlayer(b.damage);
          hit = true;
        }
      }
      if (hit || b.life <= 0) {
        scene.remove(b.line);
        state.bullets.splice(state.bullets.indexOf(b), 1);
        continue;
      }
      b.from.copy(b.to);
      b.to.copy(next);
      // Tracer is a short streak behind the tip.
      const tail = next.clone().addScaledVector(b.dir, -14);
      b.line.geometry.setFromPoints([tail, next]);
    }
  }

  function closestPointOnSegment(p, a, b) {
    const ab = b.clone().sub(a);
    const t = clamp(p.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 0.0001), 0, 1);
    return a.clone().addScaledVector(ab, t);
  }

  function updateParticles(dt) {
    for (const p of [...state.particles]) {
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - 1.6 * dt);
      if (p.life <= 0) state.particles.splice(state.particles.indexOf(p), 1);
    }
  }

  // ---- lead indicator for the HUD: where to aim to hit the nearest bandit ----
  function leadTarget() {
    let best = null, bestDist = Infinity;
    for (const e of state.enemies) {
      const d = e.pos.distanceTo(player.pos);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    if (!best) return null;
    const flightTime = bestDist / 520;
    const aim = best.pos.clone().add(forwardOf(best.quat).multiplyScalar(best.speed * flightTime));
    return { enemy: best, aim, dist: bestDist };
  }

  return {
    state, player, start, reset, update, endGame, showMessage,
    forwardOf, leadTarget,
    spawnAt(ace, pos, yaw = 0) {
      const e = spawnEnemy(ace, pos);
      e.quat.setFromEuler(new THREE.Euler(0, yaw, 0));
      return e;
    },
    get heading() {
      const f = forwardOf(player.quat);
      return (Math.atan2(-f.x, -f.z) * 180 / Math.PI + 360) % 360;
    },
    get altitudeFt() { return Math.max(0, Math.round(player.pos.y * 3.28084)); },
    get speedKts() { return Math.round(player.speed * 1.94384); },
  };
}
