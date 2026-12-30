class_name Db
## Bilingual text. story/strings.txt and story/visitors.txt are the only places text lives.
static var S:={}; static var V:={}; static var lang:=0
static func boot()->void:
	if S.size(): return
	for l in FileAccess.get_file_as_string("res://story/strings.txt").split("\n"):
		if l.begins_with("#") or not " = " in l: continue
		var k:=l.get_slice(" = ",0).strip_edges(); S[k]=_two(l.substr(l.find(" = ")+3))
	var cur:={}
	for l in FileAccess.get_file_as_string("res://story/visitors.txt").split("\n"):
		if l.begins_with("@"):
			var p:=l.substr(1).split("|"); cur={"id":p[0],"name":[p[1],p[2]],"desc":[p[3],p[4]],"voice":p[5],"model":p[6].get_slice("=",1) if p.size()>6 else p[0],"in":[],"q":[],"d":[],"dx":[]}
			V[p[0]]=cur
		elif l.begins_with("#") or not ": " in l or cur.is_empty(): continue
		else:
			var k:=l.get_slice(": ",0); var t:=_two(l.substr(k.length()+2))
			match k:
				"q": cur.q.append({"q":t})
				"a","x": cur.q[-1][k]=t
				"in","d","dx": cur[k].append(t)
				_: cur[k]=t
static func _two(s:String)->Array:
	var p:=s.split("||"); return [p[0].strip_edges().replace("\\n","\n"),(p[1] if p.size()>1 else p[0]).strip_edges().replace("\\n","\n")]
static func t(k:String,a:=[])->String:
	if not S.has(k): push_error("missing text "+k); return k
	return String(S[k][lang]).format(a)
static func has(k:String)->bool: return S.has(k)
static func l(v:Array)->String: return v[lang]
static func nm(id:String)->String: return V[id].name[lang]
