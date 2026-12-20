/* ==========================================================================
   Борисовские Мануфактуры — WebGL Three.js PBR 3D Core (v2.0)
   - 4 реальные коллекции клинкера БМ (Амараж, Шампань, Форэ, Силёнс)
   - Полная тач-поддержка (touch-action: none, setPointerCapture, pinch-to-zoom)
   - projectTo2D(vec3) для плавающих 3D-подписей (выносок)
   - zoomBy(delta) и toggleFullscreen(wrapEl)
   ========================================================================== */

window.BM3D = (function () {
  const matCache = {};

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const COLLECTIONS = {
    amarage: {
      id: 'amarage',
      label: 'Брик Амараж',
      swatch: '#9B563A',
      tones: {
        terra:  ['#A65E3F', '#804128'],
        warm:   ['#B8744A', '#915430'],
        umber:  ['#6E4C3E', '#4F342A'],
        russet: ['#914B32', '#6C331F'],
        ochre:  ['#B5814C', '#8C5E32'],
        taupe:  ['#8F6A54', '#6E4E3D'],
        dark:   ['#5E4337', '#422D25'],
      },
    },
    champine: {
      id: 'champine',
      label: 'Брик Шампань',
      swatch: '#C9BFAE',
      tones: {
        terra:  ['#D1C7B7', '#B8AD9B'],
        warm:   ['#DDD4C5', '#C2B7A5'],
        umber:  ['#B5AA9A', '#9B8F7E'],
        russet: ['#C9BEB0', '#AEA293'],
        ochre:  ['#D8CCB8', '#BEB09B'],
        taupe:  ['#C4B9A8', '#ABA08F'],
        dark:   ['#A99E8E', '#8F8474'],
      },
    },
    forst: {
      id: 'forst',
      label: 'Брик Форэ',
      swatch: '#4D4B4A',
      tones: {
        terra:  ['#5A5755', '#403E3D'],
        warm:   ['#6A6663', '#4E4B49'],
        umber:  ['#444240', '#2E2D2C'],
        russet: ['#544E4A', '#3B3633'],
        ochre:  ['#6E6963', '#524E49'],
        taupe:  ['#615C58', '#46423F'],
        dark:   ['#3C3A39', '#282726'],
      },
    },
    silens: {
      id: 'silens',
      label: 'Брик Силёнс',
      swatch: '#9B9489',
      tones: {
        terra:  ['#A49D91', '#878075'],
        warm:   ['#B4ACA0', '#968E82'],
        umber:  ['#878076', '#6D675F'],
        russet: ['#9B9184', '#7E7569'],
        ochre:  ['#B8AF9E', '#9B9281'],
        taupe:  ['#9E968A', '#81796E'],
        dark:   ['#7A746B', '#605B54'],
      },
    },
  };

  function makeClinkerMaterial(key, baseHex, darkHex, seed) {
    if (matCache[key]) return matCache[key];

    const w = 512, h = 256;
    const rand = seededRand(seed);

    const cAlb = document.createElement('canvas');
    cAlb.width = w; cAlb.height = h;
    const ctx = cAlb.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = w; cBump.height = h;
    const btx = cBump.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.55, baseHex);
    grad.addColorStop(1, darkHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, w, h);

    for (let i = 0; i < 65; i++) {
      const y = rand() * h;
      const th = 2 + rand() * 10;
      const a = 0.04 + rand() * 0.09;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,245,230,${a})` : `rgba(30,20,14,${a})`;
      ctx.fillRect(0, y, w, th);
      btx.fillStyle = rand() > 0.5 ? `rgba(210,210,210,${a * 1.8})` : `rgba(45,45,45,${a * 1.8})`;
      btx.fillRect(0, y, w, th);
    }

    for (let i = 0; i < 3400; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.6 + rand() * 2.1;
      const isDark = rand() > 0.42;
      ctx.fillStyle = isDark ? `rgba(28,18,12,${0.08 + rand() * 0.14})` : `rgba(245,235,220,${0.05 + rand() * 0.1})`;
      ctx.fillRect(x, y, r, r);
      btx.fillStyle = isDark ? `rgba(30,30,30,${0.18 + rand() * 0.25})` : `rgba(220,220,220,${0.14 + rand() * 0.2})`;
      btx.fillRect(x, y, r, r);
    }

    const edgeGrad = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.62);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(25,18,14,0.22)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h);

    const map = new THREE.CanvasTexture(cAlb);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    map.encoding = THREE.sRGBEncoding;

    const bumpMap = new THREE.CanvasTexture(cBump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.028,
      roughness: 0.86,
      metalness: 0.03,
    });
    matCache[key] = mat;
    return mat;
  }

  function getClinkerPalette(collectionId = 'amarage') {
    const col = COLLECTIONS[collectionId] || COLLECTIONS.amarage;
    const out = {};
    let idx = 1;
    Object.entries(col.tones).forEach(([toneKey, [base, dark]]) => {
      out[toneKey] = makeClinkerMaterial(`cl_${col.id}_${toneKey}`, base, dark, 100 * idx + col.id.length * 17);
      idx++;
    });
    return out;
  }

  function getMetalMaterial(variant = 'steel') {
    const key = `metal_${variant}`;
    if (matCache[key]) return matCache[key];

    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = variant === 'teal' ? '#7E9996' : '#BFC6C8';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(variant === 'teal' ? 911 : 811);
    for (let i = 0; i < 180; i++) {
      const y = rand() * 256;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(20,30,30,0.09)';
      ctx.fillRect(0, y, 256, 1 + rand() * 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.006,
      metalness: variant === 'teal' ? 0.65 : 0.82,
      roughness: variant === 'teal' ? 0.34 : 0.28,
    });
    matCache[key] = mat;
    return mat;
  }

  function getWoolMaterial() {
    if (matCache.wool) return matCache.wool;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#C9B963';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(444);
    for (let i = 0; i < 2400; i++) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(145,130,55,0.28)' : 'rgba(235,224,140,0.28)';
      ctx.lineWidth = 1;
      const x = rand() * 256, y = rand() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 18, y + (rand() - 0.5) * 10);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.04,
      roughness: 0.96,
      metalness: 0.0,
    });
    matCache.wool = mat;
    return mat;
  }

  function getGroutMaterial() {
    if (matCache.grout) return matCache.grout;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#B8B1A6';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(555);
    for (let i = 0; i < 2200; i++) {
      const x = rand() * 256, y = rand() * 256;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(240,235,228,0.18)' : 'rgba(90,84,76,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.02,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
    });
    matCache.grout = mat;
    return mat;
  }

  function getBackingMaterial() {
    if (matCache.backing) return matCache.backing;
    matCache.backing = new THREE.MeshStandardMaterial({
      color: 0x6b645c,
      roughness: 0.92,
      metalness: 0.02,
    });
    return matCache.backing;
  }

  const geomCache = {};
  function createBeveledBrickGeometry(w, h, d) {
    const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
    if (geomCache[key]) return geomCache[key];

    const bev = Math.min(0.018, h * 0.09, d * 0.14);
    const rw = Math.max(0.02, w - bev * 2);
    const rh = Math.max(0.02, h - bev * 2);
    const rd = Math.max(0.02, d - bev * 2);
    const r = bev * 0.45;

    const shape = new THREE.Shape();
    const x0 = -rw / 2, y0 = -rh / 2;
    shape.moveTo(x0 + r, y0);
    shape.lineTo(x0 + rw - r, y0);
    shape.quadraticCurveTo(x0 + rw, y0, x0 + rw, y0 + r);
    shape.lineTo(x0 + rw, y0 + rh - r);
    shape.quadraticCurveTo(x0 + rw, y0 + rh, x0 + rw - r, y0 + rh);
    shape.lineTo(x0 + r, y0 + rh);
    shape.quadraticCurveTo(x0, y0 + rh, x0, y0 + rh - r);
    shape.lineTo(x0, y0 + r);
    shape.quadraticCurveTo(x0, y0, x0 + r, y0);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: rd,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: bev,
      bevelThickness: bev,
    });
    geom.center();

    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.9, uv.getY(i) * 1.4);
    }
    geomCache[key] = geom;
    return geom;
  }

  function createStudio(hostEl, opts = {}) {
    const width = hostEl.clientWidth || 720;
    const height = hostEl.clientHeight || opts.height || 410;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(opts.bg || 0xe3e3e1);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputEncoding = THREE.sRGBEncoding;

    hostEl.innerHTML = '';
    hostEl.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'none'; // Critical for smooth mobile touch orbit!

    const hemi = new THREE.HemisphereLight(0xfff9f2, 0x8a9294, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.35);
    keyLight.position.set(5.5, 7.5, 8.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9e6e5, 0.52);
    fillLight.position.set(-7, 3, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.48);
    rimLight.position.set(-2, 5, -7);
    scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = opts.floorY !== undefined ? opts.floorY : -1.45;
    floor.receiveShadow = true;
    scene.add(floor);

    const camState = {
      theta: opts.theta !== undefined ? opts.theta : -0.46,
      phi: opts.phi !== undefined ? opts.phi : 1.36,
      radius: opts.radius !== undefined ? opts.radius : 8.4,
      targetTheta: opts.theta !== undefined ? opts.theta : -0.46,
      targetPhi: opts.phi !== undefined ? opts.phi : 1.36,
      targetRadius: opts.radius !== undefined ? opts.radius : 8.4,
      target: new THREE.Vector3(opts.tx || 0, opts.ty || 0, opts.tz || 0),
    };

    // Multi-touch pointer tracking (orbit + pinch-to-zoom)
    const activePointers = new Map();
    let prevPinchDist = null;
    let downX = 0, downY = 0;
    let clickCallback = null;
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function getPinchDistance() {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }

    function onPointerDown(e) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { renderer.domElement.setPointerCapture(e.pointerId); } catch {}
      if (activePointers.size === 1) {
        downX = e.clientX;
        downY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      } else if (activePointers.size === 2) {
        prevPinchDist = getPinchDistance();
      }
    }

    function onPointerMove(e) {
      if (!activePointers.has(e.pointerId)) return;
      const prev = activePointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        camState.targetTheta -= dx * 0.008;
        camState.targetPhi = Math.max(0.45, Math.min(2.35, camState.targetPhi - dy * 0.007));
      } else if (activePointers.size === 2) {
        const dist = getPinchDistance();
        if (prevPinchDist && dist) {
          camState.targetRadius = Math.max(4.0, Math.min(15.5, camState.targetRadius + (prevPinchDist - dist) * 0.025));
        }
        prevPinchDist = dist;
      }
    }

    function onPointerUp(e) {
      const wasSingle = activePointers.size === 1;
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevPinchDist = null;
      if (activePointers.size === 0) renderer.domElement.style.cursor = 'grab';

      if (wasSingle && clickCallback && Math.hypot(e.clientX - downX, e.clientY - downY) <= 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        clickCallback(raycaster);
      }
    }

    function onWheel(e) {
      e.preventDefault();
      zoomBy(e.deltaY * 0.005);
    }

    function zoomBy(delta) {
      camState.targetRadius = Math.max(4.0, Math.min(15.5, camState.targetRadius + delta));
    }

    function setPreset(theta, phi, radius) {
      camState.targetTheta = theta;
      camState.targetPhi = phi;
      if (radius !== undefined) camState.targetRadius = radius;
    }

    function updateCamera() {
      camState.theta += (camState.targetTheta - camState.theta) * 0.12;
      camState.phi += (camState.targetPhi - camState.phi) * 0.12;
      camState.radius += (camState.targetRadius - camState.radius) * 0.12;

      const sinPhi = Math.sin(camState.phi);
      camera.position.set(
        camState.target.x + camState.radius * sinPhi * Math.sin(camState.theta),
        camState.target.y + camState.radius * Math.cos(camState.phi),
        camState.target.z + camState.radius * sinPhi * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
    }

    function projectTo2D(vec3) {
      const p = vec3.clone().project(camera);
      const w = hostEl.clientWidth || width;
      const h = hostEl.clientHeight || height;
      return {
        x: (p.x * 0.5 + 0.5) * w,
        y: (-p.y * 0.5 + 0.5) * h,
        visible: p.z >= -1 && p.z <= 1,
      };
    }

    function toggleFullscreen(wrapEl) {
      if (!wrapEl) return;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (wrapEl.requestFullscreen) {
        wrapEl.requestFullscreen().catch(() => {});
      }
    }

    function onResize() {
      const w = hostEl.clientWidth || width;
      const h = hostEl.clientHeight || height;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);

    function dispose() {
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      renderer.dispose();
    }

    return {
      scene,
      camera,
      renderer,
      setPreset,
      zoomBy,
      projectTo2D,
      toggleFullscreen,
      updateCamera,
      setOnClick: (fn) => { clickCallback = fn; },
      dispose,
    };
  }

  return {
    COLLECTIONS,
    getClinkerPalette,
    getMetalMaterial,
    getWoolMaterial,
    getGroutMaterial,
    getBackingMaterial,
    createBeveledBrickGeometry,
    createStudio,
  };
})();
