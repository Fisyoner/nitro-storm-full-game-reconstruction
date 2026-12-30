shader_type spatial;
render_mode unshaded,cull_disabled,blend_mul,depth_draw_never;
// Multiplies what is under it, so blood is dark in a dark room and red under a lamp.
uniform sampler2D tex:filter_linear_mipmap; uniform vec3 thin=vec3(.62,.05,.035); uniform vec3 thick=vec3(.20,.008,.008); uniform float grow=1.0; uniform float old=0.0;
void fragment(){ vec2 u=(UV-.5)/max(grow,.02)+.5; vec4 t=texture(tex,u); float a=t.a*step(abs(u.x-.5),.5)*step(abs(u.y-.5),.5);
	vec3 c=mix(thin,thick,smoothstep(.3,.9,t.g)+t.b*.25); c=mix(c,c*vec3(.75,.7,.65)+vec3(.05,.03,.02),old)+t.r*.22*(1.0-old); ALBEDO=mix(vec3(1.0),c,a); }
