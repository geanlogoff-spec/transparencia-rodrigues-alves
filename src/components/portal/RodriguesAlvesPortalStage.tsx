import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { usePlatformTheme } from '../../context/ThemeContext';
import { RodriguesAlvesPortalMesh } from './RodriguesAlvesPortalMesh';

interface RodriguesAlvesPortalStageProps {
  isSearching: boolean;
}

function isSoftwareRenderer(gl: THREE.WebGLRenderer): boolean {
  try {
    const rawGl = gl.getContext();
    const ext = rawGl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : rawGl.RENDERER;
    const gpu = String(rawGl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const StudioEnvironmentRig: React.FC<{
  onContextLost: () => void;
  onContextRestored: () => void;
}> = ({ onContextLost, onContextRestored }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    const domElement = gl.domElement;
    const handleLost = (event: Event) => {
      event.preventDefault();
      onContextLost();
    };
    const handleRestored = () => {
      onContextRestored();
    };

    domElement.addEventListener('webglcontextlost', handleLost);
    domElement.addEventListener('webglcontextrestored', handleRestored);
    return () => {
      domElement.removeEventListener('webglcontextlost', handleLost);
      domElement.removeEventListener('webglcontextrestored', handleRestored);
    };
  }, [gl, onContextLost, onContextRestored]);

  return null;
};

/**
 * Low-angle monumental camera framing tailored for desktop and narrow mobile screens
 * so all 4 pedestals and the full gabled roof remain framed cleanly.
 */
const ResponsiveCameraRig: React.FC = () => {
  const { camera, size } = useThree();

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;

    const aspect = Math.max(0.55, size.width / Math.max(1, size.height));
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const tanHalfFov = Math.tan(fovRad * 0.5);

    const requiredHalfWidth = aspect < 1.2 ? 6.2 : 6.45;
    const requiredHalfHeight = 3.5;

    const distForHeight = requiredHalfHeight / tanHalfFov;
    const distForWidth = requiredHalfWidth / (tanHalfFov * aspect);

    const targetZ = Math.max(11.4, distForHeight, distForWidth);
    const lookTargetY = 2.95;

    camera.position.set(0, lookTargetY - 0.35, targetZ);
    camera.lookAt(0, lookTargetY, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
};

interface FallbackBoundaryState {
  hasError: boolean;
}

class PortalErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  FallbackBoundaryState
> {
  state: FallbackBoundaryState = { hasError: false };

  static getDerivedStateFromError(): FallbackBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const StaticPortalFallback: React.FC = () => (
  <div
    aria-hidden="true"
    className="w-full h-full flex items-end justify-center px-4 pb-2 opacity-75"
  >
    <svg
      viewBox="0 0 420 220"
      className="w-full max-w-[540px] h-full object-contain drop-shadow-[0_0_24px_rgba(126,193,149,0.28)]"
      fill="none"
    >
      <path
        d="M22 106 L210 34 L398 106"
        stroke="#7ec195"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 106 L32 124 L56 124 A22 22 0 0 1 100 124 L124 124 A86 86 0 0 1 296 124 L320 124 A22 22 0 0 1 364 124 L388 124 L388 106 L210 40 Z"
        fill="rgba(7, 23, 17, 0.86)"
        stroke="#7ec195"
        strokeWidth="1.6"
      />
      {[44, 112, 308, 376].map((x) => (
        <g key={x}>
          <rect
            x={x - 9}
            y={124}
            width="18"
            height="66"
            fill="rgba(7, 23, 17, 0.85)"
            stroke="#7ec195"
            strokeWidth="1.3"
          />
          <rect
            x={x - 14}
            y={190}
            width="28"
            height="20"
            rx="2"
            fill="#07120e"
            stroke="#7ec195"
            strokeWidth="1.3"
          />
        </g>
      ))}
      <text
        x="210"
        y="76"
        textAnchor="middle"
        fill="#f4fff9"
        fontSize="10"
        fontWeight="700"
        letterSpacing="1.6"
      >
        SEJAM BEM-VINDOS A RODRIGUES ALVES
      </text>
    </svg>
  </div>
);

export const RodriguesAlvesPortalStage: React.FC<
  RodriguesAlvesPortalStageProps
> = ({ isSearching }) => {
  const { isLight } = usePlatformTheme();
  const pointerRef = useRef({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  const handlePortalReady = useCallback(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);

    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const updateParallax = (clientX: number, clientY: number) => {
      const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateParallax(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        updateParallax(touch.clientX, touch.clientY);
      }
    };

    const handleReset = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('pointerleave', handleReset, { passive: true });
    window.addEventListener('blur', handleReset, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerleave', handleReset);
      window.removeEventListener('blur', handleReset);
    };
  }, []);

  const webglSupported =
    typeof window !== 'undefined' &&
    ('WebGL2RenderingContext' in window || 'WebGLRenderingContext' in window);
  const showFallbackOnly = !webglSupported || contextLost;

  return (
    <div
      aria-hidden="true"
      className={`no-print pointer-events-none [&_*]:pointer-events-none select-none flex flex-col items-center justify-end overflow-hidden transition-all duration-700 ease-out origin-bottom ${
        isSearching
          ? 'fixed inset-x-0 bottom-10 sm:bottom-12 z-0 opacity-[0.14] sm:opacity-[0.18] blur-[3px] scale-[0.88] translate-y-4'
          : 'relative z-[1] w-full flex-1 pt-2 sm:pt-3 pb-1 opacity-100 blur-0 scale-100 translate-y-0'
      }`}
    >
      <div
        className="relative w-full max-w-[1120px] h-[250px] sm:h-[320px] md:h-[360px] lg:h-[390px]"
      >
        {showFallbackOnly ? (
          <div className="absolute inset-0">
            <StaticPortalFallback />
          </div>
        ) : (
          <>
            {/* Subtle ambient stage glow while WebGL pre-compiles — zero wireframe/SVG flash */}
            <div
              className={`absolute inset-x-0 bottom-3 flex justify-center transition-opacity duration-200 ease-out ${
                portalReady ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div
                className={`w-[72%] max-w-[680px] h-20 rounded-full blur-xl ${
                  isLight
                    ? 'bg-[radial-gradient(ellipse_at_center,rgba(234,88,12,0.16)_0%,rgba(253,186,116,0.08)_52%,rgba(250,248,245,0)_78%)]'
                    : 'bg-[radial-gradient(ellipse_at_center,rgba(126,193,149,0.22)_0%,rgba(21,51,39,0.10)_52%,rgba(0,0,0,0)_78%)]'
                }`}
              />
            </div>

            <div
              className={`absolute inset-0 transition-all duration-200 ease-out ${
                portalReady
                  ? 'opacity-100 translate-y-0 scale-100'
                  : 'opacity-0 translate-y-1.5 scale-[0.99]'
              }`}
            >
              <PortalErrorBoundary fallback={<StaticPortalFallback />}>
                <Canvas
                  dpr={isSoftwareGl ? 1 : [1, 2]}
                  camera={{ fov: 35, near: 0.1, far: 100, position: [0, 2.6, 14] }}
                  style={{ pointerEvents: 'none', touchAction: 'auto' }}
                  gl={{
                    antialias: !isSoftwareGl,
                    alpha: true,
                    powerPreference: 'high-performance',
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.05,
                  }}
                  onCreated={({ gl }) => {
                    gl.domElement.style.pointerEvents = 'none';
                    gl.domElement.style.touchAction = 'auto';
                    if (isSoftwareRenderer(gl)) {
                      setIsSoftwareGl(true);
                      gl.setPixelRatio(1);
                    }
                  }}
                  className="w-full h-full block pointer-events-none"
                >
                  <StudioEnvironmentRig
                    onContextLost={() => setContextLost(true)}
                    onContextRestored={() => setContextLost(false)}
                  />
                  <ResponsiveCameraRig />

                  {/* Symmetric Studio Rig adapted to Dark Emerald / Light White-Orange */}
                  <hemisphereLight
                    args={[
                      isLight ? '#fff8f2' : '#8adbb0',
                      isLight ? '#d6c8bc' : '#040e0a',
                      isLight ? 1.15 : 0.85,
                    ]}
                  />
                  <directionalLight
                    position={[0, 7, 10]}
                    intensity={isLight ? 1.1 : 0.85}
                    color={isLight ? '#ffffff' : '#d8fff0'}
                  />
                  <directionalLight
                    position={[-8, 5, -5]}
                    intensity={isLight ? 0.75 : 0.95}
                    color={isLight ? '#fb923c' : '#7ec195'}
                  />
                  <directionalLight
                    position={[8, 5, -5]}
                    intensity={isLight ? 0.75 : 0.95}
                    color={isLight ? '#fb923c' : '#7ec195'}
                  />
                  <pointLight
                    position={[0, 2.8, 1.5]}
                    intensity={isLight ? 0.9 : 1.7}
                    distance={9}
                    color={isLight ? '#f97316' : '#7ec195'}
                  />

                  <RodriguesAlvesPortalMesh
                    pointerRef={pointerRef}
                    isSearching={isSearching}
                    reducedMotion={reducedMotion}
                    isLight={isLight}
                    onReady={handlePortalReady}
                  />
                </Canvas>
              </PortalErrorBoundary>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
