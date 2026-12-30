shader_type spatial;
render_mode cull_back,specular_schlick_ggx;
uniform sampler2D tex:source_color,filter_linear_mipmap_anisotropic; uniform sampler2D signs:filter_linear_mipmap;
uniform float tips=0.0; uniform float seam=0.0; uniform float veins=0.0; uniform float pale=0.0; uniform float wet=0.0; uniform vec3 amb:source_color=vec3(0.0);
void fragment(){
	vec3 c=texture(tex,UV).rgb; vec3 s=texture(signs,UV).rgb;
	float g=dot(c,vec3(.35,.5,.15)); c=mix(c,vec3(g*.92,g*.97,g*1.02),pale);
	c=mix(c,vec3(.022,.018,.030),clamp(s.r*tips*1.15,0.,.97));
	c=mix(c,vec3(.16,.020,.028),clamp(s.g*seam,0.,.95));
	c=mix(c,vec3(.085,.055,.12),clamp(s.b*veins*.85,0.,.8));
	ALBEDO=c; ROUGHNESS=mix(.52,.30,wet); SPECULAR=.42; EMISSION=c*amb;
}
void light(){
	float nl=dot(NORMAL,LIGHT); vec3 w=clamp((nl+vec3(.42,.16,.10))/(1.+vec3(.42,.16,.10)),0.,1.); 
	DIFFUSE_LIGHT+=w*w*mix(vec3(1.),vec3(1.),1.)*ATTENUATION*LIGHT_COLOR/PI;
	vec3 h=normalize(LIGHT+VIEW); float nh=max(dot(NORMAL,h),0.); float f=pow(1.-max(dot(VIEW,h),0.),5.);
	SPECULAR_LIGHT+=(pow(nh,28.)*.22+pow(nh,90.)*.25)*(.35+f)*max(nl,0.)*ATTENUATION*LIGHT_COLOR;
}
