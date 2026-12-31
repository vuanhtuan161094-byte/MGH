#!/usr/bin/env python3
"""Targeted R10 campaign assembly from R7 or pinned client. Reuse existing atlas packer."""
import argparse,ast,hashlib,io,json,os,re,zipfile
from pathlib import Path
from collections import defaultdict,Counter
from PIL import Image
from decode_native_r7 import decode,records
LOCK="8c4f7974a301fed31694fe891866686aa05dee7b9873472ac6d15961856f068d"
R7="98311ec506e2a1577ead55e04860fe3fe545476782f86fd758acf9854f236fdd"
def digest(p):
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def build(xapk,root,decoded=None):
    assert digest(xapk)==LOCK
    x=zipfile.ZipFile(xapk)
    apk=zipfile.ZipFile(io.BytesIO(x.read("mobi.mgh.mong.daihiep.apk")))
    obb=zipfile.ZipFile(io.BytesIO(x.read("Android/obb/mobi.mgh.mong.daihiep/main.83.mobi.mgh.mong.daihiep.obb")))
    rz=None
    if decoded:
        assert digest(decoded)==R7
        rz=zipfile.ZipFile(decoded)
    def table(n,multi=False):
        if rz:rows=json.loads(rz.read("tables/"+n+".json"))
        else:
            p="assets/data/config/"+n
            rows=records(decode(apk.read(p+".idx")),decode(apk.read(p+".pak")))
        d={}
        for r in rows:
            k,v=r["key"],r["record"]
            if multi:d.setdefault(k,[]).append(v)
            else:
                if k in d:assert d[k]==v,(n,k)
                d[k]=v
        return d
    chapter,hub,mission,sub,monster,rrt,items,cards=[table(n) for n in ["map_zhangjie","map_huimu","map_guanqia","map_ziguanqia","map_guaiwu","role_res_table","item_base","card_base"]]
    skills=table("skill_base",True)
    gd=json.loads((root/"assets/data/game_data.json").read_text())
    oldroles=json.loads((root/"assets/data/roles_meta.json").read_text())
    oldhubs=gd["nativeReferenceR7"]["hubs"]
    legacy={str(v["nativeHubId"]):int(k) for k,v in oldhubs.items()}
    names=defaultdict(set)
    for c in cards.values():names[c["resID"]].add(c["name"]);names[c["resID2"]].add(c["name"])
    out={"schema":1,"xapkSha256":LOCK,"decodedSha256":R7,"chapters":[],"hubs":{},"missions":{},"monsters":{},"roles":{},"items":{},"conflictResolution":[],"visualHolds":[]}
    res=set();allitems=set()
    for c in sorted(chapter.values(),key=lambda c:c["id"]):
        out["chapters"].append(c)
        for hi,hid in enumerate(c["part"],1):
            h=hub[str(hid)];out["hubs"][str(hid)]={**h,"chapter":c["id"],"legacyStage":legacy.get(str(hid))}
            for fld in ["completeReward","starReward"]:allitems.update(h[fld])
            for mi,mid in enumerate(h["missions"],1):
                m=mission[str(mid)];r={**m,"chapter":c["id"],"hubIndex":hi,"missionIndex":mi,"waves":[]}
                allitems.update(m["rewards"]);allitems.update(m["firstRewards"])
                for sid in m["subMissions"]:
                    wave=[]
                    for mo in sub[str(sid)]["monsters"]:
                        z=monster[str(mo)];res.add(z["resID"]);allitems.update(str(k) for k in z["rareDropItem"])
                        out["monsters"][str(mo)]={**z,"displayName":next(iter(names[z["resID"]])) if len(names[z["resID"]])==1 else (z["image"]+" · "+z["resID"])}
                        refs={}
                        for fld in ["skillId","bigSkillId"]:
                            key=str(z[fld]);rows=skills.get(key,[])
                            if len(rows)==1:refs[fld]=rows[0]
                            elif len(rows)>1:
                                desc=f"Kỹ năng BOSS Chương {c['id']}, Hồi {hi}, Ải {mi}"
                                exact=[v for v in rows if v["desc"]==desc]
                                out["conflictResolution"].append({"mission":mid,"monster":mo,"field":fld,"id":int(key),"expected":desc,"candidates":[v["desc"] for v in rows],"status":"exact" if len(exact)==1 else "HOLD"})
                                refs[fld]=exact[0] if len(exact)==1 else None
                            else:refs[fld]=None
                        wave.append({"monster":mo,"normal":refs["skillId"],"ultimate":refs["bigSkillId"]})
                    assert 1<=len(wave)<=5
                    r["waves"].append(wave)
                out["missions"][str(mid)]=r
    assert len(out["chapters"])==7 and len(out["hubs"])==57 and len(out["missions"])==619 and len(out["monsters"])==2059
    assert sum(len(h["missions"]) for h in out["hubs"].values() if h["legacyStage"])==523
    assert all(m["preMission"]==-1 or str(m["preMission"]) in out["missions"] for m in out["missions"].values())
    assert Counter(x["status"] for x in out["conflictResolution"])=={"exact":75,"HOLD":2}
    assert len(res)==176
    out["items"]={k:{"name":items[k]["name"],"source":items[k]["desc2"],"type":items[k]["type"]} for k in sorted(allitems) if k in items}
    # Actual one-star starter art; selection/tutorial remains HOLD until verified.
    out["starters"]=[{k:cards[str(i)][k] for k in ["id","cid","name","resID","starLevel","hp","attack","defense","resume"]} for i in (151,871,846)]
    res.update(c["resID"] for c in out["starters"])
    rawEar=json.loads(apk.read("assets/data/ear_table_mkh3_240619_fixed.json"))
    fx={int(a):v for a,v in re.findall(r'\[(\d+)\]\s*=\s*"([^"]+)"',apk.read("assets/ui/ParticlesFX.lua").decode("utf-8","replace"))}
    sf={int(a):v for a,v in re.findall(r'\[(\d+)\]\s*=\s*"([^"]+)"',apk.read("assets/ui/SoundFX.lua").decode("utf-8","replace"))}
    particles=json.loads((root/"assets/data/particles.json").read_text())
    files=set(obb.namelist())
    def load_rgba(path):
        if path not in files:
            assert path=="png/role/honglingbo2/actions/attack/4.png",path
            # Hold one existing frame from the same action; never substitute another actor.
            out["visualHolds"].append({"missing":path,"heldFrame":path.replace("/4.png","/3.png")})
            path=path.replace("/4.png","/3.png")
        blob=obb.read(path);blob=decode(blob) if blob.startswith(b"CFFC#x$$") else blob
        return Image.open(io.BytesIO(blob)).convert("RGBA")
    # Reuse exact existing packer definitions (not the original builder's external paths/main).
    tree=ast.parse((root/"tools/build_full_master.py").read_text())
    defs=[v for v in tree.body if isinstance(v,ast.FunctionDef) and v.name in ("save_webp","pack_action_from_rrt")]
    env={"os":os,"Image":Image,"load_rgba":load_rgba,"OUT_DIR":str(root)}
    exec(compile(ast.Module(body=defs,type_ignores=[]),"<existing atlas functions>","exec"),env)
    dest=root/"assets/roles/native_r10";dest.mkdir(parents=True,exist_ok=True)
    for rid in sorted(res):
        if rid in oldroles:continue
        entry={"actions":{},"ear":{}}
        for act in ("standby","attack"):
            rr=rrt[rid]["Actions"][act]
            entry["actions"][act]=env["pack_action_from_rrt"](rid,act,rr,str(dest/f"{rid}_{act}.webp"))
            assert entry["actions"][act]["frames"]
        for i,dim in [(1,380),(3,112),(4,256)]:
            path=f"png/role/{rid}/portrait/{i}.png"
            if path in files:
                target=dest/f"{rid}_p{i}.webp"
                env["save_webp"](load_rgba(path),str(target),quality=82,max_dim=dim)
                entry[f"p{i}"]=target.relative_to(root).as_posix()
        for act,ad in rawEar.get(rid,{}).items():
            if act not in ("attack","burstattack"):continue
            evs=[]
            for frame,event in enumerate(ad.get("Event",[])):
                cmds=[]
                for part in event.split(";"):
                    if ":" not in part:continue
                    et,v=part.split(":",1)
                    try:
                        et=int(et)
                        if et==1:cmds.append(["dmg",int(v)])
                        elif et==2 and "," in v:
                            fn=fx.get(int(v.split(",")[1]))
                            if fn in particles:cmds.append(["fx1",fn])
                        elif et in (3,8):
                            fn=fx.get(int(v))
                            if fn in particles:cmds.append(["fxA" if et==3 else "fxT",fn])
                        elif et==4:
                            sn=sf.get(int(v))
                            if sn:cmds.append(["sfx",sn])
                        elif et==5:cmds.append(["shake",1])
                        elif et in (6,7):cmds.append(["buff",et])
                    except ValueError:continue
                if cmds:evs.append([frame,cmds])
            entry["ear"][act]={"tot":ad["TotalFrameNum"],"s1":ad["Sec1FrameNum"],"s2":ad["Sec2FrameNum"],"spd":ad["ActionSpeed"],"ev":evs}
        out["roles"][rid]=entry
    assert all(r in oldroles or r in out["roles"] for r in res)
    assert len(out["roles"])==125
    (root/"assets/data/native_campaign_r10.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print("R10_DATA_PASS",len(out["chapters"]),len(out["hubs"]),len(out["missions"]),len(out["monsters"]),len(out["roles"]),dict(Counter(x["status"] for x in out["conflictResolution"])),out["visualHolds"])
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("xapk",type=Path);p.add_argument("--decoded",type=Path);p.add_argument("--root",type=Path,default=Path("game"));a=p.parse_args();build(a.xapk,a.root,a.decoded)
