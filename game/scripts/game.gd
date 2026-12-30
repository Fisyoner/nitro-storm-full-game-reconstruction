extends Node
## Run state, rules, saving. No nodes or visuals here, so tests can play it headless.
const SAVE:="user://save.json"; const CHECK:="user://morning.json"; const CONF:="user://settings.json"
const CAP:=6; const LAST:=9
const SIGNS:=["eyes","hands","breath","teeth","temp","neck"]
const ENDINGS:=["tahliye","zincir","yalniz","kardes","egreti","onbir","sayildin","iceriden","kapi","buz","aclik","temiz"]
const POOL:=["hatice","elif","riza","deniz","kemal","nazli","bekir","zeliha","giorgi","onur","gulsum","selim","perihan","mahir","yunus"]
var s:={}; var conf:={"lang":-1,"sens":.5,"music":.7,"sfx":.9,"text":.6,"quality":1,"bright":.5,"vib":true,"invert":false,"gore":2,"endings":[],"hints":[]}
var test:=false; var resume:=false

func _init()->void: Db.boot()
func _ready()->void:
	var c=_read(CONF)
	if c: conf.merge(c,true)
	if conf.lang<0: conf.lang=0 if OS.get_locale_language()!="en" else 1
	Db.lang=int(conf.lang)
# ---------- crash trace: a small file says what was going on; it only survives if the app was killed
const TRACE:="user://run.txt"; var crashed:=""; var at:=""
func stage(n:String)->void:
	at=n
	if test: return
	var f:=FileAccess.open(TRACE,FileAccess.WRITE)
	if f: f.store_string(n); f.close()
func calm()->void:
	if FileAccess.file_exists(TRACE): DirAccess.remove_absolute(ProjectSettings.globalize_path(TRACE))
## called once at start: after a crash fall back to the lightest graphics
func check_crash()->void:
	if FileAccess.file_exists(TRACE): crashed=FileAccess.get_file_as_string(TRACE); conf.quality=0; conf.gore=mini(int(conf.gore),1); save_conf()
	elif not conf.get("v12",false) and OS.has_feature("mobile"): conf.quality=0
	conf.v12=true; save_conf()
func _notification(w:int)->void:
	if w==NOTIFICATION_APPLICATION_PAUSED or w==NOTIFICATION_WM_CLOSE_REQUEST or w==NOTIFICATION_EXIT_TREE: calm()
	elif w==NOTIFICATION_APPLICATION_RESUMED and at!="": stage(at)
func save_conf()->void: _write(CONF,conf)
func _read(p:String):
	if not FileAccess.file_exists(p): return null
	var j:=JSON.new(); return j.data if j.parse(FileAccess.get_file_as_string(p))==OK and j.data is Dictionary else null
func _write(p:String,d:Dictionary)->void:
	var f:=FileAccess.open(p+".tmp",FileAccess.WRITE)
	if not f: return
	f.store_string(JSON.stringify(d)); f.close(); DirAccess.rename_absolute(ProjectSettings.globalize_path(p+".tmp"),ProjectSettings.globalize_path(p))
func save()->void: _write(SAVE,s)
func checkpoint()->void: _write(CHECK,s); save()
func has_save()->bool: var d=_read(SAVE); return d!=null and d.get("v",0)==1 and not d.get("over",false)
func has_check()->bool: var d=_read(CHECK); return d!=null and d.get("v",0)==1
func load_save(p:=SAVE)->bool:
	var d=_read(p)
	if d==null or d.get("v",0)!=1: return false
	s=d; for k in ["day","idx","energy","food","wood","fuel","shells","innocent","turned","given","cold","hunger","saved"]: s[k]=int(s[k])
	return true
func wipe()->void:
	for p in [SAVE,CHECK]:
		if FileAccess.file_exists(p): DirAccess.remove_absolute(ProjectSettings.globalize_path(p))

# ---------- new run
func new_run()->void:
	var pool:=POOL.duplicate(); pool.shuffle()
	# fixed beats: Elif's bloodshot eyes on the night after "eyes", Rıza's soot after "hands"; Selim late, Mahir early enough to matter
	for id in ["elif","riza","selim"]: pool.erase(id)
	var n:=[["halil","suleyman","soluk"],["elif"],["riza","murat","sayan"],["cevat"],["murat2"],["cemil","sayan"],["halil2"],["sayan"],["yusuf"]]
	var add:=[0,2,0,2,1,1,1,1,1]
	n[randi_range(5,6)].push_front("selim")
	for i in 9:
		for k in add[i]:
			if pool.size(): n[i].insert(randi_range(0,maxi(0,n[i].size()-(1 if n[i].size() and n[i][-1] in["sayan","yusuf"] else 0))),pool.pop_back())
	if pool.size(): n[7].insert(0,pool.pop_back())
	var ids:=POOL.duplicate(); ids.shuffle(); var eg:={}
	for id in Db.V: eg[id]=false
	eg.soluk=true; eg.halil2=true
	# at least one impostor on every ordinary night, about 45% overall
	for i in range(1,9):
		var c:Array=n[i].filter(func(id): return id in POOL)
		c.shuffle()
		if c.size(): eg[c[0]]=randf()<(.8 if c.size()>1 else .45)
		if c.size()>2 and randf()<.45: eg[c[1]]=true
	if randf()<.5: eg.murat=true
	else: eg.murat2=true
	# nights the Counter visits must always offer someone who breathes
	if eg.murat: eg.riza=false
	var n8:Array=n[7].filter(func(id): return id in POOL)
	if n8.size(): eg[n8.pick_random()]=false
	var sg:={}; var slip:={}
	for id in eg:
		if not eg[id]: continue
		var a:=SIGNS.duplicate(); a.shuffle(); sg[id]=a.slice(0,6 if id=="soluk" else 4); var q:=[0,1,2]; q.shuffle(); slip[id]=q.slice(0,3 if id in["soluk","halil2","murat2"] else 2)
	s={"v":1,"day":1,"phase":"night","idx":0,"nights":n,"eg":eg,"signs":sg,"slip":slip,"guests":[],"bodies":[],"energy":4,"food":9,"wood":5,"fuel":4,"shells":3,
		"stove":true,"cooked":true,"gen":true,"radio":false,"out":false,"phone":false,"crate":true,"ring":false,"board":false,"innocent":0,"turned":0,"given":0,"cold":0,"hunger":0,"saved":0,"known":[],"log":[],"back":[],"tut":[],"over":false,"line":{},"stains":[],"fear":0}
	checkpoint()

# ---------- queries
func guest(id:String):
	for g in s.guests:
		if g.id==id: return g
	return null
func humans()->Array: return s.guests.filter(func(g): return not s.eg[g.id])
func egs()->Array: return s.guests.filter(func(g): return s.eg[g.id])
func breathing()->int: return humans().size()+1
func visitor()->String: var n:Array=s.nights[s.day-1]; return n[s.idx] if s.idx<n.size() else ""
func has_sign(id:String,k:String)->bool: return s.eg.get(id,false) and k in s.signs[id]
func meal()->int: return 1+ceili(s.guests.size()/2.)
func log_(t:String)->void: s.log.push_front([s.day,t]); if s.log.size()>60: s.log.resize(60)
## [text key, args, suspicious?]
func look(id:String,k:String)->Array:
	var bad:=has_sign(id,k)
	match k:
		"eyes": return ["look_eyes_bad",[],true] if bad else ["look_eyes_red" if id=="elif" else "look_eyes_ok",[],false]
		"hands": return ["look_hands_bad",[],true] if bad else (["look_hands_soot",[],true] if id in["riza","mahir"] else ["look_hands_ok",[],false])
		"temp":
			var r:=(hash(id)%10)/10.
			return ["look_temp_bad",["%.1f"%(21.4+r*5.)],true] if bad else (["look_temp_fever",["%.1f"%(38.4+r)],false] if id in["deniz","zeliha"] else ["look_temp_ok",["%.1f"%(36.1+r*.8)],false])
		"neck": return ["look_neck_bad",[],true] if bad else (["look_neck_scar",[],true] if id=="yunus" else ["look_neck_ok",[],false])
	return ["look_%s_%s"%[k,"bad" if bad else "ok"],[],bad]
## What the model itself should show
func visual(id:String)->Dictionary:
	if id=="sayan": return {}
	var d:={"eyes":1. if has_sign(id,"eyes") else 0.,"hands":1. if has_sign(id,"hands") else (.55 if id in["riza","mahir"] else 0.),"neck":1. if has_sign(id,"neck") else (.4 if id=="yunus" else 0.),"teeth":1. if has_sign(id,"teeth") else 0.,"blood":1. if id=="elif" else 0.}
	d.pale=.45 if s.eg[id] else 0.; d.veins=.5 if s.eg[id] and s.day>5 else 0.; return d
func answer(id:String,i:int)->Array:
	var q:Dictionary=Db.V[id].q[i]
	if not q.has("a"): return q.x
	return q.x if q.has("x") and s.eg[id] and float(i) in s.slip[id].map(func(v): return float(v)) else q.a
func scared()->bool: return int(s.get("fear",0))>0 and s.day-int(s.fear)<=1
func day_line(id:String)->Array:
	if scared() and not s.eg[id] and id!="cemil" and randf()<.6: return Db.S["fear_y" if id=="yunus" else "fear_%d"%(randi()%5)]
	var v:Dictionary=Db.V[id]; var n:=int(s.line.get(id,0)); s.line[id]=n+1
	if s.eg[id] and v.dx.size() and (n%2==1 or v.d.is_empty()): return v.dx[(n/2)%v.dx.size()]
	return v.d[(n if not s.eg[id] else n/2)%v.d.size()] if v.d.size() else v["in"][0]

# ---------- night
func admit(id:String)->Array:
	var out:=[]; var g:={"id":id,"slot":free_slot(),"since":s.day,"talk":0,"seen":{},"look":{}}
	s.guests.append(g); log_("+ "+Db.nm(id))
	var gift:={"gulsum":["food",3,"perk_gulsum0"],"onur":["shells",2,"perk_onur"],"mahir":["fuel",1,"perk_mahir0"],"bekir":["food",2,"perk_bekir"],"perihan":["food",2,"perk_perihan"],"giorgi":["food",1,"perk_giorgi"]}
	if gift.has(id): s[gift[id][0]]+=gift[id][1]; out.append(Db.t(gift[id][2]))
	s.idx+=1; save(); return out
func refuse(id:String)->void:
	s.turned+=1; s.idx+=1
	if s.eg.get(id,false) and id!="soluk": s.back.append(id)
	save()
func free_slot()->int:
	var used:Array=s.guests.map(func(g): return int(g.slot))+s.bodies.map(func(b): return int(b.slot))
	for i in 9: if not i in used: return i
	return 8
## does a refused one come back tonight and ram the door?
func returns()->bool: return s.day>1 and s.back.size()>0 and randf()<.4
func hard()->float: return clampf(.35+s.day*.055,.35,.85)
## {ok, took, dead}
func count(n:int)->Dictionary:
	s.idx+=1; var h:=humans()
	if h.is_empty() and s.day<=3:   # the first visit only warns someone who is alone
		s.food=maxi(0,s.food-2); s.wood=maxi(0,s.wood-2); save(); return {"ok":false,"dead":false,"took":"","alone":true}
	if h.is_empty(): return {"ok":false,"dead":true,"took":"","alone":true}
	if n==breathing(): save(); return {"ok":true,"dead":false,"took":""}
	var g:Dictionary=h.pick_random(); s.guests.erase(g); log_(Db.t("c_took",[Db.nm(g.id)])); save(); return {"ok":false,"dead":false,"took":g.id}
## Night passes. Returns {notes:[text], end:"", attack:bool}
func sleep_night()->Dictionary:
	var notes:=[]; var r:={"notes":notes,"end":"","attack":false}
	var onur:bool=guest("onur")!=null and not s.eg.onur
	if onur: notes.append(Db.t("mo_onur"))
	var killed:=0
	for e in egs():
		var p:=.38 if int(e.since)==s.day else .68
		if onur: p-=.28
		if killed>=2 or randf()>p: continue
		var h:=humans()
		if h.is_empty(): r.attack=true; r.who=e.id; continue
		var v:Dictionary=h.pick_random(); _dead(v); killed+=1; notes.append(Db.t("mo_kill",[Db.nm(v.id)])); log_(notes[-1])
	var c=guest("cemil")
	if c!=null and randf()<.6:
		var h:Array=s.guests.filter(func(g): return g.id!="cemil")
		if h.size(): var v:Dictionary=h.pick_random(); _dead(v,"axe" if not s.eg[v.id] else "ice"); notes.append(Db.t("mo_axe" if not s.eg[v.id] else "mo_kill",[Db.nm(v.id)])); log_(notes[-1])
		elif randf()<.6: r.end="temiz"
	var t=guest("cevat")
	if t!=null and (int(t.since)<s.day or randf()<.5): s.guests.erase(t); s.food=s.food/2; notes.append(Db.t("mo_steal")); log_(notes[-1])
	return r
func _dead(g:Dictionary,how:="")->void: s.guests.erase(g); s.bodies.append({"id":g.id,"slot":g.slot,"how":how})
## New morning: needs, perks, resets. Appends notes, returns ending id or ""
func morning(notes:Array)->String:
	if s.day>1:
		if not s.stove: s.cold+=1; notes.append(Db.t("mo_cold"))
		else: s.cold=0
		if not s.cooked: s.hunger+=1; notes.append(Db.t("mo_hungry"))
		else: s.hunger=0
		if s.cold>=3: return "buz"
		if s.hunger>=3: return "aclik"
		for k in [["cold","mo_sick"],["hunger","mo_starve"]]:
			var h:=humans()
			if s[k[0]]==2 and h.size(): var v:Dictionary=h.pick_random(); _dead(v); notes.append(Db.t(k[1],[Db.nm(v.id)])); log_(notes[-1])
	s.day+=1; s.phase="day"; s.idx=0; s.energy=4; s.stove=false; s.cooked=false; s.gen=false; s.radio=false; s.out=false; s.board=s.day in[5,8]; s.ring=Db.has("pr_%d"%s.day); s.phone=false; s.back=s.back.slice(-3)
	for id in ["gulsum","riza","mahir","elif"]:
		if guest(id)!=null and not s.eg[id]:
			notes.append(Db.t("perk_"+id))
			match id:
				"gulsum": s.food+=1
				"riza": s.wood+=1
				"mahir": s.gen=true
				"elif": s.energy+=1
	for g in s.guests: g.talk=0; g.look={}
	if s.guests.is_empty(): notes.append(Db.t("mo_alone"))
	elif notes.is_empty(): notes.append(Db.t("mo_ok"))
	checkpoint(); return ""

# ---------- day
func use(k:String)->String:
	match k:
		"stove":
			if s.stove: return "i_stove_done"
			if s.wood<1: return "i_nowood"
			s.wood-=1; s.stove=true; save(); return "i_stove_done"
		"cook":
			if s.cooked: return "i_cook_done"
			if s.food<1: return "i_nofood"
			var part:bool=s.food<meal(); s.food=maxi(0,s.food-meal()); s.cooked=true; save(); return "i_cook_part" if part else "i_cook_done"
		"gen":
			if s.gen: return "i_gen_done"
			if s.fuel<1: return "i_nofuel"
			s.fuel-=1; s.gen=true; save(); return "i_gen_done"
	return ""
func scrub(id:String)->bool:
	if s.energy<1: return false
	s.energy-=1; s.stains=s.stains.filter(func(e): return e.id!=id); save(); return true
func scavenge()->String:
	if s.out: return Db.t("i_out_done")
	if s.energy<2: return Db.t("i_noenergy")
	s.energy-=2; s.out=true
	# lean towards what is running out
	var k:="food"; var r:=randf(); var low:="food"; if s.wood<2: low="wood"
	if s.food<meal()+1: low="food"
	if r<.5: k=low
	elif r<.68: k="food"
	elif r<.8: k="wood"
	elif r<.88: k="fuel"
	elif r<.95: k="shells"
	else: save(); return Db.t("o_none")
	var n:=1 if k in["shells","fuel"] else randi_range(3,4); s[k]+=n; save(); return Db.t("o_"+("shell" if k=="shells" else k),[n])
func examine(id:String,k:String)->Array:
	var g=guest(id)
	if not g.look.has(k):
		if s.energy<1: return []
		s.energy-=1
	var r:=look(id,k); g.look[k]=r[2]; g.seen[k]=r[2]; save(); return r
func expel(id:String)->String:
	if s.energy<1: return ""
	s.energy-=1; var g=guest(id); s.guests.erase(g); s.turned+=1; log_("- "+Db.nm(id)); 
	if s.eg[id]: s.back.append(id)
	save(); return Db.t("x_out_e" if s.eg[id] else "x_out_h")
func shoot(id:String)->String:
	if s.shells<1: return ""
	s.shells-=1; var g=guest(id); _dead(g,"ice" if s.eg[id] else "shot"); s.fear=s.day; log_("✕ "+Db.nm(id))
	if not s.eg[id]: s.innocent+=1
	save(); return Db.t("x_shot_e" if s.eg[id] else "x_shot_h")
func bury(id:String)->void: s.bodies=s.bodies.filter(func(b): return b.id!=id); save()
func give(id:String)->void: s.guests.erase(guest(id)); s.given+=1; s.food+=5; s.wood+=3; s.fuel+=2; s.board=false; log_("→ "+Db.nm(id)); save()
func deny_board()->void: s.board=false; s.fuel=maxi(0,s.fuel-1); save()
func crate()->bool:
	if not s.crate: return false
	s.crate=false; s.food+=4; s.wood+=2; s.fuel+=1; save(); return true
func start_night()->void: s.phase="night"; s.idx=0; save()
func ending()->String:
	if s.innocent>=3: return "egreti"
	if s.given>=2: return "onbir"
	if egs().size(): return "zincir"
	if humans().size()>=3: return "tahliye"
	return "yalniz"
func finish(e:String)->void:
	s.over=true; s.saved=humans().size(); save()
	if not e in conf.endings: conf.endings.append(e); save_conf()
