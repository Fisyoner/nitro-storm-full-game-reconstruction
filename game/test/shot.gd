extends SceneTree
## Screenshots of real game states: -- outdir name...
var M; var G; var out:=""
func _init()->void: go.call_deferred()
func wait(n:int)->void:
	for i in n: await process_frame
func snap(n:String)->void:
	RenderingServer.render_loop_enabled=true; await wait(4); root.get_texture().get_image().save_jpg(out+"/"+n+".jpg",.9); RenderingServer.render_loop_enabled=false
func go()->void:
	var a:=OS.get_cmdline_user_args(); out=a[0]; root.size=Vector2i(1600,720); G=root.get_node("Game"); G.conf.quality=1; G.conf.endings=["tahliye"]; G.conf.lang=0; Db.lang=0
	G.new_run(); RenderingServer.render_loop_enabled=false
	M=load("res://main.tscn").instantiate(); root.add_child(M); current_scene=M; await wait(150)
	for w in a.slice(1): await one(w); print("ok ",w)
	quit()
func walk(x:float,n:float,yawd:float,pt:=-.08)->void:
	M.mode="walk"; M.pos=Vector3(x,0,-n); M.yaw=deg_to_rad(yawd); M.pitch=pt; M.ui.black.modulate.a=0; M.ui.hud.visible=true; await wait(8)
func run_day(n:int)->void:
	if M.menu_box: M.menu_box.queue_free(); M.menu_box=null
	G.s.day=n; G.s.phase="day"; G.s.stove=true; G.s.gen=true; G.s.guests=[]
	for id in ["suleyman","elif","hatice","nazli","riza","deniz"]: G.admit(id)
	M.house.refresh(); M._spots(); M._lights(); M.house.D=1.; await wait(3)
func one(w:String)->void:
	var ui=M.ui
	match w:
		"menu": ui.black.modulate.a=0; await wait(5); await snap(w)
		"day": 
			await run_day(4)
			for v in [["hall",1.5,.6,0],["living",3.6,1.2,-70],["living2",8.6,4.0,130],["kitchen",3.6,5.5,-50],["bed",-.6,.4,50],["guest",-.6,8.2,130],["store",7.5,5.6,-30]]: await walk(v[1],v[2],v[3]); await snap("d_"+v[0])
		"night":
			await run_day(4); G.s.phase="night"; M._lights(); M.house.D=0.
			for v in [["hall",1.5,7.6,180],["living",3.6,1.2,-70],["living2",8.6,4.0,130],["kitchen",3.6,5.5,-50],["bed",-.6,.4,50],["guest",-.6,8.2,130],["store",7.5,5.6,-30]]: await walk(v[1],v[2],v[3]); await snap("n_"+v[0])
			G.s.gen=false; M._lights(); await walk(1.5,7.6,180); await snap("n_torch"); G.s.gen=true; M._lights()
		_:
			if w.begins_with("door_"):
				if M.menu_box: M.menu_box.queue_free(); M.menu_box=null
				var id:=w.substr(5); G.s.phase="night"; M._lights(); M.house.D=0.; M.vid=id; ui.fast=true; M.mode="walk"; M.door(); await wait(140); await snap(w+"_a")
				ui.picked.emit(0); await wait(40); ui.picked.emit(0); await wait(60); await snap(w+"_b"); ui.picked.emit(3); await wait(70); await snap(w+"_c")
			elif w.begins_with("talk_"):
				await run_day(4); ui.fast=true; M.mode="walk"; M.busy=false; M.talk(w.substr(5)); await wait(40); await snap(w+"_a"); ui.picked.emit(1); await wait(20); ui.picked.emit(0); await wait(40); await snap(w+"_b")
			elif w=="hold": 
				if M.menu_box: M.menu_box.queue_free(); M.menu_box=null
				ui.fast=true; M.hold(false,"nazli"); await wait(70); await snap(w)
			elif w=="settings": ui.black.modulate.a=0; ui.settings(func(): pass); await wait(5); await snap(w); ui.modal.queue_free(); ui.modal=null
			elif w=="endings": ui.black.modulate.a=0; ui.endings(func(): pass); await wait(5); await snap(w); ui.modal.queue_free(); ui.modal=null
