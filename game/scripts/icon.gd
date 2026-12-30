class_name Icon
## All interface symbols are drawn, not loaded.
static func draw(o:CanvasItem,n:String,c:Vector2,s:float,k:Color)->void:
	var P:=func(a:Array)->PackedVector2Array:
		var r:=PackedVector2Array()
		for i in range(0,a.size(),2): r.append(c+Vector2(a[i],a[i+1])*s)
		return r
	var w:=maxf(2.,s*.13)
	match n:
		"energy": o.draw_colored_polygon(P.call([.25,-1,-.6,.15,-.05,.15,-.25,1,.6,-.2,.05,-.2]),k)
		"food": o.draw_rect(Rect2(c+Vector2(-.6,-.6)*s,Vector2(1.2,1.4)*s),k); o.draw_rect(Rect2(c+Vector2(-.68,-.85)*s,Vector2(1.36,.2)*s),k); o.draw_rect(Rect2(c+Vector2(-.6,-.15)*s,Vector2(1.2,.5)*s),Color(0,0,0,.55))
		"wood":
			for q in [[-.45,.4],[.45,.4],[0,-.38]]: o.draw_circle(c+Vector2(q[0],q[1])*s,.45*s,k); o.draw_arc(c+Vector2(q[0],q[1])*s,.24*s,0,TAU,16,Color(0,0,0,.6),w*.6)
		"fuel": o.draw_colored_polygon(P.call([0,-1,.55,-.05,.62,.35,.4,.75,0,.92,-.4,.75,-.62,.35,-.55,-.05]),k)
		"shells": o.draw_rect(Rect2(c+Vector2(-.35,-.5)*s,Vector2(.7,1.4)*s),k); o.draw_colored_polygon(P.call([-.35,-.55,-.2,-.95,.2,-.95,.35,-.55]),k); o.draw_rect(Rect2(c+Vector2(-.45,.6)*s,Vector2(.9,.3)*s),k)
		"guests": o.draw_circle(c+Vector2(0,-.5)*s,.4*s,k); o.draw_colored_polygon(P.call([-.75,.9,-.6,.2,-.25,0,.25,0,.6,.2,.75,.9]),k)
		"journal": o.draw_rect(Rect2(c+Vector2(-.65,-.85)*s,Vector2(1.3,1.7)*s),k,false,w); for y in [-.4,0.,.4]: o.draw_line(c+Vector2(-.35,y)*s,c+Vector2(.35,y)*s,k,w*.8)
		"pause": o.draw_rect(Rect2(c+Vector2(-.55,-.7)*s,Vector2(.35,1.4)*s),k); o.draw_rect(Rect2(c+Vector2(.2,-.7)*s,Vector2(.35,1.4)*s),k)
		"torch": o.draw_colored_polygon(P.call([-.9,-.22,.1,-.22,.45,-.5,.45,.5,.1,.22,-.9,.22]),k); for y in [-.5,0.,.5]: o.draw_line(c+Vector2(.62,y*.7)*s,c+Vector2(1.05,y)*s,k,w)
		"hand","eye": o.draw_arc(c+Vector2(0,.55)*s,1.1*s,-PI*.82,-PI*.18,24,k,w,true); o.draw_arc(c+Vector2(0,-.55)*s,1.1*s,PI*.18,PI*.82,24,k,w,true); o.draw_circle(c,.34*s,k)
		"talk": o.draw_colored_polygon(P.call([-.9,-.7,.9,-.7,.9,.35,-.1,.35,-.55,.85,-.5,.35,-.9,.35]),k)
		"x": o.draw_line(c-Vector2(.6,.6)*s,c+Vector2(.6,.6)*s,k,w*1.3); o.draw_line(c+Vector2(-.6,.6)*s,c+Vector2(.6,-.6)*s,k,w*1.3)
		_: o.draw_circle(c,.3*s,k)
