import * as primitives from '../../src/primitives.js';

import {
  assertEqualApproximately,
  assertTruthy,
} from '../assert.js';
import {describe, it} from '../mocha-support.js';

describe('primitives tests', () => {

  it('createTorusVertices honors an end angle of zero', () => {
    const {position} = primitives.createTorusVertices(1, 0.3, 4, 4, -Math.PI, 0);
    // Halfway from -PI to 0 the ring points along negative X.
    assertEqualApproximately(position[2 * 3], -1, 1e-6);
  });

  it('createSphereVertices honors an end longitude of zero', () => {
    const {position} = primitives.createSphereVertices(1, 4, 2, 0, Math.PI, -Math.PI, 0);
    // The middle vertex on the equator points along negative Z.
    assertEqualApproximately(position[(5 + 2) * 3 + 2], -1, 1e-6);
  });

  it('indices use Uint32Array when there are more than 65536 vertices', () => {
    const plane = primitives.createPlaneVertices(1, 1, 256, 256);
    assertTruthy(plane.indices instanceof Uint32Array, 'plane indices are Uint32Array');
    let max = 0;
    for (const index of plane.indices) {
      max = Math.max(max, index);
    }
    assertTruthy(max === 66048, `max plane index is ${max}`);
    const small = primitives.createPlaneVertices(1, 1, 4, 4);
    assertTruthy(small.indices instanceof Uint16Array, 'small plane indices stay Uint16Array');
  });

  it('concatVertices upgrades indices that outgrow Uint16Array', () => {
    const a = primitives.createPlaneVertices(1, 1, 200, 200);
    const b = primitives.createPlaneVertices(1, 1, 200, 200);
    const merged = primitives.concatVertices([a, b]);
    assertTruthy(merged.indices instanceof Uint32Array, 'merged indices are Uint32Array');
    let max = 0;
    for (const index of merged.indices) {
      max = Math.max(max, index);
    }
    assertTruthy(max === 80801, `max merged index is ${max}`);
  });

  it('createSphereVertices honors an end latitude of zero', () => {
    const {position} = primitives.createSphereVertices(1, 4, 2, Math.PI / 2, 0);
    assertEqualApproximately(position[2 * 5 * 3 + 1], 1, 1e-6);
  });

  // For every non-degenerate triangle, the normals of its vertices should
  // point to the same side as the triangle's counter-clockwise winding.
  function checkNormalsMatchWinding(vertices) {
    const {position, normal, indices} = vertices;
    const numComponents = position.numComponents || 3;
    const numVertices = position.length / numComponents;
    const numIndices = indices ? indices.length : numVertices;
    const getPosition = ndx => [0, 1, 2].map(i => i < numComponents ? position[ndx * numComponents + i] : 0);
    const mismatches = [];
    for (let i = 0; i < numIndices; i += 3) {
      const ndxs = [0, 1, 2].map(j => indices ? indices[i + j] : i + j);
      const [p0, p1, p2] = ndxs.map(getPosition);
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const faceNormal = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      if (Math.hypot(...faceNormal) < 1e-9) {
        continue;
      }
      const vertexNormal = [0, 0, 0];
      for (const ndx of ndxs) {
        for (let j = 0; j < 3; ++j) {
          vertexNormal[j] += normal[ndx * 3 + j];
        }
      }
      const dot = faceNormal[0] * vertexNormal[0] + faceNormal[1] * vertexNormal[1] + faceNormal[2] * vertexNormal[2];
      if (dot <= 0) {
        mismatches.push(i / 3);
      }
    }
    assertTruthy(mismatches.length === 0, `normals point away from the winding for triangles: ${mismatches.join(', ')}`);
  }

  const tests = [
    {name: 'XYQuad', create: () => primitives.createXYQuadVertices(2)},
    {name: 'Plane', create: () => primitives.createPlaneVertices(2, 3, 4, 5)},
    {name: 'Sphere', create: () => primitives.createSphereVertices(1, 12, 8)},
    {name: 'Cube', create: () => primitives.createCubeVertices(2)},
    {name: 'TruncatedCone', create: () => primitives.createTruncatedConeVertices(1, 0.5, 2, 12, 3)},
    {name: 'Cylinder', create: () => primitives.createCylinderVertices(1, 2, 12, 3)},
    {name: 'Torus', create: () => primitives.createTorusVertices(1, 0.3, 12, 8)},
    {name: 'Disc', create: () => primitives.createDiscVertices(1, 12, 3, 0.3)},
    {name: '3DF', create: () => primitives.create3DFVertices()},
    {name: 'Crescent', create: () => primitives.createCrescentVertices(1, 1.5, 0.5, 0.2, 24)},
  ];

  for (const {name, create} of tests) {
    it(`create${name}Vertices normals match winding`, () => {
      checkNormalsMatchWinding(create());
    });
  }

  it('createCrescentVertices normals are perpendicular to the surface', () => {
    const {position, normal, indices} = primitives.createCrescentVertices(1, 1.5, 0.5, 0.2, 48);
    const getVec = (array, ndx) => [array[ndx * 3], array[ndx * 3 + 1], array[ndx * 3 + 2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let maxAngle = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [p0, p1, p2] = [0, 1, 2].map(j => getVec(position, indices[i + j]));
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const faceNormal = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      if (Math.hypot(...faceNormal) < 1e-9) {
        continue;
      }
      for (let j = 0; j < 3; ++j) {
        const n = getVec(normal, indices[i + j]);
        const cos = dot(faceNormal, n) / Math.hypot(...faceNormal) / Math.hypot(...n);
        maxAngle = Math.max(maxAngle, Math.acos(Math.min(1, cos)) * 180 / Math.PI);
      }
    }
    assertTruthy(maxAngle < 5, `max angle between a vertex normal and its face normal is ${maxAngle} degrees`);
  });

});
