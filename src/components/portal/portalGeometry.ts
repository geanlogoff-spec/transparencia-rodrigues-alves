import * as THREE from 'three';

export const PORTAL_DIMENSIONS = {
  outerColumnX: 4.85,
  innerColumnX: 2.65,
  pedestalHeight: 0.62,
  shaftHeight: 2.02,
  capitalHeight: 0.28,
  archSpringY: 2.92,
  centralArchRadius: 2.38,
  sideArchCenterX: 3.75,
  sideArchRadius: 0.80,
  facadeHalfSpan: 5.45,
  facadeEaveY: 4.02,
  facadeApexY: 5.98,
  facadeDepth: 0.54,
  roofOverhangSpan: 5.75,
  roofApexY: 6.14,
  roofEaveY: 4.08,
  roofThickness: 0.14,
  roofDepth: 0.84,
} as const;

/**
 * Extruded monolithic facade with 1 wide central arch and 2 symmetric side arches,
 * matching the shallow gabled architectural proportions of the Rodrigues Alves welcome portal.
 */
export function buildSpandrelFacadeGeometry(): THREE.ExtrudeGeometry {
  const {
    facadeHalfSpan,
    facadeEaveY,
    facadeApexY,
    archSpringY,
    centralArchRadius,
    sideArchCenterX,
    sideArchRadius,
    facadeDepth,
  } = PORTAL_DIMENSIONS;

  const outerShape = new THREE.Shape();
  outerShape.moveTo(-facadeHalfSpan, archSpringY);
  outerShape.lineTo(-facadeHalfSpan, facadeEaveY);
  outerShape.lineTo(0, facadeApexY);
  outerShape.lineTo(facadeHalfSpan, facadeEaveY);
  outerShape.lineTo(facadeHalfSpan, archSpringY);

  // Right outer pier bottom -> Right side arch
  outerShape.lineTo(sideArchCenterX + sideArchRadius, archSpringY);
  outerShape.absarc(
    sideArchCenterX,
    archSpringY,
    sideArchRadius,
    0,
    Math.PI,
    false
  );

  // Inner right pier -> Wide central arch
  outerShape.lineTo(centralArchRadius, archSpringY);
  outerShape.absarc(0, archSpringY, centralArchRadius, 0, Math.PI, false);

  // Inner left pier -> Left side arch
  outerShape.lineTo(-sideArchCenterX + sideArchRadius, archSpringY);
  outerShape.absarc(
    -sideArchCenterX,
    archSpringY,
    sideArchRadius,
    0,
    Math.PI,
    false
  );

  outerShape.lineTo(-facadeHalfSpan, archSpringY);

  const geometry = new THREE.ExtrudeGeometry(outerShape, {
    depth: facadeDepth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 52,
  });

  geometry.translate(0, 0, -facadeDepth * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Continuous mitered chevron gable roof extruded seamlessly across depth Z,
 * eliminating separate slab joints and apex cap artifacts.
 */
export function buildGableRoofGeometry(): THREE.ExtrudeGeometry {
  const {
    roofOverhangSpan,
    roofApexY,
    roofEaveY,
    roofThickness,
    roofDepth,
  } = PORTAL_DIMENSIONS;

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-roofOverhangSpan, roofEaveY - 0.03);
  roofShape.lineTo(0, roofApexY);
  roofShape.lineTo(roofOverhangSpan, roofEaveY - 0.03);
  roofShape.lineTo(roofOverhangSpan, roofEaveY + roofThickness);
  roofShape.lineTo(0, roofApexY + roofThickness + 0.04);
  roofShape.lineTo(-roofOverhangSpan, roofEaveY + roofThickness);
  roofShape.closePath();

  const geometry = new THREE.ExtrudeGeometry(roofShape, {
    depth: roofDepth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });

  geometry.translate(0, 0, -roofDepth * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Curved UV-mapped ribbon strip concentric with the central arch for the
 * "SEJAM BEM-VINDOS A RODRIGUES ALVES" inscription.
 */
export function buildCurvedBannerRibbonGeometry(
  innerRadius = 2.48,
  outerRadius = 2.94,
  halfAngleRad = 0.90,
  segments = 60
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const springY = PORTAL_DIMENSIONS.archSpringY;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = -halfAngleRad + t * (halfAngleRad * 2);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    positions.push(outerRadius * sinT, springY + outerRadius * cosT, 0);
    normals.push(0, 0, 1);
    uvs.push(t, 1);

    positions.push(innerRadius * sinT, springY + innerRadius * cosT, 0);
    normals.push(0, 0, 1);
    uvs.push(t, 0);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;

    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Semicircular arch intrados rib molding framing each arch opening.
 */
export function buildArchTrimGeometry(
  radius: number,
  tubeRadius = 0.032,
  segments = 44
): THREE.TorusGeometry {
  const geometry = new THREE.TorusGeometry(
    radius,
    tubeRadius,
    12,
    segments,
    Math.PI
  );
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Gently curved banknote plane geometry so rising bills catch light with organic paper wave.
 */
export function buildBanknotePlaneGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(0.46, 0.23, 8, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const wave = Math.sin(x * 9.5) * 0.022;
    pos.setZ(i, wave);
  }
  geo.computeVertexNormals();
  return geo;
}
