shader_type spatial;
render_mode unshaded;
uniform vec3 tint=vec3(1.0); uniform vec3 fogc=vec3(0.0); uniform float dens=.09; uniform vec3 lamp=vec3(0.0);
varying float d; varying vec3 w;
void vertex(){ d=length((MODELVIEW_MATRIX*vec4(VERTEX,1.0)).xyz); w=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; }
void fragment(){ float n=.85+.1*sin(w.x*1.7+sin(w.z*1.3)*1.5)+.05*sin(w.z*4.1+w.x*2.0); vec2 q=w.xz-vec2(2.35,.48); ALBEDO=mix((tint+lamp/(1.5+dot(q,q)))*n,fogc,1.0-exp(-d*dens)); }
