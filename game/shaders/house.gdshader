shader_type spatial;
render_mode unshaded,cull_back;
// Baked light: R electric, G fire, B daylight, stored as (L/scale)^(1/2.2); UV2 map for walls, vertex colour for props.
uniform sampler2D tex:source_color,filter_linear_mipmap_anisotropic; uniform sampler2D lm:filter_linear; uniform bool use_lm=true;
uniform vec3 tint=vec3(1.0); uniform vec3 scale=vec3(1.0); uniform float cut=0.0; uniform float open_=0.0; uniform vec3 fogc; uniform vec3 far_;
global uniform vec3 kE; global uniform vec3 kF; global uniform vec3 kD; global uniform vec3 kA; global uniform vec3 torch_pos; global uniform vec3 torch_dir; global uniform float torch_on;
varying vec3 wp; varying vec3 wn;
void vertex(){ wp=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz; wn=normalize(mat3(MODEL_MATRIX)*NORMAL); }
void fragment(){
	vec4 t=texture(tex,UV); vec3 a=t.rgb*tint; vec3 e=use_lm?texture(lm,UV2).rgb:COLOR.rgb;
	vec3 L=pow(e,vec3(2.2))*scale; vec3 c=kE*L.r+kF*L.g+kD*L.b+kA;
	if(torch_on>0.0){ vec3 d=wp-torch_pos; float r2=dot(d,d); d*=inversesqrt(r2); float s=smoothstep(.80,.985,dot(d,torch_dir)); float n=max(dot(wn,-d),0.0)*.8+.2; c+=vec3(.86,.93,1.0)*(s*s*n*torch_on*26.0/(r2+2.0)); }
	c*=a; ALBEDO=c*(1.0+c*.12)/(1.0+c);
	if(open_>0.5){ float r=length(wp.xz-vec2(1.5,.0)); float n=dot(a,vec3(.33)); ALBEDO=mix(ALBEDO,mix(far_*(.55+n*.6),fogc,1.0-exp(-distance(wp,CAMERA_POSITION_WORLD)*.10)),smoothstep(1.5,5.0,r)); }
}
