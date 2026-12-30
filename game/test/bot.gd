extends SceneTree
## Plays whole games through the real screens by pressing real on-screen buttons. -- seed seconds [style]
var M; var G; var rng:=RandomNumberGenerator.new(); var stuck:=0; var sig:=""; var ends:={}; var presses:=0; var days:={}; var opened:={}; var style:="iyi"; var last:=""
func _init()->void: go.call_deferred()
func press(p:Vector2,i:=0)->void:
	for d in [true,false]: var e:=InputEventScreenTouch.new(); e.index=i; e.position=p; e.pressed=d; M.ui._input(e)
	presses+=1
func start()->void:
	M=load("res://main.tscn").instantiate(); root.add_child(M); current_scene=M
	while not M.up: await process_frame
	M.ui.fast=true
func go()->void:
	var a:=OS.get_cmdline_user_args(); seed(int(a[0])); rng.seed=int(a[0]); if a.size()>2: style=a[2]
	root.size=Vector2i(int(a[3]) if a.size()>3 else 1600,720); G=root.get_node("Game"); G.conf.lang=int(a[0])%2; Db.lang=G.conf.lang; G.conf.quality=0; G.conf.endings=[]; RenderingServer.render_loop_enabled=false; await start()
	var t0:=Time.get_ticks_msec(); var n:=0
	while Time.get_ticks_msec()-t0<int(a[1])*1000:
		await process_frame; n+=1
		if not is_instance_valid(M) or current_scene!=M:
			if current_scene: M=current_scene; M.ui.fast=true
			else: continue
		if not M.up: continue
		step()
		if M.last_ending!=last: last=M.last_ending; if last!="": ends[last]=ends.get(last,0)+1; print("ending ",last," day ",G.s.day)
		if G.s.size(): days[int(G.s.day)]=true
		var x:=str(M.mode,M.busy,M.waiting,G.s.get("day",0),G.s.get("phase",""),G.s.get("idx",0),M.ui.text_l.text,M.ui.opts.get_child_count(),M.near.size())
		if x==sig: stuck+=1
		else: stuck=0; sig=x
		if stuck==2500: print("STUCK ",x," modal=",M.ui.modal," black=",M.ui.black.modulate.a," meter=",M.ui.meter); quit(1); return
	print("seed ",a[0]," endings ",ends," presses ",presses," days ",days.keys()," frames ",n); quit()
func step()->void:
	var ui=M.ui
	if M.mode=="hold": if rng.randf()<(.75 if style!="kotu" else .1): press(Vector2(800,600))
	if M.mode=="hold": return
	var ov:bool=ui.over.get_child_count()>0 and ui.modal==null
	if ov: press(Vector2(800,20)); return
	if M.mode=="walk" and not M.busy: return walk()
	var L:Array=ui._btns().filter(func(b): return b.is_visible_in_tree() and not b.off and not b is Slide and not (b.get_parent()==ui.hud))
	if L.is_empty(): return
	if rng.randf()<.5: return
	# leave settings-like menus, never quit
	L=L.filter(func(b): return not b.text in[Db.t("m_quit"),Db.t("m_tomenu"),Db.t("s_lang")])
	if L.is_empty(): return
	var b=L[rng.randi()%L.size()]
	if style=="iyi" and M.mode=="door" and G.s.eg.has(M.vid):
		for q in L:
			if G.s.eg[M.vid] and q.text==Db.t("door_no") or not G.s.eg[M.vid] and q.text==Db.t("door_let") and rng.randf()<.95: b=q
	if style=="iyi" and M.vid=="sayan" and M.mode=="door" and ui.modal: G.s.guests; for c in ui.modal.get_children(): if c is Label and c.text!=str(G.breathing()): for q in L: if q.text==("+" if int(c.text)<G.breathing() else "−"): b=q
	var c:Vector2=b.get_global_rect().get_center(); if not Rect2(Vector2.ZERO,ui.W()).encloses(b.get_global_rect()): print("OFFSCREEN ",b.text," ",b.get_global_rect())
	for q in L: if q!=b and q.get_global_rect().intersects(b.get_global_rect().grow(-2)): print("OVERLAP ",q.text,"|",b.text," mode ",M.mode)
	opened[b.text]=true; press(c)
func at(x:float,n:float,tx:float,tn:float,h:=1.2)->void:
	M.pos=Vector3(x,0,-n); var d:=Vector3(tx-x,h-1.58,-(tn-n)); M.yaw=atan2(-d.x,-d.z); M.pitch=atan2(d.y,Vector2(d.x,d.z).length())
var goal:=0
func walk()->void:
	if M.ui.black.modulate.a>.5: return
	if M.near.size() and rng.randf()<.34: press(M.ui.b_act.get_global_rect().get_center()); return
	if rng.randf()<.8: return
	if M.waiting: at(1.5,1.0,1.5,0.,1.35); return
	if G.s.phase=="night" and not M.sleepy: return
	goal=(goal+1)%13
	match goal:
		0: at(7.6,3.4,8.2,4.2,.6)
		1: at(3.9,7.3,3.62,8.2,.95)
		2: at(7.9,7.2,8.3,8.0,.6)
		3: at(4.3,1.6,3.5,1.3,.6)
		4: at(2.2,1.7,2.95,1.35,1.3)
		5: at(1.0,3.1,.05,3.1,1.4)
		6,7,8,9:
			var k:Array=M.house.people.keys(); if k.size(): var p=M.house.people[k[rng.randi()%k.size()]]; var q:Vector3=p.position+p.basis.z*1.2; at(q.x,-q.z,p.position.x,-p.position.z,.3 if p.dead else 1.1)
		10: at(1.5,1.0,1.5,0.,1.35)
		11: if rng.randf()<.1: press(M.ui.b_jour.get_global_rect().get_center())
		12: at(-2.4,2.4,-3.1,3.2,.6)
