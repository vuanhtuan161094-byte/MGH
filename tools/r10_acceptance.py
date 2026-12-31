"""R10 fresh campaign browser acceptance plus isolated migration/settlement checks."""
import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
n=json.loads((root/"assets/data/native_campaign_r10.json").read_text())
assert len(n["chapters"])==7 and len(n["hubs"])==57 and len(n["missions"])==619
assert sum(len(h["missions"]) for h in n["hubs"].values() if h["legacyStage"])==523
assert len(n["monsters"])==2059 and len(n["roles"])==125
assert sum(r["status"]=="exact" for r in n["conflictResolution"])==75
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:8765/";cases=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    ctx=browser.new_context(viewport={"width":375,"height":812},service_workers="block")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    def ev(js):return page.evaluate(js)
    def click(s):page.locator(s).first.click()
    def nav(s):page.evaluate("(s)=>MHGH_App.navigate(s)",s)
    def boot(s=""):
        page.goto(url+s,wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
    def test(name,fn):
        try:cases.append({"case":name,"status":"PASS","detail":fn()})
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:900]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    boot()
    def graph():
        assert ev("()=>MHGH_State.campaignNativeMode()&&MHGH_State.nativeMissionAccess(1001)===''&&MHGH_State.nativeMissionAccess(1002)!==''")
        nav("campaign");assert page.locator("[data-native-hub]").count()==7
        click('[data-native-hub="1001"]');assert page.locator("[data-native-mission]").count()==3
        assert page.locator('[data-native-mission="1002"]').is_disabled()
        page.screenshot(path="r10-hub.png")
    test("native_graph_and_locked_prerequisite",graph)
    def battle():
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        for i in [1001,1002,1003]:
            nav("campaign");click('[data-native-hub="1001"]')
            old=ev("()=>MHGH_State.data.food");click('[data-native-mission="'+str(i)+'"]')
            assert ev("()=>MHGH_State.data.food")==old-n["missions"][str(i)]["energy"]
            if i==1001:
                assert ev("()=>MHGH_App.battle.enemyUnits[0].id==='tianboguang2'&&MHGH_App.battle.enemyUnits[0].maxHp===2277")
                page.wait_for_timeout(500);page.screenshot(path="r10-battle.png")
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.nativeCampaign.stars["+str(i)+"]>0")
            click("#btn-end-done")
        d=ev("()=>({rice:MHGH_State.data.heroRice,gold:MHGH_State.data.gold,knb:MHGH_State.data.knb,ticket:MHGH_State.heroMaterialCount(2019),xp:MHGH_State.data.playerExp,materials:MHGH_State.data.nativeMaterials,stars:MHGH_State.data.nativeCampaign.stars})")
        assert d["rice"]==11650 and d["gold"]==11650 and d["knb"]==0 and d["ticket"]==1 and d["xp"]==600 and d["materials"]["3001"]==4,d
        assert ev("()=>MHGH_State.nativeMissionAccess(1101)===''")
        return d
    test("fresh_three_missions_native_cost_waves_and_completion_rewards",battle)
    def chest():
        nav("campaign");click('[data-native-hub="1001"]')
        assert not page.locator("#btn-native-hub-stars").is_disabled()
        click("#btn-native-hub-stars")
        assert ev("()=>MHGH_State.data.knb===50&&MHGH_State.heroMaterialCount(2020)===1&&MHGH_State.data.nativeCampaign.starClaimed[1001]")
        assert page.locator("#btn-native-hub-stars").is_disabled()
    test("actual_hub_star_reward_once",chest)
    def next_hub():
        nav("campaign");click('[data-native-hub="1002"]');click('[data-native-mission="1101"]')
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000);assert ev("()=>MHGH_State.data.nativeCampaign.stars[1101]>0")
        click("#btn-end-done")
    test("next_hub_actual_battle",next_hub)
    def gates():
        result=ev("""()=>{const S=MHGH_State,d=S.data,old=d.food,attempt=d.nativeCampaign.attempts[1003];d.food=0;d.foodClock=Date.now();const a=S.spendNativeMission(1003);d.food=old;d.nativeCampaign.attempts[1003]={day:new Date().toISOString().slice(0,10),count:3};const b=S.spendNativeMission(1003);d.nativeCampaign.attempts[1003]=attempt;S.save();return [a,b,d.food===old]}""")
        assert result[0].startswith("Cần 10") and result[1].startswith("Hết lượt") and result[2]
    test("food_and_daily_attempt_gates",gates)
    def persist():
        old=ev("()=>JSON.stringify({p:MHGH_State.data.nativeCampaign,r:MHGH_State.data.heroRice,g:MHGH_State.data.ownedEquip})")
        boot();assert ev("()=>JSON.stringify({p:MHGH_State.data.nativeCampaign,r:MHGH_State.data.heroRice,g:MHGH_State.data.ownedEquip})")==old
        boot("?mode=demo");assert ev("()=>!MHGH_State.campaignNativeMode()&&MHGH_State.data.gold===888888")
        boot();assert ev("()=>MHGH_State.campaignNativeMode()")
    test("mission_save_and_demo_isolation",persist)
    def migrate():
        d=ev("""()=>{const S=MHGH_State,old=JSON.stringify(S.data),before=S.data.gold;try{delete S.data.nativeCampaign;S.data.campaign.maxStage=3;S.data.campaign.stageStars={1:3,2:2};S.campaignMigrate();const p=S.data.nativeCampaign;return {count:p.migrated.length,noGrant:S.data.gold===before,access:S.nativeMissionAccess(1201),claimed:p.completeClaimed[1002]};}finally{S.data=JSON.parse(old);}}""")
        assert d["count"]==7 and d["noGrant"] and d["claimed"] and d["access"]=="",d
    test("compressed_save_migration_no_duplicate_rewards",migrate)
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh first 4 native missions, isolated gate/migration fixtures; no full campaign parity"}
Path("r10-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
