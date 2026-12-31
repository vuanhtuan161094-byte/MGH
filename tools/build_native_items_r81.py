#!/usr/bin/env python3
"""Build R8.1 item catalog only, from verified R7 tables and owner-held XAPK.
When a decoded ZIP is not locally available, decode only the required subset.
No client execution, no server queries, no full inventory/recovery rerun."""
import argparse, hashlib, io, json, zipfile
from pathlib import Path
from collections import Counter
from decode_native_r7 import decode, records
LOCK="8c4f7974a301fed31694fe891866686aa05dee7b9873472ac6d15961856f068d"
R7="98311ec506e2a1577ead55e04860fe3fe545476782f86fd758acf9854f236fdd"
CATS={"equipment":("item_equipment","equip","ne_"),"trumps":("item_equipment2","equip2","tr_"),"lingshou":("item_lingshou","lingshou","ls_"),"gems":("item_gem","gem","gem_"),"magic":("item_magic","magic","magic_")}
def sha(p):
    with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def build(xapk,root,decoded=None):
    assert sha(xapk)==LOCK,"XAPK mismatch"
    outer=zipfile.ZipFile(xapk)
    apk=zipfile.ZipFile(io.BytesIO(outer.read("mobi.mgh.mong.daihiep.apk")))
    obb=zipfile.ZipFile(io.BytesIO(outer.read("Android/obb/mobi.mgh.mong.daihiep/main.83.mobi.mgh.mong.daihiep.obb")))
    rz=None
    if decoded:
        assert sha(decoded)==R7
        rz=zipfile.ZipFile(decoded)
    def table(n):
        if rz: rows=json.loads(rz.read("tables/"+n+".json"))
        else:
            p="assets/data/config/"+n
            rows=records(decode(apk.read(p+".idx")),decode(apk.read(p+".pak")))
        out={}
        for x in rows:
            k=x["key"];r=x["record"]
            if k in out: assert out[k]==r,(n,k)
            out[k]=r
        return out
    ib=table("item_base")
    dest=root/"assets/items/native";dest.mkdir(parents=True,exist_ok=True)
    out={"sourceSha256":LOCK,"schema":1,"icons":[]}
    for kind,(name,folder,prefix) in CATS.items():
        arr=[]
        for k,r in sorted(table(name).items(),key=lambda x:int(x[0])):
            b=ib[k]
            path="png/item/"+folder+"/"+b["icon"]
            source=obb.read(path)
            png=decode(source) if source.startswith(b"CFFC#x$") else source
            assert png[:8]==b'\x89PNG\r\n\x1a\n'
            (dest/(k+".png")).write_bytes(png)
            v={"id":prefix+k,"rawId":int(k),"name":b["name"],"color":b["color"],
               "icon":"assets/items/native/"+k+".png","description":b["desc1"],"sourceHint":b["desc2"],"raw":r}
            if kind=="equipment":
                part=r["part"];slot=["helm","weapon","armor","belt","shoe"][part-1]
                v.update(slot=slot,name=["Mũ","Kiếm","Áo","Đai","Giày"][part-1]+" "+b["name"],effectType=r["effectType"],effectValue=r["effectValue"],strengthValue=r["strengthValue"],requireLevel=r["requireLevel"])
            arr.append(v)
            out["icons"].append({"id":int(k),"source":path,"sourceSha256":hashlib.sha256(source).hexdigest(),"sha256":hashlib.sha256(png).hexdigest()})
        out[kind]=arr
    assert [len(out[k]) for k in CATS]==[119,243,95,165,25]
    out["pets"]=list(table("pet_skin").values())
    out["upgrades"]=table("equipment_upgrade")
    out["strengthCosts"]={k:v["silver"] for k,v in table("equipment_level").items()}
    mats={k for r in out["upgrades"].values() for k in r["materials"]}
    out["materials"]={k:{"name":ib[k]["name"],"sourceHint":ib[k]["desc2"]} for k in sorted(mats)}
    settings=table("global_setting")
    out["gemComposeNeed"]=int(settings["GemEachComposeNeed"]["value"])
    out["strengthMods"]={str(i):settings["strengthTypeMod"+str(i)]["value"] for i in (1,2,3,4,6)}
    for n in ["equipment2_level","equipment2_star","equipment2_piece","equipment2_shop","lingshou_level","lingshou_upgrade","lingshou_piece","lingshou_shop","item_box","item_shop","exchange_point","pet_mission_drop"]:
        out[n]=table(n)
    h,mission,sub,monster=[table(n) for n in ["map_huimu","map_guanqia","map_ziguanqia","map_guaiwu"]]
    hubs=list(range(1001,1029))+list(range(1031,1038))+list(range(1049,1056))+list(range(1040,1047))
    out["routes"]={}
    equipment={str(x["rawId"]) for x in out["equipment"]}
    for si,hid in enumerate(hubs,1):
        counts=Counter();rare=[]
        for mid in h[str(hid)]["missions"]:
            m=mission[str(mid)]
            for k,v in m["rewards"].items():
                if k in mats: counts[k]+=v["value"]
            for sid in m["subMissions"]:
                for mo in sub[str(sid)]["monsters"]:
                    for item in monster[str(mo)]["rareDropItem"]:
                        if str(item) in equipment|mats: rare.append({"mission":mid,"subMission":sid,"monster":mo,"item":item})
        out["routes"][str(si)]={"hub":hid,"materials":dict(counts),"rareCandidates":rare}
    assert len(out["upgrades"])==114 and len(out["pets"])==21 and len(out["icons"])==647
    assert set(x["item"] for x in out["routes"]["2"]["rareCandidates"])=={1011,1021,1031}
    assert {x["rawId"]:x["slot"] for x in out["equipment"] if 1127<=x["rawId"]<=1131}=={1127:"helm",1128:"weapon",1129:"armor",1130:"belt",1131:"shoe"}
    (root/"assets/data/native_items_r81.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print("NATIVE_ITEM_PACK_PASS",len(out["icons"]),len(out["upgrades"]),len(out["pets"]))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("xapk",type=Path);p.add_argument("--root",type=Path,default=Path("game"));p.add_argument("--decoded",type=Path);a=p.parse_args();build(a.xapk,a.root,a.decoded)
