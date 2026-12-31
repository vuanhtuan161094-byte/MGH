"""R11 early actual battles, scoped mid/endgame earned-transaction fixtures.
Fixtures explicitly seed prerequisites for testing, not evidence of a full earned journey."""
import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
n=json.loads((root/"assets/data/native_campaign_r10.json").read_text())
h=json.loads((root/"assets/data/native_heroes_r82.json").read_text())
assert len(n["missions"])==619 and len(n["hubs"])==57
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:8765/";cases=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    ctx=browser.new_context(viewport={"width":375,"height":812},service_workers="block")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page=ctx.new_page(); errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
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
    def starter():
        nav("formation");click('[data-journey-starter="871"]')
        assert ev("()=>{const S=MHGH_State,d=S.data;return d.journeyStarter.cardId===871&&S.teamCapacity()===3&&d.squad.length===3&&S.getHeroProg(d.squad[0]).stars===1&&S.buildSquadForBattle()[0].roleId==='xiaoyuer3'}")
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign");click('[data-native-hub="1001"]');click('[data-native-mission="1001"]')
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        assert ev("()=>MHGH_State.data.nativeCampaign.stars[1001]>0")
        page.screenshot(path="r11-starter-battle.png");click("#btn-end-done")
        return ev("()=>({card:MHGH_State.data.journeyStarter.cardId,level:MHGH_State.data.playerLv,stars:MHGH_State.data.nativeCampaign.stars[1001]})")
    test("fresh_optional_starter_actual_first_battle",starter)
    def early():
        for mid in [1002,1003]:
            nav("campaign");click('[data-native-hub="1001"]');click('[data-native-mission="'+str(mid)+'"]')
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.nativeCampaign.stars["+str(mid)+"]>0")
            click("#btn-end-done")
        return ev("()=>({level:MHGH_State.data.playerLv,team:MHGH_State.data.squad.length,rice:MHGH_State.data.heroRice,stars:MHGH_State.data.nativeCampaign.stars})")
    test("fresh_actual_tutorial_hub_and_capacity",early)
    def sweep():
        old=ev("()=>({food:MHGH_State.data.food,gold:MHGH_State.data.gold,xp:MHGH_State.data.playerExp,level:MHGH_State.data.playerLv,claimed:MHGH_State.data.nativeCampaign.completeClaimed[1001]})")
        nav("campaign");click('[data-native-hub="1001"]');click('[data-r11-sweep="1001"]')
        d=ev("()=>({food:MHGH_State.data.food,gold:MHGH_State.data.gold,xp:MHGH_State.data.playerExp,level:MHGH_State.data.playerLv,attempts:MHGH_State.data.nativeCampaign.attempts[1001].count,claimed:MHGH_State.data.nativeCampaign.completeClaimed[1001]})")
        # First mission's native 5 Lương, 500 Bạc, 150 XP. Level-up adds 10 Lương.
        assert d["gold"]-old["gold"]==5000 and d["xp"]-old["xp"]==1500 and d["attempts"]==11 and d["claimed"],(old,d)
        assert d["food"]==old["food"]-50+10*(d["level"]-old["level"]),(old,d)
        assert ev("()=>MHGH_State.sweepNativeMission(619999,10).count===0")
        return d
    test("paid_sweep_no_duplicate_first_reward",sweep)
    def level_reward():
        old=ev("()=>({rice:MHGH_State.data.heroRice,ticket:MHGH_State.heroMaterialCount(2020),mat:MHGH_State.data.nativeMaterials[3006]||0})")
        nav("kyngo");click('[data-kn-tab="lvup"]');assert page.locator('[data-r11-level-reward]').count()==23
        click('[data-r11-level-reward="1"]')
        d=ev("()=>({rice:MHGH_State.data.heroRice,ticket:MHGH_State.heroMaterialCount(2020),mat:MHGH_State.data.nativeMaterials[3006]||0})")
        assert d["rice"]-old["rice"]==1000000 and d["ticket"]-old["ticket"]==5 and d["mat"]-old["mat"]==3,(old,d)
        assert page.locator('[data-r11-level-reward="1"]').is_disabled() and page.locator('[data-r11-level-reward="23"]').is_disabled()
        return d
    test("earned_level5_native_reward_once",level_reward)
    def threshold():
        d=ev("""()=>{const S=MHGH_State,d=S.data;d.playerLv=82;d.playerExp=S.xpThreshold(82);d.food=100;
          const old=d.playerExp;S.addExp(1);return {old,threshold:S.xpThreshold(83),lv:d.playerLv,food:d.food,cap:S.teamCapacity()};}""")
        assert d=={"old":10874522,"threshold":10874523,"lv":83,"food":110,"cap":5},d
    test("isolated_xp_82_83_monotonic_and_team_cap",threshold)
    def skill():
        d=ev("""()=>{const S=MHGH_State,d=S.data,h='fengzushi5',p=S.getHeroProg(h);p.skillLv=4;const old=S.heroMaterialCount(3104);S.addHeroMaterial(3104,100);const q=S.heroSkillQuote(h),r=S.heroSkillNative(h);return {quote:q,result:r,unchanged:S.heroMaterialCount(3104)===old+100,level:p.skillLv};}""")
        assert d=={"quote":None,"result":None,"unchanged":True,"level":4},d
    test("isolated_ineffective_skill_upgrade_no_spend",skill)
    def material():
        d=ev("""()=>{const S=MHGH_State,d=S.data;d.nativeCampaign.stars[1201]=3;const m=S.gameData.nativeCampaignR10.missions[1201];if(m.preMission>0)d.nativeCampaign.stars[m.preMission]=3;d.food=100;d.foodClock=Date.now();
        const old=S.heroMaterialCount(4200),r=S.sweepNativeMission(1201,2);return {count:r.count,delta:S.heroMaterialCount(4200)-old};}""")
        assert d=={"count":2,"delta":2},d
    test("isolated_paid_huyen_ngoc_source_route",material)
    def magic():
        d=ev("""()=>{const S=MHGH_State,d=S.data,h=d.squad[0],p=S.getHeroProg(h);d.playerLv=90;d.gold=100000;
        d.ownedEquip.push('ne_1011');d.nativeGearLevels.ne_1011=0;
        if(!S.equipNative(h,'weapon','ne_1011'))throw Error('equip');
        S.grantMissionItem(7002,5);const old=S.computeHeroStats(h,true),gold=d.gold,before=S.lootCount(7002);
        const ok=S.attachNativeMagic(h,'weapon','magic_7002'),after=S.computeHeroStats(h,true);
        return {ok,delta:after.atk-old.atk,gold:gold-d.gold,spent:before-S.lootCount(7002),duplicate:S.attachNativeMagic(h,'weapon','magic_7002')};}""")
        assert d["ok"] and d["delta"]>=80 and d["gold"]==30000 and d["spent"]==5 and not d["duplicate"],d
        nav("equip");page.screenshot(path="r11-equipment.png")
        return d
    test("isolated_native_magic_consumes_and_affects_combat",magic)
    def collectibles():
        d=ev("""()=>{const S=MHGH_State,d=S.data;
        const t=S.nativeCollectibleQuote('trump','tr_8001'),l=S.nativeCollectibleQuote('lingshou','ls_60001'),p=S.nativeCollectibleQuote('pet','bailongs1');
        for(const q of [t,l,p])S.grantMissionItem(q.piece,q.count);
        const ok=[S.assembleNativeCollectible('trump','tr_8001'),S.assembleNativeCollectible('lingshou','ls_60001'),S.assembleNativeCollectible('pet','bailongs1')];
        return {ok,remaining:[t,l,p].map(q=>S.lootCount(q.piece)),dup:S.assembleNativeCollectible('pet','bailongs1'),catalog:[S.gameData.trumps.length,S.gameData.lingshou.length]};}""")
        assert d=={"ok":[True,True,True],"remaining":[0,0,0],"dup":False,"catalog":[243,95]},d
        return d
    test("isolated_collectible_exact_piece_consumers",collectibles)
    def late_reward():
        d=ev("""()=>{const S=MHGH_State,d=S.data;d.playerLv=90;const before=d.heroRice,a=S.heroMaterialCount(4300),g=d.nativeGemCounts.gem_10016||0;const r=S.claimNativeLevelReward(21),repeat=S.claimNativeLevelReward(21);return {rice:d.heroRice-before,phach:S.heroMaterialCount(4300)-a,gem:(d.nativeGemCounts.gem_10016||0)-g,ok:!!r,repeat:repeat===null};}""")
        assert d=={"rice":2000000,"phach":10,"gem":1,"ok":True,"repeat":True},d
        return d
    test("isolated_level90_native_reward_and_ownership",late_reward)
    def persist():
        old=ev("()=>JSON.stringify({starter:MHGH_State.data.journeyStarter,magic:MHGH_State.data.nativeMagic,loot:MHGH_State.data.nativeCampaign.loot,items:MHGH_State.data.ownedTrumps,lv:MHGH_State.data.playerLv})")
        boot()
        assert ev("()=>JSON.stringify({starter:MHGH_State.data.journeyStarter,magic:MHGH_State.data.nativeMagic,loot:MHGH_State.data.nativeCampaign.loot,items:MHGH_State.data.ownedTrumps,lv:MHGH_State.data.playerLv})")==old
        boot("?mode=demo");assert ev("()=>!MHGH_State.campaignNativeMode()&&MHGH_State.data.gold===888888&&MHGH_State.gameData.trumps.length===32")
        boot();assert ev("()=>MHGH_State.campaignNativeMode()&&MHGH_State.data.journeyStarter.cardId===871")
    test("save_and_demo_compatibility",persist)
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"early actual starter journey; isolated mid/endgame transaction fixtures, not full no-GM campaign"}
Path("r11-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
