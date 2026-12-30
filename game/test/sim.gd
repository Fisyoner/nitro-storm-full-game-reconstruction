extends SceneTree
## Plays thousands of runs of the rules with two kinds of player and prints the ending spread.
func _init()->void: go.call_deferred()
func go()->void:
	var G=root.get_node("Game"); G.test=true
	for v in Db.V: assert(Db.V[v].q.size()>0 or v=="sayan")
	for skill in ["dikkatli","ortalama","rastgele"]:
		var c:={}; var hs:=0
		for r in 400: var e:=run(G,skill); c[e]=c.get(e,0)+1; hs+=G.humans().size()
		print(skill," ",c," ortalama kurtulan ",hs/400.)
	quit()
func run(G,skill:String)->String:
	G.new_run(); var acc:float={"dikkatli":.88,"ortalama":.68,"rastgele":.5}[skill]
	while true:
		while G.visitor()!="":
			var id:String=G.visitor()
			if id=="halil": G.s.idx+=1; continue
			if id=="yusuf": G.s.idx+=1; continue
			if id=="sayan":
				var n:int=G.breathing() if randf()<acc else G.s.guests.size()+1
				var r:Dictionary=G.count(n)
				if r.dead: return "sayildin"
				continue
			var good:bool=not G.s.eg[id] and not (id in["cevat","cemil"] and randf()<acc*.6)
			if (good==(randf()<acc)) and G.s.guests.size()<6: G.admit(id)
			else:
				G.refuse(id)
				if G.returns() and randf()<.06: return "kapi"
		var res:Dictionary=G.sleep_night()
		if res.end!="": return res.end
		if res.attack and randf()<.2: return "iceriden"
		if G.s.day==9: return G.ending()
		var e:String=G.morning(res.notes)
		if e!="": return e
		if G.s.board:
			if G.humans().size()>2 and randf()>acc: G.give(G.s.guests.pick_random().id)
			else: G.deny_board()
		G.use("stove"); G.use("cook"); G.use("gen")
		if G.s.wood<2 or G.s.food<4: G.crate()
		if G.s.food<5 or G.s.wood<3: G.scavenge()
		for g in G.s.guests.duplicate():
			var bad:=0
			for k in ["temp","neck","teeth"]:
				if skill=="rastgele" or G.s.energy<1: break
				var r:Array=G.examine(g.id,k); if r.size() and r[2]: bad+=1; break
			if bad:
				if G.s.shells>0 and randf()<.6: G.shoot(g.id)
				elif G.s.energy>0: G.expel(g.id)
		G.bury("x"); G.s.bodies=[]; G.start_night()
	return ""
