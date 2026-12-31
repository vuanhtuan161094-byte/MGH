#!/usr/bin/env python3
"""R9 targeted combat tables; preserve conflicts, reuse decoded ZIP or pinned client."""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
from collections import defaultdict,Counter
from decode_native_r7 import decode,records
LOCK="8c4f7974a301fed31694fe891866686aa05dee7b9873472ac6d15961856f068d"
R7="98311ec506e2a1577ead55e04860fe3fe545476782f86fd758acf9854f236fdd"
def build(source,root,decoded):
    with source.open("rb") as f: assert hashlib.file_digest(f,"sha256").hexdigest()==(R7 if decoded else LOCK)
    z=zipfile.ZipFile(source)
    if not decoded:z=zipfile.ZipFile(io.BytesIO(z.read("mobi.mgh.mong.daihiep.apk")))
    def table(name):
        if decoded:rows=json.loads(z.read("tables/"+name+".json"))
        else:
            p="assets/data/config/"+name
            rows=records(decode(z.read(p+".idx")),decode(z.read(p+".pak")))
        out=defaultdict(list)
        for x in rows:out[x["key"]].append(x["record"])
        return dict(out)
    skills=table("skill_base")
    conflicts={k:v for k,v in skills.items() if len(v)>1}
    assert len(conflicts)==79 and sum(map(len,skills.values()))==2882
    cards=table("card_base"); unique={k:v[0] for k,v in skills.items() if len(v)==1}
    assert not any(str(c.get("bigSkillId")) in conflicts or str(c.get("skillId")) in conflicts for v in cards.values() for c in v)
    assert not any(str(x.get("nextLevelId")) in conflicts for v in skills.values() for x in v)
    def single(n):
        a=table(n);assert all(len(v)==1 for v in a.values());return {k:v[0] for k,v in a.items()}
    out={"schema":1,"source":LOCK,"decoded":R7,"skills":unique,"conflicts":conflicts,
         "buffs":single("buff_base"),"leaders":single("skill_leader"),"petSkills":single("skill_pet_skill"),
         "petPassive":single("skill_pet_passive"),"petSkins":single("pet_skin"),"awakening":single("card_awaken"),
         "cardCombat":{k:{a:c[0][a] for a in ("moraleInit","moraleMax","MingZhong","ShanBi","KangBao","JuiDuiShangHai","ShangHaiJianMian","resume","resumeGrow") if a in c[0]} for k,c in cards.items() if len(c)==1}}
    settings=single("global_setting")
    out["settings"]={k:settings[k]["value"] for k in ("critAddtionMod","maxpercentageHPdamage","maxpercentageHPlimitdamage","PVPDamageCtrlFactor")}
    assert len(out["buffs"])==3548 and len(out["leaders"])==325
    nh=json.loads((root/"assets/data/native_heroes_r82.json").read_text())
    coverage=Counter()
    for hero in nh["heroes"].values():
        for card in hero["cards"].values():
            for kind in ("skillId","bigSkillId"):
                skill=unique.get(str(card[kind]))
                coverage[kind+("_resolved" if skill and skill.get("effectType") in (1,2,3) else "_hold")]+=1
    out["coverage"]=dict(coverage)
    (root/"assets/data/native_combat_r9.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print("R9_DATA_PASS",len(unique),len(conflicts),len(out["buffs"]),len(out["leaders"]),dict(coverage))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("--decoded",action="store_true");p.add_argument("--root",type=Path,default=Path("game"));a=p.parse_args();build(a.source,a.root,a.decoded)
