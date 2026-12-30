shader_type canvas_item;
// Door viewer: brass ring, dirty glass, black around. lid closes the eye.
uniform vec2 size=vec2(1600.,720.); uniform vec2 c=vec2(420.,360.); uniform float r=335.0; uniform float lid=0.0; uniform float t=0.0;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void fragment(){
	vec2 p=UV*size-c; float d=length(p); float a; vec3 col=vec3(0.0);
	float k=d/r; a=smoothstep(.62,1.0,k)*.97; col=mix(vec3(.02,.03,.04),vec3(0.0),k);
	float sm=smoothstep(.0,1.,sin(p.x*.021+p.y*.012)*sin(p.y*.017-p.x*.006)); a=max(a,sm*.06*(1.0-k)); if(k<.9) col+=vec3(.35,.4,.45)*sm*.2*(1.-k);
	if(k>1.0){ a=1.0; float w=(d-r)/46.0; float ang=atan(p.y,p.x); vec3 wood=vec3(.020,.014,.010)*(1.0+.5*h(vec2(floor((p.x)*.5),floor(p.y*.03)))); 
		if(w<1.0){ float b=sin(w*3.1416); float sp=pow(max(cos(ang+2.1),0.0),6.0)+.5*pow(max(cos(ang-.7),0.0),10.0); col=vec3(.17,.105,.045)*b*(.35+1.5*sp)*(0.9+.1*h(p)); } else col=wood*exp(-(w-1.0)*.28); }
	float y=abs(p.y)/r; if(k<=1.0&&y>1.02-lid*1.05){ a=1.0; col=vec3(.006,.003,.003); }
	COLOR=vec4(col,a);
}
