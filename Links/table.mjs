import { Body, Material, Plane, Vec3, World } from 'cannon-es';

export const FLOOR = -2;
export const GRAVITY = 14;
export const STEP = 1 / 180;
export const SURFACE = 1, SIDES = 2;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function createTable(body, { restitution, friction, margin, onSleep, beforeStep }) {
  const world = new World({ gravity: new Vec3(0, -GRAVITY, 0), allowSleep: true });
  world.solver.iterations = 16;
  world.defaultContactMaterial.restitution = restitution;
  world.addBody(body);
  // Los bordes lisos desvían el objeto sin sujetarlo.
  const smooth = new Material({ friction: 0 });
  function wall(x, y, z, rx, ry, material = smooth) {
    const plane = new Body({ mass: 0, shape: new Plane(), position: new Vec3(x, y, z), material });
    plane.shapes[0].collisionFilterGroup = y === FLOOR ? SURFACE : SIDES;
    plane.quaternion.setFromEuler(rx, ry, 0);
    world.addBody(plane);
    return plane;
  }
  wall(0, FLOOR, 0, -Math.PI / 2, 0, new Material({ friction }));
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
    const limit = width - margin;
    body.position.x = clamp(body.position.x, -limit, limit);
    body.previousPosition.copy(body.position);
  }
  function start(linear, spin) {
    if (rolling) return;
    body.previousPosition.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    body.aabbNeedsUpdate = true;
    body.wakeUp();
    body.velocity.set(...linear);
    body.angularVelocity.set(...spin);
    remainder = 0;
    rolling = true;
  }
  function advance(seconds) {
    if (!rolling) return;
    remainder += clamp(seconds, 0, 0.25);
    while (remainder + 1e-12 >= STEP) {
      beforeStep?.();
      world.step(STEP);
      remainder -= STEP;
      if (body.sleepState === Body.SLEEPING) {
        const result = onSleep(width);
        if (result === undefined) continue;
        rolling = false;
        return result;
      }
    }
  }
  return {
    body, resize, start, advance,
    get width() { return width; },
    get rolling() { return rolling; },
    get alpha() { return rolling ? clamp(remainder / STEP, 0, 1) : 1; }
  };
}
