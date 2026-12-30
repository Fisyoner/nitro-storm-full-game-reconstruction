extends SceneTree
## Draw load of the busiest views, on the medium preset
func _init()->void: go.call_deferred()
func go()->void:
	root.size=Vector2i(1600,720); var G=root.get_node("Game"); G.conf.quality=1; G.new_run(); var M=load("res://main.tscn").instantiate(); root.add_child(M); current_scene=M
	while not M.up: await process_frame
	for i in 12: await process_frame
	G.s.day=5; G.s.phase="day"; for id in ["suleyman","elif","hatice","nazli","riza","deniz"]: G.admit(id)
	M.house.refresh(); M._spots(); M._lights(); if M.menu_box: M.menu_box.queue_free()
	for v in [["hall",1.5,7.6,180],["hall2",1.5,.6,0],["living",3.6,1.2,-70],["living2",8.6,4.0,130],["kitchen",3.6,5.5,-50],["guest",-.6,8.2,130],["store",7.5,5.6,-30]]:
		M.mode="walk"; M.pos=Vector3(v[1],0,-v[2]); M.yaw=deg_to_rad(v[3]); 
		for i in 4: await process_frame
		var R:=RenderingServer; print(v[0]," draws ",R.get_rendering_info(R.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," tris ",R.get_rendering_info(R.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," texMB ",R.get_rendering_info(R.RENDERING_INFO_TEXTURE_MEM_USED)/1048576," bufMB ",R.get_rendering_info(R.RENDERING_INFO_BUFFER_MEM_USED)/1048576)
	quit()
