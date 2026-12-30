class_name Ui extends CanvasLayer
## Every screen, plus raw touch routing. Screens are built in code; `await` returns the player's choice.
signal picked(i:int); signal walk_touch(e:InputEvent)
var root:Control; var post:ColorRect; var peep:ColorRect; var hud:Control; var dlg:Control; var over:Control; var black:ColorRect; var msg:Label; var ban:Label; var modal:Control; var touches:={}
var name_l:Label; var text_l:RichTextLabel; var opts:VBoxContainer; var bigs:HBoxContainer; var desc_l:Label; var pat:Control; var patience:=-1; var typing:=false; var _type:=0.; var res:Control; var b_act:Btn; var b_pause:Btn; var b_jour:Btn; var b_torch:Btn; var stick:Control; var stick_on:=false; var stick_o:=Vector2.ZERO; var stick_v:=Vector2.ZERO; var meter:=-1.; var meter_c:Control; var safe:=Vector2(36,36); var tapped:=false; var back:Callable; var _msg_t:=0.; var _ban_t:=0.; var fast:=false; var sc_title:Label
const INK:=Color(.90,.86,.78); const RUST:=Color(.80,.36,.18)
func _ready()->void:
	layer=5; process_mode=PROCESS_MODE_ALWAYS
	Btn.fh=load("res://fonts/Oswald.ttf"); Btn.fs=load("res://fonts/Spectral-Regular.ttf")
	root=Control.new(); root.set_anchors_preset(15); root.mouse_filter=2; add_child(root)
	peep=_shade("peep"); peep.visible=false; post=_shade("post")
	lens=TextureRect.new(); lens.texture=load("res://fx/lens.png"); lens.set_anchors_preset(15); lens.expand_mode=1; lens.mouse_filter=2; lens.modulate=Color(.45,0,0,0); root.add_child(lens)
	hud=_full(root); dlg=_full(root); black=ColorRect.new(); black.color=Color(.008,.009,.012,1); black.set_anchors_preset(15); black.mouse_filter=2; root.add_child(black); over=_full(root)
	_hud(); _dlg(); get_viewport().size_changed.connect(_fit); _fit(); hud.visible=false; dlg.visible=false
func _full(p:Node)->Control: var c:=Control.new(); c.set_anchors_preset(15); c.mouse_filter=2; p.add_child(c); return c
func _shade(n:String)->ColorRect: var c:=ColorRect.new(); c.set_anchors_preset(15); c.mouse_filter=2; var m:=ShaderMaterial.new(); m.shader=load("res://shaders/%s.gdshader"%n); c.material=m; root.add_child(c); return c
func W()->Vector2: return root.get_viewport_rect().size
func _fit()->void:
	var z:=W(); var win:=Vector2(DisplayServer.window_get_size()); safe=Vector2(36,36)
	if OS.has_feature("mobile"): var a:=DisplayServer.get_display_safe_area(); var k:=z.x/maxf(win.x,1.); safe.x=maxf(28.,maxf(a.position.x,win.x-a.end.x)*k+14)
	peep.material.set_shader_parameter("size",z); peep.material.set_shader_parameter("c",Vector2(safe.x+358,z.y*.5)); peep.material.set_shader_parameter("r",326.)
	_place()
func label(t:String,sz:int,font:Font=null,col:=INK)->Label:
	var l:=Label.new(); l.text=t; l.add_theme_font_override("font",font if font else Btn.fs); l.add_theme_font_size_override("font_size",sz); l.add_theme_color_override("font_color",col); l.add_theme_color_override("font_shadow_color",Color(0,0,0,.8)); l.add_theme_constant_override("shadow_offset_y",2); l.mouse_filter=2; return l
# ---------- touch
func _input(e:InputEvent)->void:
	if e is InputEventScreenTouch:
		if e.pressed:
			tapped=true
			for b in _btns(): if b.hit(e.position): b.held=true; touches[e.index]=b; if b is Slide: b.drag(e.position)
			if not touches.has(e.index): touches[e.index]=null; walk_touch.emit(e)
			if typing and touches[e.index]==null: typing=false; text_l.visible_ratio=1.
		else:
			var b=touches.get(e.index); if b!=null and not is_instance_valid(b): touches.erase(e.index); return
			touches.erase(e.index)
			if b!=null:
				if is_instance_valid(b):
					b.held=false
					if b.hit(e.position): b.tap()
			else: walk_touch.emit(e)
	elif e is InputEventScreenDrag:
		var b=touches.get(e.index); if b==null: walk_touch.emit(e)
		elif is_instance_valid(b) and b is Slide: b.drag(e.position)
func _btns()->Array:
	var a:=get_tree().get_nodes_in_group("btn"); return a.filter(func(b): return modal.is_ancestor_of(b)) if modal and is_instance_valid(modal) else a
func _notification(w:int)->void:
	if w==NOTIFICATION_WM_GO_BACK_REQUEST and back.is_valid(): back.call()
# ---------- hud
func _hud()->void:
	res=Control.new(); res.mouse_filter=2; hud.add_child(res); res.draw.connect(_draw_res)
	b_pause=Btn.new("",Callable(),"icon"); b_pause.icon="pause"; b_jour=Btn.new("",Callable(),"icon"); b_jour.icon="journal"; b_torch=Btn.new("",Callable(),"icon"); b_torch.icon="torch"; b_act=Btn.new("",Callable(),"round"); b_act.icon="hand"
	for b in [b_pause,b_jour,b_torch,b_act]: hud.add_child(b)
	stick=Control.new(); stick.mouse_filter=2; hud.add_child(stick); stick.draw.connect(func():
		var o:=stick_o if stick_on else Vector2(safe.x+130,W().y-150); var a:=.5 if stick_on else .22; stick.draw_circle(o,92,Color(0,0,0,.18)); stick.draw_arc(o,92,0,TAU,48,Color(1,.9,.75,a),2.,true); stick.draw_circle(o+stick_v*70,36,Color(1,.92,.8,a*.8)))
	msg=label("",27); msg.horizontal_alignment=1; msg.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; root.add_child(msg); ban=label("",30,Btn.fh); ban.horizontal_alignment=1; hud.add_child(ban)
	meter_c=Control.new(); meter_c.mouse_filter=2; root.add_child(meter_c); meter_c.draw.connect(func():
		if meter<0.: return
		var w:=W(); var r:=Rect2(w.x*.5-280,w.y*.80,560,26); meter_c.draw_rect(r,Color(0,0,0,.7)); meter_c.draw_rect(Rect2(r.position,Vector2(560*meter,26)),RUST if meter<.35 else INK); meter_c.draw_rect(r,Color(1,.9,.75,.5),false,2.)
		meter_c.draw_rect(Rect2(w.x*.5-330,w.y*.095,660,w.y*.20),Color(0,0,0,.62))
		meter_c.draw_string(Btn.fh,Vector2(0,w.y*.20),Db.t("nt_attack"),1,w.x,64,INK); meter_c.draw_string(Btn.fh,Vector2(0,w.y*.27),Db.t("nt_attack_sub"),1,w.x,30,Color(INK,.7)))
func _place()->void:
	if not b_act: return
	var z:=W(); b_pause.position=Vector2(z.x-safe.x-76,24); b_jour.position=b_pause.position-Vector2(92,0); b_torch.position=b_jour.position-Vector2(92,0); b_act.position=Vector2(z.x-safe.x-150,z.y-200); res.position=Vector2(safe.x,28); msg.position=Vector2(z.x*.5-420,z.y*.70); msg.size=Vector2(840,120); ban.position=Vector2(0,96); ban.size=Vector2(z.x,50)
	if dlg and opts: _place_dlg(peep.visible)
	res.queue_redraw(); stick.queue_redraw()
func _draw_res()->void:
	if Game.s.is_empty(): return
	var s:=Game.s; var x:=0.; res.draw_string(Btn.fh,Vector2(0,28),Db.t("day" if s.phase=="day" else "night",[s.day]),0,-1,30,INK); x=170
	for k in ["energy","food","wood","fuel","shells","guests"]:
		var n:int=s.guests.size() if k=="guests" else int(s[k]); var low:bool=(k=="food" and n<Game.meal()) or (k in["wood","fuel"] and n<1); var c:=Color(.95,.40,.28) if low else INK
		Icon.draw(res,k,Vector2(x+14,17),13,c); res.draw_string(Btn.fh,Vector2(x+36,28),("%d/6"%n) if k=="guests" else str(n),0,-1,27,c); x+=104 if k!="shells" else 96
func note(t:String,sec:=4.)->void: msg.text=t; msg.modulate.a=1; _msg_t=sec
func banner(t:String,sec:=5.)->void: ban.text=t; _ban_t=sec
func act(t:String,icon:="hand")->void:
	b_act.visible=t!=""; if t!="" and (b_act.icon!=icon or act_l!=t): b_act.icon=icon; b_act.queue_redraw()
	act_l=t
var act_l:=""
# ---------- dialogue
func _dlg()->void:
	name_l=label("",40,Btn.fh); desc_l=label("",21,null,Color(INK,.55)); text_l=RichTextLabel.new(); text_l.bbcode_enabled=true; text_l.scroll_active=false; text_l.mouse_filter=2; text_l.add_theme_font_override("normal_font",Btn.fs); text_l.add_theme_font_override("italics_font",load("res://fonts/Spectral-Italic.ttf")); text_l.add_theme_color_override("default_color",INK); text_l.add_theme_color_override("font_shadow_color",Color(0,0,0,.9))
	opts=VBoxContainer.new(); opts.add_theme_constant_override("separation",8); opts.mouse_filter=2; bigs=HBoxContainer.new(); bigs.add_theme_constant_override("separation",18); bigs.mouse_filter=2; pat=Control.new(); pat.mouse_filter=2
	pat.draw.connect(func():
		if patience>=0: for i in 4: pat.draw_circle(Vector2(8+i*24,8),7,RUST if i<patience else Color(1,1,1,.12)))
	for c in [name_l,desc_l,text_l,opts,bigs,pat]: dlg.add_child(c)
	var bg:=TextureRect.new(); var g:=GradientTexture2D.new(); var gr:=Gradient.new(); gr.colors=PackedColorArray([Color(.01,.011,.014,0),Color(.01,.011,.014,.9)]); gr.offsets=PackedFloat32Array([0.,.42]); g.gradient=gr; bg.texture=g; bg.mouse_filter=2; bg.expand_mode=1; dlg.add_child(bg); dlg.move_child(bg,0); bg.name="bg"
## split: peephole layout has its circle on the left; close-ups keep the face left of centre as well
func _place_dlg(split:bool)->void:
	var z:=W(); var x:float=(safe.x+745) if split else z.x*.56; var w:float=z.x-safe.x-x; name_l.position=Vector2(x,26); desc_l.position=Vector2(x,78); pat.position=Vector2(z.x-safe.x-96,46); text_l.position=Vector2(x,116); text_l.size=Vector2(w,186); opts.position=Vector2(x,302); opts.size=Vector2(w,10); bigs.position=Vector2(x,z.y-112); bigs.size=Vector2(w,86)
	text_l.add_theme_font_size_override("normal_font_size",27 if w>640 else 25); text_l.add_theme_font_size_override("italics_font_size",27 if w>640 else 25)
	var bg:TextureRect=dlg.get_node("bg"); bg.visible=not split; bg.position=Vector2(z.x*.38,0); bg.size=Vector2(z.x*.62,z.y)
func open_dlg(split:bool,n:String,d:String)->void: _place_dlg(split); name_l.text=n; desc_l.text=d; text_l.text=""; clear(); dlg.visible=true
func close_dlg()->void: dlg.visible=false; clear(); patience=-1
func clear()->void:
	for c in opts.get_children()+bigs.get_children(): c.queue_free(); c.get_parent().remove_child(c)
func set_text(t:String)->void:
	text_l.text=("[i]%s[/i]"%t) if t.begins_with("(") else t; text_l.visible_ratio=0.; _type=0.; typing=true
	if fast: text_l.visible_ratio=1.; typing=false
## show a line and wait until it is typed out and tapped
func line(t:String)->void:
	set_text(t); clear(); var b:=Btn.new("▸",func():
		if typing: typing=false; text_l.visible_ratio=1.
		else: picked.emit(0),"choice"); opts.add_child(b); await picked
## options: [text, value?, sub?, danger?, off?]; big: same, shown as large buttons
func choose(o:Array,big:=[])->int:
	clear(); var i:=0
	var row:HBoxContainer
	for q in o:
		if q.size()>4 and q[4]:   # the three quick looks share one row
			if not row: row=HBoxContainer.new(); row.mouse_filter=2; row.add_theme_constant_override("separation",8); opts.add_child(row)
			var b:=_opt(q,i,"small"); b.size_flags_horizontal=3; row.add_child(b)
		else: opts.add_child(_opt(q,i,"choice"))
		i+=1
	for q in big: var b:=_opt(q,i,"big"); b.size_flags_horizontal=3; bigs.add_child(b); i+=1
	var r:int=await picked; clear(); return r
func _opt(q:Array,i:int,k:String)->Btn: var b:=Btn.new(q[0],func(): picked.emit(i),k); b.sub=q[1] if q.size()>1 else ""; b.danger=q.size()>2 and q[2]; b.off=q.size()>3 and q[3]; return b
# ---------- full-screen cards
func fade(to:float,sec:=.6)->void:
	if fast: sec=.02
	var t:=create_tween(); t.tween_property(black,"modulate:a",to,sec); await t.finished
func card(t:String,title:="",sec:=0.)->void:
	var c:=_full(over); var v:=VBoxContainer.new(); v.set_anchors_preset(15); v.alignment=1; v.add_theme_constant_override("separation",22); v.mouse_filter=2; c.add_child(v)
	if title!="": var h:=label(title,66,Btn.fh); h.horizontal_alignment=1; v.add_child(h)
	if t!="": var l:=label(t,34); l.horizontal_alignment=1; l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; l.custom_minimum_size=Vector2(minf(1060,W().x-160),0); l.size_flags_horizontal=4; v.add_child(l)
	c.modulate.a=0; var tw:=create_tween(); tw.tween_property(c,"modulate:a",1.,.02 if fast else .7); await tw.finished
	if sec>0.: await get_tree().create_timer(.05 if fast else sec).timeout
	else:
		var hint:=label(Db.t("tap"),20,Btn.fh,Color(INK,.4)); hint.set_anchors_preset(3); hint.position=W()-Vector2(safe.x+90,60); c.add_child(hint); tapped=false
		while not tapped: await get_tree().process_frame
	tw=create_tween(); tw.tween_property(c,"modulate:a",0.,.02 if fast else .4); await tw.finished; c.queue_free()
# ---------- panels
func panel(title:String)->VBoxContainer:
	var c:=_full(over); var d:=ColorRect.new(); d.color=Color(.012,.013,.017,.93); d.set_anchors_preset(15); d.mouse_filter=2; c.add_child(d); var h:=label(title,46,Btn.fh); h.position=Vector2(safe.x+10,22); c.add_child(h)
	var v:=VBoxContainer.new(); v.position=Vector2(safe.x+10,104); v.size=Vector2(W().x-safe.x*2-20,W().y-120); v.add_theme_constant_override("separation",10); v.mouse_filter=2; c.add_child(v); modal=c; v.set_meta("c",c); return v
func close_btn(v:VBoxContainer,then:=Callable())->void:
	var b:=Btn.new("",func(): shut(v); if then.is_valid(): then.call(),"icon"); b.icon="x"; b.position=Vector2(W().x-safe.x-76,24); v.get_meta("c").add_child(b); back=b.tap
func shut(v:VBoxContainer)->void: modal=null; back=Callable(); v.get_meta("c").queue_free()
func shut_all()->void:
	if modal: modal.queue_free(); modal=null; back=Callable()
func confirm(t:String)->bool:
	var v:=panel(""); var l:=label(t,34); l.horizontal_alignment=1; l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; v.add_child(l); v.alignment=1; var h:=HBoxContainer.new(); h.alignment=1; h.add_theme_constant_override("separation",40); h.mouse_filter=2; v.add_child(h)
	for i in 2: h.add_child(_opt([Db.t(["yes_","no_"][i])],i,"big"))
	var r:int=await picked; shut(v); return r==0
## asked before the first night of every new game
func ask_gore()->void:
	black.modulate.a=0.; var v:=panel(Db.t("gore_ask")); var l:=label(Db.t("gore_ask2"),28); l.horizontal_alignment=1; l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; v.add_child(l)
	for i in 2: var b:=_opt([Db.t("gore_ask_%d"%(2-i)),"",i==0],i,"big"); v.add_child(b)
	var r:int=await picked; shut(v); black.modulate.a=1.; Game.conf.gore=1 if r==1 else 2; Game.save_conf()
func settings(then:Callable)->void:
	var v:=panel(Db.t("m_settings")); var C:=Game.conf; close_btn(v,then); var g:=GridContainer.new(); g.columns=2; g.add_theme_constant_override("h_separation",70); g.add_theme_constant_override("v_separation",12); g.mouse_filter=2; v.add_child(g)
	var row:=func(t:String,n:Control)->void: var h:=HBoxContainer.new(); h.mouse_filter=2; var l:=label(Db.t(t),25); l.custom_minimum_size=Vector2(minf(280,W().x*.17),58); l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; l.vertical_alignment=1; h.add_child(l); h.add_child(n); g.add_child(h)
	var wd:=minf(420,W().x*.25)
	var lb:=Btn.new(["Türkçe","English"][Db.lang],Callable(),"small"); lb.cb=func(): Db.lang=1-Db.lang; C.lang=Db.lang; Game.save_conf(); shut(v); settings(then); refresh_lang.emit()
	row.call("s_lang",lb)
	for k in [["s_sens","sens"],["s_music","music"],["s_sfx","sfx"],["s_text","text"],["s_bright","bright"]]:
		var s:=Slide.new(C[k[1]],func(x): C[k[1]]=x; Snd.vol(); Game.save_conf()); s.custom_minimum_size.x=wd; row.call(k[0],s)
	var q:=Btn.new(Db.t(["s_low","s_mid","s_high"][int(C.quality)]),Callable(),"small"); q.cb=func(): C.quality=(int(C.quality)+1)%3; q.text=Db.t(["s_low","s_mid","s_high"][int(C.quality)]); Game.save_conf(); quality.emit()
	row.call("s_quality",q)
	var gb:=Btn.new(Db.t("gore_%d"%int(C.gore)),Callable(),"small"); gb.danger=int(C.gore)==2; gb.cb=func(): C.gore=(int(C.gore)+2)%3; gb.text=Db.t("gore_%d"%int(C.gore)); gb.danger=int(C.gore)==2; Game.save_conf()
	row.call("s_gore",gb)
	for k in [["s_vib","vib"],["s_invert","invert"]]:
		var b:=Btn.new(Db.t("on" if C[k[1]] else "off"),Callable(),"small"); b.cb=func(): C[k[1]]=not C[k[1]]; b.text=Db.t("on" if C[k[1]] else "off"); Game.save_conf(); Snd.buzz(40)
		row.call(k[0],b)
signal refresh_lang; signal quality
func endings(then:Callable)->void:
	var v:=panel(Db.t("m_endings")); close_btn(v,then); var got:Array=Game.conf.endings; v.add_child(label(Db.t("e_count",[got.size(),Game.ENDINGS.size()]),24,null,Color(INK,.6))); var g:=GridContainer.new(); g.columns=4; g.add_theme_constant_override("h_separation",16); g.add_theme_constant_override("v_separation",16); g.mouse_filter=2; v.add_child(g); var w:=(W().x-safe.x*2-70)/4.
	for e in Game.ENDINGS:
		var b:=Btn.new(Db.t("e_%s_n"%e) if e in got else "? ? ?",Callable(),"big"); b.custom_minimum_size=Vector2(w,130); b.off=not e in got; b.cb=func(): shut(v); await card(Db.t("e_"+e)+("\n\n"+Db.t("e_%s2"%e) if Db.has("e_%s2"%e) else ""),Db.t("e_%s_n"%e)); endings(then)
		if e=="zincir": b.cb=func(): shut(v); await card(Db.t("e_"+e,["?"])+"\n\n"+Db.t("e_%s2"%e),Db.t("e_%s_n"%e)); endings(then)
		g.add_child(b)
func credits(then:Callable)->void:
	var v:=panel(Db.t("m_credits")); close_btn(v,then); var l:=label(Db.t("credits"),25); l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; v.add_child(l)
func journal(tab:=0,then:=Callable())->void:
	var v:=panel(Db.t("journal")); close_btn(v,then); Snd.play("page",-6); var h:=HBoxContainer.new(); h.add_theme_constant_override("separation",14); h.mouse_filter=2; v.get_meta("c").add_child(h); h.position=Vector2(safe.x+230,28); var s:=Game.s
	for i in 3: var b:=Btn.new(Db.t(["j_signs","j_people","j_log"][i]),func(): shut(v); journal(i,then),"small"); b.custom_minimum_size.x=190; b.danger=i==tab; h.add_child(b)
	var add:=func(t:String,c:=INK,z:=25)->void: var l:=label(t,z,null,c); l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART; v.add_child(l)
	match tab:
		0:
			if s.known.is_empty(): add.call(Db.t("j_none"),Color(INK,.7))
			for k in s.known: add.call(Db.t("g_"+k))
			add.call(Db.t("t_goal"),Color(RUST,1.),22)
		1:
			if s.guests.is_empty(): add.call(Db.t("j_nobody"),Color(INK,.7))
			for g in s.guests:
				var t:=Db.nm(g.id)+" — "+Db.l(Db.V[g.id].desc); var p:=[]
				for k in g.seen: p.append(Db.t("n_"+k)+": "+Db.t("j_bad" if g.seen[k] else "j_ok"))
				add.call(t); add.call("      "+("   ".join(p) if p.size() else "—"),Color(.93,.5,.38) if true in g.seen.values() else Color(INK,.55),20)
		2: for e in s.log.slice(0,14): add.call(Db.t("day",[int(e[0])])+" · "+e[1],Color(INK,.85),22)
func counter(n0:int)->int:
	var n:=[n0]; var c:=_full(over); modal=c; var l:=label(str(n0),110,Btn.fh); l.horizontal_alignment=1; var z:=W(); var x:=safe.x+745.; var w:=z.x-safe.x-x; l.position=Vector2(x,z.y*.42); l.size=Vector2(w,140); c.add_child(l)
	for i in 2: var b:=Btn.new(["−","+"][i],func(): n[0]=clampi(n[0]+[-1,1][i],0,9); l.text=str(n[0]); Snd.play("tick",-6),"big"); b.custom_minimum_size=Vector2(120,110); b.size=b.custom_minimum_size; b.position=Vector2(x+[20.,w-140][i],z.y*.44); c.add_child(b)
	var ok:=Btn.new(Db.t("c_answer"),func(): picked.emit(0),"big"); ok.danger=true; ok.size=Vector2(w,86); ok.position=Vector2(x,z.y-112); c.add_child(ok)
	await picked; modal=null; c.queue_free(); return n[0]
func _process(d:float)->void:
	post.material.set_shader_parameter("t",fmod(Time.get_ticks_msec()*.001,17.))
	if typing:
		_type+=d*lerpf(18.,110.,Game.conf.text); var n:=text_l.get_total_character_count(); text_l.visible_characters=int(_type); if _type>=n: typing=false; text_l.visible_ratio=1.
	if _msg_t>0.: _msg_t-=d; msg.modulate.a=clampf(_msg_t*2.,0,1); if _msg_t<=0.: msg.text=""
	if _ban_t>0.: _ban_t-=d; ban.modulate.a=clampf(_ban_t*1.5,0,1); if _ban_t<=0.: ban.text=""
	if hud.visible: res.queue_redraw(); stick.queue_redraw()
	pat.queue_redraw(); meter_c.queue_redraw()
	if b_act.visible and hud.visible and act_l!="": 
		if not al: al=label("",25,Btn.fh); al.horizontal_alignment=2; hud.add_child(al)
		al.visible=true; al.text=act_l; al.position=b_act.position+Vector2(-520,36); al.size=Vector2(500,40)
	elif al: al.visible=false
var al:Label; var lens:TextureRect
func splash(cold:bool)->void:
	lens.texture=load("res://fx/real_lens.png" if Gore.real() and not cold else "res://fx/lens.png")
	lens.modulate=Color(.8,.92,1.,.5) if cold else Color(.42,.0,.0,.95); create_tween().tween_property(lens,"modulate:a",0.,5.5).set_ease(Tween.EASE_IN)
