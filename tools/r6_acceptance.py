"""R6 browser acceptance: production handlers, isolated test save, no game changes."""
import json, sys, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(SimpleHTTPRequestHandler,directory=str(root/"game")))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:8765/"
results=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    c=b.new_context(viewport={"width":375,"height":812},service_workers="block")
    c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page=c.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(7000)
    def boot():
        page.goto(url,wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
    def ev(js): return page.evaluate(js)
    def state(): return ev("()=>JSON.parse(JSON.stringify(MHGH_State.data))")
    def nav(s): page.evaluate("(s)=>MHGH_App.navigate(s)",s)
    def click(s): page.locator(s).first.click()
    def close(): ev("()=>MHGH_UI.closeModal()")
    def check(name,fn,known=False):
        try:
            fn()
            results.append({"case":name,"status":"DEFECT_REPRODUCED" if known else "PASS"})
        except Exception as e:
            results.append({"case":name,"status":"INCONCLUSIVE" if known else "FAIL","detail":str(e)[:600]})
        finally:
            print(json.dumps(results[-1],ensure_ascii=False),flush=True)
            close()
    boot()
    hero=state()["squad"][0]
    def select():
        page.evaluate("(h)=>{MHGH_HeroesUI.selectedHeroId=h; MHGH_GearInv.selectedHeroId=h}",hero)
    def progression():
        page.evaluate("(h)=>MHGH_App.openHeroDetail(h)",hero)
        old=state()
        click("#btn-hero-lvup")
        new=state()
        assert new["heroes"][hero]["lv"]==old["heroes"][hero]["lv"]+1
        assert old["gold"]-new["gold"]==old["heroes"][hero]["lv"]*1200
        old=new
        click("#btn-hero-starup")
        assert state()["heroes"][hero]["stars"]==old["heroes"][hero]["stars"]+1
        assert old["essence"]-state()["essence"]==old["heroes"][hero]["stars"]*40
    check("hero_level_and_stars",progression)
    def summon():
        nav("gacha"); old=state(); click('[data-pull="single_common"]'); new=state()
        assert new["summonTicket"]==old["summonTicket"]-1
        assert new["stats"]["summonsDone"]==old["stats"]["summonsDone"]+1
        assert len(new["ownedHeroes"])>len(old["ownedHeroes"]) or new["essence"]==old["essence"]+80
    check("summon_ticket_transaction",summon)
    def formation():
        nav("formation"); old=state()["squad"]; click('[data-fslot="0"]'); click('[data-pick-squad="'+old[1]+'"]')
        assert state()["squad"][:2]==[old[1],old[0]]
    check("formation_swap",formation)
    def skill():
        select(); nav("skillup"); old=state(); click("#btn-do-skillup"); new=state()
        assert new["heroes"][hero]["skillLv"]==old["heroes"][hero]["skillLv"]+1
        assert old["skillBook"]-new["skillBook"]==old["heroes"][hero]["skillLv"]*5
        assert ev("()=>MHGH_State.buildSquadForBattle().some(h=>h.hero.skillLv===2)")
    check("skill_level_combat_consumer",skill)
    def train():
        select(); nav("train"); old=state(); click("[data-do-train]"); new=state()
        assert new["trainDan"]<old["trainDan"] and new["heroes"][hero]["train"]["atk"]>old["heroes"][hero]["train"]["atk"]
    check("training",train)
    def breakthrough():
        select(); nav("break"); old=state(); click("#btn-do-break"); new=state()
        assert new["heroes"][hero]["breakLv"]==old["heroes"][hero]["breakLv"]+1
        assert new["breakStone"]<old["breakStone"] and new["gold"]<old["gold"]
    check("breakthrough",breakthrough)
    def gear():
        select(); ev("()=>MHGH_GearInv.selectedSlot='weapon'"); nav("equip")
        old=state(); click("#btn-eq-up1"); new=state()
        assert new["heroes"][hero]["eqLv"]["weapon"]==old["heroes"][hero]["eqLv"]["weapon"]+1
        assert old["gold"]-new["gold"]==old["heroes"][hero]["eqLv"]["weapon"]*1800
    check("equipment_upgrade",gear)
    def trump():
        select(); nav("trumps")
        item=ev("()=>MHGH_App.gameData.trumps.find(t=>!MHGH_State.data.ownedTrumps.includes(t.id)).id")
        old=state(); click('[data-act-trump="'+item+'"]'); new=state()
        assert item in new["ownedTrumps"] and new["heroes"][hero]["trump"]==item
        assert old["knb"]-new["knb"]==200
    check("trump_purchase_equip",trump)
    def pet():
        select(); nav("pets"); old=state()
        click("#btn-pet-lvup")
        assert state()["petLv"]==old["petLv"]+1 and old["gold"]-state()["gold"]==old["petLv"]*4500
    check("pet_upgrade",pet)
    def shop():
        nav("shop"); item=ev("()=>MHGH_App.gameData.shopCatalog.find(x=>x.grant && x.grant.summonTicket)")
        click('[data-shop-pick="'+item["id"]+'"]'); old=state(); click("#btn-shop-buy"); new=state()
        assert old[item["currency"]]-new[item["currency"]]==item["price"]
        assert new["summonTicket"]-old["summonTicket"]==item["grant"]["summonTicket"]
    check("shop_purchase",shop)
    def bonds():
        assert ev("""()=>{const S=MHGH_State,b=MHGH_App.gameData.bonds.find(x=>x.heroes.length>=2);return S.getActiveBondsForSquad(b.heroes).includes(b)&&!S.getActiveBondsForSquad(b.heroes.slice(1)).includes(b)}""")
    check("bond_activation_pure_consumer",bonds)
    def persistence():
        old=state()
        boot()
        assert state()==old
    check("save_reload_same_browser",persistence)
    def campaign():
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign"); old=state(); click('[data-stage-id="1"]'); click("#btn-launch-stage")
        assert state()["food"]==old["food"]-6
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        new=state()
        assert new["stats"]["battlesWon"]==old["stats"]["battlesWon"]+1 and new["campaign"]["maxStage"]>=2
        assert new["gold"]>old["gold"]
        click("#btn-end-done")
    check("campaign_actual_auto_combat_and_reward",campaign)
    def free_gear():
        select(); nav("equip"); click("#btn-eq-swap")
        item=ev("()=>MHGH_App.gameData.equipment.find(e=>e.slot==='weapon'&&!MHGH_State.data.ownedEquip.includes(e.id))?.id")
        assert item, "No unowned weapon in fixture"
        old=state(); click('[data-pick-eq="'+item+'"]'); new=state()
        assert item in new["ownedEquip"] and new["gold"]==old["gold"] and new["knb"]==old["knb"]
    check("free_unowned_equipment",free_gear,True)
    def zero_food():
        ev("()=>{MHGH_State.data.food=0;MHGH_State.save()}")
        nav("campaign"); click('[data-stage-id="1"]'); click("#btn-launch-stage")
        assert ev("()=>MHGH_App.battle.running") and state()["food"]==0
    check("campaign_zero_food",zero_food,True)
    b.close()
server.shutdown()
summary={"results":results,"page_errors":errors,"scope":"local HTTP, isolated test save; service worker disabled; not a full campaign clear"}
Path("r6-browser-receipt.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False))
sys.exit(1 if errors or any(x["status"]=="FAIL" for x in results) else 0)
