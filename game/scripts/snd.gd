extends Node
## Buses, looped beds, one-shots, positional knocks.
var beds:={}; var pool:Array[AudioStreamPlayer]=[]; var radio:AudioStreamPlayer; var cache:={}; var heart:=0.; var _h:=0.; var music:=""; var _mv:=.7; var _sv:=.9
func _ready()->void:
	for b in ["Music","Sfx","Out","Radio"]:
		AudioServer.add_bus(); var i:=AudioServer.bus_count-1; AudioServer.set_bus_name(i,b); AudioServer.set_bus_send(i,"Sfx" if b in["Out","Radio"] else "Master")
	var lp:=AudioEffectLowPassFilter.new(); lp.cutoff_hz=1400; AudioServer.add_bus_effect(AudioServer.get_bus_index("Out"),lp)
	var rv:=AudioEffectReverb.new(); rv.room_size=.35; rv.wet=.10; rv.dry=.95; rv.damping=.7; AudioServer.add_bus_effect(AudioServer.get_bus_index("Sfx"),rv)
	var lim:=AudioEffectHardLimiter.new(); lim.ceiling_db=-.5; AudioServer.add_bus_effect(0,lim)
	for i in 12: var p:=AudioStreamPlayer.new(); p.bus="Sfx"; add_child(p); pool.append(p)
	radio=AudioStreamPlayer.new(); radio.bus="Radio"; add_child(radio); process_mode=PROCESS_MODE_ALWAYS; vol()
func vol()->void:
	_mv=Game.conf.music; _sv=Game.conf.sfx
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Music"),linear_to_db(maxf(.0001,_mv*_mv))); AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Sfx"),linear_to_db(maxf(.0001,_sv*_sv)))
func st(n:String)->AudioStream:
	if not cache.has(n): cache[n]=load("res://snd/%s.ogg"%n)
	return cache[n]
func play(n:String,db:=0.,pitch:=1.,bus:="Sfx")->void:
	var s:=st(n); if not s: return
	for p in pool:
		if not p.playing: p.stream=s; p.volume_db=db; p.pitch_scale=pitch*randf_range(.97,1.03); p.bus=bus; p.play(); return
## fade a looped bed to a linear volume; 0 stops it
func bed(n:String,v:float,time:=1.5,bus:="Sfx")->void:
	if not beds.has(n):
		if v<=0.: return
		var p:=AudioStreamPlayer.new(); var s:=st(n).duplicate(); s.loop=true; p.stream=s; p.bus=bus; p.volume_db=-60; add_child(p); beds[n]={"p":p,"v":0.,"to":0.,"r":1.}
	var b:Dictionary=beds[n]; b.to=v; b.r=1./maxf(time,.05)
	if v>0. and not b.p.playing: b.p.play()
func song(n:String,v:=.8)->void:
	if music==n: return
	if music!="": bed(music,0.,3.,"Music")
	music=n; if n!="": bed(n,v,4.,"Music")
func say(n:String)->void: radio.stream=st(n); radio.play()
func voice(kind:String,eg:=false)->void: play("v_%s_%d"%[kind,randi()%2],-7.,(.86 if eg else 1.)*randf_range(.95,1.05),"Out")
func buzz(ms:int)->void:
	if Game.conf.vib and OS.has_feature("mobile"): Input.vibrate_handheld(ms)
func _process(d:float)->void:
	for n in beds:
		var b:Dictionary=beds[n]
		if b.v!=b.to: b.v=move_toward(b.v,b.to,d*b.r); b.p.volume_db=linear_to_db(maxf(b.v,.0005))
		if b.v<=0. and b.to<=0. and b.p.playing: b.p.stop()
	if heart>0.:
		_h-=d
		if _h<0.: _h=lerpf(1.1,.42,heart); play("heart",lerpf(-14,-1,heart)); 
