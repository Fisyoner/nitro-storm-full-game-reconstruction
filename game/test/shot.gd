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
	M=load("res://main.tscn").instantiate(); root.add_child(M); current_scene=M
	while not M.up: await process_frame
	await wait(150)
	for w in a.slice(1): await one(w); print("ok ",w)
	quit()
func walk(x:float,n:float,yawd:float,pt:=-.08)->void:
	M.mode="walk"; M.pos=Vector3(x,0,-n); M.yaw=deg_to_rad(yawd); M.pitch=pt; M.ui.black.modulate.a=0; M.ui.hud.visible=true; await wait(8)
func run_day(n:int)->void:
	if M.menu_box: M.menu_box.queue_free(); M.menu_box=null
	G.s.day=n; G.s.phase="day"; G.s.stove=true; G.s.gen=true; G.s.guests=[]
	for id in ["suleyman","elif","hatice","nazli","riza","deniz"]: G.s.eg[id]=false; G.admit(id)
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
			elif w.begins_with("kill_"):
				await run_day(5); var id=w.substr(5).trim_suffix("!"); G.s.eg[id]=w.ends_with("!"); M.house.refresh(); M.mode="talk"; ui.hud.visible=false; ui.black.modulate.a=0; var p=M.house.people[id]; M._face(p); M._light_face(p); await wait(20); M._slaughter(id,p)
				for i in 7: await wait([5,14,24,30,30,34,60][i]); await snap(w.trim_suffix("!")+("_e" if w.ends_with("!") else "_")+str(i))
				await wait(150); ui.shut_all(); ui.black.modulate.a=0; M.mode="walk"; ui.hud.visible=true; var l=M.house.lying(int(G.s.bodies[-1].slot)); var c:Vector3=l.origin+l.basis.y*.9; var o:Vector3=c+(Vector3(5.8,0,-2.6)-c).normalized()*2.; await walk(o.x,-o.z,rad_to_deg(atan2(-(c-o).x,-(c-o).z)),-.5); await snap(w.trim_suffix("!")+("_e" if w.ends_with("!") else "_")+"z")
			elif w=="scrub":
				await run_day(5); G.s.eg["suleyman"]=false; G.s.bodies.append({"id":"x","slot":0}); G.s.bodies.clear(); var l=M.house.lying(0); M.house.gore.mark("suleyman",Vector3(l.origin.x,1.1,l.origin.z),Vector3(0,0,-1),l.origin+l.basis.y,0); M.house.refresh(); M.busy=false; ui.black.modulate.a=0; var f:Vector3=l.origin+l.basis.y
				var o:Vector3=f+Vector3(0,0,1.2); await walk(o.x,-o.z,0,-.6); for i in 14: M.house.gore.walk(f+Vector3(i*.18,0,.3),-PI/2,.35)
				await wait(20); print("near: ",M.near.l.call() if M.near.size() else "none"); await snap("scrub1"); var n0:int=G.s.energy; ui.fast=true; M.scrub("suleyman"); await wait(60); print("stains ",G.s.stains.size()," energy ",n0,"->",G.s.energy); await snap("scrub2")
			elif w=="ask": M.menu_box.queue_free(); M.menu_box=null; ui.ask_gore(); await wait(10); await snap(w)
			elif w=="board":
				await run_day(5); M.vid="tarik"; ui.fast=true; M.mode="walk"; M.door(); await wait(140); ui.picked.emit(0); await wait(30); ui.picked.emit(0); await wait(40); await snap(w)
			elif w=="tests":
				await run_day(5); await walk(5.9,3.9,20); M.ui.act("",""); G.s.known=["eyes","hands","breath"]; G.s.guests[1].seen={"eyes":true,"neck":false}; M.busy=true
				ui.journal(0); await wait(5); await snap("j0"); ui.shut_all(); await wait(2); ui.journal(1); await wait(5); await snap("j1"); ui.shut_all(); await wait(3)
				M.busy=false; ui.fast=true; M.phone(); await wait(20); await snap("phone"); ui.picked.emit(0); await wait(20); await snap("phone2")
			elif w.begins_with("ghost_"):
				await run_day(5); var id=w.substr(6); for k in ["neck"]:
					G.s.eg[id]=true; G.s.signs[id]=["teeth","hands","neck"]; ui.fast=true; M.mode="talk"; M.ui.hud.visible=false; M.ui.black.modulate.a=0; M.house.refresh(); M._face(M.house.people[id]); M._light_face(M.house.people[id]); ui.open_dlg(false,"Nazlı",""); M.house.people[id].signs(G.visual(id)); M._exam(id,M.house.people[id]); await wait(6); ui.picked.emit({"hands":1,"teeth":2,"neck":4}[k]); await wait(60); await snap("x_"+id+"_"+k); ui.picked.emit(0); await wait(8); ui.picked.emit(5); await wait(8)
				if id=="nazli": G.shoot("suleyman"); M.house.refresh(); ui.close_dlg(); await wait(60); await walk(5.2,2.6,175,-.35); await snap("x_dead")
			elif w.begins_with("end_"): 
				await run_day(9); ui.fast=true; ui.fast=false; M.ending(w.substr(4)); await wait(330); await snap(w); await wait(200); await snap(w+"2")
			elif w=="hold": 
				if M.menu_box: M.menu_box.queue_free(); M.menu_box=null
				ui.fast=true; M.hold(false,"nazli"); await wait(70); await snap(w)
			elif w=="settings": ui.black.modulate.a=0; ui.settings(func(): pass); await wait(5); await snap(w); ui.modal.queue_free(); ui.modal=null
			elif w=="endings": ui.black.modulate.a=0; ui.endings(func(): pass); await wait(5); await snap(w); ui.modal.queue_free(); ui.modal=null
