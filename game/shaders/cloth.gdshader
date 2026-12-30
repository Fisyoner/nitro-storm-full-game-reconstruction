shader_type spatial;
render_mode cull_disabled,specular_disabled;
uniform sampler2D tex:source_color,filter_linear_mipmap_anisotropic,repeat_enable; uniform sampler2D nrm:hint_normal,filter_linear_mipmap,repeat_enable;
uniform vec3 tint=vec3(1.0); uniform float snow=0.0; uniform vec3 amb:source_color=vec3(0.0); uniform float bump=1.0; uniform vec4 part=vec4(0.0); // xyz,height: collar pulled aside there
varying vec3 wn; varying vec3 wp;
void vertex(){ wn=normalize((MODEL_MATRIX*vec4(NORMAL,0.)).xyz); wp=VERTEX; }
void fragment(){
	if(part.w>0.0&&wp.y>part.y-.08&&wp.y<part.y+part.w&&distance(wp.xz,part.xz)<.2) discard;
	vec3 c=texture(tex,UV).rgb*tint; float n=texture(tex,UV*2.7+.3).g*.5+texture(tex,wp.xz*3.+wp.y).r*.5;
	float s=smoothstep(.62-snow*.45,.95-snow*.25,wn.y+(n-.4)*.7)*step(.01,snow); c=mix(c,vec3(.78,.83,.90),s*.92);
	ALBEDO=c; ROUGHNESS=.92; NORMAL_MAP=mix(texture(nrm,UV).rgb,vec3(.5,.5,1.),s); NORMAL_MAP_DEPTH=bump; EMISSION=c*amb;
	if(!FRONT_FACING){ NORMAL=-NORMAL; ALBEDO*=.35; }
}
void light(){ float nl=clamp((dot(NORMAL,LIGHT)+.12)/1.12,0.,1.); DIFFUSE_LIGHT+=nl*ATTENUATION*LIGHT_COLOR/PI; }
