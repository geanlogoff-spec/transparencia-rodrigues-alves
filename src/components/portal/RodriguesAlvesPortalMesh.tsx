import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  PORTAL_DIMENSIONS,
  buildArchTrimGeometry,
  buildBanknotePlaneGeometry,
  buildCurvedBannerRibbonGeometry,
  buildGableRoofGeometry,
  buildSpandrelFacadeGeometry,
} from './portalGeometry';
import {
  createAsciiHoloShellMaterial,
  createAsciiParticlesMaterial,
  createBanknotesMaterial,
} from './portalShaders';
import {
  createAsciiAtlasTexture,
  createBanknoteTexture,
  createGroundHoloTexture,
  createPortalBannerTexture,
} from './portalTextures';

export interface PointerTarget {
  x: number;
  y: number;
}

interface RodriguesAlvesPortalMeshProps {
  pointerRef: React.RefObject<PointerTarget>;
  isSearching: boolean;
  reducedMotion: boolean;
  isLight?: boolean;
  onReady?: () => void;
}

const COLUMN_X_POSITIONS = [
  -PORTAL_DIMENSIONS.outerColumnX,
  -PORTAL_DIMENSIONS.innerColumnX,
  PORTAL_DIMENSIONS.innerColumnX,
  PORTAL_DIMENSIONS.outerColumnX,
];

const PARTICLE_COUNT = 84;
const BANKNOTE_COUNT = 30;

// Module-scope reusable math object to guarantee zero GC in setup
const _dummy = new THREE.Object3D();

export const RodriguesAlvesPortalMesh: React.FC<RodriguesAlvesPortalMeshProps> = ({
  pointerRef,
  isSearching,
  reducedMotion,
  isLight = false,
  onReady,
}) => {
  const { gl, camera, scene } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const particlesMeshRef = useRef<THREE.InstancedMesh>(null);
  const banknotesMeshRef = useRef<THREE.InstancedMesh>(null);
  const dentilsMeshRef = useRef<THREE.InstancedMesh>(null);
  const readyFramesRef = useRef(0);
  const readyNotifiedRef = useRef(false);

  const smoothState = useRef({
    rotX: 0,
    rotY: 0,
    intensity: 1,
  });

  const maxAnisotropy = useMemo(
    () => Math.min(8, gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  const resources = useMemo(() => {
    const asciiAtlas = createAsciiAtlasTexture(maxAnisotropy, isLight);
    const bannerTexture = createPortalBannerTexture(maxAnisotropy, isLight);
    const banknoteTexture = createBanknoteTexture(maxAnisotropy, isLight);
    const groundTexture = createGroundHoloTexture(maxAnisotropy, isLight);

    // 1. Monument body: Porcelain-Warm Stone in Light Mode / Obsidian-Emerald in Dark Mode
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isLight ? '#f4efea' : '#071711'),
      emissive: new THREE.Color(isLight ? '#eadfd5' : '#092c1e'),
      emissiveIntensity: isLight ? 0.16 : 0.34,
      roughness: isLight ? 0.52 : 0.64,
      metalness: isLight ? 0.06 : 0.12,
      envMapIntensity: isLight ? 0.35 : 0.22,
      transparent: true,
      opacity: isLight ? 0.98 : 0.94,
    });

    // 2. Matte pedestal base
    const pedestalMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isLight ? '#e6ddd4' : '#07120e'),
      emissive: new THREE.Color(isLight ? '#dfd4c9' : '#061d14'),
      emissiveIntensity: isLight ? 0.12 : 0.22,
      roughness: 0.78,
      metalness: isLight ? 0.05 : 0.12,
      envMapIntensity: isLight ? 0.28 : 0.25,
    });

    // 3. Brushed metallic trim (Copper-Orange in Light Mode / Metallic Emerald in Dark Mode)
    const metallicTrimMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isLight ? '#ea580c' : '#69b385'),
      emissive: new THREE.Color(isLight ? '#c2410c' : '#286d49'),
      emissiveIntensity: isLight ? 0.28 : 0.48,
      roughness: 0.26,
      metalness: isLight ? 0.65 : 0.85,
      envMapIntensity: 0.55,
    });

    // 4. Seamless gable roof armor
    const roofMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isLight ? '#2c2420' : '#0b2219'),
      emissive: new THREE.Color(isLight ? '#3d2418' : '#0b2c1f'),
      emissiveIntensity: isLight ? 0.18 : 0.28,
      roughness: 0.42,
      metalness: isLight ? 0.38 : 0.52,
      envMapIntensity: 0.35,
    });

    // 5. Curved banner inscription material
    const bannerMaterial = new THREE.MeshBasicMaterial({
      map: bannerTexture,
      transparent: true,
      opacity: 0.99,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // 6. Holographic ASCII shell shader material
    const asciiShellMaterial = createAsciiHoloShellMaterial(asciiAtlas, isLight);

    // 7. Architectural wireframe contour lines
    const edgeLineMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(isLight ? '#ea580c' : '#7ec195'),
      transparent: true,
      opacity: isLight ? 0.32 : 0.42,
    });

    // 8. Ground holographic halo disc material
    const groundMaterial = new THREE.MeshBasicMaterial({
      map: groundTexture,
      transparent: true,
      opacity: isLight ? 0.85 : 0.72,
      depthWrite: false,
      blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
    });

    // 9. Instanced ambient ASCII particles & rising banknotes
    const particlesMaterial = createAsciiParticlesMaterial(asciiAtlas, isLight);
    const banknotesMaterial = createBanknotesMaterial(banknoteTexture);

    // Architectural geometries
    const spandrelGeo = buildSpandrelFacadeGeometry();
    const spandrelEdgesGeo = new THREE.EdgesGeometry(spandrelGeo, 24);
    const bannerRibbonGeo = buildCurvedBannerRibbonGeometry();

    const centralArchTrimGeo = buildArchTrimGeometry(
      PORTAL_DIMENSIONS.centralArchRadius,
      0.032,
      48
    );
    const sideArchTrimGeo = buildArchTrimGeometry(
      PORTAL_DIMENSIONS.sideArchRadius,
      0.028,
      32
    );

    const gableRoofGeo = buildGableRoofGeometry();
    const gableRoofEdgesGeo = new THREE.EdgesGeometry(gableRoofGeo, 20);
    const dentilGeo = new THREE.BoxGeometry(0.1, 0.065, 0.06);

    // Sleek stepped pedestals & column-pair curbs
    const curbGeo = new THREE.BoxGeometry(3.25, 0.08, 1.02);
    const pedestalLowerGeo = new THREE.BoxGeometry(0.76, 0.2, 0.76);
    const pedestalUpperGeo = new THREE.BoxGeometry(0.62, 0.32, 0.62);
    const pedestalCapGeo = new THREE.BoxGeometry(0.68, 0.055, 0.68);
    const pedestalEdgesGeo = new THREE.EdgesGeometry(pedestalUpperGeo, 20);

    const shaftGeo = new THREE.CylinderGeometry(
      0.215,
      0.24,
      PORTAL_DIMENSIONS.shaftHeight,
      32
    );
    const baseTorusGeo = new THREE.TorusGeometry(0.245, 0.036, 12, 32);
    const capitalLowerRingGeo = new THREE.TorusGeometry(0.26, 0.038, 12, 32);
    const capitalDrumGeo = new THREE.CylinderGeometry(0.27, 0.24, 0.14, 28);
    const capitalUpperRingGeo = new THREE.BoxGeometry(0.56, 0.065, 0.56);

    const groundPlaneGeo = new THREE.PlaneGeometry(13.8, 4.8);

    // Seeded pseudo-random generator for deterministic ambient layout
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Instanced ambient ASCII particles
    const particlePlaneGeo = new THREE.PlaneGeometry(0.22, 0.22);
    const pOrigins = new Float32Array(PARTICLE_COUNT * 3);
    const pPhases = new Float32Array(PARTICLE_COUNT);
    const pSpeeds = new Float32Array(PARTICLE_COUNT);
    const pGlyphs = new Float32Array(PARTICLE_COUNT);
    const pScales = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const band = nextRand();
      const px =
        band < 0.7 ? (nextRand() - 0.5) * 11.4 : (nextRand() - 0.5) * 8.6;
      const py = band < 0.7 ? 0.5 + nextRand() * 4.4 : 2.8 + nextRand() * 3.0;
      const pz = (nextRand() - 0.5) * 2.1;

      pOrigins[i * 3] = px;
      pOrigins[i * 3 + 1] = py;
      pOrigins[i * 3 + 2] = pz;
      pPhases[i] = nextRand();
      pSpeeds[i] = 0.055 + nextRand() * 0.08;
      pGlyphs[i] = Math.floor(nextRand() * 64);
      pScales[i] = 0.65 + nextRand() * 0.7;
    }

    particlePlaneGeo.setAttribute(
      'aOrigin',
      new THREE.InstancedBufferAttribute(pOrigins, 3)
    );
    particlePlaneGeo.setAttribute(
      'aPhase',
      new THREE.InstancedBufferAttribute(pPhases, 1)
    );
    particlePlaneGeo.setAttribute(
      'aSpeed',
      new THREE.InstancedBufferAttribute(pSpeeds, 1)
    );
    particlePlaneGeo.setAttribute(
      'aGlyph',
      new THREE.InstancedBufferAttribute(pGlyphs, 1)
    );
    particlePlaneGeo.setAttribute(
      'aScale',
      new THREE.InstancedBufferAttribute(pScales, 1)
    );

    // Instanced rising holographic banknotes (R$)
    const banknotePlaneGeo = buildBanknotePlaneGeometry();
    const bOrigins = new Float32Array(BANKNOTE_COUNT * 3);
    const bPhases = new Float32Array(BANKNOTE_COUNT);
    const bSpeeds = new Float32Array(BANKNOTE_COUNT);
    const bSpins = new Float32Array(BANKNOTE_COUNT);
    const bScales = new Float32Array(BANKNOTE_COUNT);

    for (let i = 0; i < BANKNOTE_COUNT; i++) {
      const zone = nextRand();
      let bx = 0;
      if (zone < 0.6) {
        bx = (nextRand() - 0.5) * 3.9;
      } else if (zone < 0.8) {
        bx = -3.75 + (nextRand() - 0.5) * 1.5;
      } else {
        bx = 3.75 + (nextRand() - 0.5) * 1.5;
      }
      const by = 0.25 + nextRand() * 0.65;
      const bz = (nextRand() - 0.5) * 1.7;

      bOrigins[i * 3] = bx;
      bOrigins[i * 3 + 1] = by;
      bOrigins[i * 3 + 2] = bz;
      bPhases[i] = nextRand();
      bSpeeds[i] = 0.085 + nextRand() * 0.065;
      bSpins[i] = nextRand() * Math.PI * 2;
      bScales[i] = 0.78 + nextRand() * 0.44;
    }

    banknotePlaneGeo.setAttribute(
      'aOrigin',
      new THREE.InstancedBufferAttribute(bOrigins, 3)
    );
    banknotePlaneGeo.setAttribute(
      'aPhase',
      new THREE.InstancedBufferAttribute(bPhases, 1)
    );
    banknotePlaneGeo.setAttribute(
      'aSpeed',
      new THREE.InstancedBufferAttribute(bSpeeds, 1)
    );
    banknotePlaneGeo.setAttribute(
      'aSpin',
      new THREE.InstancedBufferAttribute(bSpins, 1)
    );
    banknotePlaneGeo.setAttribute(
      'aScale',
      new THREE.InstancedBufferAttribute(bScales, 1)
    );

    return {
      asciiAtlas,
      bannerTexture,
      banknoteTexture,
      groundTexture,
      bodyMaterial,
      pedestalMaterial,
      metallicTrimMaterial,
      roofMaterial,
      bannerMaterial,
      asciiShellMaterial,
      edgeLineMaterial,
      groundMaterial,
      particlesMaterial,
      banknotesMaterial,
      spandrelGeo,
      spandrelEdgesGeo,
      bannerRibbonGeo,
      centralArchTrimGeo,
      sideArchTrimGeo,
      gableRoofGeo,
      gableRoofEdgesGeo,
      dentilGeo,
      curbGeo,
      pedestalLowerGeo,
      pedestalUpperGeo,
      pedestalCapGeo,
      pedestalEdgesGeo,
      shaftGeo,
      baseTorusGeo,
      capitalLowerRingGeo,
      capitalDrumGeo,
      capitalUpperRingGeo,
      groundPlaneGeo,
      particlePlaneGeo,
      banknotePlaneGeo,
    };
  }, [maxAnisotropy, isLight]);

  const dentilCount = 36;
  useEffect(() => {
    const dentils = dentilsMeshRef.current;
    if (dentils) {
      let idx = 0;
      const halfPerSide = dentilCount / 4;
      const dx = PORTAL_DIMENSIONS.roofOverhangSpan - 0.25;
      const dy = PORTAL_DIMENSIONS.roofApexY - PORTAL_DIMENSIONS.roofEaveY;
      const angle = Math.atan2(dy, PORTAL_DIMENSIONS.roofOverhangSpan);

      for (const side of [-1, 1]) {
        for (const zSign of [-1, 1]) {
          for (let i = 0; i < halfPerSide; i++) {
            const t = (i + 0.6) / halfPerSide;
            const x = side * t * dx;
            const y = PORTAL_DIMENSIONS.roofApexY - t * dy - 0.04;
            const z = zSign * 0.39;
            _dummy.position.set(x, y, z);
            _dummy.rotation.set(0, 0, -side * angle);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            dentils.setMatrixAt(idx++, _dummy.matrix);
          }
        }
      }
      dentils.instanceMatrix.needsUpdate = true;
      dentils.computeBoundingSphere();
    }

    const identity = new THREE.Matrix4();
    const particles = particlesMeshRef.current;
    if (particles) {
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.setMatrixAt(i, identity);
      }
      particles.instanceMatrix.needsUpdate = true;
      particles.computeBoundingSphere();
    }

    const banknotes = banknotesMeshRef.current;
    if (banknotes) {
      for (let i = 0; i < BANKNOTE_COUNT; i++) {
        banknotes.setMatrixAt(i, identity);
      }
      banknotes.instanceMatrix.needsUpdate = true;
      banknotes.computeBoundingSphere();
    }
  }, [dentilCount]);

  useEffect(() => {
    return () => {
      resources.asciiAtlas.dispose();
      resources.bannerTexture.dispose();
      resources.banknoteTexture.dispose();
      resources.groundTexture.dispose();
      resources.bodyMaterial.dispose();
      resources.pedestalMaterial.dispose();
      resources.metallicTrimMaterial.dispose();
      resources.roofMaterial.dispose();
      resources.bannerMaterial.dispose();
      resources.asciiShellMaterial.dispose();
      resources.edgeLineMaterial.dispose();
      resources.groundMaterial.dispose();
      resources.particlesMaterial.dispose();
      resources.banknotesMaterial.dispose();
      resources.spandrelGeo.dispose();
      resources.spandrelEdgesGeo.dispose();
      resources.bannerRibbonGeo.dispose();
      resources.centralArchTrimGeo.dispose();
      resources.sideArchTrimGeo.dispose();
      resources.gableRoofGeo.dispose();
      resources.gableRoofEdgesGeo.dispose();
      resources.dentilGeo.dispose();
      resources.curbGeo.dispose();
      resources.pedestalLowerGeo.dispose();
      resources.pedestalUpperGeo.dispose();
      resources.pedestalCapGeo.dispose();
      resources.pedestalEdgesGeo.dispose();
      resources.shaftGeo.dispose();
      resources.baseTorusGeo.dispose();
      resources.capitalLowerRingGeo.dispose();
      resources.capitalDrumGeo.dispose();
      resources.capitalUpperRingGeo.dispose();
      resources.groundPlaneGeo.dispose();
      resources.particlePlaneGeo.dispose();
      resources.banknotePlaneGeo.dispose();
    };
  }, [resources]);

  // Pre-compile all materials once the mesh tree is mounted so wireframe/basic lines
  // never flash before PBR solid meshes finish compiling on the GPU.
  useEffect(() => {
    try {
      gl.compile(scene, camera);
    } catch {
      // ignore compile probe errors; normal render loop will compile
    }
  }, [gl, scene, camera, resources]);

  useFrame((state, delta) => {
    if (!readyNotifiedRef.current) {
      readyFramesRef.current += 1;
      if (readyFramesRef.current >= 1) {
        readyNotifiedRef.current = true;
        onReady?.();
      }
    }

    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();

    const targetIntensity = isSearching ? 0.42 : 1.0;
    smoothState.current.intensity = THREE.MathUtils.damp(
      smoothState.current.intensity,
      targetIntensity,
      4.5,
      dt
    );

    const timeVal = reducedMotion ? 0 : elapsed;
    resources.asciiShellMaterial.uniforms.uTime.value = timeVal;
    resources.asciiShellMaterial.uniforms.uIntensity.value =
      smoothState.current.intensity;
    resources.particlesMaterial.uniforms.uTime.value = timeVal;
    resources.particlesMaterial.uniforms.uIntensity.value =
      smoothState.current.intensity;
    resources.banknotesMaterial.uniforms.uTime.value = timeVal;
    resources.banknotesMaterial.uniforms.uIntensity.value =
      smoothState.current.intensity;

    const group = rootGroupRef.current;
    if (!group) return;

    const ptrX = pointerRef.current?.x ?? 0;
    const ptrY = pointerRef.current?.y ?? 0;

    const motionScale = isSearching ? 0.35 : 1.0;
    const targetRotY =
      (reducedMotion ? 0 : Math.sin(elapsed * 0.42) * 0.04) +
      ptrX * 0.2 * motionScale;
    const targetRotX = ptrY * -0.065 * motionScale;

    smoothState.current.rotY = THREE.MathUtils.damp(
      smoothState.current.rotY,
      targetRotY,
      4.2,
      dt
    );
    smoothState.current.rotX = THREE.MathUtils.damp(
      smoothState.current.rotX,
      targetRotX,
      4.2,
      dt
    );

    group.rotation.y = smoothState.current.rotY;
    group.rotation.x = smoothState.current.rotX;
    group.position.y = reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.09;
  });

  return (
    <group ref={rootGroupRef} position={[0, 0, 0]}>
      {/* Ground Holographic Contact Halo */}
      <mesh
        geometry={resources.groundPlaneGeo}
        material={resources.groundMaterial}
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      {/* Left & Right Monument Curb Foundations */}
      {[-3.75, 3.75].map((curbX, idx) => (
        <mesh
          key={`curb-${idx}`}
          geometry={resources.curbGeo}
          material={resources.pedestalMaterial}
          position={[curbX, 0.04, 0]}
        />
      ))}

      {/* 4 Symmetrical Columns with Stepped Pedestals & Dual-Ringed Capitals */}
      {COLUMN_X_POSITIONS.map((xPos, idx) => (
        <group key={idx} position={[xPos, 0.06, 0]}>
          <mesh
            geometry={resources.pedestalLowerGeo}
            material={resources.pedestalMaterial}
            position={[0, 0.1, 0]}
          />
          <mesh
            geometry={resources.pedestalUpperGeo}
            material={resources.pedestalMaterial}
            position={[0, 0.36, 0]}
          />
          <lineSegments
            geometry={resources.pedestalEdgesGeo}
            material={resources.edgeLineMaterial}
            position={[0, 0.36, 0]}
          />
          <mesh
            geometry={resources.pedestalCapGeo}
            material={resources.metallicTrimMaterial}
            position={[0, 0.548, 0]}
          />

          <mesh
            geometry={resources.baseTorusGeo}
            material={resources.metallicTrimMaterial}
            position={[0, 0.6, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />

          {/* Cylindrical Column Shaft */}
          <mesh
            geometry={resources.shaftGeo}
            material={resources.bodyMaterial}
            position={[0, 0.58 + PORTAL_DIMENSIONS.shaftHeight * 0.5, 0]}
          />
          <mesh
            geometry={resources.shaftGeo}
            material={resources.asciiShellMaterial}
            position={[0, 0.58 + PORTAL_DIMENSIONS.shaftHeight * 0.5, 0]}
            scale={[1.012, 1.0, 1.012]}
          />

          {/* Dual-Ringed Capital */}
          <mesh
            geometry={resources.capitalLowerRingGeo}
            material={resources.metallicTrimMaterial}
            position={[0, 2.62, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <mesh
            geometry={resources.capitalDrumGeo}
            material={resources.bodyMaterial}
            position={[0, 2.72, 0]}
          />
          <mesh
            geometry={resources.capitalUpperRingGeo}
            material={resources.metallicTrimMaterial}
            position={[0, 2.835, 0]}
          />
        </group>
      ))}

      {/* Monolithic 3-Arch Spandrel Facade */}
      <mesh geometry={resources.spandrelGeo} material={resources.bodyMaterial} />
      <mesh
        geometry={resources.spandrelGeo}
        material={resources.asciiShellMaterial}
        scale={[1.002, 1.002, 1.035]}
      />
      <lineSegments
        geometry={resources.spandrelEdgesGeo}
        material={resources.edgeLineMaterial}
      />

      {/* Arch Intrados Moldings (Front & Back Faces) */}
      {[-0.275, 0.275].map((zOff, faceIdx) => (
        <group
          key={faceIdx}
          position={[0, PORTAL_DIMENSIONS.archSpringY, zOff]}
        >
          <mesh
            geometry={resources.centralArchTrimGeo}
            material={resources.metallicTrimMaterial}
          />
          <mesh
            geometry={resources.sideArchTrimGeo}
            material={resources.metallicTrimMaterial}
            position={[-PORTAL_DIMENSIONS.sideArchCenterX, 0, 0]}
          />
          <mesh
            geometry={resources.sideArchTrimGeo}
            material={resources.metallicTrimMaterial}
            position={[PORTAL_DIMENSIONS.sideArchCenterX, 0, 0]}
          />
        </group>
      ))}

      {/* Curved Arch Inscription ("SEJAM BEM-VINDOS A RODRIGUES ALVES") Front & Back */}
      <mesh
        geometry={resources.bannerRibbonGeo}
        material={resources.bannerMaterial}
        position={[0, 0, PORTAL_DIMENSIONS.facadeDepth * 0.5 + 0.032]}
      />
      <mesh
        geometry={resources.bannerRibbonGeo}
        material={resources.bannerMaterial}
        position={[0, 0, -(PORTAL_DIMENSIONS.facadeDepth * 0.5 + 0.032)]}
        rotation={[0, Math.PI, 0]}
      />

      {/* Seamless Mitered Gable Roof + Architectural Edge Wireframe */}
      <mesh geometry={resources.gableRoofGeo} material={resources.roofMaterial} />
      <lineSegments
        geometry={resources.gableRoofEdgesGeo}
        material={resources.edgeLineMaterial}
      />

      {/* Instanced Eave Dentils */}
      <instancedMesh
        ref={dentilsMeshRef}
        args={[resources.dentilGeo, resources.metallicTrimMaterial, dentilCount]}
        frustumCulled={false}
      />

      {/* Instanced Floating Emerald ASCII Particles (Ambient) */}
      <instancedMesh
        ref={particlesMeshRef}
        args={[
          resources.particlePlaneGeo,
          resources.particlesMaterial,
          PARTICLE_COUNT,
        ]}
        frustumCulled={false}
      />

      {/* Instanced Rising 3D Holographic Banknotes (R$) */}
      <instancedMesh
        ref={banknotesMeshRef}
        args={[
          resources.banknotePlaneGeo,
          resources.banknotesMaterial,
          BANKNOTE_COUNT,
        ]}
        frustumCulled={false}
      />
    </group>
  );
};
