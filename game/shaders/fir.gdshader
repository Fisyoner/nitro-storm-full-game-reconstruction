shader_type spatial;
render_mode unshaded,cull_disabled;
uniform sampler2D tex:source_color,filter_linear_mipmap; uniform vec3 tint=vec3(1.0); uniform vec3 fogc=vec3(0.0); uniform float dens=.09;
varying float d;
void vertex(){ d=length((MODELVIEW_MATRIX*vec4(VERTEX,1.0)).xyz); }
void fragment(){ vec4 t=texture(tex,UV); if(t.a<.4) discard; ALBEDO=mix(t.rgb*tint,fogc,1.0-exp(-d*dens)); }
