class_name House extends Node3D
## Loads the baked house, drives its light groups, visibility, collision, weather and people in seats.
const ROOMS:={"hall":[0.,3.,0.,8.6],"living":[3.16,9.2,0.,5.],"kitchen":[3.16,7.,5.16,8.6],"storage":[7.16,9.2,5.16,8.6],"bedroom":[-4.2,-.16,0.,4.],"guest":[-4.2,-.16,4.16,8.6]}
const PORTALS:=[["hall","living",3.08,2.7,"x"],["hall","kitchen",3.08,6.65,"x"],["bedroom","hall",-.08,1.95,"x"],["guest","hall",-.08,5.95,"x"],["kitchen","storage",7.08,6.75,"x"]]
## x, depth(north), yaw, seat height
const SLOTS:=[[4.72,.60,180,.44],[8.55,1.55,-90,.44],[4.22,6.36,95,.47],[3.92,4.08,35,.44],[-3.12,5.35,90,.46],[5.50,.60,180,.44],[5.56,6.83,-88,.47],[-2.02,7.5,-90,.46],[-.62,4.62,-60,.47]]
const BULBS:=[["hall",1.5,2.2,2.2],["hall",1.5,6.3,2.2],["living",6.,2.4,1.95],["kitchen",4.95,6.7,1.95],["storage",8.1,6.8,2.2],["bedroom",-2.2,1.6,2.1],["guest",-2.4,7.6,1.4]]
var arch:={}; var props:={}; var blocks:Array=[]; var E:=1.; var F:=1.; var D:=0.; var flick:=1.; var fire:=1.; var _t:=0.; var _fl:=0.
var omni:={}; var fire_l:OmniLight3D; var porch_l:SpotLight3D; var fill:OmniLight3D; var snowp:CPUParticles3D; var env:Environment; var outside:Node3D; var fir_m:Array=[]; var ground:ShaderMaterial; var people:={}; var bulbs:Array=[]; var glow:Array=[]; var torch:SpotLight3D; var info:={}; var snow_m:ShaderMaterial; var dayf:=0.; var gore:Gore
static func v(x:float,n:float,h:=0.)->Vector3: return Vector3(x,h,-n)
func _ready()->void:
	info=JSON.parse_string(FileAccess.get_file_as_string("res://house/house.json")); blocks=JSON.parse_string(FileAccess.get_file_as_string("res://house/blocks.json"))
	var sc:=Vector3(info.scale[0],info.scale[1],info.scale[2]); var sh:Shader=load("res://shaders/house.gdshader"); var lm:Texture2D=load("res://house/lightmap.png"); var white:=_white(); var mats:={}
	var root:Node3D=load("res://house/house.glb").instantiate(); add_child(root)
	for m in root.find_children("*","MeshInstance3D",true,false):
		var n:=String(m.name); var is_a:=n.begins_with("arch_"); (arch if is_a else props)[n.get_slice("_",1)]=m; m.layers=1
		for i in m.mesh.get_surface_count():
			var k:String=m.mesh.surface_get_material(i).resource_name
			if not mats.has(k):
				var r:=ShaderMaterial.new(); r.shader=sh; r.set_shader_parameter("scale",sc); r.set_shader_parameter("use_lm",is_a); r.set_shader_parameter("lm",lm)
				if is_a: r.set_shader_parameter("tex",load("res://house/tex/a_%s.jpg"%k.trim_prefix("A_").get_slice(".",0)) if not ResourceLoader.exists("res://house/tex/a_%s.jpg"%k.trim_prefix("A_")) else load("res://house/tex/a_%s.jpg"%k.trim_prefix("A_")))
				else:
					var t=info.tex.get(k)
					if t is String: r.set_shader_parameter("tex",load("res://house/tex/"+t))
					else: r.set_shader_parameter("tex",white); var c:Array=t if t is Array else [.4,.4,.4]; r.set_shader_parameter("tint",Vector3(c[0],c[1],c[2]))
				mats[k]=r
				if "snow_02" in k: r.set_shader_parameter("open_",1.); snow_m=r
			m.set_surface_override_material(i,mats[k])
	for b in BULBS:
		var o:=OmniLight3D.new(); o.position=v(b[1],b[2],b[3]); o.omni_range=5.5; o.light_cull_mask=2; o.light_specular=.6; add_child(o); omni[b[0]+str(b[1])]=[o,b[0]]
	fire_l=OmniLight3D.new(); fire_l.position=v(7.9,3.6,.6); fire_l.omni_range=5.; fire_l.light_cull_mask=2; add_child(fire_l)
	fill=OmniLight3D.new(); fill.omni_range=4.; fill.light_cull_mask=2; fill.light_energy=0.; add_child(fill)
	porch_l=SpotLight3D.new(); porch_l.position=Vector3(2.25,2.25,.55); porch_l.spot_range=7.; porch_l.spot_angle=62.; porch_l.light_cull_mask=2; porch_l.light_color=Color(1,.74,.46); add_child(porch_l); porch_l.look_at(Vector3(1.45,1.35,1.25)); porch_l.shadow_enabled=Game.conf.quality>=1; porch_l.shadow_bias=.03
	torch=SpotLight3D.new(); torch.spot_range=9.; torch.spot_angle=30.; torch.light_cull_mask=2; torch.light_color=Color(.86,.93,1.); add_child(torch)
	_bulb(v(1.5,2.0,2.33),.045); _bulb(v(1.5,6.3,2.33),.045); _bulb(v(8.1,6.8,2.33),.04); _bulb(v(-2.2,1.6,2.28),.045); _bulb(Vector3(2.35,1.93,.47),.05)
	_halo(v(8.12,3.98,.42),.55,Color(1,.42,.12),"F"); _halo(v(-1.95,3.68,.80),.16,Color(1,.55,.2),"F"); _halo(v(-2.55,8.25,.80),.16,Color(1,.55,.2),"F"); _halo(Vector3(2.35,1.93,.5),.3,Color(1,.7,.4),"E")
	for b in [[1.5,2.,2.33],[1.5,6.3,2.33],[-2.2,1.6,2.28],[8.1,6.8,2.33]]: _halo(v(b[0],b[1],b[2]),.4,Color(1,.7,.4),"E")
	gore=Gore.new(); gore.h=self; add_child(gore); _outside(); set_light(1,1,0)
func _white()->ImageTexture: var i:=Image.create(4,4,false,Image.FORMAT_RGB8); i.fill(Color.WHITE); return ImageTexture.create_from_image(i)
static func soft(n:=64,p:=2.)->ImageTexture:
	var i:=Image.create(n,n,false,Image.FORMAT_RGBA8)
	for y in n: for x in n: var d:=Vector2(x-n/2.+.5,y-n/2.+.5).length()/(n/2.); i.set_pixel(x,y,Color(1,1,1,pow(clampf(1.-d,0,1),p)))
	return ImageTexture.create_from_image(i)
func _bulb(p:Vector3,r:float)->void:
	var m:=MeshInstance3D.new(); var s:=SphereMesh.new(); s.radius=r; s.height=r*2.3; s.radial_segments=10; s.rings=6; m.mesh=s; var k:=StandardMaterial3D.new(); k.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED; m.material_override=k; m.position=p; add_child(m); bulbs.append(k)
func _halo(p:Vector3,r:float,c:Color,g:String)->void:
	var m:=MeshInstance3D.new(); var q:=QuadMesh.new(); q.size=Vector2(r,r)*2.; m.mesh=q; var k:=StandardMaterial3D.new(); k.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED; k.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA; k.blend_mode=BaseMaterial3D.BLEND_MODE_ADD; k.billboard_mode=BaseMaterial3D.BILLBOARD_ENABLED; k.albedo_texture=soft(); k.albedo_color=c; m.material_override=k; m.position=p; add_child(m); glow.append([k,c,g,m])
func _outside()->void:
	outside=Node3D.new(); add_child(outside)
	ground=ShaderMaterial.new(); ground.shader=load("res://shaders/ground.gdshader")
	var g:=MeshInstance3D.new(); var pm:=PlaneMesh.new(); pm.size=Vector2(90,90); g.mesh=pm; g.position=Vector3(2,-.45,0); g.material_override=ground; outside.add_child(g)
	var r:=RandomNumberGenerator.new(); r.seed=11
	for k in 3:
		var mm:=MultiMesh.new(); mm.transform_format=MultiMesh.TRANSFORM_3D; var am:=ArrayMesh.new(); var q:=QuadMesh.new(); q.size=Vector2(3.4,6.2); q.center_offset=Vector3(0,3.1,0); mm.mesh=q; mm.instance_count=26
		for i in 26:
			var a:=r.randf()*TAU; var d:=r.randf_range(9.,24.); var p:=Vector3(2.+cos(a)*d*1.15,-.6,-4.+sin(a)*d)
			if p.z>0. and absf(p.x-1.5)<2.6: p.x+=4.5*signf(p.x-1.5+.01)
			var s:=r.randf_range(.8,1.5); mm.set_instance_transform(i,Transform3D(Basis(Vector3.UP,atan2(2.-p.x,-4.-p.z)).scaled(Vector3(s,s,s)),p))
		var mi:=MultiMeshInstance3D.new(); mi.multimesh=mm; var m:=ShaderMaterial.new(); m.shader=load("res://shaders/fir.gdshader"); m.set_shader_parameter("tex",load("res://house/tex/fir%d.png"%k)); mi.material_override=m; fir_m.append(m); outside.add_child(mi)
	snowp=CPUParticles3D.new(); snowp.amount=[90,170,260][int(Game.conf.quality)]; snowp.lifetime=3.2; snowp.preprocess=3.; snowp.emission_shape=CPUParticles3D.EMISSION_SHAPE_BOX; snowp.emission_box_extents=Vector3(4.5,.6,3.); snowp.position=Vector3(2.6,3.6,3.4); snowp.direction=Vector3(-1,-.9,.05); snowp.spread=16.; snowp.gravity=Vector3(0,-.4,0); snowp.initial_velocity_min=1.6; snowp.initial_velocity_max=3.2; snowp.scale_amount_min=.5; snowp.scale_amount_max=1.6
	var qm:=QuadMesh.new(); qm.size=Vector2(.028,.028); var km:=StandardMaterial3D.new(); km.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED; km.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA; km.albedo_texture=soft(32,1.); km.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES; km.vertex_color_use_as_albedo=true; qm.material=km; snowp.mesh=qm; outside.add_child(snowp)
## electric, fire, daylight 0..1
func set_light(e:float,f:float,d:float)->void: E=e; F=f; dayf=d
func fog()->Color: return Color(.018,.025,.040).lerp(Color(.50,.55,.62),dayf)
func _process(dt:float)->void:
	_t+=dt; D=move_toward(D,dayf,dt); _fl-=dt
	if _fl<0.: _fl=randf_range(.05,.16) if randf()<.25 else randf_range(1.5,7.); flick=randf_range(.45,.8) if _fl<.2 else 1.
	fire=lerpf(fire,.8+.22*sin(_t*9.)+.16*sin(_t*23.7)+randf()*.12,.25); var e:=E*flick; var f:=F*fire; var b:float=.75+Game.conf.bright*.6
	RenderingServer.global_shader_parameter_set("kE",Vector3(1.,.66,.36)*e*b*7.5); RenderingServer.global_shader_parameter_set("kF",Vector3(1.,.40,.12)*f*b*11.); RenderingServer.global_shader_parameter_set("kD",Vector3(.62,.78,1.)*D*b*6.); RenderingServer.global_shader_parameter_set("kA",Vector3(.010,.013,.020)*(1.+D*3.)*b*b)
	for k in omni: var o:OmniLight3D=omni[k][0]; var g:bool=omni[k][1]=="guest"; o.light_color=Color(1,.55,.25) if g else Color(1,.72,.44).lerp(Color(.7,.84,1.),D*.6); o.light_energy=((F*.55*fire) if g else (e*1.5))+D*.75; o.visible=o.light_energy>.02
	fire_l.light_color=Color(1,.45,.16); fire_l.light_energy=f*1.6; fire_l.visible=F>.02; porch_l.light_energy=(e*(.62 if dayf<.5 else .5))
	for m in bulbs: m.albedo_color=Color(1,.82,.55)*(.1+e*1.2)
	for g in glow: g[0].albedo_color=g[1]*((e if g[2]=="E" else f)*.55)
	var fc:=fog(); var fv:=Vector3(fc.r,fc.g,fc.b); ground.set_shader_parameter("fogc",fv); ground.set_shader_parameter("tint",Vector3(.075,.095,.14).lerp(Vector3(.66,.71,.78),D)); snow_m.set_shader_parameter("fogc",fv); snow_m.set_shader_parameter("far_",Vector3(.075,.095,.14).lerp(Vector3(.66,.71,.78),D)); ground.set_shader_parameter("lamp",Vector3(1.3,.85,.42)*e*(1.-D)); ground.set_shader_parameter("dens",.10)
	for m in fir_m: m.set_shader_parameter("fogc",fv); m.set_shader_parameter("tint",Vector3(.08,.10,.14).lerp(Vector3(.62,.66,.72),D)); m.set_shader_parameter("dens",.075)
	snowp.mesh.material.albedo_color=Color(.75,.72,.70,.75).lerp(Color(.95,.97,1.,.9),D)*Color(1,1,1,1) if E>.1 or D>.1 else Color(.2,.24,.3,.6)
	if env: env.background_color=fc
func torch_at(c:Camera3D,on:float)->void:
	var p:=c.global_position+c.global_basis*Vector3(.12,-.12,0); var d:=-c.global_basis.z
	RenderingServer.global_shader_parameter_set("torch_pos",p); RenderingServer.global_shader_parameter_set("torch_dir",d); RenderingServer.global_shader_parameter_set("torch_on",on); torch.global_position=p; torch.global_basis=c.global_basis; torch.light_energy=on*3.; torch.visible=on>0.
# ---- visibility
func room_at(p:Vector3)->String:
	for r in ROOMS: var a:Array=ROOMS[r]; if p.x>=a[0]-.09 and p.x<=a[1]+.09 and -p.z>=a[2]-.09 and -p.z<=a[3]+.09: return r
	return "porch"
func cull(c:Camera3D)->void:
	var r:=room_at(c.global_position); var vis:={r:true}
	if r=="porch": vis={"porch":true}
	else: _see(c,r,vis,0)
	for k in arch: arch[k].visible=vis.has(k) or k=="porch"
	for k in props:
		props[k].visible=vis.has(k); props[k].lod_bias=1. if k==r else .16   # rooms seen through a doorway use coarse meshes
	for id in people: people[id].visible=vis.has(people[id].get_meta("room",""))
	outside.visible=true
	for g in gore.get_children(): if g.has_meta("id"): g.visible=vis.has(g.get_child(0).get_meta("room")) if g.get_child_count() else true
func _see(c:Camera3D,r:String,vis:Dictionary,depth:int)->void:
	for p in PORTALS:
		var o:String=p[1] if p[0]==r else (p[0] if p[1]==r else "")
		if o=="" or vis.has(o): continue
		var seen:=false; var q:=v(p[2],p[3],1.1); if c.global_position.distance_to(q)<1.6: seen=true
		for z in [-.5,.5]: for y in [.0,1.,2.]: if c.is_position_in_frustum(q+Vector3(0,y-1.1,z)): seen=true
		if seen: vis[o]=true; if depth<1: _see(c,o,vis,depth+1)
# ---- collision in plan: rooms joined by doorways, furniture boxes
func free_(x:float,n:float,r:=.24)->bool:
	var ok:=false
	for k in ROOMS: var a:Array=ROOMS[k]; if x>=a[0]+r and x<=a[1]-r and n>=a[2]+r and n<=a[3]-r: ok=true; break
	if not ok:
		for p in PORTALS: if absf(x-p[2])<=.08+r+.02 and absf(n-p[3])<=.45-r*.7: ok=true; break
	if not ok: return false
	for b in blocks:
		var cx:=clampf(x,b[0],b[2]); var cy:=clampf(n,b[1],b[3]); if (x-cx)*(x-cx)+(n-cy)*(n-cy)<r*r*.8: return false
	return true
func move(p:Vector3,d:Vector3)->Vector3:
	if free_(p.x+d.x,-(p.z+d.z)): return p+d
	if free_(p.x+d.x,-p.z): return p+Vector3(d.x,0,0)
	if free_(p.x,-(p.z+d.z)): return p+Vector3(0,0,d.z)
	return p
# ---- people
func seat(id:String,slot:int,dead:=false,how:="")->Person:
	var p:Person=people.get(id)
	if not p: p=Person.new().setup(Db.V[id].model); add_child(p); people[id]=p; for m in p.find_children("*","MeshInstance3D",true,false): m.layers=2
	var s:Array=SLOTS[slot]; p.rotation_degrees=Vector3(0,s[2],0); p.position=v(s[0],s[1]); p.set_meta("slot",slot); p.set_meta("room",room_at(p.position)); p.signs(Game.visual(id)); p.snow(0.); p.ambient(Color(.05,.055,.07))
	if dead and Gore.on(): p.wound=.21 if how in["shot","axe"] else 0.; p.shatter(.47 if how=="ice" else 0.)
	if dead:   # on its back, along the front of the furniture
		var fw:=p.basis.z; var sd:=p.basis.x; p.position+=fw*.92+sd*.85; p.rotation_degrees=Vector3(-90,s[2]+90,0); p.position.y=.13; p.die(); p.signs({"pale":.8,"veins":.6})
	else: p.position.y=s[3]-.47; p.play("sit",0.)
	return p
func unseat(id:String)->void:
	if people.has(id): people[id].queue_free(); people.erase(id)
## final resting transform of whoever sat in this slot
func lying(slot:int)->Transform3D:
	var s:Array=SLOTS[slot]; var b:=Basis(Vector3.UP,deg_to_rad(s[2])); return Transform3D(Basis.from_euler(Vector3(-PI/2,deg_to_rad(s[2]+90.),0)),v(s[0],s[1],.13)+b.z*.92+b.x*.85)
func refresh()->void:
	for b in Game.s.bodies:   # night killings leave their own mess
		if b.get("how","") in["axe","ice"] and not b.get("mark",false):
			b.mark=true; var s:Array=SLOTS[int(b.slot)]; var bz:=Basis(Vector3.UP,deg_to_rad(s[2])).z; var l:=lying(int(b.slot)); gore.mark(b.id,v(s[0],s[1],1.15),-bz,l.origin+l.basis.y*1.15,0 if b.how=="axe" else 1)
	gore.redraw()
	var want:={}; for g in Game.s.guests: want[g.id]=[int(g.slot),false]
	for b in Game.s.bodies: want[b.id]=[int(b.slot),true,b.get("how","")]
	for id in people.keys(): if not want.has(id) or people[id].dead!=want[id][1]: unseat(id)
	for id in want: seat(id,want[id][0],want[id][1],want[id][2] if want[id].size()>2 else "")
