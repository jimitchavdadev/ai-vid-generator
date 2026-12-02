export const BROWSER_SHADERS_3D_SOURCE = `
const Shaders3D = (() => {
  const createAuroraWave = (THREE, primaryHex, secondaryHex, isLight) => {
    const uniforms = {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryHex || "#38bdf8") },
      uSecondary: { value: new THREE.Color(secondaryHex || "#a855f7") },
      uOpacity: { value: isLight ? 0.16 : 0.28 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: \`
        uniform float uTime;
        varying vec2 vUv;
        varying float vElev;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(p.x * 0.45 + uTime * 1.1) * 0.45 + cos(p.y * 0.6 + uTime * 0.85) * 0.35;
          p.z += wave;
          vElev = wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      \`,
      fragmentShader: \`
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vElev;
        void main() {
          float mixF = clamp(vUv.x * 0.65 + vElev * 0.4 + 0.2, 0.0, 1.0);
          vec3 col = mix(uPrimary, uSecondary, mixF);
          float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
                     * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
          float lines = 0.7 + 0.3 * sin(vUv.y * 42.0 + vElev * 5.0);
          gl_FragColor = vec4(col * lines, uOpacity * edge);
        }
      \`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 10, 48, 24), mat);
    mesh.position.set(0, -1.6, -5.8);
    mesh.rotation.x = -0.38;
    return { mesh, uniforms };
  };

  const createFresnelMaterial = (THREE, baseHex, rimHex, opacity = 0.9) => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uBase: { value: new THREE.Color(baseHex || "#0f172a") },
        uRim: { value: new THREE.Color(rimHex || "#38bdf8") },
        uOpacity: { value: opacity },
      },
      transparent: opacity < 1,
      vertexShader: \`
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      \`,
      fragmentShader: \`
        uniform vec3 uBase;
        uniform vec3 uRim;
        uniform float uOpacity;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0), 2.2);
          vec3 col = mix(uBase * 0.55, uRim * 1.35, fresnel);
          gl_FragColor = vec4(col, uOpacity);
        }
      \`,
    });
  };

  return { createAuroraWave, createFresnelMaterial };
})();
`;
