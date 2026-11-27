// A 1940s propeller fighter built from primitives: fuselage, canopy, wings, tail,
// spinning prop with a blur disc, and wingtip guns. One builder, two liveries.
// three.min.js is loaded as a classic script in index.html, so THREE is a global.
const THREE = window.THREE;

function lambert(color) { return new THREE.MeshLambertMaterial({ color }); }

export function buildFighter({ body, wing, accent, enemy }) {
  const plane = new THREE.Group();
  const bodyMat = lambert(body);
  const wingMat = lambert(wing);
  const accentMat = lambert(accent);
  const darkMat = lambert(0x1c1c22);
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x2a4a66, shininess: 120, specular: 0x99bbdd });

  // Fuselage: tapered cylinder pointing -Z (forward is -Z in model space).
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 5.4, 10), bodyMat);
  fus.rotation.x = Math.PI / 2;
  fus.position.z = 0.2;
  plane.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 10), accentMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -2.9;
  plane.add(nose);
  // Canopy hump.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), glassMat);
  canopy.scale.set(0.85, 0.75, 1.6);
  canopy.position.set(0, 0.62, -0.3);
  plane.add(canopy);
  // Main wing: low wing, slightly swept, with rounded tips via scaled box.
  const wingMesh = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 1.7), wingMat);
  wingMesh.position.set(0, -0.25, -0.2);
  plane.add(wingMesh);
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 1.2), accentMat);
  tipL.position.set(-4.6, -0.25, -0.2);
  plane.add(tipL);
  const tipR = tipL.clone();
  tipR.position.x = 4.6;
  plane.add(tipR);
  // Tail: horizontal stabiliser + vertical fin.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.0), wingMat);
  stab.position.set(0, 0.15, 2.6);
  plane.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.3), accentMat);
  fin.position.set(0, 0.75, 2.6);
  fin.rotation.x = -0.25;
  plane.add(fin);
  // Roundel / star on the fuselage sides.
  const roundel = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshBasicMaterial({ color: enemy ? 0x8a1a1a : 0x2244aa, side: THREE.DoubleSide }));
  roundel.position.set(0.92, 0.1, 0.4);
  roundel.rotation.y = Math.PI / 2;
  plane.add(roundel);
  const roundel2 = roundel.clone();
  roundel2.position.x = -0.92;
  roundel2.rotation.y = -Math.PI / 2;
  plane.add(roundel2);
  // Propeller: hub + two blades + translucent blur disc.
  const prop = new THREE.Group();
  prop.position.z = -3.5;
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 8), darkMat);
  hub.rotation.x = -Math.PI / 2;
  prop.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.28, 2.6, 0.08);
  const b1 = new THREE.Mesh(bladeGeo, darkMat);
  prop.add(b1);
  const b2 = new THREE.Mesh(bladeGeo, darkMat);
  b2.rotation.z = Math.PI / 2;
  prop.add(b2);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24),
    new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.10, side: THREE.DoubleSide }));
  prop.add(disc);
  plane.add(prop);
  // Wingtip gun barrels.
  const gunGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6);
  const gL = new THREE.Mesh(gunGeo, darkMat);
  gL.rotation.x = Math.PI / 2;
  gL.position.set(-3.6, -0.2, -1.2);
  plane.add(gL);
  const gR = gL.clone();
  gR.position.x = 3.6;
  plane.add(gR);

  plane.userData.prop = prop;
  plane.userData.muzzleL = new THREE.Vector3(-3.6, -0.2, -1.6);
  plane.userData.muzzleR = new THREE.Vector3(3.6, -0.2, -1.6);
  return plane;
}

export const PLAYER_LIVERY = { body: 0x4a6b3a, wing: 0x5d7a45, accent: 0xd8b13c, enemy: false };
export const BANDIT_LIVERY = { body: 0x5a5a60, wing: 0x6e2a2a, accent: 0x8a1a1a, enemy: true };
export const ACE_LIVERY = { body: 0x2e2e34, wing: 0x1f1f26, accent: 0xc22e2e, enemy: true };
