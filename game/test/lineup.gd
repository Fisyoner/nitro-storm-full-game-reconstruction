extends SceneTree
func _init()->void: go.call_deferred()
func go()->void:
	var a:=OS.get_cmdline_user_args(); var out:=a[0]; var w:=Node3D.new(); root.add_child(w); root.size=Vector2i(1600,720)
	var env:=WorldEnvironment.new(); env.environment=Environment.new(); env.environment.background_mode=Environment.BG_COLOR; env.environment.background_color=Color(.02,.03,.045); env.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR; env.environment.ambient_light_color=Color(.35,.45,.6); env.environment.ambient_light_energy=.25; env.environment.tonemap_mode=Environment.TONE_MAPPER_ACES; w.add_child(env)
	var l:=OmniLight3D.new(); l.position=Vector3(.6,2.5,1.4); l.light_color=Color(1,.78,.5); l.light_energy=3.; l.omni_range=8; w.add_child(l)
	var cam:=Camera3D.new(); w.add_child(cam); cam.fov=30; cam.make_current(); var n:=0
	for spec in a.slice(1):
		var q:=spec.split(":"); var pr:=Person.new().setup(q[0]); w.add_child(pr); pr.play(q[1],0); pr.snow(.7)
		if q.size()>2: pr.signs({"eyes":1,"hands":1,"neck":1,"veins":1,"teeth":1}); pr.mood({"teeth":1})
		pr.position.x=n*.72; n+=1
	cam.position=Vector3((n-1)*.36,1.45,3.2 if n>2 else 1.7); 
	for i in 40: await process_frame
	root.get_texture().get_image().save_jpg(out); quit()
