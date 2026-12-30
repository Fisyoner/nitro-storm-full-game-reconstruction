extends Node3D
## Director: menu, nights at the door, days in the house, endings.
var ui:Ui; var house:House; var cam:Camera3D; var we:WorldEnvironment
var mode:="menu"; var yaw:=PI; var pitch:=0.; var pos:=Vector3(1.5,0,-1.4); var bob:=0.; var spots:Array=[]; var near:={}; var busy:=false; var sleepy:=false; var waiting:=false; var knock_t:=0.; var look_id:=-1; var stick_id:=-1; var shake:=0.; var vis:Person; var vid:=""; var breath:CPUParticles3D; var torch:=false; var frost:=0.; var dark:=.35; var flash:=Color(0,0,0,0); var step_t:=0.; var amb_t:=14.; var menu_box:Control; var cam_t:=0.; var ring_t:=0.; var out_line:Array=[]; var leaf:MeshInstance3D; var tapn:=0; var last_ending:=""; var slow:=0.; var up:=false
const EYE:=1.58
func _ready()->void:
	we=WorldEnvironment.new(); var e:=Environment.new(); e.background_mode=Environment.BG_COLOR; e.background_color=Color(.012,.017,.027); e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR; e.ambient_light_color=Color(.5,.6,.8); e.ambient_light_energy=.05; e.tonemap_mode=Environment.TONE_MAPPER_FILMIC; we.environment=e; add_child(we)
	cam=Camera3D.new(); cam.near=.04; cam.far=70.; cam.fov=66.; add_child(cam); cam.make_current(); ui=Ui.new(); add_child(ui); var ld:=ui.label(Db.t("title"),96,Btn.fh,Color(Ui.INK,.55)); ld.set_anchors_preset(8); ld.position=ui.W()*.5-ld.get_minimum_size()*.5; ui.over.add_child(ld)
	for i in 3: await get_tree().process_frame
	if Game.at=="": Game.check_crash()
	Game.stage("1-load"); var keep:=await _preload(ld); Game.stage("2-house")
	house=House.new(); add_child(house); house.env=e; ui.walk_touch.connect(_touch); ui.quality.connect(_quality); ui.refresh_lang.connect(func(): if mode=="menu": _menu_items())
	ui.b_pause.cb=pause; ui.b_jour.cb=func(): _panel(func(): ui.journal(0 if Game.s.known.size() else 1,_unpanel)); ui.b_torch.cb=func(): torch=not torch; Snd.play("switch",-8)
	ui.b_act.cb=func(): if near.size() and not busy: near.f.call()
	_breath(); _quality(); await _warm(); keep.clear(); ld.queue_free(); up=true; menu()
## draw one of everything behind the loading screen, a piece per frame, so no shader is compiled mid-game
func _warm()->void:
	Game.stage("2-warm"); ui.black.modulate.a=1.; var hold:=Node3D.new(); add_child(hold); cam.look_at_from_position(Vector3(1.5,1.6,-1.4),Vector3(1.5,1.4,-5.))
	var o:=cam.global_position-cam.global_basis.z*1.6
	for n in ["blood","wet","frost","decal"]:
		var m:=MeshInstance3D.new(); var q:=QuadMesh.new(); q.size=Vector2(.2,.2); m.mesh=q; var k:=ShaderMaterial.new(); k.shader=load("res://shaders/%s.gdshader"%n); k.set_shader_parameter("tex",load("res://fx/real_w0.png")); m.material_override=k; hold.add_child(m); m.global_position=o
		for i in 2: await get_tree().process_frame
	house.gore.burst(o,Vector3.UP,false,2); house.gore.burst(o,Vector3.UP,true,2)
	for i in 2: await get_tree().process_frame
	for c in ["halil","nazli"]:
		var p:=Person.new().setup(c); hold.add_child(p); p.position=o-Vector3(0,1.4,0)
		for m in p.find_children("*","MeshInstance3D",true,false): m.layers=2
		for l in [false,true]:
			house.porch_l.shadow_enabled=l and Game.conf.quality>=1; house.torch_at(cam,1. if l else 0.)
			for i in 2: await get_tree().process_frame
	house.torch_at(cam,0.); hold.queue_free(); house.gore.redraw(); _quality(); await get_tree().process_frame
## read the house from storage on another thread so Android never sees a frozen app
func _preload(ld:Label)->Array:
	var L:=["res://house/house.glb","res://house/lightmap.png","res://shaders/house.gdshader"]; var out:=[]
	for f in DirAccess.get_files_at("res://house/tex"): if f.ends_with(".import"): L.append("res://house/tex/"+f.trim_suffix(".import"))
	var bar:=ui.label("",26,Btn.fh,Color(Ui.INK,.5)); bar.position=ui.W()*Vector2(.5,.68)-Vector2(20,0); ui.over.add_child(bar)
	for i in L.size():
		if ResourceLoader.load_threaded_request(L[i])!=OK: continue
		while ResourceLoader.load_threaded_get_status(L[i])==ResourceLoader.THREAD_LOAD_IN_PROGRESS: await get_tree().process_frame
		out.append(ResourceLoader.load_threaded_get(L[i])); bar.text="%d%%"%(100*(i+1)/L.size())
	bar.queue_free(); return out
func _quality()->void:
	var q:=int(Game.conf.quality); var vp:=get_viewport(); vp.scaling_3d_scale=[.62,.8,1.][q]; vp.msaa_3d=[Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X][q]; vp.mesh_lod_threshold=[3.,1.5,1.][q]; house.porch_l.shadow_enabled=q>=1; house.snowp.amount=[90,170,260][q]
	ui.post.material.set_shader_parameter("grain",.05)
func _breath()->void:
	breath=CPUParticles3D.new(); breath.amount=16; breath.lifetime=1.7; breath.emitting=false; breath.direction=Vector3(-.75,-.35,-.5); breath.spread=9.; breath.gravity=Vector3(-.12,.12,0); breath.initial_velocity_min=.22; breath.initial_velocity_max=.42; breath.damping_min=.12; breath.damping_max=.25; breath.scale_amount_min=.7; breath.scale_amount_max=1.3
	var c:=Curve.new(); c.add_point(Vector2(0,.25)); c.add_point(Vector2(1,1)); breath.scale_amount_curve=c; var g:=Gradient.new(); g.colors=PackedColorArray([Color(1,.9,.78,.0),Color(1,.9,.78,.15),Color(.9,.85,.8,0)]); g.offsets=PackedFloat32Array([0,.18,1]); breath.color_ramp=g
	var q:=QuadMesh.new(); q.size=Vector2(.26,.26); var m:=StandardMaterial3D.new(); m.shading_mode=0; m.transparency=1; m.albedo_texture=House.soft(48,1.6); m.vertex_color_use_as_albedo=true; m.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES; q.material=m; breath.mesh=q; add_child(breath)
# ================= menu
func menu()->void:
	if Game.resume: Game.resume=false; _go(true); return
	mode="menu"; house.set_light(1,1,0); ui.hud.visible=false; Snd.song("m_menu"); Snd.bed("wind_in",.5); Snd.bed("fire",.25); cam_t=0.
	if Game.has_save() or Game.conf.endings.size(): pass
	else: await ui.card(Db.t("warn"),"",4.)
	Game.stage("3-menu"); _menu_items(); ui.fade(0.,1.8)
	if Game.crashed!="": ui.note(Db.t("crashed",[Game.crashed]),14.); Game.crashed=""
func _menu_items()->void:
	if menu_box: menu_box.queue_free()
	menu_box=ui._full(ui.root); ui.root.move_child(menu_box,ui.black.get_index())
	var g:=GradientTexture2D.new(); g.gradient=Gradient.new(); g.gradient.colors=PackedColorArray([Color(.01,.011,.014,.88),Color(.01,.011,.014,0)]); var sh:=TextureRect.new(); sh.texture=g; sh.expand_mode=1; sh.mouse_filter=2; sh.size=Vector2(ui.W().x*.48,ui.W().y); menu_box.add_child(sh)
	var v:=VBoxContainer.new(); v.position=Vector2(ui.safe.x+36,40); v.add_theme_constant_override("separation",2); v.mouse_filter=2; menu_box.add_child(v); v.add_child(ui.label(Db.t("title"),118,Btn.fh)); var s:=ui.label(Db.t("subtitle"),25,null,Color(ui.INK,.6)); v.add_child(s); var gap:=Control.new(); gap.custom_minimum_size.y=26; v.add_child(gap)
	var it:=[]
	if Game.has_save(): it.append(["m_continue",func(): _go(true)])
	it.append(["m_new",func():
		if Game.has_save():
			menu_box.visible=false; var ok:bool=await ui.confirm(Db.t("m_overwrite")); menu_box.visible=true
			if not ok: return
		_go(false)])
	for k in [["m_settings",ui.settings],["m_endings",ui.endings],["m_credits",ui.credits]]: it.append([k[0],func(): menu_box.visible=false; k[1].call(func(): menu_box.visible=true)])
	it.append(["m_quit",func(): get_tree().quit()])
	for i in it: v.add_child(Btn.new(Db.t(i[0]),i[1],"menu"))
func _go(cont:bool)->void:
	if busy: return
	busy=true
	if menu_box: menu_box.queue_free(); menu_box=null
	await ui.fade(1.,1.); Snd.song("")
	if not cont or not Game.load_save(): Game.new_run(); await ui.ask_gore(); await _prologue()
	busy=false; house.refresh(); _spots()
	if Game.s.phase=="day": day(false)
	else: night()
func _prologue()->void:
	Snd.bed("wind_out",.5)
	for i in 5: await ui.card(Db.t("p_%d"%(i+1)),"",0.)
	Snd.bed("wind_out",0.)
# ================= pause / panels
func _panel(open:Callable)->void:
	if mode!="walk" or busy: return
	busy=true; stick_off(); ui.hud.visible=false; open.call()
func _unpanel()->void: busy=false; ui.hud.visible=true
func pause()->void:
	_panel(func():
		var v:=ui.panel(Db.t("paused")); ui.close_btn(v,_unpanel); v.add_child(Btn.new(Db.t("m_resume"),func(): ui.shut(v); _unpanel(),"menu")); v.add_child(Btn.new(Db.t("m_settings"),func(): ui.shut(v); ui.settings(_unpanel),"menu")); v.add_child(Btn.new(Db.t("m_tomenu"),func(): ui.shut(v); to_menu(),"menu")))
func to_menu()->void:
	if not Game.s.get("over",false): Game.save()
	for b in Snd.beds: Snd.bed(b,0.)
	Snd.heart=0.; Snd.song(""); await ui.fade(1.,.8); get_tree().reload_current_scene()
func _notification(w:int)->void:
	if w==NOTIFICATION_APPLICATION_PAUSED and Game.s.size() and not Game.s.over and mode=="walk": Game.save()
	if w==NOTIFICATION_WM_GO_BACK_REQUEST and ui and not ui.back.is_valid(): if mode=="walk": pause()
# ================= walking
func stick_off()->void: stick_id=-1; ui.stick_on=false; ui.stick_v=Vector2.ZERO; look_id=-1
func _touch(e:InputEvent)->void:
	if mode=="hold": if e is InputEventScreenTouch and e.pressed: tapn+=1
	if mode!="walk" or busy: return
	if e is InputEventScreenTouch:
		if e.pressed:
			if e.position.x<ui.W().x*.42 and stick_id<0: stick_id=e.index; ui.stick_on=true; ui.stick_o=e.position; ui.stick_v=Vector2.ZERO
			elif look_id<0: look_id=e.index
		elif e.index==stick_id: stick_id=-1; ui.stick_on=false; ui.stick_v=Vector2.ZERO
		elif e.index==look_id: look_id=-1
	elif e is InputEventScreenDrag:
		if e.index==stick_id: ui.stick_v=((e.position-ui.stick_o)/92.).limit_length(1.)
		elif e.index==look_id: var k:float=lerpf(.0018,.0075,Game.conf.sens); yaw-=e.relative.x*k; pitch=clampf(pitch-e.relative.y*k*(-1. if Game.conf.invert else 1.),-1.2,1.15)
func _process(d:float)->void:
	if not house or not breath: return
	var kx:=Vector2.ZERO
	if mode=="walk" and not busy:
		kx=ui.stick_v+Vector2(float(Input.is_physical_key_pressed(KEY_D))-float(Input.is_physical_key_pressed(KEY_A)),float(Input.is_physical_key_pressed(KEY_S))-float(Input.is_physical_key_pressed(KEY_W))); if kx.length()<.12: kx=Vector2.ZERO
		kx=kx.limit_length(1.); var f:=Vector3(-sin(yaw),0,-cos(yaw)); var r:=Vector3(cos(yaw),0,-sin(yaw)); var np:=house.move(pos,(f*-kx.y+r*kx.x)*d*2.15); var sp:=(np-pos).length()/maxf(d,.0001); house.gore.walk(np,yaw,(np-pos).length()); pos=np; bob+=sp*d*4.6; step_t+=sp*d
		if step_t>.78: step_t=0.; Snd.play("step%d"%(randi()%4),-13); if randf()<.05: Snd.play("creak%d"%randi_range(1,3),-14)
		cam.position=pos+Vector3(0,EYE+sin(bob)*.018,0); cam.rotation=Vector3(pitch,yaw,sin(bob*.5)*.004); cam.fov=66.; _near()
		_ambient(d)
	elif mode=="menu":
		cam_t+=d; cam.position=Vector3(2.05+sin(cam_t*.11)*.12,1.5+sin(cam_t*.17)*.03,-6.2+sin(cam_t*.07)*.5); cam.rotation=Vector3(-.05+sin(cam_t*.13)*.012,PI+.05+sin(cam_t*.09)*.05,0); cam.fov=58.; if fmod(cam_t,23.)<d and cam_t>5.: Snd.play("knock%d"%[1,3,4].pick_random(),-9)
	if shake>0.: shake=maxf(0.,shake-d*1.6); cam.h_offset=randf_range(-1,1)*shake*.05; cam.v_offset=randf_range(-1,1)*shake*.05
	else: cam.h_offset=0.; cam.v_offset=0.
	if mode=="walk" and not ui.fast and Game.conf.quality>0:   # drop one preset if the phone cannot hold about 27 fps
		slow=slow+d if Engine.get_frames_per_second()<27 and Engine.get_frames_per_second()>0 else maxf(0.,slow-d*2.)
		if slow>7. and OS.has_feature("mobile"): slow=0.; Game.conf.quality-=1; Game.save_conf(); _quality()
	house.cull(cam); var on:=torch and mode in["walk","talk","hold"]; house.torch_at(cam,1. if on else 0.)
	flash.a=move_toward(flash.a,0.,d*1.4); var pm:ShaderMaterial=ui.post.material; pm.set_shader_parameter("flash",flash); pm.set_shader_parameter("frost",frost); pm.set_shader_parameter("dark",dark)
	if vis and is_instance_valid(vis) and mode=="door":
		var h:=vis.eye_pos()+Vector3(0,-.075,-.06); breath.global_position=h
	if waiting and mode=="walk":
		knock_t-=d
		if knock_t<0.: knock_t=randf_range(5.,8.); Snd.play(_knock(),-2. if pos.z>-4. else -8.); Snd.buzz(60)
	if Game.s.size() and Game.s.ring and mode=="walk" and Game.s.phase=="day":
		ring_t-=d; if ring_t<0.: ring_t=5.5; Snd.play("ring",-7)
func _knock()->String:
	if vid=="sayan": return "knock3"
	return {"yusuf":"knock4","deniz":"knock4","zeliha":"knock4","yunus":"knock4","suleyman":"knock2","cemil":"knock2","tarik":"knock2","perihan":"knock2","soluk":"knock3"}.get(vid,"knock1")
func _ambient(d:float)->void:
	amb_t-=d
	if amb_t<0.:
		amb_t=randf_range(16.,34.); var eg:=Game.egs().size(); var night_:bool=Game.s.phase=="night"
		if night_ and eg and randf()<.45: Snd.play(["whisper","breath","groan"].pick_random(),-11)
		elif night_ and randf()<.4: Snd.play("snowsteps",-13,1.,"Out")
		else: Snd.play("creak%d"%randi_range(1,3),-12)
# ================= interactions
func _sp(x:float,n:float,h:float,label:Callable,f:Callable,r:=1.75,icon:="hand")->void: spots.append({"p":House.v(x,n,h),"l":label,"f":f,"r":r,"i":icon})
func _spots()->void:
	spots.clear(); var T:=func(k:String)->Callable: return func(): return Db.t(k); 
	_sp(1.5,0.,1.35,func(): return Db.t("door_look") if waiting else (Db.t("i_out") if Game.s.phase=="day" else ""),func(): if waiting: door() else: _out(),2.2)
	_sp(2.95,1.35,1.3,func(): return Db.t("i_phone_ring" if Game.s.ring and Game.s.phase=="day" else "i_phone"),phone)
	_sp(.05,3.1,1.4,T.call("i_mirror"),mirror,1.5,"eye"); _sp(.1,1.05,1.5,T.call("i_rifle"),func(): Snd.play("reload",-8); ui.note(Db.t("i_rifle_t",[Game.s.shells])),1.4)
	_sp(1.5,8.3,1.3,T.call("i_clock"),func(): Snd.play("tick",-2); ui.note(Db.t("i_clock_t")),1.7,"eye"); _sp(1.0,.05,1.05,T.call("i_notch"),func(): ui.note(Db.t("i_notch_t")),.9,"eye")
	_sp(8.2,4.2,.6,func(): return Db.t("i_stove"),func(): _use("stove","wood"),1.9); _sp(6.3,4.6,.9,T.call("i_tv"),func(): Snd.play("static",-12); ui.note(Db.t("i_tv_t")); get_tree().create_timer(2.).timeout.connect(func(): Snd.bed("static",0.)),1.5,"eye")
	_sp(3.5,1.3,.6,func(): return Db.t("i_radio"),radio,1.6); _sp(3.62,8.2,.95,func(): return Db.t("i_cook",[Game.meal()]),func(): _use("cook","eat"),1.6); _sp(8.3,8.0,.6,func(): return Db.t("i_gen"),func(): _use("gen","generator"),1.6)
	_sp(-3.1,3.2,.6,func(): return Db.t("i_bed") if Game.s.phase=="day" else (Db.t("nt_sleep") if sleepy else ""),bed,1.9)
	for w in [[6.95,0.,"living"],[-2.15,0.,"b"],[5.2,8.6,"k"],[-4.2,6.5,"g"],[9.2,3.1,"l"]]: _sp(w[0],w[1],1.45,T.call("i_window"),func(): ui.note(Db.t("w_%d"%(1+(Game.s.day+int(w[0]))%4)),5.),1.3,"eye")
func _near()->void:
	var best:=-1.; near={}; var o:=cam.global_position; var f:=-cam.global_basis.z; var L:=spots.duplicate()
	for id in house.people:
		var p:Person=house.people[id]; var dead:=p.dead; L.append({"p":p.position+Vector3(0,.3 if dead else 1.05,0),"l":func(): return (Db.t("i_body") if dead else Db.t("i_talk"))+" — "+Db.nm(id),"f":(func(): body(id)) if dead else (func(): talk(id)),"r":1.9,"i":"eye" if dead else "talk"})
	if Gore.on():
		for e in Game.s.get("stains",[]):
			if not Game.s.bodies.any(func(b): return b.id==e.id): L.append({"p":Vector3(e.f[0],.1,e.f[1]),"l":func(): return Db.t("i_scrub_i" if int(e.k)==1 else "i_scrub") if Game.s.phase=="day" else "","f":func(): scrub(e.id),"r":1.9,"i":"hand"})
	for s in L:
		var to:Vector3=s.p-o; var dd:=Vector2(to.x,to.z).length(); if dd>s.r: continue
		var a:=f.dot(to.normalized()); if a<.80: continue
		var k:=a-dd*.09; if k>best and s.l.call()!="": best=k; near=s
	ui.act(near.l.call() if near.size() else "",near.get("i","hand"))
func _use(k:String,snd:String)->void:
	var was:bool=Game.s[{"stove":"stove","cook":"cooked","gen":"gen"}[k]]; var r:=Game.use(k); ui.note(Db.t(r),3.)
	if not was and Game.s[{"stove":"stove","cook":"cooked","gen":"gen"}[k]]:
		Snd.play("wood" if k=="stove" else ("eat" if k=="cook" else "switch"),-3); _lights()
	elif not was: Snd.play("dry",-6)
func _lights()->void:
	var s:=Game.s; var n:bool=s.phase=="night"; house.set_light(1. if s.gen else 0.,1. if s.stove else .16,0. if n else 1.); if not n: house.E=house.E*.6
	Snd.bed("generator",.22 if s.gen else 0.); Snd.bed("fire",.32 if s.stove else 0.); Snd.bed("wind_in",.55 if n else .35); torch=n and not s.gen; dark=.45 if n else .2; frost=clampf(s.cold*.3+(0. if s.stove else .12),0.,.8)
func _out()->void:
	if Game.s.out: ui.note(Db.t("i_out_done")); return
	if Game.s.energy<2: ui.note(Db.t("i_noenergy")); return
	busy=true; stick_off(); if not await ui.confirm(Db.t("i_out")+"?"): busy=false; return
	Snd.play("door_open",-3); await ui.fade(1.); Snd.bed("wind_out",.8,.5); Snd.play("snowsteps",-4); var t:=Game.scavenge(); await ui.card(t,"",0.); Snd.bed("wind_out",0.); Snd.play("door_close",-3); Snd.play("pickup",-6); await ui.fade(0.); busy=false
func mirror()->void:
	busy=true; stick_off(); var n:=mini(int(Game.s.innocent),3); if n: Snd.play("whisper",-6)
	if n==3: Snd.play("sting2",-8)
	ui.note(Db.t("mi_%d"%n),5.); await _wait(1.); busy=false
func radio()->void:
	var k:="r_%d"%Game.s.day
	if Game.s.phase!="day" or not Db.has(k): Snd.play("static",-10); ui.note("..."); return
	busy=true; stick_off(); ui.hud.visible=false; Snd.play("switch",-6); Snd.bed("static",.05); Snd.say(k+["_tr","_en"][Db.lang]); var txt:=Db.t(k); var parts:=txt.split(". "); mode="talk"
	ui.open_dlg(false,Db.t("title") if false else parts[0],""); ui.set_text(""); var len_:=Snd.radio.stream.get_length(); var i:=1; var tot:=0.
	for p in parts: tot+=p.length()+8
	var stop:=[false]; var b:=Btn.new(Db.t("skip"),func(): stop[0]=true,"choice"); ui.opts.add_child(b)
	for p in parts.slice(1):
		ui.set_text(p.trim_suffix(".")+"."); var t:=(p.length()+8)/tot*len_
		while t>0. and not stop[0]: await Engine.get_main_loop().process_frame; t-=get_process_delta_time()
		if stop[0]: break
	Snd.radio.stop(); Snd.bed("static",0.); ui.close_dlg()
	if not Game.s.radio:
		Game.s.radio=true; var kk:=int(Game.s.day)-2
		if kk<6 and not Game.SIGNS[kk] in Game.s.known: Game.s.known.append(Game.SIGNS[kk]); Snd.play("page",-4); ui.note(Db.t("g_"+Game.SIGNS[kk]),7.)
		Game.save()
	mode="walk"; ui.hud.visible=true; busy=false
func phone()->void:
	busy=true; stick_off(); var s:=Game.s; ui.hud.visible=false; mode="talk"; Snd.play("click",-3)
	if s.ring and s.phase=="day":
		s.ring=false; var k:="pr_%d"%s.day; ui.open_dlg(false,"☎","") ; Snd.play("static",-24); await ui.line(Db.t(k)); if s.day in[6,7]: Snd.play("sting1",-8)
	elif s.phase!="day" or s.day>=9: ui.open_dlg(false,"☎",""); Snd.play("busy",-10); await ui.line(Db.t("ph_dead"))
	else:
		ui.open_dlg(false,"Nermin",""); await ui.line(Db.t("ph_op")); var asked:=[]
		while true:
			var o:=[[Db.t("ph_supply"),"","",false,"supply" in asked],[Db.t("ph_convoy"),"","",false,"convoy" in asked],[Db.t("ph_yusuf"),"","",false,"yusuf" in asked],[Db.t("ph_bye")]]
			for q in o: if q.size()>3: q.remove_at(2)
			var r:=await ui.choose(o); if r==3: break
			var k:String=["supply","convoy","yusuf"][r]; asked.append(k); Snd.voice("f0"); var t:="ph_%s_a"%k
			if k=="supply" and not Game.crate(): t="ph_supply_n"
			if k=="yusuf": Snd.play("sting2",-14)
			await ui.line(Db.t(t))
	Snd.play("click",-3); ui.close_dlg(); Game.save(); mode="walk"; ui.hud.visible=true; busy=false
func scrub(id:String)->void:
	if Game.s.energy<1: ui.note(Db.t("i_noenergy")); return
	busy=true; stick_off(); await ui.fade(1.); Snd.play("splat",-8,.7); await _wait(.5); Snd.play("splat",-10,.8); Game.scrub(id); house.gore.redraw(); await _wait(.8); await ui.fade(0.); ui.note(Db.t("scrubbed")); busy=false
func body(id:String)->void:
	busy=true; stick_off(); if await ui.confirm(Db.nm(id)+"\n\n"+Db.t("i_bury")+"?"): await ui.fade(1.); Snd.play("snowsteps",-4); Snd.play("thud",-6); Game.bury(id); house.refresh(); await _wait(1.2); await ui.fade(0.); ui.note(Db.t("i_buried",[Db.nm(id)]))
	busy=false
# ================= close talk
func _face(p:Person,dist:=.98,fov:=42.,off:=.13)->void:
	var e:=p.eye_pos(); var f:=p.global_basis.z; var c:=e+f*dist+Vector3(0,.03,0); cam.fov=fov; cam.look_at_from_position(c,e+Vector3(0,-.09,0)); cam.position+=cam.basis.x*off; cam.rotation.z=0.
func _part(p:Person,b:String,dist:float,fov:float,off:=Vector3.ZERO)->void:
	var e:=p.global_transform*p.bone(b,off); var f:=p.global_basis.z; cam.fov=fov; cam.look_at_from_position(e+f*dist+Vector3(0,.05,0),e); cam.position+=cam.basis.x*dist*.14
func _light_face(p:Person,on:=true)->void: house.fill.light_energy=(.7 if house.E>.1 or house.D>.3 else .25) if on else 0.; house.fill.light_color=Color(1,.78,.55); house.fill.position=p.eye_pos()+p.global_basis*Vector3(.7,.35,.9)
func talk(id:String)->void:
	var g=Game.guest(id); if g==null: return
	busy=true; stick_off(); mode="talk"; ui.hud.visible=false; var p:Person=house.people[id]; var V:Dictionary=Db.V[id]; var old:=[pos,yaw]; _face(p); _light_face(p); p.stare=Game.s.eg[id]; ui.open_dlg(false,Db.nm(id),Db.l(V.desc)); var gone:=false
	while true:
		var r:=await ui.choose([[Db.t("i_talk"),"",false,int(g.talk)>=1],[Db.t("i_check"),"%d ⚡"%Game.s.energy,false,false],[Db.t("i_expel"),"1 ⚡",false,Game.s.energy<1],[Db.t("i_shoot"),"%d"%Game.s.shells,true,Game.s.shells<1],[Db.t("i_close")]])
		if r==0: g.talk=1; Snd.voice(V.voice,Game.s.eg[id]); var t:=Db.l(Game.day_line(id)); p.talking=t.length()*.05; await ui.line(t); p.talking=0.; Game.save()
		elif r==1: await _exam(id,p)
		elif r==2:
			if await ui.confirm(Db.nm(id)+"\n\n"+Db.t("i_expel")+"?"): await _speak(p,id,Db.l(V.get("nox" if Game.s.eg[id] else "no",V["no"]))); await ui.fade(1.); Snd.play("door_open",-3); var t:=Game.expel(id); await _wait(.8); Snd.play("door_close",-2); Snd.play("lock",-4); house.unseat(id); ui.close_dlg(); await ui.card(t); gone=true; break
		elif r==3:
			if await _aim(id,p): gone=true; break
		else: break
	_light_face(p,false) if is_instance_valid(p) else null
	house.fill.light_energy=0.; ui.close_dlg(); pos=old[0]; yaw=old[1]; mode="walk"; ui.hud.visible=true; if gone: await ui.fade(0.)
	busy=false
func _speak(p:Person,id:String,t:String)->void: Snd.voice(Db.V[id].voice,Game.s.eg.get(id,false)); p.talking=t.length()*.05; await ui.line(t); p.talking=0.
func _exam(id:String,p:Person)->void:
	var parts:=["eyes","hands","teeth","temp","neck"]
	while true:
		var g=Game.guest(id); var o:=[]
		for k in parts: o.append([Db.t("n_"+k),"✓" if g.look.has(k) else "1 ⚡",false,not g.look.has(k) and Game.s.energy<1])
		o.append([Db.t("m_back")]); var r:=await ui.choose(o); if r>=5: break
		var k:String=parts[r]; var res:=Game.examine(id,k); if res.is_empty(): continue
		match k:
			"eyes": p.mood({"wide":.7}); _part(p,"head",.34,34,Vector3(0,float(p.info.eye[0])-p._rest_head(),float(p.info.eye[1])))
			"hands": p.play("hands",.4); await _wait(.5); _face(p,1.0,46.)
			"teeth": p.mood({"teeth":1.,"open":.12}); _part(p,"head",.36,32,Vector3(0,float(p.info.eye[0])-p._rest_head()-.065,float(p.info.eye[1])))
			"neck": p.bare(true); _part(p,"neck_01",.44,34,Vector3(0,.03,.03)); cam.position.y-=.10; cam.rotation.x+=.22
			"temp": Snd.play("tick",-4); _face(p,.7,38.)
		if res[2]: Snd.play("sting2",-13)
		await ui.line(Db.t(res[0],res[1])+("" if k in Game.s.known else "\n[i][color=#9a8f7a]"+Db.t("j_unk")+"[/color][/i]")); p.mood({}); p.bare(false); p.play("sit",.4); _face(p)
func _aim(id:String,p:Person)->bool:
	Snd.play("reload",-2); Snd.heart=.7; p.mood({"fear":.9,"wide":.5} if not Game.s.eg[id] else {"smile":.8}); cam.fov=34.; p.play("hands" if not Game.s.eg[id] else "sit",.3)
	await _speak(p,id,Db.l(Db.V[id].get("accx" if Game.s.eg[id] else "acc",Db.V[id].get("accx",["...","..."])))); var r:=await ui.choose([],[[Db.t("i_shoot"),"",true],[Db.t("i_close")]]); Snd.heart=0.
	if r==1: p.mood({}); p.play("sit",.4); _face(p); return false
	ui.close_dlg()
	var eg:bool=Game.s.eg[id]
	if Gore.on(): await _slaughter(id,p)
	else:
		Snd.play("shot",0.); Snd.buzz(400); flash=Color(1,.93,.8,1); shake=1.4; _burst(p.global_transform*p.bone("chest" if p.skel.find_bone("chest")>=0 else "head"),Color(.92,.95,1) if eg else Color(.28,.01,.01)); p.play("off",.15); p.mood({"open":.6}); var t:=Game.shoot(id); await _wait(1.6); await ui.fade(1.,.9); Snd.play("thud",-3); house.refresh(); await ui.card(t)
	if not eg: Snd.play("sting2",-8); if Game.s.guests.size(): await ui.card(Db.t("x_witness"))
	return true
## The full version: the shot, the hit, the fall, what it leaves in the room, and what the others do
func _slaughter(id:String,p:Person)->void:
	Game.stage("6-kill g%d"%Game.s.day)
	var eg:bool=Game.s.eg[id]; var slot:=int(p.get_meta("slot")); var chest:Vector3=p.global_transform*p.bone("spine_03",Vector3(0,.02,.1)); var dir:=(chest-cam.global_position); dir.y=0.; dir=dir.normalized(); var G:Gore=house.gore; var l:=house.lying(slot)
	Snd.play("boom",2.); Snd.play("shot",-3.); Snd.buzz(500); flash=Color(1,.93,.8,1); shake=2.2; ui.splash(eg); p.mood({"open":1.,"wide":1.,"fear":1.} if not eg else {"smile":1.,"open":.5})
	if not eg: p.wound=.17
	G.burst(chest,dir,eg,16 if eg else 34); Snd.play("splat" if not eg else "shatter",0.)
	var e:=G.mark(id,chest,dir,l.origin+l.basis.y*1.15,1 if eg else 0); G.paint(e,true); var t:=Game.shoot(id); var p0:=p.position; var tw:=p.create_tween(); tw.tween_property(p,"position",p0+dir*.10,.07).set_ease(Tween.EASE_OUT)
	create_tween().tween_property(cam,"fov",52.,.5).set_ease(Tween.EASE_OUT)
	if eg:   # it keeps smiling while it cracks, then comes apart
		tw.tween_method(p.shatter,.0,.30,1.1); await _wait(1.25); p.mood({"smile":1.,"teeth":1.}); await _wait(.5); Snd.play("shatter",3.,.85); Snd.buzz(250); shake=1.2; G.burst(p.global_transform*p.bone("spine_03"),dir,true,46); G.burst(p.global_transform*p.bone("head"),-dir*.4,true,22)
		p.create_tween().tween_method(p.shatter,.34,.47,.5); await _wait(.5); p.dead=true; p.die(); p.transform=l; Snd.play("thud",-4.); _over(l); await _wait(1.6)
	else:   # thrown back, then slides off the seat
		await _wait(.45); p.wound=.21; p.die(); var q0:=p.quaternion; var q1:=l.basis.get_rotation_quaternion(); var f:=p.create_tween().set_parallel(); f.tween_method(func(k:float): p.quaternion=q0.slerp(q1,k),0.,1.,.75).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD); f.tween_property(p,"position",l.origin,.75).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
		await _wait(.75); Snd.play("thud",1.); Snd.play("splat",-4.,.8); shake=.8; G.burst(l.origin+l.basis.y*1.15+Vector3(0,.12,0),Vector3.UP*.4,false,12)
		_over(l)
	var h:=Game.humans(); if h.size(): await _wait(.35); Snd.play("scream_"+("f" if String(Db.V[h[0].id].voice)[0]!="m" else "m"),-5.)
	await _wait(.9); Snd.play("drip",-5.); await _wait(2.2); await ui.fade(1.,.9); if look_down: look_down.kill()
	house.refresh(); await ui.card(t)
var look_down:Tween
## swing the camera round until it stands over the body
func _over(l:Transform3D)->void:
	var c:=l.origin+l.basis.y*.95; c.y=.1; var best:=99.; var to:=cam.global_position; var rm:=house.room_at(l.origin)
	for i in 24:
		var q:=c+Vector3(1.75,0,0).rotated(Vector3.UP,i*TAU/24.); var k:=cam.global_position.distance_to(q)
		if k<best and house.room_at(q)==rm and house.free_(q.x,-q.z,.18): best=k; to=q
	to.y=1.55; var a:=cam.global_transform; var e:=Transform3D(Basis(),to).looking_at(c); look_down=create_tween(); look_down.tween_method(func(k:float): cam.global_transform=a.interpolate_with(e,k),0.,1.,1.5).set_trans(Tween.TRANS_SINE)
func _burst(at:Vector3,c:Color)->void:
	var b:=CPUParticles3D.new(); b.amount=70; b.one_shot=true; b.explosiveness=.95; b.lifetime=1.3; b.spread=70.; b.direction=Vector3(0,.5,0); b.initial_velocity_min=.6; b.initial_velocity_max=2.6; b.gravity=Vector3(0,-5,0); b.scale_amount_min=.4; b.scale_amount_max=1.6; var q:=QuadMesh.new(); q.size=Vector2(.035,.035); var m:=StandardMaterial3D.new(); m.shading_mode=0; m.transparency=1; m.albedo_texture=House.soft(24,.8); m.albedo_color=c; m.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES; q.material=m; b.mesh=q; add_child(b); b.global_position=at; b.emitting=true; get_tree().create_timer(3.).timeout.connect(b.queue_free)
func _wait(t:float)->void: await Engine.get_main_loop().create_timer(t if not ui.fast else .03).timeout
# ================= night
func night()->void:
	Game.stage("4-night g%d"%Game.s.day)
	var s:=Game.s; _lights(); Snd.song("m_night",.55); pos=Vector3(1.5,0,-2.6) if s.day==1 else Vector3(-2.2,0,-2.2); yaw=PI if s.day==1 else -PI/2; pitch=0.; sleepy=false; await ui.card("",Db.t("night",[s.day]),2.); mode="walk"; ui.hud.visible=true; ui.fade(0.,1.5)
	if s.day==1 and s.idx==0: ui.banner(Db.t("t_move"),8.)
	elif not s.gen: ui.banner(Db.t("nt_dark"),5.)
	while Game.visitor()!="":
		await _free(randf_range(5.,11.) if s.idx else 5.); vid=Game.visitor(); waiting=true; knock_t=0.; ui.banner(Db.t("t_door"),4.)
		if vid=="sayan": Snd.song("",0.); Snd.bed("wind_in",.12,3.); Snd.heart=.25
		while waiting or busy:
			await Engine.get_main_loop().process_frame
			if not is_inside_tree(): return
		if Game.returns() and vid!="sayan": 
			await _free(randf_range(4.,8.)); busy=true; ui.note(Db.t("nt_forced")); var ok:=await hold(true); if not ok: ending("kapi"); return
			s.back.clear(); Game.save(); busy=false
	await _free(3.); sleepy=true; ui.banner(Db.t("nt_quiet")+" "+Db.t("nt_sleep"),7.)
func _free(t:float)->void:
	while t>0.:
		await Engine.get_main_loop().process_frame; if not busy: t-=get_process_delta_time()*(20. if ui.fast else 1.)
func bed()->void:
	busy=true; stick_off()
	if Game.s.phase=="day":
		var L:=[]
		if not Game.s.stove: L.append("i_bed_stove")
		if not Game.s.cooked: L.append("i_bed_cook")
		if not Game.s.gen: L.append("i_bed_gen")
		if L.size(): var ok:=await ui.confirm(Db.t("i_bed_warn")+"\n"+"\n".join(L.map(func(k): return "• "+Db.t(k)))+"\n\n"+Db.t("i_bed_go")+"?"); if not ok: busy=false; return
		await ui.fade(1.,1.); mode="card"; ui.hud.visible=false; Game.start_night(); busy=false; night(); return
	await ui.fade(1.,1.2); mode="card"; ui.hud.visible=false; Snd.song(""); Snd.play("creak2",-8); await _wait(1.2); var r:=Game.sleep_night(); if r.notes.size(): Snd.play("groan",-10); await _wait(1.)
	if r.attack: Snd.play("knock3",-1); await ui.card(Db.t("nt_inside")); if not await hold(false,r.who): ending("iceriden"); return
	if r.end!="": ending(r.end); return
	if Game.s.day>=Game.LAST: _final(r.notes); return
	var e:=Game.morning(r.notes); Snd.play("chime",-10); house.refresh(); await ui.card("",Db.t("day",[Game.s.day])+"\n"+Db.t("nights_left",[10-Game.s.day]),2.2)
	if e!="": ending(e); return
	for n in r.notes: await ui.card(n)
	busy=false; day(true)
func day(fresh:bool)->void:
	Game.stage("5-day g%d"%Game.s.day)
	var s:=Game.s; _lights(); Snd.song("m_day",.5); Snd.heart=0.; pos=Vector3(-2.2,0,-2.2); yaw=-PI/2; pitch=0.; mode="walk"; ui.hud.visible=true; ui.fade(0.,1.6); ring_t=3.; sleepy=false
	if s.day==2: ui.banner(Db.t("t_day"),9.); if s.guests.size(): ui.note(Db.t("t_exam"),9.)
	if s.board: await _free(4.); vid="tarik"; waiting=true; knock_t=0.; ui.banner(Db.t("t_door"),4.)
# ================= the door
func _peep(on:bool)->void:
	var m:ShaderMaterial=ui.peep.material; var tw:=create_tween()
	if on: ui.peep.visible=true; m.set_shader_parameter("lid",1.); tw.tween_method(func(v): m.set_shader_parameter("lid",v),1.,0.,.05 if ui.fast else .7)
	else: tw.tween_method(func(v): m.set_shader_parameter("lid",v),0.,1.,.05 if ui.fast else .35)
	await tw.finished; if not on: ui.peep.visible=false
var dz:={"y":1.52,"fov":54.,"p":-.02}
func _doorcam(y:=1.50,fov:=56.,pit:=-.02)->void:
	# put the visitor at the middle of the glass, which sits left of screen centre
	var z:=ui.W(); var off:=(z.x*.5-(ui.safe.x+358))/z.y*2.*tan(deg_to_rad(fov*.5)); var tw:=create_tween().set_trans(Tween.TRANS_SINE); var a:=-atan(off); tw.tween_property(cam,"position",Vector3(1.5,y,.16),.02 if ui.fast else .5); tw.parallel().tween_property(cam,"rotation",Vector3(pit,PI+a,0),.02 if ui.fast else .5); tw.parallel().tween_property(cam,"fov",fov,.02 if ui.fast else .5); await tw.finished
func _stand(id:String)->Person:
	if vis and is_instance_valid(vis): vis.queue_free()
	vis=Person.new().setup(Db.V[id].model if Db.V.has(id) else id); add_child(vis); for m in vis.find_children("*","MeshInstance3D",true,false): m.layers=2
	vis.position=Vector3(1.5,0,1.32); vis.rotation.y=PI; vis.snow(.75); vis.signs(Game.visual(id)); vis.ambient(Color(.03,.04,.06) if Game.s.phase=="night" else Color(.33,.37,.42)); vis.play("cold" if not Game.s.eg.get(id,false) else "idle",0.); vis.stare=Game.s.eg.get(id,false); house.fill.position=Vector3(1.05,1.75,.25); house.fill.light_color=Color(.8,.86,1.); house.fill.light_energy=.13 if Game.s.phase=="night" else .5; breath.emitting=not Game.has_sign(id,"breath") and id!="sayan" and id!="yusuf"; return vis
func door()->void:
	Game.stage("4-door g%d %s"%[Game.s.day,vid])
	busy=true; waiting=false; stick_off(); await ui.fade(1.,.35); mode="door"; ui.hud.visible=false; Snd.bed("wind_out",.45,.6,"Out"); var p:=_stand(vid); var e:=float(p.info.eye[0]); cam.position=Vector3(1.5,1.5,.16); await _doorcam(1.50,58.,atan((e-.10-1.50)/1.1)); _peep(true); await ui.fade(0.,.3)
	if vid=="sayan": await _sayan(p); return
	if vid=="tarik": await _board(p); return
	var id:=vid; var V:Dictionary=Db.V[id]; ui.open_dlg(true,Db.nm(id),Db.l(V.desc)); await _wait(.3)
	for l in V["in"]: await _speak(p,id,Db.l(l))
	var asked:=[]; var pt:=4; var looked:=[]; var special:=id in["halil","yusuf"]; var base:=atan((e-.10-1.50)/1.1)
	while true:
		ui.patience=pt if not special else -1; var o:=[]; var ks:=[]
		for i in V.q.size(): if not i in asked: o.append([Db.l(V.q[i].q),"",false,pt<1 and not special]); ks.append(i)
		if not special: for k in ["eyes","hands","breath"]: if not k in looked: o.append([Db.t("door_"+k),"",false,pt<1,true]); ks.append(k)
		var big:=[]; if id=="yusuf": big=[[Db.t("yusuf_out"),"",true],[Db.t("yusuf_no")]]
		elif id=="halil":
			if asked.size()==3: break
		else: big=[[Db.t("door_let"),"",false,Game.s.guests.size()>=Game.CAP],[Db.t("door_no"),"",true]]
		if id=="yusuf": o=o.map(func(x): return [x[0]])
		if Game.s.guests.size()>=Game.CAP and not special: ui.desc_l.text=Db.t("door_full")
		var r:=await ui.choose(o,big)
		if r>=o.size():
			var yes:=r==o.size(); ui.patience=-1
			if id=="yusuf":
				if yes: await _speak(p,id,Db.l(V.yes)); _leave_door(); await ui.fade(1.,1.5); ending("kardes"); return
				await _speak(p,id,Db.l(V.no)); await _walk_off(p); Game.s.idx+=1; Game.save(); break
			if yes: await _speak(p,id,Db.l(V.yes)); await ui.fade(1.,.5); Snd.play("lock",-3); await _wait(.4); Snd.play("door_open",-1); var g:=Game.admit(id); await _wait(1.); Snd.play("door_close",-1); Snd.play("lock",-4); house.refresh(); out_line=g; await _back(); ui.note(g[0] if g.size() else "",5.)
			else:
				var eg:bool=Game.s.eg[id]; if eg: p.mood({"smile":.7}); p.stare=true
				await _speak(p,id,Db.l(V.nox if eg and V.has("nox") else V["no"])); if not eg: p.mood({"angry":.8})
				if eg and randf()<.35: await _scare(p)
				else: await _walk_off(p)
				Game.refuse(id); await _back()
			return
		var k=ks[r]
		if k is int:
			asked.append(k); pt-=1; var a:=Game.answer(id,k); await _speak(p,id,Db.l(a))
		else:
			looked.append(k); pt-=1; var res:=Game.look(id,k)
			match k:
				"eyes": p.mood({"wide":.6}); await _doorcam(e,16.,0.)
				"hands": p.play("hands",.4); await _doorcam(1.5,52.,atan((e-.16-1.50)/1.1))
				"breath": await _doorcam(e-.06,24.,0.)
			if res[2]: Snd.play("sting2",-14)
			await ui.line(Db.t(res[0],res[1])+("" if k in Game.s.known else "\n[i][color=#9a8f7a]"+Db.t("j_unk")+"[/color][/i]")); p.mood({}); p.play("cold" if not Game.s.eg[id] else "idle",.5); await _doorcam(1.50,58.,base)
		if pt==0 and not special: Snd.voice(V.voice); await ui.line(Db.t("door_tired3") if id=="yunus" else Db.t(["door_tired","door_tired2"].pick_random()))
	if id=="halil": await _speak(p,id,Db.l(V["no"])); await _walk_off(p); Game.s.idx+=1; Game.save()
	await _back(); ui.note(Db.t("t_exam") if id=="halil" else "",6.)
func _walk_off(p:Person)->void:
	ui.clear(); ui.text_l.text=""; breath.emitting=false; Snd.play("snowsteps",-5,1.,"Out"); var tw:=create_tween(); tw.tween_property(p,"rotation:y",p.rotation.y+PI*.9,.02 if ui.fast else .7); tw.tween_property(p,"position",p.position+Vector3(-1.2,-.3,6.),.02 if ui.fast else 2.6); await tw.finished
func _scare(p:Person)->void:
	ui.clear(); ui.text_l.text=""; breath.emitting=false; await _walk_off(p); await _wait(1.6); p.rotation.y=PI; p.position=Vector3(1.5,0,.78); p.signs({"eyes":1.,"teeth":1.,"veins":1.,"pale":.7,"neck":1.}); p.mood({"open":.9,"teeth":1.,"wide":1.}); p.play("off",0.); await _doorcam(p.eye_pos().y,60.,0.); Snd.play("sting1",0.); Snd.buzz(350); shake=1.2; await _wait(.75)
func _leave_door()->void: breath.emitting=false; house.fill.light_energy=0.; Snd.bed("wind_out",0.); ui.close_dlg()
func _back()->void:
	_leave_door(); await _peep(false); await ui.fade(1.,.3); if vis and is_instance_valid(vis): vis.queue_free(); vis=null
	mode="walk"; pos=Vector3(1.5,0,-1.1); yaw=PI; pitch=0.; ui.hud.visible=true; if Game.s.phase=="night": Snd.song("m_night",.55); Snd.bed("wind_in",.55); Snd.heart=0.
	vid="" if vid!="sayan" else vid; await ui.fade(0.,.4); busy=false
func _sayan(p:Person)->void:
	p.position.z=1.75; p.play("idle",0.); await _doorcam(1.5,58.,-.02); ui.open_dlg(true,"",""); Snd.heart=.5; await ui.line(Db.t("c_in1")); Snd.play("sayan",-2); await _doorcam(1.5,58.,.62); ui.name_l.text=Db.nm("sayan") if Db.V.has("sayan") else ["Sayan","The Counter"][Db.lang]; await ui.line(Db.t("c_in2")); Snd.play("breath",-6); await ui.line(Db.t("c_ask")); ui.set_text(Db.t("c_hint")); ui.clear(); var n:=await ui.counter(1); var r:=Game.count(n); Snd.heart=0.
	if r.dead: await ui.line(Db.t("c_alone") if r.get("alone",false) else Db.t("c_bad")); Snd.play("kill",0.); shake=1.5; await _wait(.5); _leave_door(); await ui.fade(1.,.2); ui.peep.visible=false; ending("sayildin"); return
	if r.ok: await ui.line(Db.t("c_ok")); await ui.line(Db.t("c_ok2")); await _back()
	elif r.get("alone",false): Snd.play("sting2",-4); await ui.line(Db.t("c_alone")); await ui.line(Db.t("c_warn")); house.refresh(); await _back()
	else:
		Snd.play("sting2",-4); await ui.line(Db.t("c_bad")); await ui.fade(1.,.4); Snd.play("groan",-5); await _wait(1.5); house.refresh(); await _back(); ui.note(Db.t("c_took",[Db.nm(r.took)]),7.)
	busy=false
func _board(p:Person)->void:
	var V:Dictionary=Db.V.tarik; ui.open_dlg(true,Db.nm("tarik"),Db.l(V.desc)); for l in V["in"]: await _speak(p,"tarik",Db.l(l))
	var asked:=[]
	while true:
		var o:=[]; var ks:=[]
		for i in 3: if not i in asked: o.append([Db.l(V.q[i].q)]); ks.append(i)
		var r:=await ui.choose(o,[[Db.t("door_give"),"",true,Game.s.guests.is_empty()],[Db.t("door_refuse")]])
		if r<o.size(): asked.append(ks[r]); await _speak(p,"tarik",Db.l(V.q[ks[r]].a)); continue
		if r==o.size():
			var L:Array=Game.s.guests.map(func(g): return [Db.nm(g.id)]); L.append([Db.t("m_back")]); ui.set_text(Db.t("b_who")); var c:=await ui.choose(L); if c>=L.size()-1: continue
			var id:String=Game.s.guests[c].id; await _speak(p,"tarik",Db.t("b_giveline")); Game.give(id); house.refresh(); await _back(); ui.note(Db.t("b_given",[Db.nm(id)]),7.)
		else: await _speak(p,"tarik",Db.t("b_none" if Game.s.guests.is_empty() else "b_refused")); Game.deny_board(); await _back(); ui.note(Db.t("b_seized"),5.)
		return
# ================= hold the door
func hold(front:bool,who:="")->bool:
	stick_off(); mode="card"; await ui.fade(1.,.25); ui.hud.visible=false; ui.close_dlg(); torch=torch or not Game.s.gen; var fig:Person
	if front: cam.position=Vector3(1.5,1.5,-.95); cam.rotation=Vector3(-.03,PI,0)
	else:
		cam.position=Vector3(-1.2,1.5,-1.95); cam.rotation=Vector3(-.02,-PI/2,0)
		if not leaf: leaf=MeshInstance3D.new(); var b:=BoxMesh.new(); b.size=Vector3(.05,2.04,.9); leaf.mesh=b; var m:=StandardMaterial3D.new(); m.shading_mode=0; m.albedo_texture=load("res://house/tex/a_rough_pine_door.jpg"); m.albedo_color=Color(.30,.21,.14); leaf.material_override=m; add_child(leaf)
		leaf.visible=true; fig=Person.new().setup(Db.V[who].model if who!="" else "soluk"); add_child(fig); for m in fig.find_children("*","MeshInstance3D",true,false): m.layers=2
		fig.position=Vector3(.30,0,-2.22); fig.rotation.y=-PI/2; fig.signs({"eyes":1.,"teeth":1.,"veins":1.,"pale":.8,"neck":1.,"hands":1.}); fig.mood({"open":.7,"teeth":1.,"wide":1.}); fig.play("off",0.); fig.stare=true; fig.ambient(Color(.05,.05,.06))
	cam.fov=62.; var m0:=.55; ui.meter=m0; tapn=0; Snd.heart=1.; await ui.fade(0.,.3); mode="hold"; var t:=0.; var hit:=0.; var hard:=Game.hard()*.40; var home:=cam.position
	while t<9. and m0>0. and m0<1.:
		await Engine.get_main_loop().process_frame; var d:=minf(get_process_delta_time(),.05); t+=d; hit-=d; m0-=hard*d*(1.+.35*sin(t*2.3)); 
		if tapn>0: m0+=tapn*.052; tapn=0; Snd.play("step%d"%(randi()%4),-10)
		if hit<0.: hit=randf_range(.35,1.1); Snd.play(["knock2","thud"].pick_random(),0.); shake=.55; Snd.buzz(70); m0-=.035
		ui.meter=clampf(m0,0.,1.); cam.position=home+Vector3(sin(t*7.)*.008,sin(t*9.)*.006,0)
		if leaf and not front: var a:=-lerpf(1.15,.03,clampf(m0*1.35,0,1))-shake*.12; leaf.rotation.y=a; leaf.position=Vector3(-.08,1.02,-1.50)+leaf.basis*Vector3(0,0,-.45)
	var ok:=m0>.0; ui.meter=-1.; Snd.heart=0.; mode="card"
	if ok: Snd.play("groan",-8,.8); await _wait(.8)
	else:
		if front: fig=Person.new().setup("soluk"); add_child(fig); for m in fig.find_children("*","MeshInstance3D",true,false): m.layers=2
		fig.signs({"eyes":1.,"teeth":1.,"veins":1.,"pale":.8,"neck":1.,"hands":1.}); fig.mood({"open":1.,"teeth":1.,"wide":1.}); fig.play("off",0.); if leaf: leaf.visible=false
		var f:=-cam.global_basis.z; fig.rotation.y=atan2(-f.x,-f.z); fig.position=Vector3(cam.position.x,0,cam.position.z)+Vector3(f.x,0,f.z)*.46; await Engine.get_main_loop().process_frame; cam.position.y=fig.eye_pos().y-.02; house.fill.position=cam.position+Vector3(0,-.35,0); house.fill.light_energy=1.2; Snd.play("kill",0.); Snd.play("sting1",0.); Snd.buzz(700); shake=2.; await _wait(1.1)
	await ui.fade(1.,.25); house.fill.light_energy=0.; if leaf: leaf.visible=false
	if fig: fig.queue_free()
	if ok and front: mode="walk"; pos=Vector3(1.5,0,-1.1); yaw=PI; ui.hud.visible=true; ui.note(Db.t("nt_held"),5.); await ui.fade(0.,.5)
	return ok
# ================= endings
func _final(notes:Array)->void:
	Game.s.day=10; Game.s.phase="day"; house.refresh(); for n in notes: await ui.card(n)
	await ui.card("",Db.t("day_last"),2.5); ending(Game.ending())
func ending(e:String)->void:
	Game.stage("7-end")
	last_ending=e; mode="end"; busy=true; ui.hud.visible=false; ui.close_dlg(); ui.peep.visible=false; ui.black.modulate.a=1.; for b in Snd.beds: Snd.bed(b,0.)
	Snd.heart=0.; Snd.song("m_end",.8); Game.finish(e); var cast:=[]
	if e in["tahliye","zincir","yalniz","kardes","onbir"]:
		for id in house.people.keys(): house.unseat(id)
		var night_:=e=="kardes"; house.set_light(1,1,0. if night_ else 1.); house.D=0. if night_ else 1.; Snd.bed("wind_out",.35); frost=0.; dark=.35
		if e!="yalniz": cast=["yusuf"] if e=="kardes" else Game.s.guests.map(func(g): return g.id)
		if e=="onbir": cast=["tarik"]
		for i in cast.size(): var p:=Person.new().setup(Db.V[cast[i]].model); add_child(p); p.position=Vector3(1.5+(i-(cast.size()-1)*.5)*.85,-.42,4.6+(i%2)*.7); p.rotation.y=PI+randf_range(-.2,.2) if e in["kardes","onbir"] else randf_range(-.35,.35); for m in p.find_children("*","MeshInstance3D",true,false): m.layers=2
		for p in get_children(): if p is Person: p.play("idle",0.); p.ambient(Color(.04,.055,.08) if night_ else Color(.36,.40,.46)); p.snow(.8); if e=="zincir" and Game.s.eg.get(p.id,false): p.rotation.y=PI; p.stare=true; p.signs({"eyes":1.})
		cam.position=Vector3(1.5,1.5,.6); cam.rotation=Vector3(-.10,PI,0); cam.fov=52.; await ui.fade(0.,2.5); create_tween().tween_property(cam,"position",Vector3(1.5,1.45,1.9),14.); await _wait(3.5); await ui.fade(.62,1.5)
	elif e in["sayildin","iceriden","kapi","temiz"]: Snd.play("kill",-6)
	await ui.card("",Db.t("e_%s_n"%e),2.8); var who:=Game.egs(); await ui.card(Db.t("e_"+e,[Db.nm(who[0].id) if who.size() else "?"]))
	if Db.has("e_%s2"%e): await ui.card(Db.t("e_%s2"%e))
	await ui.card(Db.t("e_stats",[Game.s.saved,Game.s.innocent,Game.s.turned])+"\n"+Db.t("e_count",[Game.conf.endings.size(),Game.ENDINGS.size()]))
	var good:=e in["tahliye","zincir","yalniz","kardes","onbir","egreti"]
	if not good and Game.has_check():
		var v:=ui.panel(Db.t("e_%s_n"%e)); v.alignment=1; v.add_child(Btn.new(Db.t("e_retry"),func(): ui.picked.emit(0),"menu")); v.add_child(Btn.new(Db.t("m_tomenu"),func(): ui.picked.emit(1),"menu")); var r:int=await ui.picked; ui.shut(v)
		if r==0:
			Game.load_save(Game.CHECK); Game.save(); Game.resume=true; get_tree().reload_current_scene()   # a fresh scene drops every waiting coroutine
			return
	Game.wipe(); await ui.fade(1.,1.); to_menu()
