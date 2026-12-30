shader_type spatial;
render_mode cull_back,specular_schlick_ggx;
uniform sampler2D tex:source_color,filter_linear_mipmap_anisotropic; uniform sampler2D signs:filter_linear_mipmap;
uniform float tips=0.0; uniform float seam=0.0; uniform float veins=0.0; uniform float pale=0.0; uniform float wet=0.0; uniform vec3 amb:source_color=vec3(0.0);
uniform vec4 hole=vec4(0.0); uniform float broken=0.0; varying vec3 gp; // wound: posed position + size
float gh(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }
void vertex(){ gp=VERTEX; }
void fragment(){
	vec3 c=texture(tex,UV).rgb; vec3 s=texture(signs,UV).rgb;
	float g=dot(c,vec3(.35,.5,.15)); c=mix(c,vec3(g*.92,g*.97,g*1.02),pale);
	c=mix(c,vec3(.022,.018,.030),clamp(s.r*tips*1.15,0.,.97));
	c=mix(c,vec3(.16,.020,.028),clamp(s.g*seam,0.,.95));
	c=mix(c,vec3(.085,.055,.12),clamp(s.b*veins*.85,0.,.8));
	ALBEDO=c; ROUGHNESS=mix(.52,.30,wet); SPECULAR=.42; EMISSION=c*amb;

	if(hole.w>0.0){ float q=distance(gp,hole.xyz)+(gn(gp*34.0)-.5)*.10*hole.w/.2; float drip=(1.0-smoothstep(.0,.05,abs(gp.x-hole.x)+(gn(vec3(gp.x*60.0,1.0,1.0))-.5)*.05))*step(gp.y,hole.y)*step(hole.y-.34*hole.w/.2,gp.y);
		float s=max(1.0-smoothstep(hole.w*.55,hole.w,q),drip*.9); ALBEDO=mix(ALBEDO,vec3(.17,.006,.006),s); ROUGHNESS=mix(ROUGHNESS,.16,s); float c=1.0-smoothstep(.022,.034,distance(gp,hole.xyz)+(gn(gp*90.0)-.5)*.02); ALBEDO=mix(ALBEDO,vec3(.012,.0,.0),c); EMISSION*=1.0-s; }
	if(broken>0.0){ float v=gn(gp*7.0)*.6+gn(gp*17.0)*.4; if(v<broken) discard; float e=1.0-smoothstep(broken,broken+.07,v); ALBEDO=mix(ALBEDO,vec3(.62,.76,.88),max(e,.35)); ROUGHNESS=.2; EMISSION+=vec3(.05,.08,.11)*e; }
}
void light(){
	float nl=dot(NORMAL,LIGHT); vec3 w=clamp((nl+vec3(.42,.16,.10))/(1.+vec3(.42,.16,.10)),0.,1.); 
	DIFFUSE_LIGHT+=w*w*mix(vec3(1.),vec3(1.),1.)*ATTENUATION*LIGHT_COLOR/PI;
	vec3 h=normalize(LIGHT+VIEW); float nh=max(dot(NORMAL,h),0.); float f=pow(1.-max(dot(VIEW,h),0.),5.);
	SPECULAR_LIGHT+=(pow(nh,28.)*.22+pow(nh,90.)*.25)*(.35+f)*max(nl,0.)*ATTENUATION*LIGHT_COLOR;
}
