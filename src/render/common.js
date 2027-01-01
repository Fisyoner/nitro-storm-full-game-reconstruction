// Shared uniforms, noise, cascaded sun shadow + light-map hooks used by every material.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uWet: { value: 0 }, uPud: { value: 0 }, uSnow: { value: 0 }, uSnowLine: { value: 9000 }, uNight: { value: 0 }, uCity: { value: 0 }, uHour: { value: 12 }, uDry: { value: .5 }, uSpring: { value: .5 }, uAutumn: { value: 0 }, uWinter: { value: 0 },
  uOrg: { value: new THREE.Vector2() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uEye: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(.6, .3) },
  uNoise: { value: null }, uRefl: { value: null }, uReflOn: { value: 0 }, uReflY: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  uLM: { value: null }, uLMc: { value: new THREE.Vector4(0, 0, 1 / 256, 0) }, uHole: { value: new THREE.Vector4(1, 1, -1, -1) }, uCabin: { value: 0 }, uLightning: { value: 0 },
};
export function makeNoise(n = 256) { // tileable RGBA noise: R 8 cells, G 32 cells, B 96.. fine fbm, A white
  const d = new Uint8Array(n * n * 4), rnd = (() => { let s = 1337; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; })();
  const lay = (c) => { const g = Float32Array.from({ length: c * c }, rnd); return (x, y) => { const fx = (x / n) * c, fy = (y / n) * c, i = fx | 0, j = fy | 0; let a = fx - i, b = fy - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (p, r) => g[(r % c) * c + (p % c)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const A = [lay(8), lay(16), lay(32), lay(64)], B = [lay(32), lay(64), lay(128)], C = [lay(8), lay(16), lay(32), lay(64), lay(128)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = 255 * (A[0](x, y) * .53 + A[1](x, y) * .27 + A[2](x, y) * .13 + A[3](x, y) * .07); d[o + 1] = 255 * (B[0](x, y) * .57 + B[1](x, y) * .29 + B[2](x, y) * .14); let r = 0, w = .5; for (const f of C) { r += Math.abs(f(x, y) * 2 - 1) * w; w *= .55; } d[o + 2] = 255 * Math.min(1, r); d[o + 3] = 255 * rnd(); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const GL_COMMON = /* glsl */`
uniform float uTime,uWet,uPud,uSnow,uSnowLine,uNight,uHour,uDry,uSpring,uAutumn,uWinter,uReflOn,uReflY,uCabin;
uniform vec2 uOrg,uRes,uWind; uniform vec3 uSunDir,uEye; uniform vec4 uLMc;
uniform sampler2D uNoise,uRefl,uLM;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float aastep(float e,float x){float w=max(fwidth(x)*.75,1e-5);return smoothstep(e-w,e+w,x);}
float band(float x,float c,float hw){float w=fwidth(x)*.75+1e-5;return smoothstep(-hw-w,-hw+w,x-c)*(1.-smoothstep(hw-w,hw+w,x-c))*min(1.,hw*2./(w*1.2));}
vec3 lampLight(vec3 wp,vec3 n){vec2 q=(wp.xz-uLMc.xy)*uLMc.z;if(max(abs(q.x),abs(q.y))>.98)return vec3(0.);vec4 t=texture(uLM,q*.5+.5);float s=max(max(t.r,t.g),t.b);if(s<1e-4)return vec3(0.);float y0=t.a/s+uLMc.w;float dy=wp.y-y0;return t.rgb*smoothstep(13.,3.,abs(dy-1.))*(.16+.84*max(n.y,0.)+.2*(1.-abs(n.y)));}
`;
const C = THREE.ShaderChunk; let patched = false;
// three directional lights form one sun with three shadow cascades
export function patchChunks() {
  if (patched) return; patched = true;
  const a = C.lights_fragment_begin, i0 = a.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), i1 = a.indexOf('#endif', a.indexOf('#pragma unroll_loop_end', i0)) + 6;
  C.lights_fragment_begin = a.slice(0, i0) + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  {
    DirectionalLight directionalLight = directionalLights[ 0 ]; getDirectionalLightInfo( directionalLight, directLight );
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow ) directLight.color *= sunShadow3();
    #endif
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
#endif` + a.slice(i1);
  C.shadowmap_pars_fragment += /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#define SHC(i) getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, 1., directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] )
float shE(vec4 c){vec2 q=abs(c.xy/c.w-.5);return smoothstep(.5,.44,max(q.x,q.y));}
float sunShadow3(){
  float e0=shE(vDirectionalShadowCoord[0]);
  #if NUM_DIR_LIGHT_SHADOWS > 1
  float e1=shE(vDirectionalShadowCoord[1]); float s=1.;
  #if NUM_DIR_LIGHT_SHADOWS > 2
  float e2=shE(vDirectionalShadowCoord[2]); if(e1<1.&&e2>0.) s=mix(1.,SHC(2),e2);
  #endif
  if(e0<1.&&e1>0.) s=mix(s,SHC(1),e1);
  if(e0>0.) s=mix(s,SHC(0),e0); return s;
  #else
  return e0>0.?mix(1.,SHC(0),e0):1.;
  #endif
}
#endif`;
}
/** Extend a built-in material. h: {vpars, vert, fpars, color, rough, normal, emis, end, spec} */
export function extend(mat, key, h, extra = {}) {
  mat.customProgramCacheKey = () => key + JSON.stringify(mat.defines || {}); mat.userData.h = h;
  mat.onBeforeCompile = (s) => {
    for (const k in U) s.uniforms[k] = U[k]; for (const k in extra) s.uniforms[k] = extra[k]; mat.userData.sh = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN;\nuniform float uTime,uSnow;uniform vec2 uOrg,uWind;uniform vec3 uEye,uSunDir;\n${h.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${h.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 wp=vec4(transformed,1.);vec3 wn=objectNormal;\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;\n#endif\nwp=modelMatrix*wp;vW=wp.xyz;vWN=normalize(mat3(modelMatrix)*wn);}\n${h.vend || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GL_COMMON}\nvarying vec3 vW; varying vec3 vWN;\n${h.fpars || ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${h.color || ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${h.rough || ''}`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${h.metal || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h.normal || ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${h.emis || ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${h.phys || ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{vec3 wnn=inverseTransformDirection(normal,viewMatrix);reflectedLight.indirectDiffuse+=lampLight(vW,wnn)*BRDF_Lambert(material.diffuseColor);}\n${h.spec || ''}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${h.end || ''}`);
  };
  return mat;
}
// world-space normal helper: perturb by a height-free tangent normal on the xz plane
export const GL_NORM = /* glsl */`
vec3 wToV(vec3 n){return normalize((viewMatrix*vec4(n,0.)).xyz);}
`;
