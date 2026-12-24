// La etiqueta permite identificar la cara incluso si el CDN no responde.
function loadFace(url, label) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = label.length === 1 ? '#ffffff' : '#f9d684';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#17223d';
  ctx.font = 'bold ' + (label.length === 1 ? 300 : 142) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  const image = new Image();
  image.crossOrigin = 'anonymous';
  // La demo dispone de una copia de las texturas fuera de Git.
  image.onerror = () => {
    image.onerror = null;
    const file = new URL(url).pathname.split('/').pop();
    image.src = location.hostname.endsWith('.vercel.app')
      ? '/imagenes/' + file
      : 'https://oddslide.vercel.app/imagenes/' + file;
  };
  image.onload = () => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.drawImage(image, 0, 0, 512, 512);
    texture.needsUpdate = true;
  };
  image.src = url;
  return texture;
}

// Velocidad de salida en píxeles por segundo. Una pausa antes de soltar
// anula el impulso incluso si el arrastre anterior fue largo.
function releaseSpeed(samples) {
  const end = samples.at(-1);
  const start = samples[0];
  const elapsed = Math.max(12, end.t - start.t);
  return { vx: 1000 * (end.x - start.x) / elapsed, vy: 1000 * (start.y - end.y) / elapsed };
}

function bindThrow(launch, drag = {}) {
  const canvas = document.querySelector('canvas');
  const button = document.getElementById('throw');
  let pointer = null;
  const point = e => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  button.onclick = () => { if (!pointer) launch(null); };
  canvas.onpointerdown = event => {
    if (pointer || button.disabled || !event.isPrimary || event.button !== 0) return;
    const start = point(event);
    pointer = { id: event.pointerId, start, samples: [start], moved: false };
    canvas.setPointerCapture(event.pointerId);
    drag.start?.();
  };
  function track(event) {
    const { start, samples } = pointer;
    const current = point(event);
    samples.push(current);
    while (samples.length > 2 && samples[1].t <= current.t - 85) samples.shift();
    const dx = current.x - start.x;
    const dy = start.y - current.y;
    if (Math.hypot(dx, dy) >= 4) pointer.moved = true;
    if (pointer.moved) drag.move?.(dx, dy);
  }
  canvas.onpointermove = event => {
    if (event.pointerId !== pointer?.id) return;
    const points = event.getCoalescedEvents?.();
    if (points?.length) points.forEach(track);
    else track(event);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = event => {
    if (event.pointerId !== pointer?.id) return;
    pointer = null;
    drag.cancel?.();
  };
  canvas.onpointerup = event => {
    if (event.pointerId !== pointer?.id) return;
    track(event);
    const gesture = pointer.moved ? releaseSpeed(pointer.samples) : null;
    pointer = null;
    launch(gesture);
  };
}

function fitStage(container, camera, renderer, resize) {
  function fit() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    resize(camera.aspect);
  }
  new ResizeObserver(fit).observe(container);
  fit();
}

function saveThrow(key, result) {
  try {
    const history = JSON.parse(localStorage.getItem(key) || '[]');
    history.unshift({ id: Date.now(), date: new Date().toLocaleString('es-ES'), result });
    localStorage.setItem(key, JSON.stringify(history.slice(0, 50)));
  } catch {
    document.querySelector('[role="status"]').textContent += ' · Historial no disponible';
  }
}
