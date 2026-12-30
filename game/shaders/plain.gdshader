shader_type spatial;
render_mode cull_disabled;
uniform sampler2D tex:source_color,filter_linear_mipmap; uniform vec3 tint=vec3(1.0); uniform float rough=.5; uniform float metal=0.0; uniform vec3 amb:source_color=vec3(0.0); uniform float gums=0.0;
uniform vec4 hole=vec4(0.0); uniform float broken=0.0; varying vec3 gp; // wound: posed position + size
float gh(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }
void vertex(){ gp=VERTEX; }
void fragment(){ vec3 c=texture(tex,UV).rgb*tint; float red=smoothstep(.08,.25,c.r-c.g); c=mix(c,vec3(.012,.010,.014),red*gums*.96); c=mix(c,c*vec3(1.7,1.85,2.15),(1.-red)*gums); ALBEDO=c; ROUGHNESS=rough; METALLIC=metal; EMISSION=c*amb; 
	if(hole.w>0.0){ float q=distance(gp,hole.xyz)+(gn(gp*34.0)-.5)*.10*hole.w/.2; float drip=(1.0-smoothstep(.0,.05,abs(gp.x-hole.x)+(gn(vec3(gp.x*60.0,1.0,1.0))-.5)*.05))*step(gp.y,hole.y)*step(hole.y-.34*hole.w/.2,gp.y);
		float s=max(1.0-smoothstep(hole.w*.55,hole.w,q),drip*.9); ALBEDO=mix(ALBEDO,vec3(.17,.006,.006),s); ROUGHNESS=mix(ROUGHNESS,.16,s); float c=1.0-smoothstep(.022,.034,distance(gp,hole.xyz)+(gn(gp*90.0)-.5)*.02); ALBEDO=mix(ALBEDO,vec3(.012,.0,.0),c); EMISSION*=1.0-s; }
	if(broken>0.0){ float v=gn(gp*7.0)*.6+gn(gp*17.0)*.4; if(v<broken) discard; float e=1.0-smoothstep(broken,broken+.07,v); ALBEDO=mix(ALBEDO,vec3(.62,.76,.88),max(e,.35)); ROUGHNESS=.2; EMISSION+=vec3(.05,.08,.11)*e; }
}
