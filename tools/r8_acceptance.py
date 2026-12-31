"""Targeted R8 transaction acceptance in real Chromium; isolated fixtures only."""
import json, threading, time
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(SimpleHTTPRequestHandler,directory=str(root/"game")))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:8765/"
receipts=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    context=browser.new_context(viewport={"width":375,"height":812},service_workers="block")
    context.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(7000)
    def boot(suffix=""):
        page.goto(url+suffix,wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
    def ev(js): return page.evaluate(js)
    def st(): return ev("()=>JSON.parse(JSON.stringify(MHGH_State.data))")
    def nav(s): page.evaluate("(s)=>MHGH_App.navigate(s)",s)
    def click(s): page.locator(s).first.click()
    def close(): ev("()=>MHGH_UI.closeModal()")
    def test(name,fn):
        try:
            detail=fn()
            receipts.append({"case":name,"status":"PASS","detail":detail})
        except Exception as e:
            receipts.append({"case":name,"status":"FAIL","detail":str(e)[:600]})
        print(json.dumps(receipts[-1],ensure_ascii=False),flush=True)
        close()
    boot()
    def fresh():
        d=st(); assert d["profile"]=="normal" and d["playerLv"]==1 and d["vip"]==0
        assert d["gold"]==0 and d["knb"]==0 and d["food"]==200 and not d["gm"]["enabled"]
        assert len(d["petUnlocked"])==1 and not d["ownedEquip"]
        assert not page.locator("#btn-float-gm").is_visible()
        nav("equip"); assert ev("()=>MHGH_App.currentScreen")=="home"
    test("normal_fresh_and_native_gate",fresh)
    def fight():
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign"); old=st();click('[data-stage-id="1"]');click("#btn-launch-stage")
        assert st()["food"]==old["food"]-6
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        new=st()
        assert new["stats"]["battlesWon"]==old["stats"]["battlesWon"]+1 and new["campaign"]["maxStage"]>=2 and new["gold"]>0
        click("#btn-end-done")
        return {"earnedGold":new["gold"],"earnedKnb":new["knb"],"stage":new["campaign"]["maxStage"]}
    test("normal_fresh_real_campaign_win",fight)
    def food():
        ev("()=>{const S=MHGH_State;S.data.food=0;S.data.foodClock=Date.now();S.save()}")
        nav("campaign");click('[data-stage-id="1"]');click("#btn-launch-stage")
        assert not ev("()=>MHGH_App.battle.running") and st()["food"]==0
        ev("()=>{const S=MHGH_State;S.data.foodClock=Date.now()-600001;S.refreshFood();S.save()}")
        assert st()["food"]==2
    test("zero_food_block_and_native_300_second_regen",food)
    def demo():
        before=st()
        boot("?mode=demo");d=st()
        assert d["profile"]=="demo" and d["gold"]==888888 and d["gm"]["enabled"]
        assert page.locator("#btn-float-gm").is_visible()
        ev("()=>{MHGH_State.data.gold+=999;MHGH_State.save()}")
        boot()
        assert st()["profile"]=="normal" and st()["gold"]==before["gold"]
    test("demo_save_isolated",demo)
    # Controlled fixture for advanced gates/transactions. Not a normal-start grant.
    ev("()=>{const S=MHGH_State;Object.assign(S.data,{playerLv:40,gold:100000,knb:1000,breakStone:10,food:100});S.save()}")
    def break_test():
        nav("break"); old=st();h=old["squad"][0];click('[data-br-hero="'+h+'"]');click("#btn-do-break")
        new=st(); assert new["heroes"][h]["breakLv"]==old["heroes"][h]["breakLv"]+1
        assert old["breakStone"]-new["breakStone"]==1 and old["gold"]==new["gold"]
    test("native_first_breakthrough_cost",break_test)
    def ownership():
        nav("equip");h=st()["squad"][0]
        ev("()=>{const S=MHGH_State;S.data.ownedEquip=['eq_1'];MHGH_GearInv.selectedSlot='weapon';MHGH_GearInv.renderEquip()}")
        click("#btn-eq-swap")
        assert page.locator("[data-pick-eq]").count()==1
        click('[data-pick-eq="eq_1"]')
        assert st()["heroes"][h]["equip"]["weapon"]=="eq_1"
        other=st()["squad"][1]
        ev("()=>{MHGH_GearInv.selectedHeroId=MHGH_State.data.squad[1];MHGH_GearInv.renderEquip()}")
        click("#btn-eq-swap")
        assert page.locator('[data-pick-eq="eq_1"]').count()==0 and st()["heroes"][other]["equip"]["weapon"] is None
    test("gear_no_free_or_duplicate_grant",ownership)
    def dispatch():
        nav("kyngo");click('[data-kn-tab="dispatch"]');old=st();click("#btn-kn-disp");new=st()
        assert new["gold"]-old["gold"]==120000 and new["kyngo"]["dispatchClaimed"]
        click("#btn-kn-disp");assert st()["gold"]==new["gold"]
    test("patrol_once",dispatch)
    def sell():
        nav("bag");ev("()=>{MHGH_GearInv.bagTab='items';MHGH_GearInv.selectedBagKey='trainDan';MHGH_GearInv.renderBag()}")
        old=st();click("#btn-bag-sell");new=st()
        assert new["trainDan"]==old["trainDan"]-1 and new["gold"]-old["gold"]==5000
    test("sell_consumes_item",sell)
    def shop():
        nav("shop");click('[data-shop-pick="sh_7"]');old=st();click("#btn-shop-buy")
        new=st();assert old["gold"]-new["gold"]==30000 and new["trainDan"]-old["trainDan"]==500
    test("actual_shop_grant",shop)
    def summon():
        ev("()=>{MHGH_State.data.summonTicket=0;MHGH_State.save()}")
        nav("gacha");old=st();click('[data-pull="single_common"]');new=st()
        assert old["knb"]-new["knb"]==100 and new["stats"]["summonsDone"]==old["stats"]["summonsDone"]+1
    test("native_common_recruit_price",summon)
    def reload_save():
        old=st();boot();new=st()
        for k in ["profile","gold","knb","heroes","ownedEquip","campaign","kyngo","stats"]:
            assert new[k]==old[k],k
    test("normal_save_reload",reload_save)
    def legacy():
        boot("?mode=demo")
        ev("""()=>{let d=JSON.parse(JSON.stringify(MHGH_State.data));delete d.profile;d.gold=123456;localStorage.setItem('mhgh_master_v4_save',JSON.stringify(d))}""")
        boot()
        assert st()["profile"]=="legacy" and st()["gold"]==123456 and not st()["gm"]["enabled"]
        assert st()["playerLv"]==30 and len(st()["ownedEquip"])>=12
    test("legacy_save_migration",legacy)
    browser.close()
server.shutdown()
summary={"cases":receipts,"page_errors":errors}
Path("r8-receipt.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False))
assert not errors and all(x["status"]=="PASS" for x in receipts), "R8 acceptance incomplete"
