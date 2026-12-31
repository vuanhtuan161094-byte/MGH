"""R11.1 earned acquisition acceptance, no resource or progression injection.
Use production actions on a fresh normal save; actual UI battles and purchases."""
import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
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
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:1500]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    def end():
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        click("#btn-end-done")
    boot()
    def first():
        assert ev("()=>{const S=MHGH_State,a=S.activityState();return S.campaignNativeMode()&&S.data.gold===0&&S.data.knb===0&&a.essence81===0&&a.beast101===0&&a.reputation===0}")
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        for mid in [1001,1002,1003]:
            nav("campaign");click('[data-native-hub="1001"]');click('[data-native-mission="'+str(mid)+'"]');end()
            assert ev("()=>MHGH_State.data.nativeCampaign.stars["+str(mid)+"]===3")
        nav("campaign");click('[data-native-hub="1001"]');click("#btn-native-hub-stars")
        assert ev("()=>MHGH_State.data.knb===50")
        ev("()=>MHGH_UI.closeModal()")
        return ev("()=>({gold:MHGH_State.data.gold,knb:MHGH_State.data.knb,lv:MHGH_State.data.playerLv})")
    test("fresh_campaign_earned_star_chest",first)
    def shop():
        nav("shop");click('[data-r111-shop="materials"]')
        old=ev("()=>({knb:MHGH_State.data.knb,mat:MHGH_State.data.nativeMaterials[3006]||0})")
        click('[data-r111-buy="3006"]')
        d=ev("()=>({knb:MHGH_State.data.knb,mat:MHGH_State.data.nativeMaterials[3006]||0})")
        assert d["knb"]==old["knb"]-12 and d["mat"]==old["mat"]+1,(old,d)
        assert page.locator('[data-r111-buy="3006"]').is_disabled()
        assert ev("()=>!MHGH_State.buyNativeActivity('materials','3006')&&!MHGH_State.buyNativeActivity('materials','5004')")
        page.screenshot(path="r111-shop.png")
        return d
    test("earned_native_shop_and_daily_limit",shop)
    def progress_to(lv):
        # Production sweep, claim, and consumable actions; never edit a wallet or level.
        return page.evaluate("""(lv)=>{const S=MHGH_State,d=S.data;let n=0;
          while(d.playerLv<lv&&n++<400){
            for(const [id,l] of S.nativeLevelRewardRows())if(d.playerLv>=l&&!S.nativeLevelClaimed(id,l))S.claimNativeLevelReward(id);
            if(d.food<15){const id=['2017','2016','2015'].find(x=>S.canOpenNativeBox(x));if(!id)break;S.openNativeBox(id);}
            const r=S.sweepNativeMission(1001,Math.min(10,Math.floor(d.food/5)));if(!r.count)break;
          }
          for(const [id,l] of S.nativeLevelRewardRows())if(d.playerLv>=l&&!S.nativeLevelClaimed(id,l))S.claimNativeLevelReward(id);
          return {lv:d.playerLv,food:d.food,rice:d.heroRice,gold:d.gold,steps:n,elixirs:['2016','2017'].map(x=>S.lootCount(x))};}""",lv)
    def supply():
        d=progress_to(7);assert d["lv"]>=7,d
        nav("kyngo");click('[data-kn-tab="daokiem"]')
        old=ev("()=>({item:MHGH_State.heroMaterialCount(100000),food:MHGH_State.data.food,wins:MHGH_State.activityState().wins.supply||0})")
        click('[data-r111-supply="100000"]')
        assert ev("()=>MHGH_State.heroMaterialCount(100000)")==old["item"]
        end()
        d=ev("()=>({item:MHGH_State.heroMaterialCount(100000),food:MHGH_State.data.food,wins:MHGH_State.activityState().wins.supply||0})")
        assert d["item"]==old["item"]+1 and d["wins"]==old["wins"]+1,(old,d)
        return d
    test("paid_supply_actual_battle_earned_event_material",supply)
    def elixir():
        d=progress_to(12);assert d["lv"]>=12,d
        old=ev("()=>({food:MHGH_State.data.food,potion:MHGH_State.lootCount(2016)})")
        assert old["potion"]>0,old
        nav("bag")
        click('[data-bag-pick="campaign_loot_2016"]');click("#btn-bag-use")
        d=ev("()=>({food:MHGH_State.data.food,potion:MHGH_State.lootCount(2016)})")
        assert d["food"]==min(1000,old["food"]+30) and d["potion"]==old["potion"]-1,(old,d)
        return d
    test("earned_level_reward_consumable_native_30_food",elixir)
    def tower():
        d=progress_to(18);assert d["lv"]>=18,d
        # Upgrade only via actual earned Gạo transactions.
        training=ev("""()=>{const S=MHGH_State,d=S.data;for(const h of d.squad)while(S.heroLevelNative(h)){};return {lv:d.squad.map(x=>S.getHeroProg(x).lv),rice:d.heroRice}}""")
        nav("tower");old=ev("()=>({point:MHGH_State.activityWallet('essence81'),floor:MHGH_State.data.towerFloor})")
        click('[data-tower-fl="'+str(old["floor"])+'"]');end()
        d=ev("()=>({point:MHGH_State.activityWallet('essence81'),floor:MHGH_State.data.towerFloor})")
        assert d["point"]==old["point"]+1000 and d["floor"]==old["floor"]+1,(training,old,d)
        nav("shop");click('[data-r111-shop="trump"]')
        # Exact native full-item row Bàn Cờ at 300 Tinh Hoa.
        click('[data-r111-buy="8016"]')
        assert ev("()=>MHGH_State.data.ownedTrumps.includes('tr_8016')&&MHGH_State.activityWallet('essence81')===700")
        assert page.locator('[data-r111-buy="8016"]').is_disabled()
        return {"training":training,"wallet":700,"owned":"tr_8016"}
    test("earned_tower_points_to_exact_native_trump",tower)
    def guild():
        d=progress_to(21);assert d["lv"]>=21,d
        nav("guild");old=ev("()=>({rice:MHGH_State.data.heroRice,xp:MHGH_State.data.guild.exp,contrib:MHGH_State.data.guild.contrib})")
        click("#btn-guild-don-gold")
        d=ev("()=>({rice:MHGH_State.data.heroRice,xp:MHGH_State.data.guild.exp,contrib:MHGH_State.data.guild.contrib})")
        assert d["rice"]==old["rice"]-6000 and d["xp"]==old["xp"]+50 and d["contrib"]==old["contrib"]+50,(old,d)
        click("#btn-r111-guild-market")
        click('[data-r111-buy="22513"]')
        assert ev("()=>MHGH_State.data.guild.contrib")==d["contrib"]-30
        return d
    test("earned_guild_donation_and_exact_exchange",guild)
    def arena():
        d=progress_to(26);assert d["lv"]>=26,d
        training=ev("""()=>{const S=MHGH_State,d=S.data;for(const h of d.squad)while(S.heroLevelNative(h)){};return {lv:d.squad.map(x=>S.getHeroProg(x).lv),rice:d.heroRice}}""")
        nav("arena");old=ev("()=>({rep:MHGH_State.activityWallet('reputation'),beast:MHGH_State.activityWallet('beast101'),wins:MHGH_State.data.arenaWins})")
        click('[data-arena-i="0"]');end()
        d=ev("()=>({rep:MHGH_State.activityWallet('reputation'),beast:MHGH_State.activityWallet('beast101'),wins:MHGH_State.data.arenaWins})")
        assert d["rep"]==old["rep"]+2500 and d["beast"]==old["beast"]+900 and d["wins"]==old["wins"]+1,(training,old,d)
        nav("shop");click('[data-r111-shop="arena"]');click('[data-r111-buy="1"]')
        assert ev("()=>MHGH_State.data.ownedEquip.includes('ne_1061')&&MHGH_State.activityWallet('reputation')===0")
        return {"training":training,"earned":d,"owned":"ne_1061"}
    test("earned_arena_points_to_native_bach_chien_shoes",arena)
    def persistence():
        old=ev("()=>JSON.stringify({wallet:MHGH_State.data.nativeActivity,items:MHGH_State.data.nativeCampaign.loot,owned:MHGH_State.data.ownedTrumps,level:MHGH_State.data.playerLv})")
        boot()
        assert ev("()=>JSON.stringify({wallet:MHGH_State.data.nativeActivity,items:MHGH_State.data.nativeCampaign.loot,owned:MHGH_State.data.ownedTrumps,level:MHGH_State.data.playerLv})")==old
        boot("?mode=demo")
        assert ev("()=>!MHGH_State.campaignNativeMode()&&MHGH_State.activityState()===null&&MHGH_State.data.gold===888888")
        boot();assert ev("()=>MHGH_State.campaignNativeMode()")
    test("save_and_gm_isolation",persistence)
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh normal actual victories and earned transactions; no resource/level injection; no full endgame parity"}
Path("r111-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
