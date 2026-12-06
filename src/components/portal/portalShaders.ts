import * as THREE from 'three';

/**
 * Holographic ASCII overlay material applied over the solid portal structure.
 * Renders subtle world-space emerald ASCII glyph cells, Fresnel highlights,
 * and a rising scanline pulse.
 */
export function createAsciiHoloShellMaterial(
  asciiAtlas: THREE.Texture,
  isLight = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAsciiAtlas: { value: asciiAtlas },
      uColorPrimary: {
        value: new THREE.Color(isLight ? '#ea580c' : '#7ec195'),
      },
      uColorHighlight: {
        value: new THREE.Color(isLight ? '#fb923c' : '#b0e0c7'),
      },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform sampler2D uAsciiAtlas;
      uniform vec3 uColorPrimary;
      uniform vec3 uColorHighlight;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDir)), 2.5);

        vec2 worldGridCoord = abs(vWorldNormal.x) > 0.72
          ? vec2(vWorldPos.z, vWorldPos.y)
          : vec2(vWorldPos.x, vWorldPos.y);

        float cellScale = 5.2;
        vec2 scaled = worldGridCoord * cellScale;
        vec2 cellId = floor(scaled);
        vec2 cellUv = fract(scaled);

        float tick = floor(uTime * 1.6 + hash21(cellId) * 12.0);
        float randVal = hash21(cellId + tick * 0.17);
        float glyphIndex = floor(randVal * 64.0);

        float col = mod(glyphIndex, 8.0);
        float row = floor(glyphIndex / 8.0);
        vec2 atlasUv = (vec2(col, 7.0 - row) + cellUv) / 8.0;

        float glyphAlpha = texture2D(uAsciiAtlas, atlasUv).a;

        // Rising scanline pulse
        float scanWave = smoothstep(0.5, 1.0, sin(vWorldPos.y * 1.35 - uTime * 2.0) * 0.5 + 0.5);
        float fineScan = 0.85 + 0.15 * sin(vWorldPos.y * 32.0 + uTime * 4.0);

        float charMask = glyphAlpha * (0.24 + 0.62 * scanWave);
        vec3 color = mix(uColorPrimary, uColorHighlight, clamp(fresnel + scanWave * 0.35, 0.0, 1.0));

        float alpha = (charMask * 0.42 + fresnel * 0.36) * fineScan * uIntensity;
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Instanced floating ASCII character particle shader (ambient aura).
 */
export function createAsciiParticlesMaterial(
  asciiAtlas: THREE.Texture,
  isLight = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAsciiAtlas: { value: asciiAtlas },
      uColorPrimary: {
        value: new THREE.Color(isLight ? '#ea580c' : '#7ec195'),
      },
      uColorBright: {
        value: new THREE.Color(isLight ? '#c2410c' : '#b0e0c7'),
      },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aGlyph;
      attribute float aScale;

      uniform float uTime;

      varying vec2 vUv;
      varying float vGlyph;
      varying float vLife;

      void main() {
        vUv = uv;
        vGlyph = aGlyph;

        float life = fract(aPhase + uTime * aSpeed);
        vLife = life;

        vec3 offset = aOrigin;
        offset.y += (life - 0.5) * 4.8;
        offset.x += sin(uTime * 0.9 + aPhase * 6.2831) * 0.22;
        offset.z += cos(uTime * 0.75 + aPhase * 6.2831) * 0.16;

        vec4 mvPosition = modelViewMatrix * vec4(offset, 1.0);
        mvPosition.xy += position.xy * aScale;

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAsciiAtlas;
      uniform vec3 uColorPrimary;
      uniform vec3 uColorBright;
      uniform float uIntensity;

      varying vec2 vUv;
      varying float vGlyph;
      varying float vLife;

      void main() {
        float col = mod(vGlyph, 8.0);
        float row = floor(vGlyph / 8.0);
        vec2 atlasUv = (vec2(col, 7.0 - row) + vUv) / 8.0;

        vec4 texSample = texture2D(uAsciiAtlas, atlasUv);
        if (texSample.a < 0.08) discard;

        float fade = smoothstep(0.0, 0.22, vLife) * (1.0 - smoothstep(0.68, 1.0, vLife));
        vec3 color = mix(uColorPrimary, uColorBright, texSample.a * 0.65);
        float alpha = texSample.a * fade * 0.72 * uIntensity;

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
}

/**
 * Instanced rising 3D holographic banknotes (R$) symbolizing public payroll & transparency.
 * Bills rise from below the archways, flutter gently in 3D rotation, and fade smoothly.
 */
export function createBanknotesMaterial(
  banknoteTexture: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uBanknoteMap: { value: banknoteTexture },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSpin;
      attribute float aScale;

      uniform float uTime;

      varying vec2 vUv;
      varying float vLife;

      mat3 rotationY(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
      }

      mat3 rotationX(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
      }

      mat3 rotationZ(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
      }

      void main() {
        vUv = uv;

        float life = fract(aPhase + uTime * aSpeed);
        vLife = life;

        // Fluttering paper rotation in 3 axes
        float rotY = aSpin + sin(uTime * 1.3 + aPhase * 6.2831) * 0.65;
        float rotX = sin(uTime * 1.9 + aPhase * 9.0) * 0.36;
        float rotZ = cos(uTime * 1.4 + aPhase * 5.0) * 0.26;

        vec3 localPos = position * aScale;
        localPos = rotationY(rotY) * rotationX(rotX) * rotationZ(rotZ) * localPos;

        // Upward rising trajectory through and around the arches
        vec3 worldOffset = aOrigin;
        worldOffset.y += life * 6.4;
        worldOffset.x += sin(uTime * 0.85 + aPhase * 6.2831) * 0.32;
        worldOffset.z += cos(uTime * 0.7 + aPhase * 6.2831) * 0.24;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldOffset + localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBanknoteMap;
      uniform float uIntensity;

      varying vec2 vUv;
      varying float vLife;

      void main() {
        vec4 tex = texture2D(uBanknoteMap, vUv);
        if (tex.a < 0.06) discard;

        // Smooth fade in from bottom and fade out above the roof
        float fade = smoothstep(0.0, 0.16, vLife) * (1.0 - smoothstep(0.72, 1.0, vLife));
        float alpha = tex.a * fade * 0.88 * uIntensity;

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(tex.rgb * 1.1, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
