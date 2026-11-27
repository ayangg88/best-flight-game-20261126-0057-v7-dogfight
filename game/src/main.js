// Boot and the one loop for SKY DUEL: fixed 1/60 s steps, chase or cockpit camera,
// title / play / paused / won / lost screens, and ?shot= staged screenshots.
import { createWorld } from './world.js';
import { createSim, PHASE } from './sim.js';
import { createHud } from './hud.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_COCKPIT } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const THREE = window.THREE;
const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const cockpitShot = shot === 'cockpit';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const status = document.getElementById('status');

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 9000);
const world = createWorld(scene);
const audio = createAudio();
const sim = createSim(scene, audio);
const hud = createHud(hudCanvas);
const input = createInput(glCanvas);

let screen = 'title';
let cockpit = false;
let best = 0;
try { best = Number.parseInt(window.localStorage.getItem('skyduel-best') ?? '0', 10) || 0; } catch { best = 0; }

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  hud.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

function announce(msg) { status.textContent = msg; }

function titleHtml() {
  return `<h1>SKY DUEL</h1><h2>DAWN DOGFIGHT · 1942</h2>
  <p>Twelve bandits over the coast at dawn. Shoot them all down,<br>
  then bring her home to the runway.</p>
  <p class="keys">MOUSE or ARROW KEYS — steer &nbsp;·&nbsp; W / S — throttle &nbsp;·&nbsp; SPACE / CLICK — fire<br>
  C — cockpit view &nbsp;·&nbsp; P — pause</p>
  <p class="big">PRESS SPACE OR CLICK TO FLY</p>
  ${best ? `<p>Best score: ${best}</p>` : ''}`;
}

function endHtml(won) {
  const s = sim.state;
  const score = s.kills * 100 + (won ? 500 + Math.max(0, 600 - Math.round(s.stats.time)) : 0);
  const acc = s.stats.accuracy;
  return `<h1>${won ? 'MISSION COMPLETE' : 'SHOT DOWN'}</h1>
  <h2>${s.reason}</h2>
  <p>Kills ${s.kills} / 12 &nbsp;·&nbsp; Accuracy ${acc}% &nbsp;·&nbsp; Time ${Math.floor(s.stats.time / 60)}:${String(Math.floor(s.stats.time % 60)).padStart(2, '0')}</p>
  <p class="big">SCORE ${score}</p>
  <p>${best && score > best ? 'NEW BEST!' : `Best score: ${Math.max(best, score)}`}</p>
  <p class="keys">PRESS SPACE OR CLICK TO FLY AGAIN</p>`;
}

function showOverlay(html) {
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
}
function hideOverlay() { overlay.classList.add('hidden'); overlay.innerHTML = ''; }

function saveBest(score) {
  if (score > best) {
    best = score;
    try { window.localStorage.setItem('skyduel-best', String(score)); } catch { /* storage off */ }
  }
}

function startGame() {
  audio.unlock();
  sim.start();
  screen = 'play';
  camera.userData.snap = true;
  hideOverlay();
  announce('Flying. Bandits inbound once you are airborne.');
}

function endGame() {
  const s = sim.state;
  const score = s.kills * 100 + (s.phase === PHASE.WON ? 500 + Math.max(0, 600 - Math.round(s.stats.time)) : 0);
  saveBest(score);
  screen = s.phase === PHASE.WON ? 'won' : 'lost';
  showOverlay(endHtml(s.phase === PHASE.WON));
  announce(s.phase === PHASE.WON ? `Mission complete. Score ${score}.` : `${s.reason}. Score ${score}.`);
}

// Camera: chase cam behind the fighter, or cockpit cam from the canopy.
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
function updateCamera(dt) {
  const p = sim.player;
  const fwd = sim.forwardOf(p.quat);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(p.quat);
  if (sim.state.phase === PHASE.TITLE) {
    // Slow orbit around the parked fighter.
    const a = sim.state.time * 0.12;
    camPos.set(p.pos.x + Math.sin(a) * 20, p.pos.y + 5.5, p.pos.z + Math.cos(a) * 20);
    camera.position.copy(camPos);
    camTarget.copy(p.pos).add(new THREE.Vector3(0, 1.5, 0));
    camera.lookAt(camTarget);
    return;
  }
  if (cockpit) {
    p.mesh.visible = true; // nose and wings stay visible from the canopy
    p.mesh.userData.prop.visible = false; // the spinning prop is invisible from the seat
    camPos.copy(p.pos).addScaledVector(fwd, 2.6).addScaledVector(up, 2.1);
    camera.position.copy(camPos);
    camTarget.copy(p.pos).addScaledVector(fwd, 60).addScaledVector(up, 0.2);
    camera.lookAt(camTarget);
    return;
  }
  const desired = p.pos.clone().addScaledVector(fwd, -21).addScaledVector(up, 5);
  p.mesh.userData.prop.visible = true;
  if (desired.y < 2.5) desired.y = 2.5;
  if (camera.userData.snap) {
    camera.position.copy(desired);
    camera.userData.snap = false;
  }
  const k = 1 - Math.pow(0.0001, dt); // smooth follow
  camera.position.lerp(desired, k);
  camTarget.copy(p.pos).addScaledVector(fwd, 44).addScaledVector(up, 1);
  camera.lookAt(camTarget);
}

function render() {
  updateCamera(1 / 60);
  renderer.render(scene, camera);
  const hudScreen = screen === 'title' ? 'title' : screen;
  hud.draw(sim, camera, hudScreen, world.sunDir, sim.state.time);
}

function runShot(name) {
  cockpit = name === 'cockpit';
  const staged = stageShot(name, sim, world);
  screen = staged === 'title' ? 'title' : 'play';
  camera.userData.snap = true;
  if (screen === 'title') showOverlay(titleHtml());
  let painted = 0;
  function paint() {
    render();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  showOverlay(titleHtml());
  announce('SKY DUEL. Press Space or click to fly.');
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_COCKPIT) cockpit = !cockpit;
    if (screen === 'title' || screen === 'won' || screen === 'lost') {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === 'play') {
      if (actions & ACTION_PAUSE) {
        screen = 'paused';
        announce('Paused.');
      }
    } else if (screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = 'play';
        announce('Playing.');
      }
    }
    if (screen === 'title') {
      while (accumulator >= STEP) { sim.update(STEP, input); world.update(STEP); accumulator -= STEP; }
    } else if (screen === 'play') {
      while (accumulator >= STEP) {
        sim.update(STEP, input);
        world.update(STEP);
        accumulator -= STEP;
        if (sim.state.phase === PHASE.WON || sim.state.phase === PHASE.LOST) { endGame(); break; }
      }
    } else {
      accumulator = 0;
      world.update(Math.min(0.016, 1 / 60));
    }
    render();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') { screen = 'paused'; announce('Paused.'); }
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
