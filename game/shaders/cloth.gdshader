shader_type spatial;
render_mode cull_disabled,specular_disabled;
uniform sampler2D tex:source_color,filter_linear_mipmap_anisotropic,repeat_enable; uniform sampler2D nrm:hint_normal,filter_linear_mipmap,repeat_enable;
uniform vec3 tint=vec3(1.0); uniform float snow=0.0; uniform vec3 amb:source_color=vec3(0.0); uniform float bump=1.0; uniform vec4 part=vec4(0.0); // xyz,height: collar pulled aside there
uniform vec4 hole=vec4(0.0); uniform float broken=0.0; varying vec3 gp; // wound: posed position + size
float gh(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }
varying vec3 wn; varying vec3 wp;
void vertex(){ gp=VERTEX; wn=normalize((MODEL_MATRIX*vec4(NORMAL,0.)).xyz); wp=VERTEX; }
void fragment(){
	if(part.w>0.0&&wp.y>part.y-.08&&wp.y<part.y+part.w&&distance(wp.xz,part.xz)<.2) discard;
	vec3 c=texture(tex,UV).rgb*tint; float n=texture(tex,UV*2.7+.3).g*.5+texture(tex,wp.xz*3.+wp.y).r*.5;
	float s=smoothstep(.62-snow*.45,.95-snow*.25,wn.y+(n-.4)*.7)*step(.01,snow); c=mix(c,vec3(.78,.83,.90),s*.92);
	ALBEDO=c; ROUGHNESS=.92; NORMAL_MAP=mix(texture(nrm,UV).rgb,vec3(.5,.5,1.),s); NORMAL_MAP_DEPTH=bump; EMISSION=c*amb;
	if(!FRONT_FACING){ NORMAL=-NORMAL; ALBEDO*=.35; }

	if(hole.w>0.0){ float q=distance(gp,hole.xyz)+(gn(gp*34.0)-.5)*.10*hole.w/.2; float drip=(1.0-smoothstep(.0,.05,abs(gp.x-hole.x)+(gn(vec3(gp.x*60.0,1.0,1.0))-.5)*.05))*step(gp.y,hole.y)*step(hole.y-.34*hole.w/.2,gp.y);
		float s=max(1.0-smoothstep(hole.w*.55,hole.w,q),drip*.9); ALBEDO=mix(ALBEDO,vec3(.17,.006,.006),s); ROUGHNESS=mix(ROUGHNESS,.16,s); float c=1.0-smoothstep(.022,.034,distance(gp,hole.xyz)+(gn(gp*90.0)-.5)*.02); ALBEDO=mix(ALBEDO,vec3(.012,.0,.0),c); EMISSION*=1.0-s; }
	if(broken>0.0){ float v=gn(gp*7.0)*.6+gn(gp*17.0)*.4; if(v<broken) discard; float e=1.0-smoothstep(broken,broken+.07,v); ALBEDO=mix(ALBEDO,vec3(.62,.76,.88),max(e,.35)); ROUGHNESS=.2; EMISSION+=vec3(.05,.08,.11)*e; }
}
void light(){ float nl=clamp((dot(NORMAL,LIGHT)+.12)/1.12,0.,1.); DIFFUSE_LIGHT+=nl*ATTENUATION*LIGHT_COLOR/PI; }
