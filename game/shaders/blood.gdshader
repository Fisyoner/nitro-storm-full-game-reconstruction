shader_type spatial;
render_mode unshaded,cull_disabled,blend_mul,depth_draw_never;
// Absorption only: thin film is bright red, deep blood nearly black. Dries brown from the rim inwards.
uniform sampler2D tex:filter_linear_mipmap_anisotropic; uniform float flow=1.0; uniform float old=0.0; uniform float amount=1.0;
void fragment(){ vec4 t=texture(tex,UV); float h=t.r*smoothstep(t.g-.04,t.g+.02,flow*1.06); float a=smoothstep(.05,.20,h);
	vec3 k=mix(vec3(.34,4.2,4.8),vec3(1.25,3.1,4.0),old); vec3 c=exp(-k*(.45+h*1.9)); float rim=a*(1.0-smoothstep(.2,.42,h)); c*=1.0-rim*(.18+.35*old); ALBEDO=mix(vec3(1.0),c,a*amount); }
