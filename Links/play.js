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

function bindThrow(launch) {
  const canvas = document.querySelector('canvas');
  const button = document.getElementById('throw');
  const limit = value => Math.max(-2, Math.min(2, value));
  let start;
  button.onclick = () => launch(0, 0);
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointercancel = () => { start = null; };
  canvas.onpointerup = event => {
    if (!start || !event.isPrimary) return;
    launch(limit((event.clientX - start.x) / 50), limit((start.y - event.clientY) / 50));
    start = null;
  };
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
