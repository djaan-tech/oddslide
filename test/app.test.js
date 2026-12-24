const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('navegación relativa, ficheros locales y scripts', () => {
  for (const file of ['index.html', 'Links/dice.html', 'Links/coin.html', 'Links/history.html']) {
    const page = fs.readFileSync(file, 'utf8');
    for (const [, url] of page.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
      if (url.startsWith('https://')) continue;
      assert.ok(!url.startsWith('/') && fs.existsSync(path.join(path.dirname(file), url)), url);
    }
    for (const [, js] of page.matchAll(/<script>([\s\S]+?)<\/script>/g)) new vm.Script(js);
  }
});

test('las ocho caras tienen texturas HTTPS únicas', () => {
  const faces = new Set();
  for (const [file, count] of [['dice', 6], ['coin', 2]]) {
    const html = fs.readFileSync('Links/' + file + '.html', 'utf8');
    const urls = Array.from(html.matchAll(/loadFace\('([^']+)'/g), m => m[1]);
    assert.equal(urls.length, count);
    urls.forEach(url => {
      assert.equal(new URL(url).protocol, 'https:');
      faces.add(url);
    });
  }
  assert.equal(faces.size, 8);
});

test('el historial conserva las últimas 50 tiradas de cada objeto', () => {
  const context = { localStorage: new Map() };
  context.localStorage.setItem = context.localStorage.set;
  context.localStorage.getItem = context.localStorage.get;
  vm.runInNewContext(fs.readFileSync('Links/play.js', 'utf8'), context);
  for (let i = 0; i < 53; ++i) context.saveThrow('diceRollHistory', i % 6 + 1);
  context.saveThrow('coinFlipHistory', 'Cara');
  const rolls = JSON.parse(context.localStorage.get('diceRollHistory'));
  assert.equal(rolls.length, 50);
  assert.equal(rolls[0].result, 5);
  assert.equal(JSON.parse(context.localStorage.get('coinFlipHistory'))[0].result, 'Cara');
});
