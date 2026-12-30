shader_type spatial;
render_mode cull_disabled,depth_prepass_alpha;
uniform sampler2D tex:source_color,filter_linear_mipmap; uniform vec3 tint=vec3(1.0); uniform float cut=.35; uniform float snow=0.0; uniform vec3 amb:source_color=vec3(0.0);
varying float up;
void vertex(){ up=(MODEL_MATRIX*vec4(NORMAL,0.)).y; }
void fragment(){ vec4 t=texture(tex,UV); vec3 c=t.rgb*tint; c=mix(c,vec3(.8,.85,.9),smoothstep(.5,1.,up)*snow*.6*t.g); ALBEDO=c; ALPHA=t.a; ALPHA_SCISSOR_THRESHOLD=cut; ROUGHNESS=.6; SPECULAR=.3; EMISSION=c*amb; if(!FRONT_FACING) NORMAL=-NORMAL; }
