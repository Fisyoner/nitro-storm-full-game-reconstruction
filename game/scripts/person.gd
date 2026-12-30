class_name Person extends Node3D
## One visitor: model, materials, visible signs, clips, face.
var id:=""; var info:={}; var mats:={}; var ap:AnimationPlayer; var face:MeshInstance3D; var body:MeshInstance3D; var skel:Skeleton3D
var talking:=0.0; var expr:={}; var _blink:=2.0; var _bv:=0.0; var clip:=""; var dead:=false; var stare:=false; var _t:=0.0
static var _sh:={}
static func sh(n:String)->Shader:
	if not _sh.has(n): _sh[n]=load("res://shaders/%s.gdshader"%n)
	return _sh[n]
static func tx(n:String)->Texture2D: return load("res://chars/tex/"+n)
func setup(cid:String)->Person:
	id=cid; info=JSON.parse_string(FileAccess.get_file_as_string("res://chars/%s.json"%cid))
	var m:Node3D=load("res://chars/%s.glb"%cid).instantiate(); add_child(m)
	ap=m.find_children("*","AnimationPlayer",true,false)[0]; skel=m.find_children("*","Skeleton3D",true,false)[0]
	for a in ap.get_animation_list(): ap.get_animation(a).loop_mode=Animation.LOOP_LINEAR if a!="dead" else Animation.LOOP_NONE
	for mi in m.find_children("*","MeshInstance3D",true,false):
		if String(mi.name).begins_with("Face"): face=mi
		else: body=mi
		mi.extra_cull_margin=1.0
		for s in mi.mesh.get_surface_count():
			var n:String=mi.mesh.surface_get_material(s).resource_name.get_slice(".",0); mi.set_surface_override_material(s,mat(n))
	return self
func mat(n:String)->ShaderMaterial:
	if mats.has(n): return mats[n]
	var d:Dictionary=info.mats.get(n,{"c":[.3,.3,.3]}); var r:=ShaderMaterial.new(); var c:Array=d.c
	match n:
		"skin": r.shader=sh("skin"); r.set_shader_parameter("signs",tx("signs.png"))
		"eye": r.shader=sh("eye")
		"hair","brow","lash": r.shader=sh("hair"); r.set_shader_parameter("cut",.35 if n=="hair" else .28)
		"teeth","tongue","metal","shoes": r.shader=sh("plain"); r.set_shader_parameter("metal",.8 if n=="metal" else 0.); r.set_shader_parameter("rough",.3 if n in["teeth","metal"] else .6)
		_: r.shader=sh("cloth"); r.set_shader_parameter("nrm",tx(d.n) if d.has("n") else null); 
	if d.has("t"): r.set_shader_parameter("tex",tx(d.t))
	var v:=Vector3(c[0],c[1],c[2]); var worn:=n in["coat","hat","scarf","skirt"]
	if worn: v=v.lerp(Vector3.ONE*v.dot(Vector3(.3,.55,.15)),.62)
	r.set_shader_parameter("tint",v*(2.0 if worn else 1.4)); mats[n]=r; return r
func p(n:String,k:String,v)->void:
	if mats.has(n): mats[n].set_shader_parameter(k,v)
func signs(s:Dictionary)->void:
	p("eye","blown",s.get("eyes",0.)); p("eye","blood",s.get("blood",0.)); p("skin","tips",s.get("hands",0.)); p("skin","seam",s.get("neck",0.)); p("skin","veins",s.get("veins",0.)); p("teeth","gums",s.get("teeth",0.)); p("tongue","gums",s.get("teeth",0.)); p("skin","pale",s.get("pale",0.))
func ambient(c:Color)->void:
	for m in mats.values(): m.set_shader_parameter("amb",c)
func snow(v:float)->void:
	for k in ["coat","hat","scarf","skirt","hair","outfit"]: p(k,"snow",v*(.4 if k=="outfit" else 1.))
func play(c:String,fade:=.5)->void:
	if clip==c or not ap: return
	clip=c; ap.play(c,fade); if c!="dead": ap.seek(randf()*2.,false)
func shape(n:String,v:float)->void:
	if face: var i:=face.find_blend_shape_by_name(n); if i>=0: face.set_blend_shape_value(i,v)
func eye_pos()->Vector3: return global_transform*bone("head",Vector3(0,float(info.eye[0])-_rest_head(),float(info.eye[1])))
func _rest_head()->float: return skel.get_bone_global_rest(skel.find_bone("head")).origin.y
func bone(n:String,off:=Vector3.ZERO)->Vector3: return skel.get_bone_global_pose(skel.find_bone(n)).origin+off
func _process(d:float)->void:
	if wound>0. and skel: var w:=bone("spine_03",Vector3(0,.02,0))+skel.get_bone_global_pose(skel.find_bone("spine_03")).basis*Vector3(0,0,.0)+_fw(); for m in mats.values(): m.set_shader_parameter("hole",Vector4(w.x,w.y,w.z,wound))
	if not face or dead: return
	_t+=d; _blink-=d
	if _blink<0.: _blink=randf_range(1.8,5.5) if not stare else 60.; _bv=1.
	_bv=maxf(0.,_bv-d*7.); shape("blink",clampf(sin(_bv*PI)*1.15,0,1))
	talking=maxf(0.,talking-d)
	var o:=0.
	if talking>0.: o=clampf(absf(sin(_t*11.)*.6+sin(_t*17.3)*.45),0.,1.)*.42
	for k in ["teeth","smile","angry","fear","wide"]:
		expr[k]=move_toward(expr.get(k,0.),expr.get("_"+k,0.),d*3.); shape(k,expr[k])
	shape("open",maxf(o,expr.get("_open",0.)))
func mood(m:={})->void:
	for k in ["teeth","smile","angry","fear","wide","open"]: expr["_"+k]=m.get(k,0.)
func die()->void: dead=true; shape("blink",.35); shape("open",.35); play("dead",.25)
## pull scarf and collar away from the neck, or put them back
func bare(on:bool)->void:
	var c:=bone("neck_01",Vector3(0,.035,.035)); for k in ["coat","outfit","scarf","hat"]: p(k,"part",Vector4(c.x,c.y-(.3 if k=="scarf" else 0.),c.z,(.6 if k=="scarf" else (.07 if k=="hat" else .2)) if on else 0.))
var wound:=0.
## chest surface in front of the upper spine, in the space the vertices are posed in
func _fw()->Vector3: return Vector3(0,0,.125)
func shatter(v:float)->void:
	for m in mats.values(): m.set_shader_parameter("broken",v)
