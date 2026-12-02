import re,json,os,glob,shutil,sys
SRC=sys.argv[1] if len(sys.argv)>1 else "/mnt/user-data/uploads/MyVault/06_リファレンス帳"
OUT="/home/claude/site/docs"
os.makedirs(OUT+"/n",exist_ok=True)
PAT=re.compile(r"^```(loop|card)[ \t]*\n(.*?)^```[ \t]*$",re.M|re.S)
def fields(b):
    d={}
    for l in b.split("\n"):
        m=re.match(r"^(\w+):[ \t]*(.*)$",l)
        if m: d[m.group(1)]=m.group(2).strip()
    return d
def tsec(x):
    if not x: return None
    p=[float(v) for v in x.split(":")]
    s=0
    for v in p: s=s*60+v
    return s
def parse(s):
    s=re.sub(r"\A---\n.*?\n---\n","",s,flags=re.S)
    out=[];pos=0
    def text(t):
        for chunk in re.split(r"\n\s*\n",t):
            c=chunk.strip("\n")
            if not c.strip(): continue
            m=re.match(r"^(#{1,6}) (.*)$",c)
            if m and "\n" not in c:
                out.append({"t":"h","l":len(m.group(1)),"x":m.group(2).strip()});continue
            # heading followed by text in same chunk
            lines=c.split("\n");buf=[]
            for l in lines:
                m=re.match(r"^(#{1,6}) (.*)$",l)
                if m:
                    if buf: out.append({"t":"p","x":"\n".join(buf)});buf=[]
                    out.append({"t":"h","l":len(m.group(1)),"x":m.group(2).strip()})
                else: buf.append(l)
            if buf and "\n".join(buf).strip(): out.append({"t":"p","x":"\n".join(buf)})
    for m in PAT.finditer(s):
        text(s[pos:m.start()]);pos=m.end()
        f=fields(m.group(2));k=m.group(1)
        it={"t":k,"title":f.get("title",""),"src":f.get("source",""),"tags":f.get("tags",""),"memo":f.get("memo","")}
        if f.get("like")=="true": it["like"]=1
        if k=="loop":
            it["id"]=f.get("id","");a=tsec(f.get("start"));b=tsec(f.get("end"))
            if a is not None: it["a"]=a
            if b is not None: it["b"]=b
            if f.get("colors"): it["col"]=f["colors"]
        else:
            it["url"]=f.get("url","");it["img"]=f.get("image","")
        out.append(it)
    text(s[pos:])
    return out
DEL={"煙の衝撃波（EmberGen の作り方）","煙の衝撃波（Niagara Fluids の作り方）","作り方・ツール"}
notes=[];index=[]
files=sorted(glob.glob(SRC+"/*/*.md"))
for i,f in enumerate(files):
    rel=os.path.relpath(f,SRC);folder,name=rel.split("/",1);name=name[:-3]
    if name.startswith("_") or name in DEL: continue
    body=parse(open(f,encoding="utf-8").read())
    body=[b for b in body if not (b["t"]=="h" and b["l"]==1)]
    n=len(notes);slug=f"{n:02d}"
    items=[b for b in body if b["t"] in("loop","card")]
    json.dump({"name":name,"folder":folder,"body":body},open(f"{OUT}/n/{slug}.json","w",encoding="utf-8"),ensure_ascii=False,separators=(",",":"))
    notes.append({"s":slug,"name":name,"folder":folder,"n":len(items),"v":sum(1 for x in items if x["t"]=="loop")})
    for j,b in enumerate(body):
        if b["t"] in("loop","card"):
            index.append([slug,j,b["title"],b["tags"],b.get("id") or b.get("img","")])
json.dump(notes,open(f"{OUT}/notes.json","w",encoding="utf-8"),ensure_ascii=False,separators=(",",":"))
json.dump(index,open(f"{OUT}/search.json","w",encoding="utf-8"),ensure_ascii=False,separators=(",",":"))
print(len(notes),"notes",len(index),"items")
