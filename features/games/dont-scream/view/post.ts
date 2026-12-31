import * as THREE from "three";

const VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** 그린 장면을 작은 판에 옮겨 번지게 하고, 마지막에 톤과 알갱이를 입힌다. */
export function createPost(renderer: THREE.WebGLRenderer) {
  const target = (depth: boolean) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, samples: 0 });
  const [scene, a, b] = [target(true), target(false), target(false)];
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const blur = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    uniforms: { map: { value: null }, step: { value: new THREE.Vector2() }, cut: { value: 0 } },
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 step; uniform float cut;
      vec3 get(vec2 p) { vec3 c = min(texture2D(map, p).rgb, vec3(6.0)); return max(c - cut, 0.0); }
      void main() {
        vec3 c = get(vUv) * 0.227;
        c += (get(vUv + step * 1.385) + get(vUv - step * 1.385)) * 0.316;
        c += (get(vUv + step * 3.231) + get(vUv - step * 3.231)) * 0.07;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const final = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    uniforms: { map: { value: null }, bloom: { value: null }, time: { value: 0 }, danger: { value: 0 }, noise: { value: 1 }, fade: { value: 0 }, light: { value: 1 }, ratio: { value: 1 }, voice: { value: 0 } },
    fragmentShader: `varying vec2 vUv; uniform sampler2D map, bloom; uniform float time, danger, noise, fade, light, ratio, voice;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 tone(vec3 x) { x *= 0.92; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main() {
        vec2 c = vUv - 0.5;
        float r = dot(c * vec2(min(ratio, 1.6) / 1.35, 1.0), c * vec2(min(ratio, 1.6) / 1.35, 1.0));
        vec2 p = vUv + c * r * 0.05;
        vec2 shift = c * (0.0016 + 0.006 * danger) * (0.4 + r * 3.0);
        vec3 col = vec3(texture2D(map, p + shift).r, texture2D(map, p).g, texture2D(map, p - shift).b);
        col += texture2D(bloom, p).rgb * 0.62;
        col *= light;
        col = tone(col);
        col = pow(col, vec3(1.0 / 2.2));
        // 어두운 곳은 푸르게, 밝은 곳은 누르게.
        float l = dot(col, vec3(0.3, 0.59, 0.11));
        col = mix(col, col * vec3(0.93, 1.02, 1.05), 1.0 - l);
        float edge = smoothstep(0.62, 0.1, r);
        col *= mix(0.3, 1.0, edge);
        col = mix(col, vec3(0.3, 0.02, 0.015), (1.0 - edge) * danger * 0.55);
        float g = hash(gl_FragCoord.xy + fract(time * 13.7) * 311.0) - 0.5;
        col += g * (0.045 + 0.05 * danger) * noise * (1.0 - l * 0.6);
        col *= 1.0 - fade;
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const pass = (material: THREE.Material, to: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(quad, camera);
  };
  return {
    target: scene,
    uniforms: final.uniforms,
    resize(w: number, h: number) {
      scene.setSize(Math.max(2, w), Math.max(2, h));
      const [bw, bh] = [Math.max(2, w >> 2), Math.max(2, h >> 2)];
      a.setSize(bw, bh);
      b.setSize(bw, bh);
    },
    draw() {
      const { width, height } = a;
      blur.uniforms.map.value = scene.texture;
      blur.uniforms.cut.value = 0.5;
      blur.uniforms.step.value.set(1.6 / width, 0);
      pass(blur, a);
      blur.uniforms.map.value = a.texture;
      blur.uniforms.cut.value = 0;
      blur.uniforms.step.value.set(0, 1.6 / height);
      pass(blur, b);
      final.uniforms.map.value = scene.texture;
      final.uniforms.bloom.value = b.texture;
      pass(final, null);
    },
    dispose() {
      [scene, a, b].forEach((t) => t.dispose());
      quad.geometry.dispose();
      blur.dispose();
      final.dispose();
    },
  };
}
