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
        page.set_viewport_size({"width":1280,"height":720})
        page.locator('[data-native-mission="1001"]').first.click()
        page.wait_for_function("()=>MHGH_App.battle.running")
        assert page.evaluate("()=>{const B=MHGH_App.battle,r=B.canvas2d.getBoundingClientRect();const dpr=Math.min(devicePixelRatio||1,2);return r.width>430&&r.height/r.width>=600/640-.005&&Math.abs(B.canvas2d.width-r.width*dpr)<=1&&Math.abs(B.canvas2d.height-r.height*dpr)<=1&&B.canvas2d.width===B.vfxCanvas.width&&B.canvas2d.height===B.vfxCanvas.height&&document.querySelectorAll('.r16-card-name').length>=5}")
        # Existing HUD refresh previously recreated every portrait/orb, leaving blank frames.
        page.wait_for_function("()=>[...document.querySelectorAll('#battle-cards-row .bc-p3,#battle-orbs .orb-img')].length===12&&[...document.querySelectorAll('#battle-cards-row .bc-p3,#battle-orbs .orb-img')].every(e=>e.complete&&e.naturalWidth>0)")
        assert page.evaluate("""()=>{const B=MHGH_App.battle,W=MHGH_WorldUI,selector='#battle-cards-row .bc-p3,#battle-orbs .orb-img',nodes=[...document.querySelectorAll(selector)],buttons=[...document.querySelectorAll('#battle-cards-row button,#battle-orbs button')];for(let i=0;i<8;i++)W.updateBattleHud(B.getHudSnapshot());const after=[...document.querySelectorAll(selector)],controls=[...document.querySelectorAll('#battle-cards-row button,#battle-orbs button')];return nodes.length===12&&nodes.every((n,i)=>n===after[i]&&n.complete&&n.naturalWidth>0)&&buttons.every((n,i)=>n===controls[i]);}""")
        page.screenshot(path="portable-combat.png")
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1001]>0")
        assert "5 Lương" in page.locator("#btn-end-retry").inner_text()
        page.locator("#btn-r17-next").click()
        assert page.locator('[data-r17-mission="1002"]').evaluate("e=>e.classList.contains('r17-recommended')")
        before=page.evaluate("()=>({food:MHGH_State.data.food,xp:MHGH_State.data.playerExp})")
        page.locator('[data-native-mission="1002"]').click()
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1002]>0")
        page.locator("#btn-end-done").click()
        # Paid sweep earned from the first three-star mission. No wallet/level fixture.
        page.locator('[data-native-hub="1001"]').first.click()
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1001]===3")
        sweep=page.locator('[data-r11-sweep="1001"][data-count="10"]')
        assert sweep.count()==1
        a=page.evaluate("()=>({food:MHGH_State.data.food,xp:MHGH_State.data.playerExp,gold:MHGH_State.data.gold})")
        sweep.click()
        b=page.evaluate("()=>({food:MHGH_State.data.food,xp:MHGH_State.data.playerExp,gold:MHGH_State.data.gold,lv:MHGH_State.data.playerLv})")
        assert b["xp"]>a["xp"] and b["gold"]>a["gold"] and b["lv"]>=5,(a,b)
        page.evaluate("()=>MHGH_UI.closeModal();")
        page.evaluate("()=>MHGH_App.navigate('home')")
        page.locator('[data-action="tasks"]').click()
        page.locator("#r17-task-level").click()
        assert page.evaluate("()=>MHGH_App.currentScreen==='kyngo'&&MHGH_WorldUI.kyngoTab==='lvup'")
        a=page.evaluate("()=>MHGH_State.heroMaterialCount(2020)")
        page.locator('[data-r11-level-reward="1"]').click()
        assert page.evaluate("()=>MHGH_State.heroMaterialCount(2020)")==a+5
        assert page.locator('[data-r11-level-reward="1"]').is_disabled()
        page.screenshot(path="portable-progression.png")
        progress=page.evaluate("()=>({lv:MHGH_State.data.playerLv,xp:MHGH_State.data.playerExp,gold:MHGH_State.data.gold,rice:MHGH_State.data.heroRice,food:MHGH_State.data.food,stars:MHGH_State.data.nativeCampaign.stars,tickets:MHGH_State.heroMaterialCount(2020)})")
        print("R17_EARNED "+json.dumps(progress),flush=True)
        # Earned middle-game milestone: finish the actual starter corridor, then paid sweeps and level packs.
        def nav(name):page.evaluate("(s)=>MHGH_App.navigate(s)",name)
        def fight(mid,supply=None):
            nav("campaign")
            page.evaluate("([mid,item])=>MHGH_WorldUI.launchNativeMission(mid,item)",[mid,supply])
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert page.evaluate("id=>MHGH_State.data.nativeCampaign.stars[id]>0",mid)
            page.locator("#btn-end-done").click()
        for mid in [1003,1101,1102,1103,1104,1201]:
            fight(mid)
        middle=page.evaluate("""()=>{const S=MHGH_State,d=S.data;let n=0;
          function claim(){for(const [id,l] of S.nativeLevelRewardRows())if(d.playerLv>=l&&!S.nativeLevelClaimed(id,l))S.claimNativeLevelReward(id);}
          while(d.playerLv<26&&n++<400){claim();if(d.food<25){const id=['2017','2016','2015'].find(x=>S.canOpenNativeBox(x));if(!id)break;S.openNativeBox(id);}
          const r=S.sweepNativeMission(1001,Math.min(10,Math.floor(d.food/5)));if(!r.count)break;}
          claim();return {lv:d.playerLv,food:d.food,xp:d.playerExp,gold:d.gold,rice:d.heroRice,tickets:S.heroMaterialCount(2020),clears:Object.keys(d.nativeCampaign.stars).length,steps:n};}""")
        assert middle["lv"]>=26 and middle["clears"]>=8 and middle["tickets"]>=1,middle
        print("R18_EARNED_MIDDLE "+json.dumps(middle),flush=True)
        # Actual earned ticket, no GM or fixture: use existing UI transaction.
        nav("gacha");page.locator('[data-pull="single_high"]').click()
        assert page.evaluate("()=>MHGH_State.heroMaterialCount(2020)")==middle["tickets"]-1
        page.evaluate("()=>MHGH_UI.closeModal()")
        # Batch purchase: verify exact sum of sequential source costs and actual stat improvement.
        page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        quote=page.evaluate("""()=>{const S=MHGH_State,id=S.data.squad[0],p=S.getHeroProg(id),q=S.heroLevelBatchQuote(id,10);return {q,rice:S.data.heroRice,level:p.lv,atk:S.computeHeroStats(id,true).atk};}""")
        assert quote["q"] and quote["q"]["count"]>=2,quote
        page.locator("#btn-hero-lvup").click()
        page.locator('[data-r18-level="10"]').click()
        assert page.evaluate("()=>{const S=MHGH_State,id=S.data.squad[0];return S.getHeroProg(id).lv}")==quote["q"]["level"]
        assert page.evaluate("()=>MHGH_State.data.heroRice")==quote["rice"]-quote["q"]["cost"]
        assert page.evaluate("()=>{const S=MHGH_State;return S.computeHeroStats(S.data.squad[0],true).atk}")>quote["atk"]
        equipped=page.evaluate("""()=>{const S=MHGH_State,d=S.data;for(const hero of d.squad)for(const id of d.ownedEquip){const e=S.findEquipment(id);if(e&&S.equipNative(hero,e.slot,id))return {hero,id,slot:e.slot};}return null;}""")
        assert equipped,equipped
        # Existing earned supply contracts: use actual combat and exact credited resources.
        supply=[]
        for item in ["11","5004"]:
            offer=page.evaluate("""item=>{const S=MHGH_State,d=S.data;for(let k=0;k<20&&d.food<25;k++){const b=['2017','2016','2015'].find(x=>S.canOpenNativeBox(x));if(!b)break;S.openNativeBox(b);}const m=S.activitySupplyMission(),q=S.activitySupplyOffers().find(x=>x.id===item);return m&&q?{mid:m.id,count:S.r13SupplyCount(q,m.id),food:d.food,rice:d.heroRice,stone:d.breakStone,wins:S.activityState().wins.supply||0}:null;}""",item)
            assert offer,("no affordable earned supply",item)
            fight(offer["mid"],item)
            after=page.evaluate("()=>{const S=MHGH_State,d=S.data;return {food:d.food,rice:d.heroRice,stone:d.breakStone,wins:S.activityState().wins.supply||0}}")
            assert after["wins"]==offer["wins"]+1,(item,offer,after)
            assert (after["rice"]-offer["rice"]>=offer["count"] if item=="11" else after["stone"]-offer["stone"]==offer["count"]),(item,offer,after)
            supply.append({"item":item,"before":offer,"after":after})
        print("R18_EARNED_SUPPLY "+json.dumps(supply),flush=True)
        # Isolated late quote/consumer checks: never represented as earned progression.
        late=page.evaluate("""()=>{const S=MHGH_State,d=S.data,H=S.gameData.nativeHeroesR82,C=S.gameData.nativeCampaignR10,ids=Object.values(C.missions),m=ids.find(m=>m.chapter===7),before=JSON.stringify(d);
          const rice=S.r18TrainingYield('11',m.id),stone=S.r18TrainingYield('5004',m.id);
          if(rice!==Math.floor(H.card_level[90].xp*H.settings.advSwallowSoulMod/50)||stone!==Math.floor(H.card_advance_level[60].returnNum/50))throw Error('late yield');
          const all=new Set();for(let i=0;i<ids.length;i++){let added=0;for(const x of ids)if(!all.has(x.id)&&(x.preMission<=0||all.has(x.preMission))){all.add(x.id);added++;}if(!added)break;}
          if(all.size!==619)throw Error('graph');
          try{const id=d.squad[0],p=S.getHeroProg(id);d.playerLv=120;d.heroRice=H.card_level[120].xp*H.settings.advSwallowSoulMod;const q=S.heroLevelBatchQuote(id,120),old=d.heroRice;if(!q||q.level!==120||!S.heroLevelNative(id,120)||d.heroRice!==old-q.cost||S.heroLevelBatchQuote(id,1))throw Error('batch cap');
          for(const x of ids)d.nativeCampaign.stars[x.id]=3;
          const end=S.r18TrainingYield('11',m.id);if(end!==Math.floor(H.card_level[120].xp*H.settings.advSwallowSoulMod/50))throw Error('postgame yield');
          return {reachable:all.size,chapter7Rice:rice,chapter7Stone:stone,postgameRice:end,heroLv:120,exactDebit:q.cost};
          }finally{S.data=JSON.parse(before);S.save();}}""")
        print("R18_LATE_FIXTURE "+json.dumps(late),flush=True)
        page.screenshot(path="portable-r18-middle.png")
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
        page.set_viewport_size({"width":1280,"height":720})
        page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        page.locator(".r143-master").wait_for()
        assert page.evaluate("()=>{const b=document.querySelector('#hero-detail-body');return b.querySelectorAll('[data-stat]').length===14&&b.querySelectorAll('[data-jump-equip]').length===5&&b.scrollHeight<=b.clientHeight+5}")
        for tab in ["skill","bonds","growth"]:page.locator('[data-tab="'+tab+'"]').click()
        page.screenshot(path="portable-playable.png")
        page.locator('[data-jump-equip="weapon"]').click()
        # Equipment gate may be locked for the fresh hero; no resource injection.
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1001]>0")
        page.evaluate("()=>MHGH_App.navigate('campaign')")
        assert page.evaluate("()=>document.querySelector('#app-shell').clientWidth===430")
        assert not errors,errors
        assert not external,external
        browser.close()
    receipt={"status":"PASS","origin":origin,"exe_sha256":hashlib.sha256(exe.read_bytes()).hexdigest(),"port_conflict":"PASS","duplicate_launch":"PASS","server_restart_save":"PASS","real_first_mission":"PASS","r15_default_hero":"PASS","r15_tabs":"PASS","r15_map_width":"PASS","r16_hud_stable_nodes":"PASS","r17_earned_progression":progress,"r18_earned_middle":middle,"r18_earned_supply":supply,"r18_equipped":equipped,"r18_late_fixture":late,"external_requests":external,"js_errors":errors,"scope":"Windows executable with --no-browser, Edge automation on same localhost origin; default-browser opening not exercised; external page requests blocked; service worker disabled for network proof."}
    print(json.dumps(receipt),flush=True)
    Path("portable-receipt.json").write_text(json.dumps(receipt,indent=2))
finally:
    stop(proc);log.close()
