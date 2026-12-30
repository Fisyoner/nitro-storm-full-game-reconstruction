class_name Btn extends Control
## Touch button. The Ui node does the hit testing itself so a second finger works while the first one walks.
var text:="": set=_st
var kind:="choice"; var cb:Callable; var icon:=""; var danger:=false; var off:=false: set=_so
var held:=false; var _a:=0.; var sub:=""; var sel:=false
static var fh:Font; static var fs:Font
func _st(v:String)->void: text=v; queue_redraw()
func _so(v:bool)->void: off=v; queue_redraw()
func _init(t:="",c:=Callable(),k:="choice")->void:
	text=t; cb=c; kind=k; mouse_filter=MOUSE_FILTER_IGNORE; add_to_group("btn"); custom_minimum_size={"menu":Vector2(430,66),"choice":Vector2(0,62),"big":Vector2(230,86),"round":Vector2(112,112),"icon":Vector2(76,76),"small":Vector2(150,58)}[k]
func hit(p:Vector2)->bool: return is_visible_in_tree() and not off and get_global_rect().grow(6).has_point(p)
func tap()->void:
	if off or not cb.is_valid(): return
	Snd.play("click",-14); cb.call()
func _process(d:float)->void:
	var g:=1. if held else 0.
	if _a!=g: _a=move_toward(_a,g,d*8.); queue_redraw()
func _draw()->void:
	var r:=Rect2(Vector2.ZERO,size); var ink:=Color(.90,.86,.78) if not danger else Color(.93,.42,.32); if off: ink.a=.32
	var f:=fs if kind=="choice" else fh
	match kind:
		"menu":
			draw_rect(Rect2(0,size.y*.2,4,size.y*.6),Color(.80,.36,.18,.35+.65*_a)); draw_string(f,Vector2(24+8*_a,size.y*.5+13),text,0,size.x-30,36,ink)
		"choice":
			draw_rect(r,Color(.045,.045,.05,.78).lerp(Color(.24,.12,.07,.92),maxf(_a,.45 if sel else 0.))); draw_rect(Rect2(0,0,3,size.y),Color(.80,.36,.18,.9 if not off else .25)); draw_line(Vector2(0,size.y-1),Vector2(size.x,size.y-1),Color(1,.9,.75,.10))
			var fsz:=27; var w:=f.get_string_size(text,0,-1,fsz).x; var room:=size.x-34-(70 if sub!="" else 0); if w>room: fsz=int(maxf(17.,fsz*room/w))
			draw_string(f,Vector2(20,size.y*.5+fsz*.33),text,0,-1,fsz,ink); 
			if sub!="": draw_string(fh,Vector2(size.x-90,size.y*.5+8),sub,HORIZONTAL_ALIGNMENT_RIGHT,78,20,Color(ink,.6))
		"big","small":
			var c:=Color(.60,.15,.08,.92) if danger else Color(.10,.12,.13,.92); draw_rect(r,c.lerp(Color(.85,.55,.3),_a*.4)); draw_rect(r.grow(-3),Color(1,.9,.75,.16),false,1.5)
			var fsz:=32 if kind=="big" else 24; var w:=f.get_string_size(text,0,-1,fsz).x; if w>size.x-20: fsz=int(fsz*(size.x-20)/w)
			draw_string(f,Vector2(0,size.y*.5+fsz*.36),text,HORIZONTAL_ALIGNMENT_CENTER,size.x,fsz,Color(.96,.92,.86,.35 if off else 1.))
		"round","icon":
			var c:=size/2.; var R:=size.x*.5-2.; draw_circle(c,R,Color(.05,.05,.055,.62).lerp(Color(.55,.25,.12,.8),_a)); draw_arc(c,R-1,0,TAU,48,Color(1,.88,.7,.45),2.,true); Icon.draw(self,icon,c,R*.52,ink)
