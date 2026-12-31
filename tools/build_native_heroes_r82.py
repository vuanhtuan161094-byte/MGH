#!/usr/bin/env python3
"""Transfer the R8.2 subset from verified decoded R7 or exact pinned client.
No full archive inventory, no client execution, no server queries."""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
from collections import Counter
from decode_native_r7 import decode,records
LOCK="8c4f7974a301fed31694fe891866686aa05dee7b9873472ac6d15961856f068d"
R7="98311ec506e2a1577ead55e04860fe3fe545476782f86fd758acf9854f236fdd"
def digest(p):
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def build(root,source,decoded):
    assert digest(source)==(R7 if decoded else LOCK)
    z=zipfile.ZipFile(source)
    if not decoded:z=zipfile.ZipFile(io.BytesIO(z.read("mobi.mgh.mong.daihiep.apk")))
    def table(n):
        if decoded: rows=json.loads(z.read("tables/"+n+".json"))
        else:
            p="assets/data/config/"+n
            rows=records(decode(z.read(p+".idx")),decode(z.read(p+".pak")))
        d={}
        for r in rows:
            k,v=r["key"],r["record"]
            if k in d:assert d[k]==v,(n,k)
            d[k]=v
        return d
    cards=table("card_base");cids=table("card_cid_2_id");items=table("item_base");piece=table("card_piece")
    gd=json.loads((root/"assets/data/game_data.json").read_text())
    out={"schema":1,"xapkSha256":LOCK,"decodedSha256":R7,"heroes":{},"hold":[]}
    fields="id cid name starLevel maxStarLevel advId advMaterial advMaterial2 hp attack defense resume speed hpGrow attackGrow defenseGrow resumeGrow speedGrow critRate critGrow skillId bigSkillId leaderSkillId breakPieceId breakPieceCount compseXp resID2 talent isInitCard".split()
    def compact(c):return {k:c[k] for k in fields if k in c}
    for h in gd["heroes"]:
        candidates=[v for v in cards.values() if v["cid"]==h["cid"] and v["talent"]==h["talent"] and v["resID2"]==h["id"]]
        if not candidates:out["hold"].append(h["id"]);continue
        chain=[cards[str(i)] for i in cids[h["cid"]]["cardId"] if str(i) in cards and cards[str(i)]["cid"]==h["cid"] and cards[str(i)]["talent"]==h["talent"]]
        assert len(chain)>=2 and len(set(c["starLevel"] for c in chain))==len(chain)
        assert any(c["id"] in {x["id"] for x in candidates} for c in chain)
        out["heroes"][h["id"]]={"cid":h["cid"],"getWay":cids[h["cid"]]["getWay"],"cards":{str(c["starLevel"]):compact(c) for c in chain}}
    assert len(out["heroes"])==144 and sorted(out["hold"])==["bujingyun5","niefeng5"]
    assert Counter(len(v["cards"]) for v in out["heroes"].values())=={10:142,8:1,9:1}
    out["starters"]=[compact(cards[str(i)]) for i in [151,871,846]]
    for n in ["card_level","user_level","card_star_level","card_advance_level","card_awaken","card_awaken_star","skill_upgrade","card_piece","map_lunjian"]:
        out[n]=table(n)
    out["settings"]={k:table("global_setting")[k]["value"] for k in ["maxAdvanceLevel","CardAwakenRequireLevel","CardAwakenRequireCardStarLevel","CardAwakenShowLevel","upgradeSkillFailAddChance","advSwallowSoulMod","maxUserLevel","juniorCallCost","seniorCallCost"]}
    mats={"2019","2020","3101","3102","3104","5006","4200","100000"}
    for h in out["heroes"].values():
        for c in h["cards"].values():
            mats.update(c["advMaterial"]);mats.update(c["advMaterial2"]);mats.add(str(c["breakPieceId"]))
    mats.discard("5004") # existing breakStone wallet; no duplicate grants
    out["materials"]={k:{"name":items[k]["name"],"source":items[k]["desc2"],"getWay":items[k]["itemGetWay"],"buySoulNum":items[k]["buySoulNum"]} for k in sorted(mats) if k in items}
    mats=set(out["materials"])
    hubs=list(range(1001,1029))+list(range(1031,1038))+list(range(1049,1056))+list(range(1040,1047))
    hub,mission,sub,mon=[table(n) for n in ["map_huimu","map_guanqia","map_ziguanqia","map_guaiwu"]]
    out["routes"]={}
    for si,hid in enumerate(hubs,1):
        r=Counter();first=Counter();rare=set()
        for mid in hub[str(hid)]["missions"]:
            x=mission[str(mid)]
            r.update({k:v["value"] for k,v in x["rewards"].items() if k in mats|{"11","31"}})
            first.update({k:v["value"] for k,v in x["firstRewards"].items() if k in mats|{"11","31"}})
            for sid in x["subMissions"]:
                for mo in sub[str(sid)]["monsters"]:
                    rare.update(str(i) for i in mon[str(mo)]["rareDropItem"] if str(i) in mats)
        out["routes"][str(si)]={"hub":hid,"rewards":dict(r),"first":dict(first),"rare":sorted(rare)}
    assert out["routes"]["1"]["rewards"]["11"]==1650 and out["routes"]["1"]["rewards"]["31"]==600
    assert len(out["card_advance_level"])==60 and len(out["card_awaken_star"])==9 and len(out["skill_upgrade"])==6
    assert out["settings"]["maxAdvanceLevel"]==60
    (root/"assets/data/native_heroes_r82.json").write_text(json.dumps(out,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print("R82_DATA_PASS 144 chains; 142 complete; 60 breakthrough; 9 awakening; 6 skill levels")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("--decoded",action="store_true");p.add_argument("--root",type=Path,default=Path("game"));a=p.parse_args();build(a.root,a.source,a.decoded)
