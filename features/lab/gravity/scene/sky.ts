import * as THREE from "three";
import { NOISE } from "./glsl";

/**
 * 배경 하늘. 성운은 한 번만 그려 정육면체 텍스처에 담아 두고 계속 쓴다.
 * 별은 점으로 따로 찍어 확대해도 또렷하다. 물리 계산과는 상관없는 장식이다.
 */
const NEBULA = /* glsl */ `
precision highp float;
varying vec3 vDirection;
uniform float uSeed;
${NOISE}
void main() {
  vec3 d = normalize(vDirection);
  vec3 q = d * 1.5 + uSeed;
  vec3 warp = vec3(fbm(q, 4), fbm(q + 5.2, 4), fbm(q + 9.7, 4));
  float cloud = fbm(q * 1.2 + warp * 1.3, 6) * 0.5 + 0.5;
  float veil = fbm(q * 0.8 - warp * 0.9 + 3.0, 5) * 0.5 + 0.5;
  // 기울어진 은하의 띠.
  float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.82, 0.45))) * 2.4, 2.0));
  float dust = smoothstep(0.35, 0.75, fbm(d * 4.0 + warp * 1.4 + uSeed, 6) * 0.5 + 0.5);
  vec3 color = vec3(0.0032, 0.0046, 0.011);
  color += vec3(0.02, 0.032, 0.1) * pow(cloud, 3.0) * (0.45 + band);
  color += vec3(0.055, 0.024, 0.09) * pow(veil, 5.0) * (0.35 + band * 1.2);
  color += vec3(0.12, 0.055, 0.025) * pow(cloud * veil, 4.0) * band * 2.2;
  color *= 1.0 - dust * band * 0.65;
  // 먼지처럼 흐린 별. 휘는 하늘에서도 별이 보이게 텍스처에 함께 넣는다.
  vec3 cell = floor(d * 210.0);
  vec3 h = hash3(cell + 3.0);
  float star = step(0.9925 - band * 0.012, h.x) * smoothstep(0.55, 0.1, length(fract(d * 210.0) - 0.5));
  color += star * mix(vec3(0.6, 0.72, 1.0), vec3(1.0, 0.82, 0.62), h.y) * (0.08 + 0.5 * h.z * h.z);
  gl_FragColor = vec4(color, 1.0);
}
`;

export function createSky(renderer: THREE.WebGLRenderer, size: number, random: () => number) {
  const turn = { value: new THREE.Matrix3() };
  const power = { value: 1 };
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 48, 32);
  const nebula = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSeed: { value: 4.2 } },
    vertexShader: `varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: NEBULA,
  });

  const target = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType,
    generateMipmaps: false,
  });
  {
    const once = new THREE.Scene();
    once.add(new THREE.Mesh(geometry, nebula));
    const camera = new THREE.CubeCamera(0.1, 10, target);
    camera.update(renderer, once);
    nebula.dispose();
  }

  const dome = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uSky: { value: target.texture }, uPower: power },
      vertexShader: `varying vec3 vDirection; void main() { vDirection = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      // 정육면체 텍스처는 좌우가 뒤집혀 담긴다.
      fragmentShader: `precision highp float; varying vec3 vDirection; uniform samplerCube uSky; uniform float uPower; void main() { vec3 d = normalize(vDirection); gl_FragColor = vec4(textureCube(uSky, vec3(-d.x, d.yz)).rgb * uPower, 1.0); }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  group.add(dome);

  // 또렷한 별.
  const count = 2600;
  const positions = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const z = random() * 2 - 1;
    const a = random() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    positions.set([Math.cos(a) * s, Math.sin(a) * s, z], i * 3);
    const warm = random();
    const bright = 0.05 + random() ** 7 * 1.9;
    looks.set([bright * (0.7 + warm * 0.35), bright * 0.86, bright * (1.1 - warm * 0.4), 0.75 + random() ** 14 * 2.4], i * 4);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  stars.setAttribute("look", new THREE.BufferAttribute(looks, 4));
  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixel: { value: 1 } },
    vertexShader: `attribute vec4 look; uniform float uPixel; varying vec3 vColor; void main() { vColor = look.rgb; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_PointSize = look.a * 2.2 * uPixel; }`,
    fragmentShader: `precision highp float; varying vec3 vColor; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColor * exp(-d * d * 4.5) * (1.0 - smoothstep(0.8, 1.0, d)), 1.0); }`,
  });
  const points = new THREE.Points(stars, starMaterial);
  points.frustumCulled = false;
  points.renderOrder = -99;
  group.add(points);

  const inverse = new THREE.Matrix4();
  const flip = new THREE.Matrix3().set(-1, 0, 0, 0, 1, 0, 0, 0, 1);
  return {
    group,
    map: target.texture,
    turn,
    power,
    /** 카메라가 움직이면 하늘을 아주 조금 돌려 멀리 있다는 느낌을 준다. */
    update(x: number, y: number, pixel: number) {
      group.rotation.set(y * 0.00022, -x * 0.00022, 0);
      group.updateMatrixWorld();
      inverse.copy(group.matrixWorld).invert();
      turn.value.setFromMatrix4(inverse).premultiply(flip);
      starMaterial.uniforms.uPixel.value = pixel;
    },
    dispose() {
      target.dispose();
      geometry.dispose();
      dome.material.dispose();
      stars.dispose();
      starMaterial.dispose();
    },
  };
}

export type Sky = ReturnType<typeof createSky>;
