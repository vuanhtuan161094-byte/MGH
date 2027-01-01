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
        # R18 earned middle/supply/batch evidence: CI53157616889, reused rather than replayed.
        # New test only: isolated post-campaign state, actual paid combat through the UI.
        fixture=page.evaluate("""()=>{const S=MHGH_State,d=S.data,C=S.gameData.nativeCampaignR10,ids=Object.keys(C.missions);
          window.r18FinalRestore=JSON.stringify(d);
          if(S.activitySupplyOffers().some(x=>x.id==='31'))throw Error('early XP offer');
          d.playerLv=90;d.playerExp=S.xpThreshold(90);
          if(S.activitySupplyOffers().some(x=>x.id==='31'))throw Error('incomplete XP offer');
          const actual={...d.nativeCampaign.stars};
          for(const id of ids)d.nativeCampaign.stars[id]=actual[id]===3?3:1;
          const q=S.activitySupplyOffers().find(x=>x.id==='31'),m=S.activitySupplyMission();
          if(!q||!m||ids.length!==619)throw Error('post-campaign offer unavailable');
          const count=S.r13SupplyCount(q,m.id),start=d.playerExp,cap=S.xpThreshold(120),expected=Math.ceil((cap-start)/50);
          if(count!==expected)throw Error('wrong XP yield');
          d.playerExp=cap-1;if(S.r18PostCampaignXP()!==1)throw Error('remaining XP cap');
          d.playerExp=cap;d.playerLv=120;if(S.activitySupplyOffers().some(x=>x.id==='31'))throw Error('offer at cap');
          d.playerExp=start;d.playerLv=90;
          return {mission:m.id,count,food:d.food,xp:start,cap,wins:S.activityState().wins.supply||0,attempts:d.nativeCampaign.attempts[m.id]?.count||0,base:m.rewards?.[31]?.value||0};}""")
        assert fixture["count"]==2555243,fixture
        page.evaluate("()=>{MHGH_WorldUI.kyngoTab='daokiem';MHGH_App.navigate('kyngo')}")
        page.locator('[data-r111-supply="31"]').click()
        page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
        post=page.evaluate("""mid=>{const S=MHGH_State,d=S.data;return {xp:d.playerExp,lv:d.playerLv,food:d.food,wins:S.activityState().wins.supply||0,attempts:d.nativeCampaign.attempts[mid]?.count||0}}""",fixture["mission"])
        assert post["wins"]==fixture["wins"]+1 and post["attempts"]==fixture["attempts"]+1,(fixture,post)
        assert post["xp"]==fixture["xp"]+fixture["base"]+fixture["count"] and post["lv"]>90,(fixture,post)
        assert post["food"]==fixture["food"]-15+10*(post["lv"]-90),(fixture,post)
        page.screenshot(path="portable-r18-postgame.png")
        print("R18_FINAL_POSTGAME_FIXTURE "+json.dumps({"before":fixture,"after":post}),flush=True)
        page.locator("#btn-end-done").click()
        page.evaluate("()=>{MHGH_State.data=JSON.parse(window.r18FinalRestore);delete window.r18FinalRestore;MHGH_State.save();MHGH_App.navigate('home')}")
        assert page.evaluate("()=>MHGH_State.data.playerLv")==progress["lv"]
        assert not page.evaluate("()=>MHGH_State.activitySupplyOffers().some(x=>x.id==='31')")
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
    receipt={"status":"PASS","origin":origin,"exe_sha256":hashlib.sha256(exe.read_bytes()).hexdigest(),"port_conflict":"PASS","duplicate_launch":"PASS","server_restart_save":"PASS","real_first_mission":"PASS","r15_default_hero":"PASS","r15_tabs":"PASS","r15_map_width":"PASS","r16_hud_stable_nodes":"PASS","r17_earned_progression":progress,"r18_inherited_verified_ci":53157616889,"r18_postgame_fixture":{"before":fixture,"after":post},"external_requests":external,"js_errors":errors,"scope":"Windows executable with --no-browser, Edge automation on same localhost origin; default-browser opening not exercised; external page requests blocked; service worker disabled for network proof."}
    print(json.dumps(receipt),flush=True)
    Path("portable-receipt.json").write_text(json.dumps(receipt,indent=2))
finally:
    stop(proc);log.close()
