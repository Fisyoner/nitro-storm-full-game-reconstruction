shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never;
// The wet sheen that goes over blood.gdshader: slope of the liquid catches a lamp behind the viewer.
uniform sampler2D tex:filter_linear_mipmap_anisotropic; uniform float flow=1.0; uniform float wet=1.0; uniform float lit=1.0;
varying vec3 wp; varying vec3 wn; varying vec3 wt; varying vec3 wb;
void vertex(){ wp=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; wn=normalize(mat3(MODEL_MATRIX)*NORMAL); wt=normalize(mat3(MODEL_MATRIX)*vec3(1,0,0)); wb=normalize(mat3(MODEL_MATRIX)*vec3(0,1,0)); }
float H(vec2 u){ vec4 t=textureLod(tex,u,1.0); return t.r*smoothstep(t.g-.04,t.g+.02,flow*1.06); }
void fragment(){ float e=.0025; float h=H(UV); vec2 g=vec2(H(UV+vec2(e,0))-H(UV-vec2(e,0)),H(UV-vec2(0,e))-H(UV+vec2(0,e))); vec3 n=normalize(wn-(wt*g.x+wb*g.y)*.85); vec3 v=normalize(CAMERA_POSITION_WORLD-wp);
	vec3 l=normalize(vec3(.25,.85,.35)); float s=pow(max(dot(n,normalize(v+l)),0.0),160.0)*.8+pow(max(dot(n,normalize(v*1.3+vec3(-.4,.35,.1))),0.0),60.0)*.05; float f=pow(1.0-max(dot(n,v),0.0),4.0)*.25; ALBEDO=vec3(1.0,.86,.76)*min(s+f*.10,.6)*smoothstep(.10,.3,h)*wet*lit; }
