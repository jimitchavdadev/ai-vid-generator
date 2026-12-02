export const BROWSER_KIT_3D_SOURCE = `
const Kit3D = (() => {
  const createWorld = (canvas, opts) => {
    const THREE = window.THREE;
    if (!THREE || !canvas) return null;
    const w = canvas.clientWidth || canvas.width || 1280;
    const h = canvas.clientHeight || canvas.height || 720;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch { return null; }
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 120);
    camera.position.set(0, 1.4, 9.5);
    const { bg = "#070b14", primary = "#38bdf8", secondary = "#a855f7", isLight = false } = opts || {};
    if (!isLight) scene.fog = new THREE.FogExp2(bg, 0.048);

    scene.add(new THREE.AmbientLight(0xffffff, isLight ? 1.15 : 0.7));
    const key = new THREE.DirectionalLight(primary, isLight ? 1.4 : 2.4);
    key.position.set(6, 8, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(secondary, isLight ? 1.0 : 2.1);
    rim.position.set(-7, -3, 5);
    scene.add(rim);
    return { THREE, renderer, scene, camera, isLight };
  };

  const buildBackdrop3D = (canvas, sb) => {
    const pal = (sb && sb.palette) || {};
    const isLight = KitCore.isStageLight();
    const ctx = createWorld(canvas, { bg: pal.background, primary: pal.primary, secondary: pal.secondary, isLight });
    if (!ctx) return null;
    const { THREE, scene } = ctx;

    const gridCol = isLight ? 0x94a3b8 : new THREE.Color(pal.primary || "#38bdf8").getHex();
    const grid = new THREE.GridHelper(48, 36, gridCol, isLight ? 0xcbd5e1 : 0x1e293b);
    grid.position.y = -3.4;
    grid.material.transparent = true;
    grid.material.opacity = isLight ? 0.28 : 0.34;
    scene.add(grid);

    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = ((i * 37.7) % 24) - 12;
      pos[i * 3 + 1] = ((i * 53.3) % 14) - 6.5;
      pos[i * 3 + 2] = ((i * 29.1) % 20) - 14;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ color: pal.primary || "#38bdf8", size: isLight ? 0.09 : 0.11, transparent: true, opacity: isLight ? 0.45 : 0.75 });
    const stars = new THREE.Points(pGeo, pMat);
    scene.add(stars);

    const rig = new THREE.Group();
    rig.position.set(3.5, 0.2, -2.5);
    const matWire = new THREE.MeshBasicMaterial({ color: pal.primary || "#38bdf8", wireframe: true, transparent: true, opacity: isLight ? 0.24 : 0.35 });
    const matSolid = new THREE.MeshStandardMaterial({ color: pal.secondary || "#a855f7", metalness: 0.78, roughness: 0.22, transparent: true, opacity: isLight ? 0.35 : 0.65 });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), matWire);
    const innerMat = typeof Shaders3D !== "undefined"
      ? Shaders3D.createFresnelMaterial(THREE, pal.surface || "#0f172a", pal.primary || "#38bdf8", isLight ? 0.55 : 0.9)
      : matSolid;
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), innerMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.035, 12, 72), new THREE.MeshStandardMaterial({ color: pal.accent || pal.primary || "#22d3ee", emissive: pal.primary || "#38bdf8", emissiveIntensity: 0.45 }));
    ring.rotation.x = Math.PI * 0.36;
    rig.add(core, inner, ring);
    scene.add(rig);

    const aurora = typeof Shaders3D !== "undefined"
      ? Shaders3D.createAuroraWave(THREE, pal.primary, pal.secondary, isLight)
      : null;
    if (aurora) scene.add(aurora.mesh);

    canvas.style.opacity = isLight ? "0.45" : "0.84";
    return { ...ctx, grid, stars, rig, core, inner, ring, aurora };
  };

  const renderBackdrop3D = (canvas, t, sb) => {
    if (!canvas) return;
    const state = canvas.__mk3d || (canvas.__mk3d = buildBackdrop3D(canvas, sb));
    if (!state) return;
    const { renderer, scene, camera, grid, stars, rig, core, inner, ring, aurora } = state;
    if (aurora) aurora.uniforms.uTime.value = t;
    const total = Math.max(1, (sb && sb.totalDurationSec) || 10);
    const p = clamp(t / total);
    const activeIdx = Math.max(0, ((sb && sb.scenes) || []).findIndex((s) => t >= s.startSec && t <= s.endSec));
    camera.position.x = Math.sin(t * 0.22 + activeIdx * 0.5) * 0.95;
    camera.position.y = 1.2 + Math.cos(t * 0.18) * 0.35;
    camera.position.z = lerp(9.8, 7.4, p);
    camera.lookAt(0.3, 0, -1.5);
    grid.position.z = (t * 0.65) % 1.33;
    stars.rotation.y = t * 0.04;
    rig.position.x = 3.6 + Math.sin(activeIdx * 1.4) * 0.6;
    rig.position.y = 0.25 + Math.cos(t * 0.6) * 0.18;
    rig.rotation.y = t * 0.34 + activeIdx * 0.4;
    core.rotation.x = t * 0.2;
    inner.rotation.y = -t * 0.55;
    inner.rotation.z = t * 0.25;
    ring.rotation.z = t * 0.45;
    renderer.render(scene, camera);
  };

  const buildObject3D = (canvas, kind, color, accent) => {
    const isLight = KitCore.isStageLight();
    const ctx = createWorld(canvas, { primary: color, secondary: accent, isLight });
    if (!ctx) return null;
    const { THREE, scene, camera } = ctx;
    camera.position.set(0, 0.7, 5.4);
    camera.lookAt(0, 0, 0);
    const group = new THREE.Group();
    const matMain = new THREE.MeshStandardMaterial({ color: color || "#38bdf8", metalness: 0.68, roughness: 0.22 });
    const matAcc = new THREE.MeshStandardMaterial({ color: accent || "#a855f7", metalness: 0.75, roughness: 0.2, emissive: accent || "#a855f7", emissiveIntensity: 0.25 });
    const matWire = new THREE.MeshBasicMaterial({ color: color || "#38bdf8", wireframe: true, transparent: true, opacity: 0.42 });

    if (kind === "globe") {
      group.add(new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 18), matWire));
      const globeMat = typeof Shaders3D !== "undefined"
        ? Shaders3D.createFresnelMaterial(THREE, isLight ? "#e2e8f0" : "#0b1222", color || "#38bdf8", 0.92)
        : new THREE.MeshStandardMaterial({ color: isLight ? 0xe2e8f0 : 0x0f172a, metalness: 0.5, roughness: 0.4, transparent: true, opacity: 0.85 });
      group.add(new THREE.Mesh(new THREE.SphereGeometry(1.18, 24, 18), globeMat));
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.75 + i * 0.16, 0.025, 10, 64), i % 2 === 0 ? matMain : matAcc);
        r.rotation.set(0.5 + i * 0.6, i * 0.8, 0);
        const sat = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), matAcc);
        sat.position.x = 1.75 + i * 0.16;
        r.add(sat);
        group.add(r);
      }
    } else if (kind === "cubes") {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), i % 2 === 0 ? matMain : matAcc);
        box.position.set(Math.cos(ang) * 1.45, Math.sin(ang * 2) * 0.45, Math.sin(ang) * 1.45);
        group.add(box);
      }
      group.add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), matWire));
    } else if (kind === "pillars") {
      const heights = [0.9, 2.2, 1.5, 2.6];
      heights.forEach((ht, i) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.58, ht, 0.58), i === 3 ? matAcc : matMain);
        col.position.set((i - 1.5) * 0.92, (ht - 2.2) * 0.5, 0);
        col.userData.targetH = ht;
        group.add(col);
      });
    } else {
      group.add(new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.3, 96, 20), matMain));
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.04, 12, 64), matAcc);
      halo.rotation.x = Math.PI * 0.38;
      group.add(halo);
    }
    scene.add(group);
    return { ...ctx, group, kind };
  };

  const renderObject3D = (canvas, kind, t, color, accent, prog = 1) => {
    if (!canvas) return;
    const state = canvas.__mk3dObj || (canvas.__mk3dObj = buildObject3D(canvas, kind, color, accent));
    if (!state) return;
    const { renderer, scene, camera, group } = state;
    const s = lerp(0.7, 1, clamp(prog));
    group.scale.set(s, s, s);
    group.rotation.y = t * 0.65;
    group.rotation.x = Math.sin(t * 0.5) * 0.16;
    if (kind === "cubes") {
      group.children.forEach((c, idx) => { if (idx < 6) { c.rotation.x = t * 0.9 + idx; c.rotation.y = t * 0.7; } });
    } else if (kind === "pillars") {
      group.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.25;
      group.children.forEach((c, idx) => {
        const p = clamp(prog * 1.4 - idx * 0.15);
        c.scale.y = Math.max(0.05, p);
      });
    }
    renderer.render(scene, camera);
  };

  return { renderBackdrop3D, renderObject3D };
})();
`;
