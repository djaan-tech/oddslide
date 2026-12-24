import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vec3 } from 'cannon-es';
import { createCoin, THICKNESS, coinImpulse } from '../Links/coin-physics.mjs';
import { FLOOR, STEP } from '../Links/table.mjs';

const random = () => 0.73;
const up = new Vec3(0, 1, 0);

function settle(coin, hz = 60) {
  const {body} = coin;
  const path = [];
  for (let frame = 1; frame <= hz * 8; frame++) {
    const result = coin.advance(1 / hz);
    if (frame % (hz / 6) === 0 && !result) {
      path.push([...body.position.toArray(), ...body.quaternion.toArray()]);
    }
    if (result) {
      const normal = body.quaternion.vmult(up);
      assert.ok(Math.abs(normal.y) > 0.999);
      assert.equal(result, normal.y > 0 ? 'Cara' : 'Cruz');
      assert.ok(Math.abs(body.position.y - FLOOR - THICKNESS / 2) < 0.005);
      assert.equal(coin.advance(1 / hz), undefined);
      assert.equal(coin.rolling, false);
      return { result, path, time: frame / hz };
    }
  }
  assert.fail('La moneda no se ha detenido');
}

test('la moneda sale de la posición arrastrada y conserva la trayectoria a distintas frecuencias', () => {
  function run(hz) {
    const coin = createCoin();
    coin.resize(1.3);
    const {position} = coin.body;
    coin.drag(position.clone(), 0.55, 1);
    const start = position.clone();
    assert.equal(start.x, 0.55);
    assert.ok(start.y > FLOOR + 0.5);
    coin.launch({vx:4, vy:9}, random);
    assert.deepEqual(position, start);
    return settle(coin, hz);
  }
  const base = run(60);
  for (const hz of [30, 90, 120, 144]) {
    const other = run(hz);
    assert.deepEqual(other.path, base.path);
    assert.equal(other.result, base.result);
    assert.ok(Math.abs(other.time - base.time) <= 1 / Math.min(hz, 60));
  }
});

test('la velocidad y dirección del gesto determinan el impulso y el volteo', () => {
  const kick = vx => coinImpulse({vx, vy:0}, -1, random);
  assert.ok(kick(8).linear[0] > kick(2).linear[0]);
  assert.ok(Math.abs(kick(8).spin[2]) > Math.abs(kick(2).spin[2]));
  assert.equal(kick(8).spin[2], -kick(-8).spin[2]);
  const coin = createCoin();
  coin.drag(coin.body.position.clone(), 0, 1.5);
  coin.launch({vx:0, vy:0},random);
  assert.equal(coin.body.velocity.length(), 0);
  assert.equal(coin.body.angularVelocity.length(), 0);
  assert.equal(settle(coin).result, 'Cara');
});

test('el botón produce giros en el aire y un rebote de canto antes del reposo', () => {
  const coin = createCoin();
  coin.resize(1.4);
  coin.launch(null, random);
  const {body} = coin;
  let flips = 0, bounce = false;
  for (let i=0; i<270; i++) {
    const before = body.quaternion.vmult(up).y;
    const vy = body.velocity.y;
    coin.advance(STEP);
    const after = body.quaternion.vmult(up).y;
    if (before * after < 0) flips++;
    if (vy < -1 && body.velocity.y > 0 && Math.abs(after) < 0.5) bounce = true;
  }
  assert.ok(flips >= 2 && bounce);
  settle(coin);
});

test('la moneda se asienta en ambas caras incluso junto a los límites laterales', () => {
  const results = new Set();
  let seed = 929172;
  const rng = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  for (const aspect of [0.4, 0.73, 1.1, 2.4]) {
    const coin = createCoin();
    coin.resize(aspect);
    for (let i=0; i<16; i++) {
      const sign = i%2 ? -1 : 1;
      coin.drag(coin.body.position.clone(), sign*10, 4*rng()-2);
      coin.launch({vx:12*sign, vy:20*rng()-10},rng);
      results.add(settle(coin).result);
    }
  }
  assert.deepEqual(results,new Set(['Cara','Cruz']));
});
