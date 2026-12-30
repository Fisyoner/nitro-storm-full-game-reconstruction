shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never;
uniform sampler2D tex:filter_linear_mipmap; uniform float grow=1.0; uniform float lit=1.0;
void fragment(){ vec2 u=(UV-.5)/max(grow,.02)+.5; vec4 t=texture(tex,u); float a=t.a*step(abs(u.x-.5),.5)*step(abs(u.y-.5),.5); ALBEDO=vec3(.11,.155,.20)*a*lit*(.35+.5*t.g+.5*t.b+.7*t.r); }
