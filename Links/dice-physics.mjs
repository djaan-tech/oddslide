import { Body, Box, Material, Plane, Vec3, World } from 'cannon-es';

export const FLOOR = -2;
const STEP = 1 / 180;
const half = 0.5;
const gravity = 14;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// El orden de materiales de BoxGeometry es +X, -X, +Y, -Y, +Z, -Z.
const normals = [
  new Vec3(1,0,0), new Vec3(-1,0,0), new Vec3(0,1,0),
  new Vec3(0,-1,0), new Vec3(0,0,1), new Vec3(0,0,-1)
];
export function topFace(q) {
  const heights = normals.map(n => q.vmult(n).y);
  return heights.indexOf(Math.max(...heights)) + 1;
}

// La velocidad del gesto ya está expresada en unidades de escena por segundo.
export function impulse(gesture, y, random = Math.random) {
  const noise = () => 2 * random() - 1;
  if (!gesture) {
    const angle = random() * Math.PI * 2;
    return {
      linear: [noise() * 2.4, 6.6 + random() * 1.4, noise() * 1.7],
      spin: [12 * Math.cos(angle), noise() * 6, 12 * Math.sin(angle)]
    };
  }
  const { vx, vy } = gesture;
  const speed = Math.hypot(vx, vy);
  const energy = Math.tanh(speed / 9);
  const scale = energy / (speed || 1);
  // Limitamos el arco para que la tirada quede dentro del encuadre.
  const lift = Math.min(Math.sqrt(2 * gravity * Math.max(0, 1.55 - y)),
    3.8 * energy + 4.7 * Math.max(0, vy * scale));
  return {
    linear: [6 * vx * scale, lift, -3.4 * vy * scale],
    spin: [(-13 * vy + noise() * 3 * speed) * scale, noise() * 6 * energy,
      (-13 * vx + noise() * 3 * speed) * scale]
  };
}

export function createDie() {
  const world = new World({ gravity: new Vec3(0, -gravity, 0), allowSleep: true });
  world.solver.iterations = 16;
  world.defaultContactMaterial.restitution = 0.37;
  const body = new Body({
    mass: 1, shape: new Box(new Vec3(half, half, half)), material: new Material({ friction: 1 }),
    position: new Vec3(0, FLOOR + half, 0),
    linearDamping: 0.04, angularDamping: 0.12,
    sleepSpeedLimit: 0.13, sleepTimeLimit: 0.24
  });
  world.addBody(body);
  // Los bordes lisos desvían el cubo sin sujetarlo por una arista.
  const smooth = new Material({ friction: 0 });
  function wall(x, y, z, rx, ry, material = smooth) {
    const plane = new Body({ mass: 0, shape: new Plane(), position: new Vec3(x, y, z), material });
    plane.quaternion.setFromEuler(rx, ry, 0);
    world.addBody(plane);
    return plane;
  }
  wall(0, FLOOR, 0, -Math.PI / 2, 0, new Material({ friction: 0.34 }));
  wall(0, 0, -1.95, 0, 0);
  wall(0, 0, 1.95, 0, Math.PI);
  const left = wall(-3, 0, 0, 0, Math.PI / 2);
  const right = wall(3, 0, 0, 0, -Math.PI / 2);
  let width = 3;
  let remainder = 0;
  let rolling = false;
  function resize(aspect) {
    width = clamp(3 * aspect, 1.3, 6);
    left.position.x = -width;
    right.position.x = width;
    left.aabbNeedsUpdate = right.aabbNeedsUpdate = true;
    const limit = width - Math.sqrt(3) / 2;
    body.position.x = clamp(body.position.x, -limit, limit);
    body.previousPosition.copy(body.position);
  }
  function drag(origin, dx, dy) {
    if (rolling) return;
    const limit = width - 0.74;
    body.position.set(
      clamp(origin.x + dx, -limit, limit),
      clamp(origin.y + 0.12 + dy * 0.68, FLOOR + 0.56, 0.65),
      clamp(origin.z - dy * 0.73, -1.18, 1.18)
    );
  }
  function launch(gesture, random) {
    if (rolling) return;
    const {linear, spin} = impulse(gesture, body.position.y, random);
    body.previousPosition.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    body.wakeUp();
    body.velocity.set(...linear);
    body.angularVelocity.set(...spin);
    remainder = 0;
    rolling = true;
  }
  function advance(seconds) {
    if (!rolling) return;
    // Un fotograma puede contener cero o varios pasos de física.
    remainder += clamp(seconds, 0, 0.25);
    while (remainder + 1e-12 >= STEP) {
      world.step(STEP);
      remainder -= STEP;
      if (body.sleepState === Body.SLEEPING) {
        const face = topFace(body.quaternion);
        const normal = body.quaternion.vmult(normals[face - 1]);
        // El umbral de reposo puede alcanzarse sobre una arista en equilibrio
        // inestable. Deja que termine de volcar sin sustituir la orientación.
        if (normal.y < 0.999) {
          body.wakeUp();
          body.angularVelocity.set(-normal.z, 0, normal.x);
          if (Math.abs(body.position.x) > width - 0.87) body.velocity.x = -Math.sign(body.position.x);
          if (Math.abs(body.position.z) > 1.08) body.velocity.z = -Math.sign(body.position.z);
          continue;
        }
        rolling = false;
        return face;
      }
    }
  }
  return {
    body, resize, drag, launch, advance,
    get rolling() { return rolling; },
    get alpha() { return rolling ? clamp(remainder / STEP, 0, 1) : 1; }
  };
}
