shader_type spatial;
uniform sampler2D tex:source_color,filter_linear_mipmap; uniform float blown=0.0; uniform float blood=0.0; uniform float milk=0.0; uniform vec3 amb:source_color=vec3(0.0);
void fragment(){
	vec2 a=UV-vec2(.705,.295),b=UV-vec2(.289,.707); vec2 d=dot(a,a)<dot(b,b)?a:b; float r=length(d); float an=atan(d.y,d.x);
	vec3 c=texture(tex,UV).rgb; float white=smoothstep(.105,.13,r);
	c=mix(c,c*vec3(1.05,.50,.44),white*blood*(.55+.45*sin(an*17.+r*60.)*sin(an*7.)));
	c=mix(c,vec3(.55,.60,.62),(1.-white)*milk*.85);
	float R=mix(.034,.121,blown); c=mix(vec3(.004),c,smoothstep(R-.008,R+.010+.01*blown*sin(an*13.),r));
	ALBEDO=c*.82; ROUGHNESS=.06; SPECULAR=.7; EMISSION=c*amb;
}
