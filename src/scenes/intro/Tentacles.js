import * as THREE from 'three';
/** Living tentacles: one swept, taper-ridged limb instanced many times and bent entirely in the vertex shader. */
const RINGS = 40, SIDES = 12, RAD = 0.047;
function limb() {
  const p = [], uv = [], idx = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) {
    const s = i / RINGS, a = ((j % SIDES) / SIDES) * Math.PI * 2; let r = RAD * (Math.pow(1 - s, 0.72) * 0.93 + 0.03); if (i === RINGS) r = 0; r *= 1 + 0.55 * Math.exp(-s * 16); // flared root
    r *= 1 + 0.10 * Math.sin(s * 95 + Math.sin(a * 2) * 1.6) * (1 - s) + 0.16 * Math.max(0, Math.sin(a * 3 + s * 9)) + 0.09 * Math.sin(a * 5 - s * 31) * (1 - s * 0.6); p.push(Math.cos(a) * r, s, Math.sin(a) * r); uv.push(j / SIDES, s);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= RINGS; i++) { const a = i * (SIDES + 1), b = a + SIDES; const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}
const vert = /* glsl */`
attribute vec4 aSeed; uniform float uTime, uCurl; varying vec2 vUv; varying vec3 vN, vT, vB, vW;
vec3 dirAt(float s){ float a = aSeed.y*uCurl*s*(.35+s) + sin(s*6.2 - uTime*aSeed.z + aSeed.x)*.95*s; float b = sin(s*4.7 - uTime*aSeed.z*.7 + aSeed.x*2.3)*.85*s + aSeed.w*s; return normalize(vec3(sin(a), cos(a)*cos(b), sin(b))); }
void main(){ vUv = uv; float s = position.y; vec3 c = vec3(0.); const int K = 10; for (int i=0;i<K;i++) c += dirAt(s*(float(i)+.5)/float(K)); c *= s/float(K);
  vec3 T = dirAt(s), B = normalize(cross(T, vec3(0.,0.,1.))), N = cross(B, T); vec3 p = c + B*position.x + N*position.z; vec3 n = B*normal.x + T*normal.y + N*normal.z;
  mat4 m = modelMatrix*instanceMatrix; mat3 r = mat3(m); vec4 w = m*vec4(p,1.); vW = w.xyz; vN = normalize(r*n); vT = normalize(r*T); vB = cross(vN, vT); gl_Position = projectionMatrix*viewMatrix*w; }`;
const frag = /* glsl */`
uniform sampler2D uDet; uniform vec3 uSun, uSunCol; uniform float uDim; varying vec2 vUv; varying vec3 vN, vT, vB, vW;
void main(){ vec3 d1 = texture2D(uDet, vec2(vUv.x*2., vUv.y*5.)).rgb*2.-1., d2 = texture2D(uDet, vec2(vUv.x*6., vUv.y*17.)+.31).rgb*2.-1.; vec3 g = normalize(vN);
  float ring = sin(vUv.y*150. + sin(vUv.x*12.566)*2.); vec3 n = normalize(g + vB*(d1.x*.55+d2.x*.45) + vT*(d1.y*.55+d2.y*.45+ring*.10));
  float a = abs(fract(vUv.x+.5)-.5)*2.; float q = fract(vUv.y*26.)-.5; float cup = smoothstep(.30,.16, length(vec2((a-.0)*2.6, q*.62)))*(1.-smoothstep(.75,.95,vUv.y));
  vec3 alb = vec3(.175,.160,.150)*(1.+d1.z*.5+d2.z*.35); alb = mix(alb, vec3(.30,.235,.21), cup*.5) * (1. - .55*smoothstep(.07,.03,abs(length(vec2(a*2.6,q*.62))-.17))); alb *= mix(.55, 1., smoothstep(0.,.14,vUv.y));
  vec3 V = normalize(cameraPosition - vW); float nl = max(dot(n,uSun),0.)*smoothstep(-.1,.2,dot(g,uSun)); vec3 H = normalize(V+uSun); float sp = pow(max(dot(n,H),0.),22.)*.22*step(0.,dot(g,uSun)); float rim = pow(1.-max(dot(n,V),0.),3.);
  vec3 col = alb*uSunCol*nl*.62 + uSunCol*sp*nl + alb*vec3(.018,.022,.030) + vec3(.02,.024,.03)*rim; gl_FragColor = vec4(col*uDim,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let shared;
export class Tentacles {
  constructor(count, uniforms) {
    shared ??= limb(); const g = shared.clone(); const seed = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const h = (k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }; seed.set([h(1) * 6.283, 0.8 + h(2) * 1.5, 0.35 + h(3) * 0.5, (h(4) - 0.5) * 1.1], i * 4); } g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    this.u = { uDet: uniforms.uDet, uSun: uniforms.uSun, uSunCol: uniforms.uSunCol, uTime: uniforms.uTime, uDim: uniforms.uDim, uCurl: { value: 1 } }; this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag }), count); this.mesh.frustumCulled = false; this.count = count;
  }
}
