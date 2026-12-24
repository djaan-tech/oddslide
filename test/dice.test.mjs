import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createDie, FLOOR, impulse, topFace } from '../Links/dice-physics.mjs';

const random = () => 0.73;
function roll(hz) {
  const die = createDie();
  die.resize(1.3);
  die.drag(die.body.position.clone(), 0.45, 0.3);
  const start = die.body.position.clone();
  die.launch({vx:4, vy:7}, random);
  assert.deepEqual(die.body.position, start);
  const path = [];
  for (let frame=1; frame<=hz*8; ++frame) {
    const face = die.advance(1/hz);
    if (frame % (hz/6) === 0 && !face) {
      path.push([...die.body.position.toArray(),...die.body.quaternion.toArray()]);
    }
    if (face) {
      assert.equal(face,topFace(die.body.quaternion));
      assert.ok(Math.abs(die.body.position.y - FLOOR - 0.5) < 0.005);
      assert.equal(die.advance(1/hz),undefined);
      return {face,path,elapsed:frame/hz};
    }
  }
  assert.fail('El dado no se ha detenido');
}

test('la trayectoria, el tiempo de vuelo y la cara no dependen de la frecuencia de pantalla', () => {
  const base = roll(60);
  for (const hz of [30, 90, 120, 144]) {
    const other = roll(hz);
    assert.deepEqual(other.path,base.path);
    assert.equal(other.face,base.face);
    assert.ok(Math.abs(other.elapsed-base.elapsed) <= 1/Math.min(hz,60));
  }
});

test('la misma distancia genera más impulso si se recorre en menos tiempo', () => {
  const canvas = {setPointerCapture(){}}, button = {}, launches = [];
  const context = { document:{ querySelector:()=>canvas, getElementById:()=>button } };
  runInNewContext(readFileSync('Links/play.js','utf8'),context);
  context.bindThrow(gesture=>launches.push(gesture));
  const event = (clientX,timeStamp) => ({isPrimary:true,button:0,pointerId:1,clientX,clientY:100,timeStamp});
  for (const duration of [500,100]) {
    canvas.onpointerdown(event(0,0));
    for (let i=1;i<=10;i++) canvas.onpointermove(event(i*10,i*duration/10));
    canvas.onpointerup(event(100,duration));
    canvas.onlostpointercapture(event(100,duration));
  }
  assert.equal(launches[0].vx,200);
  assert.equal(launches[1].vx,1000);
  const kick = g => impulse({vx:g.vx/100,vy:0},-1,random).linear[0];
  assert.ok(kick(launches[1])>kick(launches[0]));
  canvas.onpointerdown(event(0,0));
  canvas.onpointermove(event(100,50));
  canvas.onpointerup(event(100,300));
  assert.equal(launches[2].vx,0);
  canvas.onpointerdown(event(0,0));
  canvas.onpointercancel(event(70,50));
  canvas.onpointerup(event(70,51));
  assert.equal(launches.length,3);
  button.onclick();
  assert.equal(launches[3],null);
});

test('los rebotes y las soltadas lentas terminan sobre una cara, también en móvil', () => {
  let seed=123456;
  const rng = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296;
  for (const aspect of [0.4,0.73,1.1,2.4]) {
    const die = createDie();
    die.resize(aspect);
    for (let n=0; n<4; n++) {
      for (const gesture of [null,{vx:5,vy:9},{vx:-2,vy:0},{vx:0,vy:0},{vx:14,vy:2},{vx:0,vy:-40}]) {
        if (gesture) die.drag(die.body.position.clone(),gesture.vx/10,gesture.vy/5);
        die.launch(gesture,rng);
        let face;
        for (let t=0; t<480 && !face; t++) face = die.advance(1/60);
        assert.ok(face>=1 && face<=6);
        assert.ok(Math.abs(die.body.position.y - FLOOR - 0.5) < 0.005);
      }
    }
  }
});
