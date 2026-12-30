class_name Slide extends Btn
## Touch slider (0..1)
var val:=.5; var on:Callable
func _init(v:=.5,c:=Callable())->void: super("",Callable(),"small"); val=v; on=c; custom_minimum_size=Vector2(420,58)
func drag(p:Vector2)->void: val=clampf((p.x-global_position.x-14)/(size.x-28),0,1); on.call(val); queue_redraw()
func tap()->void: pass
func _draw()->void:
	var y:=size.y/2; draw_line(Vector2(14,y),Vector2(size.x-14,y),Color(1,.9,.75,.25),6); draw_line(Vector2(14,y),Vector2(14+(size.x-28)*val,y),Color(.80,.36,.18),6); draw_circle(Vector2(14+(size.x-28)*val,y),15,Color(.92,.88,.8))
