import * as THREE from "three";

const MIN_CAM_DIST = 2.0;
const MAX_CAM_DIST = 7.0;

export function getShapeUvAspect(shape, spec) {
  if (shape === "bottle") return (2 * Math.PI * 0.56) / 1.65;
  if (shape === "print") return 1.35 / 1.8;
  if (shape === "tote") return 1.35 / 1.5;
  if (shape === "pin") return 1.0;
  const d = spec?.dimensionsMm || { w: 100, h: 120, d: 80 };
  const maxDim = Math.max(d.w, d.h, d.d, 1);
  const w = Math.max(0.45, (d.w / maxDim) * 1.65);
  const h = Math.max(0.45, (d.h / maxDim) * 1.65);
  return w / h;
}

export function inferShapeFromSpec(spec, override = "auto") {
  if (override && override !== "auto") return override;
  const label = `${spec?.detectedObject || ""} ${spec?.productName || ""}`.toLowerCase();
  if (/bottle|flask|tumbler|thermos|mug|cup/.test(label)) return "bottle";
  if (/tote|bag|canvas/.test(label)) return "tote";
  if (spec?.category === "keychain_pin" || /pin|keychain|badge|coin|charm/.test(label)) return "pin";
  if (spec?.category === "print_book" || /print|poster|book|card|sticker/.test(label)) return "print";
  return "box";
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) m.dispose();
    } else if (obj.material) {
      obj.material.dispose();
    }
  });
}

function buildThreeItemGroup(shape, spec, finishOverride, boxTexture) {
  const finish = spec?.finish || finishOverride || "matte";
  const roughness = finish === "gloss" ? 0.14 : finish === "kraft" ? 0.94 : finish === "powder_coat" ? 0.82 : 0.65;
  const metalness = finish === "gloss" ? 0.18 : finish === "powder_coat" ? 0.14 : 0.03;
  const clearcoat = finish === "gloss" ? 0.95 : finish === "matte" ? 0.12 : 0.0;
  const clearcoatRoughness = finish === "gloss" ? 0.08 : 0.72;
  const wrapMat = new THREE.MeshPhysicalMaterial({
    map: boxTexture,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
  });
  const group = new THREE.Group();

  if (shape === "bottle") {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.65, 48), wrapMat);
    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.56, 0.24, 48),
      new THREE.MeshPhysicalMaterial({
        color: spec?.boxColorHex || "#1E4D3B",
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness,
      })
    );
    shoulder.position.y = 0.945;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.7 })
    );
    collar.position.y = 1.1;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })
    );
    cap.position.y = 1.24;
    group.add(body, shoulder, collar, cap);
    group.position.y = -0.25;
    return group;
  }

  if (shape === "pin") {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 48), wrapMat);
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.045, 16, 48),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.8 })
    );
    group.add(disc, rim);
    return group;
  }

  if (shape === "print") {
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.8, 0.08), wrapMat));
    return group;
  }

  if (shape === "tote") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 0.36), wrapMat);
    const strapMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 });
    const leftStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 12, 32, Math.PI), strapMat);
    leftStrap.position.set(0, 0.75, 0.12);
    const rightStrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 12, 32, Math.PI), strapMat);
    rightStrap.position.set(0, 0.75, -0.12);
    group.add(body, leftStrap, rightStrap);
    group.position.y = -0.15;
    return group;
  }

  const d = spec?.dimensionsMm || { w: 100, h: 120, d: 80 };
  const maxDim = Math.max(d.w, d.h, d.d, 1);
  const w = Math.max(0.45, (d.w / maxDim) * 1.65);
  const h = Math.max(0.45, (d.h / maxDim) * 1.65);
  const depth = Math.max(0.35, (d.d / maxDim) * 1.65);
  group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), wrapMat));
  return group;
}

export function createStudio3D({ mount, canvas, getSpec, getFinish, getShapeOverride, isActive }) {
  let ctx = null;
  let autoRotate = true;
  let defaultCamPos = [2.4, 1.9, 3.1];

  function resize() {
    if (!ctx) return;
    const width = mount.clientWidth || 320;
    const height = mount.clientHeight || 260;
    ctx.camera.aspect = width / height;
    ctx.camera.updateProjectionMatrix();
    ctx.renderer.setSize(width, height);
  }

  function renderFrame() {
    if (ctx) ctx.renderer.render(ctx.scene, ctx.camera);
  }

  function refreshTexture() {
    if (!ctx?.boxTexture) return;
    ctx.boxTexture.needsUpdate = true;
    renderFrame();
  }

  function rebuild() {
    if (!ctx) return;
    const spec = getSpec();
    const shape = inferShapeFromSpec(spec, getShapeOverride());
    if (ctx.itemGroup) {
      ctx.scene.remove(ctx.itemGroup);
      disposeGroup(ctx.itemGroup);
    }
    ctx.itemGroup = buildThreeItemGroup(shape, spec, getFinish(), ctx.boxTexture);
    ctx.scene.add(ctx.itemGroup);
    renderFrame();
  }

  function zoomBy(delta) {
    if (!ctx) return;
    const len = ctx.camera.position.length();
    const next = Math.min(MAX_CAM_DIST, Math.max(MIN_CAM_DIST, len + delta));
    ctx.camera.position.setLength(next);
    ctx.camera.lookAt(0, 0, 0);
    renderFrame();
  }

  function resetView() {
    if (!ctx) return;
    ctx.camera.position.set(...defaultCamPos);
    ctx.camera.lookAt(0, 0, 0);
    if (ctx.itemGroup) ctx.itemGroup.rotation.set(0, 0, 0);
    renderFrame();
  }

  function setMobileCamera(isMobile) {
    defaultCamPos = isMobile ? [2.8, 2.1, 3.5] : [2.4, 1.9, 3.1];
    if (ctx) {
      ctx.camera.position.set(...defaultCamPos);
      resize();
    }
  }

  function setAutoRotate(next) {
    autoRotate = Boolean(next);
  }

  function ensure() {
    if (ctx) {
      resize();
      rebuild();
      return;
    }
    const width = mount.clientWidth || 320;
    const height = mount.clientHeight || 260;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef2ff);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(...defaultCamPos);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    const boxTexture = new THREE.CanvasTexture(canvas);
    const spec = getSpec();
    const itemGroup = buildThreeItemGroup(inferShapeFromSpec(spec, getShapeOverride()), spec, getFinish(), boxTexture);
    scene.add(itemGroup);

    const activePointers = new Map();
    let prevPinchDist = null;
    let lastX = 0;
    let lastY = 0;
    const dom = renderer.domElement;

    dom.addEventListener("pointerdown", (e) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { dom.setPointerCapture(e.pointerId); } catch {}
      if (activePointers.size === 1) {
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    function releasePointer(e) {
      activePointers.delete(e.pointerId);
      try { dom.releasePointerCapture(e.pointerId); } catch {}
      if (activePointers.size < 2) prevPinchDist = null;
      if (activePointers.size === 1) {
        const [only] = activePointers.values();
        lastX = only.x;
        lastY = only.y;
      }
    }
    dom.addEventListener("pointerup", releasePointer);
    dom.addEventListener("pointercancel", releasePointer);

    dom.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId) || !ctx?.itemGroup) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (prevPinchDist !== null) zoomBy((prevPinchDist - dist) * 0.015);
        prevPinchDist = dist;
        return;
      }
      if (activePointers.size === 1) {
        ctx.itemGroup.rotation.y += (e.clientX - lastX) * 0.012;
        ctx.itemGroup.rotation.x += (e.clientY - lastY) * 0.012;
        lastX = e.clientX;
        lastY = e.clientY;
        renderFrame();
      }
    });

    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomBy(e.deltaY * 0.003);
    }, { passive: false });

    ctx = { scene, camera, renderer, itemGroup, boxTexture };
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => resize()).observe(mount);
    }
    window.addEventListener("resize", resize);

    function animate() {
      requestAnimationFrame(animate);
      if (!isActive()) return;
      if (autoRotate && activePointers.size === 0 && ctx?.itemGroup) {
        ctx.itemGroup.rotation.y += 0.004;
      }
      renderFrame();
    }
    animate();
  }

  return {
    ensure,
    rebuild,
    refreshTexture,
    zoomBy,
    resetView,
    setMobileCamera,
    setAutoRotate,
    isAutoRotate: () => autoRotate,
  };
}
