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

// Ambas escenas usan las mismas coordenadas de puntero y el mismo reloj.
function playScene({stage, scene, camera, renderer, mesh, simulation, floor, restHeight, historyKey}) {
  const button = document.getElementById('throw');
  const status = document.querySelector('[role="status"]');
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const ctx = shadowCanvas.getContext('2d');

  const drawShadow = () => {
    const gradient = ctx.createRadialGradient(
      shadowCanvas.width / 2, shadowCanvas.height / 2, 0,
      shadowCanvas.width / 2, shadowCanvas.height / 2, shadowCanvas.width / 2
    );
    gradient.addColorStop(0, 'rgba(0,0,0,0.8)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.clearRect(0, 0, shadowCanvas.width, shadowCanvas.height);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, shadowCanvas.width, shadowCanvas.height);
  };

  drawShadow();
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);

  const shadowGeometry = new THREE.CircleGeometry(1.25, 64);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.6,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = floor;
  scene.add(shadow);

  const { body } = simulation;
  const target = new THREE.Quaternion();
  let origin, unitsPerPixel, lastTime;
  fitStage(stage, camera, renderer, aspect => {
    const distance = Math.max(1, 0.58 / aspect);
    camera.position.set(0, -0.8 + 5.5 * distance, 5.1 * distance);
    camera.lookAt(0, -0.8, 0);
    simulation.resize(aspect);
  });

  bindThrow(gesture => {
    if (simulation.rolling) return;
    simulation.launch(gesture && {
      vx: gesture.vx * unitsPerPixel,
      vy: gesture.vy * unitsPerPixel
    });
    button.disabled = true;
    status.textContent = 'Resultado: —';
    lastTime = performance.now();
  }, {
    start() {
      origin = body.position.clone();
      const depth = -mesh.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
      unitsPerPixel = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / stage.clientHeight;
    },
    move(dx, dy) {
      simulation.drag(origin, dx * unitsPerPixel, dy * unitsPerPixel);
    },
    cancel() {
      body.position.copy(origin);
    }
  });

  function animate(time) {
    requestAnimationFrame(animate);
    if (simulation.rolling) {
      const result = simulation.advance((time - lastTime) / 1000);
      lastTime = time;
      if (result !== undefined) {
        status.textContent = 'Resultado: ' + result;
        saveThrow(historyKey, result);
        button.disabled = false;
      }
    }

    // Interpola entre pasos sin alterar el estado físico ni la cara de llegada.
    mesh.position.copy(body.previousPosition).lerp(body.position, simulation.alpha);
    target.copy(body.quaternion);
    mesh.quaternion.copy(body.previousQuaternion).slerp(target, simulation.alpha);
    const height = Math.max(0, mesh.position.y - floor - restHeight);
    shadow.position.set(mesh.position.x, floor, mesh.position.z);
    shadow.material.opacity = 0.65 / (1 + height * 1.8);
    shadow.scale.setScalar(1 + height * 0.22);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
