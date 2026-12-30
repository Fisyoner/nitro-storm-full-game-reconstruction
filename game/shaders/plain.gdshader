shader_type spatial;
render_mode cull_disabled;
uniform sampler2D tex:source_color,filter_linear_mipmap; uniform vec3 tint=vec3(1.0); uniform float rough=.5; uniform float metal=0.0; uniform vec3 amb:source_color=vec3(0.0); uniform float gums=0.0;
void fragment(){ vec3 c=texture(tex,UV).rgb*tint; float red=smoothstep(.08,.25,c.r-c.g); c=mix(c,vec3(.012,.010,.014),red*gums*.96); c=mix(c,c*vec3(1.35,1.42,1.62),(1.-red)*gums); ALBEDO=c; ROUGHNESS=rough; METALLIC=metal; EMISSION=c*amb; }
