class_name Gore extends Node3D
## Blood and ice: stains that stay until cleaned, flying pieces, shoe prints. Setting `gore` 0 switches it off.
var h:House; var bits:Array=[]; var steps:=0; var walked:=0.; var foot:=1; var prints:Array=[]
static func T(n:String)->Texture2D: return load("res://fx/%s.png"%n)
static func real()->bool: return int(Game.conf.gore)==2
static func on()->bool: return bool(Game.conf.gore)
func quad(tex:String,p:Vector3,n:Vector3,sz:float,spin:float,cold:=false,parent:Node=self)->ShaderMaterial:
	var m:=MeshInstance3D.new(); var q:=QuadMesh.new(); q.size=Vector2(sz,sz); m.mesh=q; var k:=ShaderMaterial.new(); k.shader=load("res://shaders/frost.gdshader" if cold else "res://shaders/decal.gdshader"); k.set_shader_parameter("tex",T(tex)); if cold: k.set_shader_parameter("lit",1. if Game.s.phase=="day" else .45)
	m.material_override=k; parent.add_child(m); m.position=p
	if absf(n.y)>.9: m.basis=Basis(Vector3.UP,spin)*Basis(Vector3.RIGHT,-PI/2)
	else: m.basis=Basis(Vector3.UP,atan2(n.x,n.z))*Basis(Vector3.BACK,spin)
	m.set_meta("room",h.room_at(p-n*.1 if absf(n.y)<.5 else p)); return k
## where a line from `a` along `d` leaves the room: [point, inward normal]
func wall(a:Vector3,d:Vector3)->Array:
	var r:Array=House.ROOMS.get(h.room_at(a),[0.,3.,0.,8.6]); var best:=99.; var n:=Vector3.ZERO
	for q in [[d.x,(r[1]-a.x),Vector3.LEFT],[d.x,(r[0]-a.x),Vector3.RIGHT],[d.z,(-r[2]-a.z),Vector3.FORWARD],[d.z,(-r[3]-a.z),Vector3.BACK]]:
		if absf(q[0])>.001 and q[1]/q[0]>.0 and q[1]/q[0]<best: best=q[1]/q[0]; n=q[2]
	return [a+d*best+n*.03,n]
## one record per killing; saved with the run. kind: 0 blood, 1 ice
func mark(id:String,at:Vector3,dir:Vector3,floor_:Vector3,kind:int)->Dictionary:
	var w:=wall(at,dir); var e:={"id":id,"k":kind,"day":Game.s.day,"w":[w[0].x,w[0].y,w[0].z],"n":[w[1].x,w[1].y,w[1].z],"f":[floor_.x,floor_.z],"r":randi()%997}
	if not Game.s.has("stains"): Game.s.stains=[]
	Game.s.stains.append(e); return e
func paint(e:Dictionary,fresh:=false)->void:
	if real() and int(e.k)==0: paint_real(e,fresh); return
	var cold:bool=int(e.k)==1; var n:=Vector3(e.n[0],e.n[1],e.n[2]); var p:=Vector3(e.w[0],e.w[1],e.w[2]); var side:=n.cross(Vector3.UP); var r:=RandomNumberGenerator.new(); r.seed=int(e.r); var g:=Node3D.new(); g.set_meta("id",e.id); add_child(g); var age:=clampf((Game.s.day-int(e.day))*.4,0.,1.)
	var L:=[]
	L.append([quad("splat%d"%(int(e.r)%3),p,n,1.65,0.,cold,g),.12]); L.append([quad("splat%d"%((int(e.r)+1)%3),p+side*r.randf_range(.35,.6)+Vector3(0,r.randf_range(-.1,.35),0)+n*.004,n,.95,0.,cold,g),.2]); L.append([quad("splat%d"%((int(e.r)+2)%3),p-side*r.randf_range(.3,.6)+Vector3(0,r.randf_range(-.4,.1),0)+n*.007,n,.8,0.,cold,g),.25])
	var f:=Vector3(e.f[0],.022,e.f[1]); L.append([quad("pool%d"%(int(e.r)%2),f,Vector3.UP,1.75,r.randf()*TAU,cold,g),3.6]); L.append([quad("splat%d"%(int(e.r)%3),f+Vector3(r.randf_range(-.5,.5),.004,r.randf_range(-.5,.5)),Vector3.UP,1.2,r.randf()*TAU,cold,g),.3])
	for q in L:
		q[0].set_shader_parameter("old",0. if cold else age)
		if fresh: q[0].set_shader_parameter("grow",.05); create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT).tween_property(q[0],"shader_parameter/grow",1.,q[1])
## realistic stain: absorption + a wet layer; `flow` lets it run down / creep outwards
func stain(tex:String,p:Vector3,n:Vector3,sz:float,spin:float,g:Node,secs:float,age:float,fresh:bool)->void:
	var k:=quad(tex,p,n,sz,spin,false,g); var m:MeshInstance3D=g.get_child(-1); k.shader=load("res://shaders/blood.gdshader"); k.set_shader_parameter("old",age)
	var w:=ShaderMaterial.new(); w.shader=load("res://shaders/wet.gdshader"); w.set_shader_parameter("tex",T(tex)); w.set_shader_parameter("wet",1.-age); w.set_shader_parameter("lit",.8 if Game.s.phase=="day" else .5); w.render_priority=1; k.next_pass=w
	if fresh: m.create_tween().tween_method(func(f:float): k.set_shader_parameter("flow",f); w.set_shader_parameter("flow",f),.02,1.,secs).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
func paint_real(e:Dictionary,fresh:bool)->void:
	var n:=Vector3(e.n[0],e.n[1],e.n[2]); var p:=Vector3(e.w[0],e.w[1],e.w[2]); var r:=int(e.r); var g:=Node3D.new(); g.set_meta("id",e.id); add_child(g); var age:=clampf((Game.s.day-int(e.day))*.45,0.,1.)
	stain("real_w%d"%(r%3),p+Vector3(0,-.22,0),n,1.9,0.,g,9.,age,fresh)
	var f:=Vector3(e.f[0],.022,e.f[1]); stain("real_p%d"%(r%2),f,Vector3.UP,1.75,r*.37,g,14.,age,fresh)
func redraw()->void:
	for c in get_children(): c.queue_free()
	bits.clear(); prints.clear(); steps=0
	if on(): for e in Game.s.get("stains",[]): paint(e)
func clean(id:String)->void:
	Game.s.stains=Game.s.stains.filter(func(e): return e.id!=id)
	for c in get_children(): if c.get_meta("id","")==id: c.queue_free()
	Game.save()
## chunks that fly, bounce once or twice and stay on the floor
func burst(at:Vector3,dir:Vector3,cold:bool,n:=26)->void:
	var k:=StandardMaterial3D.new(); k.roughness=.18; k.albedo_color=Color(.72,.84,.93) if cold else (Color(.16,.004,.004) if real() else Color(.27,.012,.014)); k.metallic_specular=.8; k.emission_enabled=true; k.emission=Color(.05,.07,.09) if cold else Color(.03,.001,.001)
	for i in n:
		var m:=MeshInstance3D.new(); m.layers=2
		if cold: var b:=PrismMesh.new(); b.size=Vector3(randf_range(.015,.05),randf_range(.05,.15),randf_range(.008,.02)); m.mesh=b
		else: var b:=SphereMesh.new(); b.radial_segments=7; b.rings=4; b.radius=randf_range(.004,.011) if real() else randf_range(.008,.030); b.height=b.radius*randf_range(1.2,2.6); m.mesh=b
		m.material_override=k; add_child(m); m.global_position=at+Vector3(randf_range(-.1,.1),randf_range(-.12,.12),randf_range(-.1,.1)); m.rotation=Vector3(randf(),randf(),randf())*TAU; var v:=(dir*randf_range(-.9,1.8)+Vector3(randf_range(-1.6,1.6),randf_range(.4,3.4),randf_range(-1.6,1.6)))*(1.25 if cold else 1.)
		bits.append([m,v,Vector3(randf_range(-9,9),randf_range(-9,9),0),0])
	for spec in ([[150,.030,2.8,Color(.93,.97,1.,.9),1.6],[36,.24,.9,Color(.85,.92,1.,.22),2.4]] if cold else ([[260,.014,3.6,Color(.20,.004,.004,.95),1.2],[22,.26,1.3,Color(.20,.006,.006,.22),.7]] if real() else [[170,.026,3.0,Color(.36,.008,.008,.95),1.2],[26,.20,1.0,Color(.30,.01,.01,.30),.9]])):
		var b:=CPUParticles3D.new(); b.amount=spec[0]; b.one_shot=true; b.explosiveness=.97; b.lifetime=spec[4]; b.spread=58.; b.direction=(dir+Vector3(0,.35,0)).normalized(); b.initial_velocity_min=spec[2]*.25; b.initial_velocity_max=spec[2]; b.gravity=Vector3(0,-5.5 if spec[1]<.1 else -.4,0); b.scale_amount_min=.4; b.scale_amount_max=1.7
		var q:=QuadMesh.new(); q.size=Vector2(spec[1],spec[1]); var mt:=StandardMaterial3D.new(); mt.shading_mode=0; mt.transparency=1; mt.albedo_texture=House.soft(24,.7 if spec[1]<.1 else 1.6); mt.albedo_color=spec[3]; mt.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES; q.material=mt; b.mesh=q; add_child(b); b.global_position=at; b.emitting=true; get_tree().create_timer(4.).timeout.connect(b.queue_free)
func _process(d:float)->void:
	d=minf(d,.05)
	for b in bits:
		if b[3]>2 or not is_instance_valid(b[0]): continue
		var m:MeshInstance3D=b[0]; b[1].y-=9.*d; var p:Vector3=m.global_position+b[1]*d; m.rotation+=b[2]*d
		if not h.free_(p.x,-p.z,.02) and p.y>.5: b[1].x*=-.2; b[1].z*=-.2; p.x=m.global_position.x; p.z=m.global_position.z
		if p.y<.025: p.y=.025; b[1]=Vector3(b[1].x*.35,-b[1].y*.28,b[1].z*.35); b[2]*=.3; b[3]+=1
		m.global_position=p
## leave red shoe prints after stepping through a pool
func walk(p:Vector3,yaw:float,moved:float)->void:
	if not on(): return
	for e in Game.s.get("stains",[]):
		if int(e.k)==0 and Vector2(p.x-e.f[0],p.z-e.f[1]).length()<.55: 
			if steps<8: Snd.play("splat",-19,1.4)
			steps=16
	if steps<=0: return
	walked+=moved
	if walked>.62:
		walked=0.; foot=-foot; steps-=1; var q:=p+Vector3(cos(yaw),0,-sin(yaw))*.09*foot; var k:=quad("print",Vector3(q.x,.018,q.z),Vector3.UP,.30,yaw); var f:=1.-steps/16.; k.set_shader_parameter("thin",Vector3(.62,.05,.035).lerp(Vector3.ONE*.95,f)); k.set_shader_parameter("thick",Vector3(.3,.02,.02).lerp(Vector3.ONE*.9,f)); prints.append(get_child(-1))
		if prints.size()>40: prints.pop_front().queue_free()
