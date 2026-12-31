"""Windows portable acceptance: test extracted distribution, no external HTTP requests."""
import hashlib,json,os,socket,subprocess,time,urllib.request,urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path("dist/MGH_R12_Portable").resolve()
origin="http://localhost:8765"
exe=root/"CHOI_GAME.exe"
assert exe.read_bytes()[:2]==b"MZ"
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def get(p):
    with opener.open(origin+p,timeout=3) as r:return r.read()
def stop(proc):
    if proc.poll() is None:proc.terminate()
    proc.wait(timeout=10)
# Test missing files and foreign port without auto-launching a browser.
with socket.socket() as foreign:
    foreign.bind(("127.0.0.1",8765));foreign.listen()
    p=subprocess.run([str(exe),"--no-browser"],cwd=str(root.parent),capture_output=True,timeout=15)
    assert p.returncode!=0 and b"8765" in p.stdout,p.stdout
log=Path("portable-server.log").open("w",encoding="utf8")
proc=subprocess.Popen([str(exe),"--no-browser"],cwd=str(root.parent),stdout=log,stderr=subprocess.STDOUT)
receipt={}
try:
    for _ in range(100):
        try:
            if get("/__mgh_ready"):break
        except OSError:pass
        if proc.poll() is not None:raise RuntimeError("Launcher exited: "+str(proc.returncode))
        time.sleep(.1)
    assert get("/index.html")== (root/"index.html").read_bytes()
    assert get("/assets/data/native_combat_r9.json")== (root/"assets/data/native_combat_r9.json").read_bytes()
    for path in ["/CHOI_GAME.exe","/assets/","/../README.md"]:
        try:get(path);raise AssertionError("Unexpected access "+path)
        except urllib.error.HTTPError as e:assert e.code==404
    duplicate=subprocess.run([str(exe),"--no-browser"],cwd=str(root.parent),capture_output=True,timeout=15)
    assert duplicate.returncode==0 and b"da chay" in duplicate.stdout,duplicate.stdout
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="msedge",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-networking"])
        ctx=browser.new_context(viewport={"width":375,"height":812},service_workers="block")
        external=[]
        def route(r):
            if r.request.url.startswith(origin+"/"):r.continue_()
            else:external.append(r.request.url);r.abort()
        ctx.route("**/*",route)
        page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(origin+"/index.html",wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
        assert page.evaluate("()=>MHGH_State.campaignNativeMode()&&MHGH_State.data.gold===0")
        page.evaluate("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save();MHGH_App.navigate('campaign')}")
        page.locator('[data-native-hub="1001"]').first.click()
        page.locator('[data-native-mission="1001"]').first.click()
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1001]>0")
        page.locator("#btn-end-done").click()
        saved=page.evaluate("()=>JSON.stringify({stars:MHGH_State.data.nativeCampaign.stars,gold:MHGH_State.data.gold,rice:MHGH_State.data.heroRice})")
        # Stop the actual EXE and restart it. Same browser profile and origin.
        stop(proc)
        proc=subprocess.Popen([str(exe),"--no-browser"],cwd=str(root.parent),stdout=log,stderr=subprocess.STDOUT)
        for _ in range(100):
            try:
                if get("/__mgh_ready"):break
            except OSError:pass
            time.sleep(.1)
        page.goto(origin+"/index.html",wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
        assert page.evaluate("()=>JSON.stringify({stars:MHGH_State.data.nativeCampaign.stars,gold:MHGH_State.data.gold,rice:MHGH_State.data.heroRice})")==saved
        page.screenshot(path="portable-playable.png")
        # Fresh save, actual early campaign and earned-only transactions.
        def ev(js):return page.evaluate(js)
        def nav(screen):page.evaluate("(s)=>MHGH_App.navigate(s)",screen)
        def click(selector):page.locator(selector).first.click(timeout=15000)
        def battle(mid,hub):
            nav("campaign");click('[data-native-hub="'+str(hub)+'"]');click('[data-native-mission="'+str(mid)+'"]')
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.nativeCampaign.stars["+str(mid)+"]>0"),mid
            click("#btn-end-done")
        for mid,hub in [(1002,1001),(1003,1001),(1101,1002),(1102,1002),(1103,1002),(1104,1002),(1201,1003)]:
            battle(mid,hub)
        nav("campaign");click('[data-native-hub="1001"]');click("#btn-native-hub-stars");ev("()=>MHGH_UI.closeModal()")
        # Use paid sweeps and earned level packs only, no level/wallet or clock injection.
        earned=ev("""()=>{const S=MHGH_State,d=S.data;let n=0;while(d.playerLv<26&&n++<400){
          for(const [id,l] of S.nativeLevelRewardRows())if(d.playerLv>=l&&!S.nativeLevelClaimed(id,l))S.claimNativeLevelReward(id);
          if(d.food<15){const id=['2017','2016','2015'].find(x=>S.canOpenNativeBox(x));if(!id)break;S.openNativeBox(id);}
          const r=S.sweepNativeMission(1001,Math.min(10,Math.floor(d.food/5)));if(!r.count)break;
        }for(const [id,l] of S.nativeLevelRewardRows())if(d.playerLv>=l&&!S.nativeLevelClaimed(id,l))S.claimNativeLevelReward(id);
        for(const h of d.squad)while(S.heroLevelNative(h)){}
        return {lv:d.playerLv,food:d.food,knb:d.knb,gold:d.gold,rice:d.heroRice,tickets:S.heroMaterialCount(2020),heroes:d.ownedHeroes.length,clears:Object.keys(d.nativeCampaign.stars).length,equip:d.ownedEquip.slice(),steps:n};}""")
        assert earned["lv"]>=18 and earned["tickets"]>=1 and earned["clears"]>=8,earned
        print("R13_EARNED",json.dumps(earned),flush=True)
        # Actual recruitment transaction with earned ticket.
        nav("gacha");click('[data-pull="single_high"]')
        assert ev("()=>MHGH_State.heroMaterialCount(2020)")==earned["tickets"]-1
        ev("()=>MHGH_UI.closeModal()")
        # Equip a source drop, not an injected item.
        equip=ev("""()=>{const S=MHGH_State,d=S.data,h=d.squad[0];for(const id of d.ownedEquip){const e=S.findEquipment(id);if(e&&S.equipNative(h,e.slot,id))return {id,slot:e.slot};}return null;}""")
        assert equip,equip
        # Actual free passive roll, paid roll not needed for closure.
        nav("pets");click('[data-r122-passive="0"]')
        assert ev("()=>MHGH_State.r121PetState().passives[0]>0")
        # Earned replay contract: do not allow supply reward before a paid victory.
        nav("kyngo");click('[data-kn-tab="daokiem"]')
        before=ev("()=>MHGH_State.heroMaterialCount(100000)")
        if ev("()=>MHGH_State.activitySupplyMission()!==null"):
            click('[data-r111-supply="100000"]')
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.heroMaterialCount(100000)")==before+1
            click("#btn-end-done")
            supply=True
        else:supply=False
        # Source graph and late cap feasibility. Separate fixture, explicitly not earned.
        late=ev("""()=>{const S=MHGH_State,d=S.data,n=S.gameData.nativeCampaignR10,I=S.gameData.nativeItemsR81,H=S.gameData.nativeHeroesR82;
          const ms=Object.values(n.missions),reachable=new Set();for(let i=0;i<ms.length;i++){let added=0;for(const m of ms)if(!reachable.has(m.id)&&(m.preMission<0||reachable.has(m.preMission))){reachable.add(m.id);added++;}if(!added)break;}
          if(reachable.size!==619)throw Error('campaign graph '+reachable.size);
          const old=JSON.stringify(d);
          try{d.playerLv=100;d.nativePetProgress={star:9,xp:H.card_level[100].xp-55,active:40007};d.nativeCampaign.loot['99011']=1;
          const q=S.r13PetFeedQuote('99011',100);if(!q||q.count!==1||q.overflow!==45||!S.r121PetFeed('99011',100)||S.r121PetLevel()!==100||S.r13PetFeedQuote('99011'))throw Error('pet cap remainder');
          d.ownedLingshou=['ls_60001','ls_60002'];for(const id of d.ownedHeroes)S.getHeroProg(id).lingshou=null;
          d.nativeCollectibleProgress={ls_60001:{xp:2300,breakLv:0,fail:0}};
          const l=S.r121FeedQuote('lingshou','ls_60001','ls_60002');if(!l||l.overflow!==8||!S.r121Feed('lingshou','ls_60001','ls_60002')||S.r121Level('lingshou','ls_60001')!==10||!S.r121LingQuote('ls_60001'))throw Error('ling cap remainder '+JSON.stringify(l));
          const last=ms.find(x=>x.chapter===7),first=ms.find(x=>x.chapter===1);if(S.r13SupplyCount({id:'99013',count:1},last.id)!==64||S.r13SupplyCount({id:'99013',count:1},first.id)!==1||S.r13SupplyCount({id:'100000',count:1},last.id)!==1)throw Error('supply scaling');
          return {reachable:reachable.size,maxGate:Math.max(...ms.map(x=>x.requireLevel)),petLv:100,petOverflow:q.overflow,lingLv:10,lingOverflow:l.overflow,lateTrainingMultiplier:64};
          }finally{S.data=JSON.parse(old);S.save();}}""")
        print("R13_LATE_FIXTURE",json.dumps(late),flush=True)
        # Confirm earned state (not fixture) survives reload.
        snap=ev("()=>JSON.stringify({lv:MHGH_State.data.playerLv,stars:MHGH_State.data.nativeCampaign.stars,owned:MHGH_State.data.ownedHeroes,pet:MHGH_State.data.nativePetProgress,equip:MHGH_State.data.ownedEquip})")
        page.goto(origin+"/index.html",wait_until="domcontentloaded");page.locator("#btn-enter-game").click(timeout=60000)
        assert ev("()=>JSON.stringify({lv:MHGH_State.data.playerLv,stars:MHGH_State.data.nativeCampaign.stars,owned:MHGH_State.data.ownedHeroes,pet:MHGH_State.data.nativePetProgress,equip:MHGH_State.data.ownedEquip})")==snap
        page.screenshot(path="portable-playable.png")
        assert not errors,errors
        assert not external,external
        browser.close()
    receipt={"status":"PASS","origin":origin,"exe_sha256":hashlib.sha256(exe.read_bytes()).hexdigest(),"port_conflict":"PASS","duplicate_launch":"PASS","server_restart_save":"PASS","real_first_mission":"PASS","r13_earned":earned,"r13_late_fixture":late,"r13_equipped":equip,"r13_supply_victory":supply,"external_requests":external,"js_errors":errors,"scope":"Windows executable with --no-browser, Edge automation on same localhost origin; default-browser opening not exercised; external page requests blocked; service worker disabled for network proof."}
    print(json.dumps(receipt),flush=True)
    Path("portable-receipt.json").write_text(json.dumps(receipt,indent=2))
finally:
    stop(proc);log.close()
