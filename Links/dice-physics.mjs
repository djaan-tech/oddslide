import { Body, Box, Material, Vec3 } from 'cannon-es';
import { clamp, createTable, FLOOR, GRAVITY } from './table.mjs';
export { FLOOR };
const half = 0.5;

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
  const lift = Math.min(Math.sqrt(2 * GRAVITY * Math.max(0, 1.55 - y)),
    3.8 * energy + 4.7 * Math.max(0, vy * scale));
  return {
    linear: [6 * vx * scale, lift, -3.4 * vy * scale],
    spin: [(-13 * vy + noise() * 3 * speed) * scale, noise() * 6 * energy,
      (-13 * vx + noise() * 3 * speed) * scale]
  };
}

export function createDie() {
  const body = new Body({
    mass: 1, shape: new Box(new Vec3(half, half, half)), material: new Material({ friction: 1 }),
    position: new Vec3(0, FLOOR + half, 0),
    linearDamping: 0.04, angularDamping: 0.12,
    sleepSpeedLimit: 0.13, sleepTimeLimit: 0.24
  });
  function onSleep(width) {
    const face = topFace(body.quaternion);
    const normal = body.quaternion.vmult(normals[face - 1]);
    // El umbral de reposo puede alcanzarse sobre una arista en equilibrio
    // inestable. Deja que termine de volcar sin sustituir la orientación.
    if (normal.y < 0.999) {
      body.wakeUp();
      body.angularVelocity.set(-normal.z, 0, normal.x);
      if (Math.abs(body.position.x) > width - 0.87) body.velocity.x = -Math.sign(body.position.x);
      if (Math.abs(body.position.z) > 1.08) body.velocity.z = -Math.sign(body.position.z);
      return;
    }
    return face;
  }
  const table = createTable(body, {
    restitution: 0.37, friction: 0.34, margin: Math.sqrt(3) / 2, onSleep
  });
  function drag(origin, dx, dy) {
    if (table.rolling) return;
    const limit = table.width - 0.74;
    body.position.set(
      clamp(origin.x + dx, -limit, limit),
      clamp(origin.y + 0.12 + dy * 0.68, FLOOR + 0.56, 0.65),
      clamp(origin.z - dy * 0.73, -1.18, 1.18)
    );
  }
  function launch(gesture, random) {
    if (table.rolling) return;
    const {linear, spin} = impulse(gesture, body.position.y, random);
    table.start(linear, spin);
  }
  return Object.assign(table, {drag, launch});
}
