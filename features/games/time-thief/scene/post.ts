import * as THREE from "three";

const QUAD = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** 밝은 곳의 번짐, 되감기의 일그러짐과 색, 둘레의 어둠을 한 번에 얹는다. */
export function makePost(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...opts, samples: 4 });
  const half = [0, 1, 2].map(() => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...opts, depthBuffer: false })));
  const bright = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uPx: { value: new THREE.Vector2() } },
    vertexShader: QUAD,
    fragmentShader: "varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = vec2(float(i%2) - .5, float(i/2) - .5) * 2.; c += min(texture2D(uMap, vUv + o * uPx).rgb, 6.); } c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.82, 1.7, l), 1.); }",
    depthTest: false, depthWrite: false,
  });
  const blur = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: QUAD,
    fragmentShader: "varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uDir; void main(){ vec3 c = texture2D(uMap, vUv).rgb * .227; c += (texture2D(uMap, vUv + uDir * 1.385).rgb + texture2D(uMap, vUv - uDir * 1.385).rgb) * .316; c += (texture2D(uMap, vUv + uDir * 3.231).rgb + texture2D(uMap, vUv - uDir * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }",
    depthTest: false, depthWrite: false,
  });
  const mix = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uA: { value: null }, uB: { value: null }, uC: { value: null }, uBack: { value: 0 }, uSlow: { value: 0 }, uTime: { value: 0 }, uAt: { value: new THREE.Vector2(0.5, 0.5) }, uRatio: { value: 1 } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMap, uA, uB, uC; uniform float uBack, uSlow, uTime, uRatio; uniform vec2 uAt;
      void main(){
        vec2 d = (vUv - uAt) * vec2(uRatio, 1.);
        float r = length(d);
        float wave = sin(r * 46. + uTime * 15.) * exp(-r * 2.6) * uBack * .0045;
        vec2 uv = vUv + normalize(d + 1e-5) * vec2(1. / uRatio, 1.) * wave;
        float ab = (uBack * .0042 + uSlow * .003) * smoothstep(.05, .7, r);
        vec2 q = normalize(d + 1e-5) * ab;
        vec3 c = vec3(texture2D(uMap, uv + q).r, texture2D(uMap, uv).g, texture2D(uMap, uv - q).b);
        c += texture2D(uA, uv).rgb * .3 + texture2D(uB, uv).rgb * .28 + texture2D(uC, uv).rgb * .3;
        float l = dot(c, vec3(.3, .59, .11));
        vec3 cold = mix(vec3(l), c, .5) * vec3(.62, 1.02, 1.12) + vec3(.0, .022, .03);
        c = mix(c, cold, uBack * smoothstep(.05, .34, r + .12));
        c = mix(c, vec3(l) * vec3(1.05, .72, .78), uSlow * .5);
        float v = length((vUv - .5) * vec2(1.05, 1.15));
        c *= 1. - smoothstep(.42, .92, v) * .5;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  let [w, h] = [4, 4];
  const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
  };
  return {
    uniforms: mix.uniforms,
    resize(width: number, height: number, samples: number) {
      [w, h] = [Math.max(4, Math.round(width)), Math.max(4, Math.round(height))];
      if (main.samples !== samples) {
        main.dispose();
        main.samples = samples;
      }
      main.setSize(w, h);
      half.forEach((pair, i) => pair.forEach((t) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))));
      mix.uniforms.uRatio.value = w / h;
    },
    render(world: THREE.Scene, eye: THREE.Camera) {
      renderer.setRenderTarget(main);
      renderer.render(world, eye);
      let from: THREE.Texture = main.texture;
      half.forEach(([a, b], i) => {
        if (i === 0) {
          bright.uniforms.uMap.value = from;
          bright.uniforms.uPx.value.set(1 / w, 1 / h);
          pass(bright, a);
        } else {
          blur.uniforms.uMap.value = from;
          blur.uniforms.uDir.value.set(0, 0);
          pass(blur, a);
        }
        for (const [x, y, s, d] of [[1, 0, a, b], [0, 1, b, a]] as const) {
          blur.uniforms.uMap.value = s.texture;
          blur.uniforms.uDir.value.set(x / a.width, y / a.height);
          pass(blur, d);
        }
        from = a.texture;
      });
      mix.uniforms.uMap.value = main.texture;
      [mix.uniforms.uA.value, mix.uniforms.uB.value, mix.uniforms.uC.value] = half.map(([a]) => a.texture);
      pass(mix, null);
    },
    dispose() {
      main.dispose();
      half.flat().forEach((t) => t.dispose());
      [bright, blur, mix].forEach((m) => m.dispose());
      quad.geometry.dispose();
    },
  };
}
