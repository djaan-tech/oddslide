import { Body, Cylinder, Material, Sphere, Vec3 } from 'cannon-es';
import { clamp, createTable, FLOOR, GRAVITY, STEP, SURFACE, SIDES } from './table.mjs';

export const RADIUS = 0.8;
export const THICKNESS = 0.08;
const margin = Math.hypot(RADIUS, THICKNESS / 2);
const axis = new Vec3(0, 1, 0);

// Gesto en unidades de escena por segundo. El eje de volteo es
// perpendicular a la dirección del lanzamiento en el plano de la mesa.
export function coinImpulse(gesture, y, random = Math.random) {
  const noise = () => 2 * random() - 1;
  if (!gesture) {
    const angle = random() * Math.PI * 2;
    const flip = 15 + 6 * random();
    return {
      linear: [1.4 * noise(), 8.2 + 1.1 * random(), 1.1 * noise()],
      spin: [flip * Math.cos(angle), 3 * noise(), flip * Math.sin(angle)]
    };
  }
  const {vx, vy} = gesture;
  const speed = Math.hypot(vx, vy);
  const strength = Math.tanh(speed / 8);
  const dx = vx / (speed || 1);
  const dy = vy / (speed || 1);
  const lift = Math.min((6.3 + 3 * dy) * strength,
    Math.sqrt(2 * GRAVITY * Math.max(0, 1.55 - y)));
  const flip = (17 + 3 * noise()) * strength;
  return {
    linear: [4.1 * dx * strength, lift, -2.2 * dy * strength],
    spin: [-dy * flip, 3 * noise() * strength, -dx * flip]
  };
}

export function createCoin() {
  const body = new Body({
    mass: 1, shape: new Cylinder(RADIUS, RADIUS, THICKNESS, 32),
    material: new Material({friction: 1}),
    position: new Vec3(0, FLOOR + THICKNESS / 2, 0),
    linearDamping: 0.06, angularDamping: 0.12,
    sleepSpeedLimit: 0.16, sleepTimeLimit: 0.20
  });
  // El cilindro toca el suelo. Solo en los límites invisibles de la escena
  // reservamos su radio completo, para que pueda tumbarse incluso en una esquina.
  body.shapes[0].collisionFilterMask = SURFACE;
  const clearance = new Sphere(margin);
  clearance.collisionFilterMask = SIDES;
  body.addShape(clearance);

  // Inercia de un disco macizo alrededor del diámetro y de su eje.
  const diameterMoment = body.mass * (3 * RADIUS ** 2 + THICKNESS ** 2) / 12;
  const axialMoment = body.mass * RADIUS ** 2 / 2;
  body.inertia.set(diameterMoment, axialMoment, diameterMoment);
  body.invInertia.set(1 / diameterMoment, 1 / axialMoment, 1 / diameterMoment);
  body.updateInertiaWorld(true);

  let kickSteps = 0;
  const kick = new Vec3();
  const normal = new Vec3();
  function beforeStep() {
    if (kickSteps > 0) {
      body.angularVelocity.vadd(kick, body.angularVelocity);
      kickSteps--;
    }
    body.quaternion.vmult(axis, normal);
    // Junto a los límites del encuadre el canto debe poder deslizarse
    // al caer. Recupera la fricción normal al apoyarse en una cara.
    const nearSide = table.width - Math.abs(body.position.x) < margin + 0.04 ||
      1.95 - Math.abs(body.position.z) < margin + 0.04;
    body.material.friction = nearSide && Math.abs(normal.y) < 0.999 ? 0 : 1;
    // El rozamiento de rodadura disipa el giro durante el cabeceo final.
    const reach = RADIUS * Math.hypot(normal.x, normal.z) + THICKNESS / 2 * Math.abs(normal.y);
    if (body.position.y - FLOOR <= reach + 0.008 && Math.abs(body.velocity.y) < 1.2) {
      body.angularVelocity.scale(Math.exp(-2.2 * STEP), body.angularVelocity);
    }
  }
  function onSleep() {
    body.quaternion.vmult(axis, normal);
    if (Math.abs(normal.y) < 0.9999) {
      // Si se equilibra de canto, completa el vuelco hacia la cara más próxima.
      const side = normal.y < 0 ? -1 : 1;
      body.wakeUp();
      body.angularVelocity.set(-normal.z * side, 0, normal.x * side);
      return;
    }
    return normal.y > 0 ? 'Cara' : 'Cruz';
  }
  const table = createTable(body, {
    restitution: 0.33, friction: 0.32, margin, beforeStep, onSleep
  });
  function drag(origin, dx, dy) {
    if (table.rolling) return;
    const limit = table.width - margin;
    body.position.set(
      clamp(origin.x + dx, -limit, limit),
      clamp(origin.y + 0.13 + dy * 0.7, FLOOR + 0.13, 0.55),
      clamp(origin.z - dy * 0.7, -1.14, 1.14)
    );
  }
  function launch(gesture, random) {
    if (table.rolling) return;
    const {linear, spin} = coinImpulse(gesture, body.position.y, random);
    // Al despegar desde la mesa, reparte el impulso del pulgar durante
    // el ascenso inicial para que el canto no atraviese el suelo.
    kickSteps = body.position.y < FLOOR + margin && linear[1] > 4 ? 18 : 0;
    if (kickSteps) kick.set(...spin).scale(1 / kickSteps, kick);
    table.start(linear, kickSteps ? [0,0,0] : spin);
  }
  return Object.assign(table, {drag, launch});
}
