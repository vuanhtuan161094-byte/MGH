"""R8.2 actual browser acceptance; fresh game + isolated advanced transaction fixture."""
import json,threading,hashlib
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
n=json.loads((root/"assets/data/native_heroes_r82.json").read_text())
assert len(n["heroes"])==144 and len(n["card_advance_level"])==60 and len(n["card_awaken_star"])==9
assert len(n["skill_upgrade"])==6 and len(n["map_lunjian"])==15
assert [c["id"] for c in n["starters"]]==[151,871,846]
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
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:1000]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    boot()
    def first():
        assert ev("()=>MHGH_State.heroNativeMode()&&MHGH_State.nativeMode()&&MHGH_State.data.heroRice===0&&MHGH_State.data.gold===0")
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign")
        for i in [1,2]:
            click('[data-stage-id="'+str(i)+'"]');click("#btn-launch-stage")
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.campaign.maxStage")>=i+1
            click("#btn-end-done")
        d=ev("()=>({rice:MHGH_State.data.heroRice,xp:MHGH_State.data.playerExp,level:MHGH_State.data.playerLv,gear:MHGH_State.data.ownedEquip})")
        assert d["rice"]==4600 and d["xp"]==sum(n["routes"][str(i)]["rewards"]["31"] for i in (1,2))
        assert len(d["gear"])==3
        return d
    test("fresh_two_hubs_native_rice_xp_and_r81_gear",first)
    def level():
        ev("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        old=ev("()=>MHGH_State.data.heroRice");click("#btn-hero-lvup")
        assert ev("()=>MHGH_State.data.heroRice")==old-1500
        assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).nativeXP===150")
    test("real_earned_rice_level_transaction",level)
    # Explicit isolated advanced fixture, never a production grant.
    ev("""()=>{const S=MHGH_State;S.data.playerLv=100;S.data.heroRice=200000000;S.data.gold=100000000;S.data.breakStone=1000000;S.data.knb=5000;const h=S.data.squad[0],p=S.getHeroProg(h);p.lv=100;p.nativeXP=S.gameData.nativeHeroesR82.card_level[100].xp;p.stars=4;p.nativeAnchorStar=4;p.nativeCardId=S.heroCard(h).id;S.save()}""")
    def star():
        ev("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        old=ev("()=>{const S=MHGH_State,h=S.data.squad[0];return {rice:S.data.heroRice,star:S.getHeroProg(h).stars}}")
        click("#btn-hero-starup");assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).stars")==old["star"]
        q=ev("()=>{const S=MHGH_State,h=S.data.squad[0],q=S.heroStarQuote(h);for(const [k,v]of Object.entries(q.materials))S.addHeroMaterial(k,v.value);S.save();return q}")
        click("#btn-hero-starup")
        assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).nativeCardId")==q["next"]
        assert ev("()=>MHGH_State.data.heroRice")==old["rice"]-q["rice"]
        assert ev("()=>Object.keys(MHGH_State.heroChain(MHGH_State.data.squad[0]).cards).length")==10
        # advance every remaining source-linked tier using exact fixture resources
        for target in range(6,11):
            q=ev("()=>{const S=MHGH_State,h=S.data.squad[0],q=S.heroStarQuote(h);for(const [k,v]of Object.entries(q.materials))S.addHeroMaterial(k,v.value);S.save();return q}")
            click("#btn-hero-starup")
            assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).stars")==target
            assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).nativeCardId")==q["next"]
        assert ev("()=>MHGH_State.heroStarQuote(MHGH_State.data.squad[0])===null")
    test("star_material_gate_and_full_4_to_10_chain",star)
    def advance():
        ev("()=>{const S=MHGH_State;S.getHeroProg(S.data.squad[0]).breakLv=59;MHGH_HeroesUI.selectedHeroId=S.data.squad[0];S.save()}")
        nav("break")
        old=ev("()=>MHGH_State.data.breakStone");click("#btn-do-break")
        assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).breakLv")==60
        assert old-ev("()=>MHGH_State.data.breakStone")==387789
        assert ev("()=>MHGH_State.heroAdvanceFactor(60)")==3.6
        click("#btn-do-break");assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).breakLv")==60
    test("breakthrough_59_to_60_and_cap",advance)
    def pieces():
        h="linghuchong5"
        page.evaluate("(h)=>MHGH_App.openHeroDetail(h)",h)
        click("#btn-hero-unlock-now")
        assert not ev("()=>MHGH_State.data.ownedHeroes.includes('linghuchong5')")
        q=ev("()=>{const S=MHGH_State,q=S.heroPieceQuote('linghuchong5');S.addHeroMaterial(q.piece,q.count);S.save();return q}")
        click("#btn-hero-unlock-now")
        assert ev("()=>MHGH_State.data.ownedHeroes.includes('linghuchong5')&&MHGH_State.getHeroProg('linghuchong5').stars===1&&MHGH_State.getHeroProg('linghuchong5').nativeCardId===151")
        assert ev("()=>MHGH_State.heroMaterialCount(22151)")==0
        return q
    test("native_piece_assembly",pieces)
    def lunjian():
        nav("arena");old=ev("()=>({books:MHGH_State.heroMaterialCount(3101),knb:MHGH_State.data.knb})")
        click("#btn-native-lunjian")
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        assert ev("()=>MHGH_State.data.nativeLunjianFloor")==2
        assert ev("()=>MHGH_State.heroMaterialCount(3101)")==old["books"]+1
        assert ev("()=>MHGH_State.data.knb")==old["knb"]
        click("#btn-end-retry")
        assert not ev("()=>MHGH_App.battle.running")
        assert ev("()=>MHGH_State.heroMaterialCount(3101)")==old["books"]+1
    test("native_lunjian_real_victory_and_no_repeat_reward",lunjian)
    def skill():
        ev("()=>{const S=MHGH_State,p=S.getHeroProg(S.data.squad[0]);p.skillLv=1;p.nativeSkillFails=0;S.addHeroMaterial(3101,10);MHGH_HeroesUI.selectedHeroId=S.data.squad[0];S.save()}")
        nav("skillup");old=ev("()=>MHGH_State.heroMaterialCount(3101)")
        # Deterministic test of both RNG branches, not production probability override.
        ev("()=>{window.__r82Random=Math.random;Math.random=()=>0.999}")
        click("#btn-do-skillup")
        assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).nativeSkillFails")==1
        assert ev("()=>MHGH_State.heroSkillQuote(MHGH_State.data.squad[0]).chance")==85
        ev("()=>{Math.random=()=>0}")
        click("#btn-do-skillup")
        ev("()=>{Math.random=window.__r82Random;delete window.__r82Random}")
        assert ev("()=>MHGH_State.heroMaterialCount(3101)")==old-10
        assert ev("()=>MHGH_State.getHeroProg(MHGH_State.data.squad[0]).skillLv")==2
    test("typed_skill_book_cost_fail_and_success",skill)
    def awake():
        ev("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        old=ev("()=>JSON.stringify(MHGH_State.data)")
        click("#btn-native-awake")
        assert page.get_by_text("1. Xích Viêm",exact=True).is_visible()
        assert page.get_by_text("9. Thương Viêm",exact=True).count()==1
        assert ev("()=>JSON.stringify(MHGH_State.data)")==old
    test("nine_awakening_preview_no_spend",awake)
    def persistence():
        old=ev("()=>JSON.stringify({r:MHGH_State.data.heroRice,m:MHGH_State.data.heroMaterials,g:MHGH_State.data.ownedEquip,p:MHGH_State.data.heroes})")
        boot()
        assert ev("()=>JSON.stringify({r:MHGH_State.data.heroRice,m:MHGH_State.data.heroMaterials,g:MHGH_State.data.ownedEquip,p:MHGH_State.data.heroes})")==old
        boot("?mode=demo")
        assert ev("()=>!MHGH_State.heroNativeMode()&&!MHGH_State.nativeMode()&&MHGH_State.data.gold===888888")
        boot()
        assert ev("()=>MHGH_State.heroNativeMode()&&MHGH_State.data.heroProgressVersion===1&&MHGH_State.getHeroProg(MHGH_State.data.squad[0]).stars===10")
    test("save_reload_and_demo_isolation",persistence)
    page.screenshot(path="r82-home.png")
    ev("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
    page.screenshot(path="r82-hero.png")
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh two hubs; advanced isolated fixtures; no service-worker or full campaign acceptance"}
Path("r82-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
