// Staged screenshot scenes: each one runs the real simulation forward from a fresh
// state with a fixed seed and a scripted stick, so the frame is what real play looks
// like and the same seed always gives the same frame.
import { PHASE } from './sim.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Autopilot: point the nose at the nearest bandit, keep the throttle up, fire in range.
function autopilot(sim) {
  const lead = sim.leadTarget();
  const p = sim.player;
  const q = p.quat;
  const fwd = sim.forwardOf(q);
  const up = new window.THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const right = new window.THREE.Vector3(1, 0, 0).applyQuaternion(q);
  let pitch = 0.12, roll = 0, firing = false;
  // Keep off the deck: climb hard when low, and never bank hard down low.
  const low = p.pos.y < 170;
  if (low) pitch = 0.7;
  if (lead) {
    const to = lead.aim.clone().sub(p.pos).normalize();
    const dy = to.dot(up);
    const dx = to.dot(right);
    const ahead = to.dot(fwd);
    pitch = Math.max(-0.5, Math.min(1, dy * 1.5));
    if (low) pitch = Math.max(pitch, 0.5);
    roll = Math.max(-0.6, Math.min(0.6, dx * 1.4));
    if (low) roll *= 0.4;
    firing = ahead > 0.985 && lead.dist < 560;
  }
  return {
    stick: () => ({ pitch, roll }),
    throttleUp: () => true,
    throttleDown: () => false,
    firing: () => firing,
    takeActions: () => 0,
  };
}

const STEP = 1 / 60;

export function stageShot(name, sim, world) {
  const realRandom = Math.random;
  try {
    Math.random = mulberry32(20261128);
    sim.reset();
    if (name === 'start') {
      // Title orbit over the parked fighter.
      sim.state.phase = PHASE.TITLE;
      for (let i = 0; i < 5 / STEP; i += 1) {
        sim.update(STEP, autopilot(sim));
        world.update(STEP);
      }
      return 'title';
    }
    if (name === 'land') {
      // Final approach, sky already clear: on the strip, rolling out.
      sim.start();
      sim.state.kills = 12;
      sim.state.wave = 2;
      sim.state.clearAnnounced = true;
      sim.player.pos.set(-260, 1.2, 620 + 120);
      sim.player.quat.setFromEuler(new window.THREE.Euler(0, 0, 0));
      sim.player.speed = 30;
      sim.player.throttle = 0.25;
      sim.showMessage('LANDED — SKY CLEAR, MISSION COMPLETE', 99);
      const rollout = {
        stick: () => ({ pitch: 0, roll: 0 }),
        throttleUp: () => false,
        throttleDown: () => true,
        firing: () => false,
        takeActions: () => 0,
      };
      for (let i = 0; i < 1.5 / STEP; i += 1) {
        sim.update(STEP, rollout);
        world.update(STEP);
      }
      return 'play';
    }
    // Combat (and cockpit): stage a real dogfight over the coast at dawn —
    // player in level flight toward the sun, bandits ahead, then run it live.
    sim.start();
    sim.state.wave = 1;
    const p = sim.player;
    p.pos.set(-420, 280, 500);
    p.quat.setFromEuler(new window.THREE.Euler(0, -Math.PI / 2, 0)); // facing east, into the dawn
    p.speed = 110;
    p.throttle = 0.9;
    p.fuel = 400;
    // Bandits ahead, flying the same way — a tail chase closing slowly.
    const T = window.THREE;
    sim.spawnAt(false, new T.Vector3(-140, 295, 470), -Math.PI / 2);
    sim.spawnAt(false, new T.Vector3(-60, 262, 560), -Math.PI / 2 + 0.25);
    sim.spawnAt(false, new T.Vector3(-220, 322, 380), -Math.PI / 2 - 0.2);
    sim.spawnAt(false, new T.Vector3(60, 300, 640), -Math.PI / 2 + 0.5);
    for (let i = 0; i < 4 / STEP; i += 1) {
      sim.update(STEP, autopilot(sim));
      world.update(STEP);
      if (sim.state.phase !== PHASE.PLAY) break;
    }
    sim.state.message = '';
    return 'play';
  } finally {
    Math.random = realRandom;
  }
}
