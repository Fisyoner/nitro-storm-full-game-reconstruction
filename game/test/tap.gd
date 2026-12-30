extends SceneTree
## Real touch events in window pixels, in a window that is not the design size.
func _init()->void: go.call_deferred()
func tap(p:Vector2,i:=0,rel:=true)->void:
	var e:=InputEventScreenTouch.new(); e.index=i; e.position=p; e.pressed=true; Input.parse_input_event(e); await process_frame; await process_frame
	if rel: up(p,i); await process_frame
func up(p:Vector2,i:int)->void: var e:=InputEventScreenTouch.new(); e.index=i; e.position=p; e.pressed=false; Input.parse_input_event(e)
func drag(p:Vector2,r:Vector2,i:int)->void: var e:=InputEventScreenDrag.new(); e.index=i; e.position=p; e.relative=r; Input.parse_input_event(e)
func go()->void:
	var G=root.get_node("Game"); G.wipe(); G.conf.endings=["buz"]; root.size=Vector2i(1200,540); var M=load("res://main.tscn").instantiate(); root.add_child(M); current_scene=M
	while not M.up: await process_frame
	for i in 150: await process_frame
	var k:float=1200./M.ui.W().x; print("W ",M.ui.W()," k ",k)
	for b in M.ui._btns(): if b.text==Db.t("m_new"): await tap(b.get_global_rect().get_center()*k); break
	print("menu tap started game: ",M.busy); M.ui.fast=true
	for i in 900:
		await process_frame
		if M.mode=="walk": break
		if i%12==0: await tap(Vector2(600,200))
	for i in 40: await process_frame
	var p0:Vector3=M.pos; var y0:float=M.yaw
	await tap(Vector2(150,400),0,false); drag(Vector2(150,470),Vector2(0,70),0); await tap(Vector2(800,250),1,false)
	for i in 20: drag(Vector2(800+i*6,250),Vector2(6,0),1); await process_frame
	print("two fingers: moved ",(M.pos-p0).length()>.2," turned ",absf(M.yaw-y0)>.1); up(Vector2(150,470),0); up(Vector2(900,250),1); await process_frame; await process_frame
	print("stick released: ",not M.ui.stick_on," look released: ",M.look_id==-1); await tap(M.ui.b_pause.get_global_rect().get_center()*k); await process_frame; print("pause open: ",M.ui.modal!=null); quit()
