shader_type canvas_item;
// vignette, film grain, cold frost and hurt tint in one cheap pass
uniform float t=0.0; uniform float dark=0.35; uniform float frost=0.0; uniform vec4 flash=vec4(0.0); uniform float grain=.05;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
void fragment(){
	vec2 q=UV-.5; float v=dot(q,q)*2.0; float n=h(floor(FRAGCOORD.xy*.5)+vec2(t*61.,t*37.))-.5;
	vec3 c=vec3(n>0.0?1.0:0.0); float a=abs(n)*grain*2.0; float vg=clamp(v*v*.9*(.5+dark),0.0,.94);
	c=mix(c,vec3(0.0),vg/(vg+a+.0001)); a=max(a,vg);
	float f=frost*smoothstep(.28,1.0,v+.18*sin(UV.x*40.+sin(UV.y*31.)*2.)*sin(UV.y*37.)); c=mix(c,vec3(.75,.85,.95),f*.8); a=max(a,f*.55);
	c=mix(c,flash.rgb,flash.a); a=max(a,flash.a); COLOR=vec4(c,a);
}
