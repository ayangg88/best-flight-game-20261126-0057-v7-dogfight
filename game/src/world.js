// Dawn coastline: gradient sky dome, low sun over the sea, patchwork farmland,
// a coastal town, the airfield runway, drifting cloud layers and distant hills.
const THREE = window.THREE;

// Runway world rect: centre x, centre z, half-width, half-length. Landing checks use this.
export const RUNWAY = { x: -260, z: 620, hw: 14, hl: 190 };
export const WORLD = { size: 4200, coastX: 320 };

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1d2f55');
  grad.addColorStop(0.35, '#5a5f8e');
  grad.addColorStop(0.55, '#c97e5a');
  grad.addColorStop(0.68, '#f7b267');
  grad.addColorStop(0.78, '#ffd98a');
  grad.addColorStop(1.0, '#f2c98a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function landTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#6a8a44';
  g.fillRect(0, 0, S, S);
  // Patchwork fields.
  const greens = ['#7a9a4e', '#8aa854', '#93a854', '#b3a05a', '#6a8a44', '#a8b060', '#b5a55a'];
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 260; i += 1) {
    g.fillStyle = greens[Math.floor(rnd() * greens.length)];
    const w = 30 + rnd() * 90, h = 25 + rnd() * 70;
    g.fillRect(rnd() * S, rnd() * S, w, h);
  }
  // Hedgerow lines.
  g.strokeStyle = 'rgba(40,60,25,0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 90; i += 1) {
    const x = rnd() * S, y = rnd() * S;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + rnd() * 80, y + (rnd() - 0.5) * 30); g.stroke();
  }
  // Winding road from the town to the airfield.
  g.strokeStyle = '#6f6a60';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(S * 0.72, S * 0.30);
  g.bezierCurveTo(S * 0.55, S * 0.42, S * 0.48, S * 0.55, S * 0.40, S * 0.72);
  g.stroke();
  // Coastal town: grid of grey rooftops near the beach.
  for (let i = 0; i < 130; i += 1) {
    g.fillStyle = ['#8a7a6a', '#9a8a7a', '#7a6a5a', '#b09a80'][Math.floor(rnd() * 4)];
    g.fillRect(S * 0.68 + rnd() * S * 0.10, S * 0.22 + rnd() * S * 0.16, 8 + rnd() * 10, 7 + rnd() * 9);
  }
  // Sandy beach along the east edge.
  g.fillStyle = '#d9c48a';
  g.fillRect(S * 0.94, 0, S * 0.06, S);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  const blob = (x, y, r, a) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,235,215,${a})`);
    grad.addColorStop(1, 'rgba(255,235,215,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  blob(40, 38, 26, 0.9); blob(64, 30, 30, 0.95); blob(90, 40, 24, 0.9); blob(64, 44, 28, 0.8);
  return new THREE.CanvasTexture(c);
}

function sunTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,240,200,1)');
  grad.addColorStop(0.25, 'rgba(255,200,110,0.85)');
  grad.addColorStop(0.6, 'rgba(255,150,70,0.25)');
  grad.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createWorld(scene) {
  const THREE_ = THREE;
  scene.fog = new THREE_.Fog(0xe8a86a, 500, 3800);

  // Sky dome.
  const sky = new THREE_.Mesh(
    new THREE_.SphereGeometry(4200, 24, 16),
    new THREE_.MeshBasicMaterial({ map: skyTexture(), side: THREE_.BackSide, fog: false }),
  );
  scene.add(sky);

  // Dawn sun low over the sea (east, +X).
  const sunPos = new THREE_.Vector3(3200, 260, -600);
  const sun = new THREE_.Sprite(new THREE_.SpriteMaterial({ map: sunTexture(), fog: false, depthWrite: false }));
  sun.position.copy(sunPos);
  sun.scale.set(900, 900, 1);
  scene.add(sun);
  const sunLight = new THREE_.DirectionalLight(0xffc98a, 1.5);
  sunLight.position.copy(sunPos).normalize().multiplyScalar(100);
  scene.add(sunLight);
  scene.add(new THREE_.AmbientLight(0xa89a9a, 1.15));

  // Land: west of the coast line. Sea: east, slightly lower.
  const land = new THREE_.Mesh(
    new THREE_.PlaneGeometry(WORLD.coastX + 2100, WORLD.size),
    new THREE_.MeshLambertMaterial({ map: landTexture() }),
  );
  land.rotation.x = -Math.PI / 2;
  land.position.set((WORLD.coastX - 2100) / 2, 0, 0);
  scene.add(land);
  const sea = new THREE_.Mesh(
    new THREE_.PlaneGeometry(2100 - WORLD.coastX, WORLD.size),
    new THREE_.MeshPhongMaterial({ color: 0x2a5a8a, shininess: 90, specular: 0xffb060 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set((2100 + WORLD.coastX) / 2, -0.6, 0);
  scene.add(sea);
  // Beach strip.
  const beach = new THREE_.Mesh(
    new THREE_.PlaneGeometry(46, WORLD.size),
    new THREE_.MeshLambertMaterial({ color: 0xd9c48a }),
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(WORLD.coastX - 23, 0.15, 0);
  scene.add(beach);

  // Runway: dark strip with white dashes, threshold marks and a windsock.
  const rw = new THREE_.Group();
  const strip = new THREE_.Mesh(
    new THREE_.BoxGeometry(RUNWAY.hw * 2, 0.4, RUNWAY.hl * 2),
    new THREE_.MeshLambertMaterial({ color: 0x3a3a3e }),
  );
  strip.position.y = 0.2;
  rw.add(strip);
  const dashMat = new THREE_.MeshBasicMaterial({ color: 0xf2f2e8 });
  for (let z = -RUNWAY.hl + 30; z < RUNWAY.hl - 20; z += 40) {
    const dash = new THREE_.Mesh(new THREE_.BoxGeometry(1.6, 0.1, 18), dashMat);
    dash.position.set(0, 0.45, z);
    rw.add(dash);
  }
  // Threshold bars.
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i += 1) {
      const bar = new THREE_.Mesh(new THREE_.BoxGeometry(2.2, 0.1, 12), dashMat);
      bar.position.set(i * 3.4, 0.45, side * (RUNWAY.hl - 12));
      rw.add(bar);
    }
  }
  // Hangars and tower beside the strip.
  const hangarMat = new THREE_.MeshLambertMaterial({ color: 0x7a7a72 });
  for (const dz of [-60, 10, 80]) {
    const h = new THREE_.Mesh(new THREE_.BoxGeometry(26, 10, 20), hangarMat);
    h.position.set(-38, 5, dz);
    rw.add(h);
    const roof = new THREE_.Mesh(new THREE_.CylinderGeometry(10, 10, 26, 12, 1, false, 0, Math.PI), hangarMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(-38, 10, dz);
    rw.add(roof);
  }
  const tower = new THREE_.Mesh(new THREE_.BoxGeometry(8, 26, 8), new THREE_.MeshLambertMaterial({ color: 0x9a8a72 }));
  tower.position.set(34, 13, -120);
  rw.add(tower);
  const cab = new THREE_.Mesh(new THREE_.BoxGeometry(12, 5, 12), new THREE_.MeshPhongMaterial({ color: 0x2a4a66, shininess: 100 }));
  cab.position.set(34, 28, -120);
  rw.add(cab);
  rw.position.set(RUNWAY.x, 0, RUNWAY.z);
  scene.add(rw);

  // Distant hills along the western horizon: low, wide, soft ridges.
  const hillMats = [new THREE_.MeshLambertMaterial({ color: 0x55663f }),
    new THREE_.MeshLambertMaterial({ color: 0x6a7a4a }),
    new THREE_.MeshLambertMaterial({ color: 0x4a5a44 })];
  for (let i = 0; i < 14; i += 1) {
    const h = 60 + ((i * 137) % 110);
    const hill = new THREE_.Mesh(new THREE_.ConeGeometry(340 + ((i * 89) % 220), h, 9), hillMats[i % 3]);
    hill.position.set(-1900 - ((i * 211) % 400), h / 2 - 10, -1900 + i * 300);
    scene.add(hill);
  }
  // A lighthouse on the coast for a landmark.
  const light = new THREE_.Mesh(new THREE_.CylinderGeometry(4, 5, 34, 10), new THREE_.MeshLambertMaterial({ color: 0xf2ead8 }));
  light.position.set(WORLD.coastX - 10, 17, -700);
  scene.add(light);
  const lightTop = new THREE_.Mesh(new THREE_.CylinderGeometry(5, 5, 4, 10), new THREE_.MeshLambertMaterial({ color: 0x8a1a1a }));
  lightTop.position.set(WORLD.coastX - 10, 36, -700);
  scene.add(lightTop);

  // Cloud layers: two decks of soft sprites drifting slowly.
  const cloudTex = cloudTexture();
  const clouds = [];
  for (let i = 0; i < 64; i += 1) {
    const mat = new THREE_.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.55 + (i % 3) * 0.12, depthWrite: false });
    const s = new THREE_.Sprite(mat);
    const high = i % 2 === 0;
    s.position.set(-1800 + ((i * 173) % 3600), high ? 480 + (i % 5) * 30 : 300 + (i % 4) * 25, -1900 + ((i * 311) % 3800));
    const sc = 260 + ((i * 97) % 240);
    s.scale.set(sc, sc * 0.45, 1);
    s.userData.drift = 1.5 + (i % 4);
    scene.add(s);
    clouds.push(s);
  }

  return {
    sunDir: sunPos.clone().normalize(),
    clouds,
    update(dt) {
      for (const c of clouds) {
        c.position.x += c.userData.drift * dt;
        if (c.position.x > 2100) c.position.x = -2100;
      }
    },
  };
}
