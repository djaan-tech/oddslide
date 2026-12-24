import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

// El alias público sigue apuntando a la última versión correcta durante el build.
const sources = [
  'https://res.cloudinary.com/gljko2zb/image/upload/tech/oddslide/',
  'https://oddslide.vercel.app/imagenes/'
];
const names = ['cara', 'cruz', 'diceOne', 'diceTwo', 'diceThree', 'diceFour', 'diceFive', 'diceSix'];
const png = Buffer.from([137,80,78,71,13,10,26,10]);

async function saveTexture(name) {
  const file = name + '.png';
  for (const source of sources) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(source + file, {signal: AbortSignal.timeout(10000)});
        if (response.status === 404) break;
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (!bytes.subarray(0,8).equals(png) || bytes.toString('ascii', bytes.length - 8, bytes.length - 4) !== 'IEND') {
          throw new Error('PNG incompleto');
        }
        await writeFile('dist/imagenes/' + file, bytes);
        console.log(file, new URL(source).hostname);
        return;
      } catch (error) {
        console.warn(file, error.message);
        if (attempt < 3) await delay(attempt * 500);
      }
    }
  }
  throw new Error('Falta la textura ' + file);
}

await mkdir('dist/imagenes', {recursive:true});
for (const path of ['index.html', 'style.css', 'common.css', 'Links', 'isotipo.svg', 'djaan-tech.png']) {
  await cp(path, 'dist/' + path, {recursive:true});
}
// Sirve la física desde el mismo dominio, sin exponer node_modules.
await mkdir('dist/vendor', {recursive:true});
await cp('node_modules/cannon-es/dist/cannon-es.js', 'dist/vendor/cannon-es.js');
await cp('node_modules/cannon-es/LICENSE', 'dist/vendor/cannon-es.LICENSE');
for (const name of ['dice', 'coin']) {
  const page = await readFile('Links/' + name + '.html', 'utf8');
  await writeFile('dist/Links/' + name + '.html', page.replace('../node_modules/cannon-es/dist/', '../vendor/'));
}
await Promise.all(names.map(saveTexture));
