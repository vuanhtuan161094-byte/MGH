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
        assert page.evaluate("()=>{const B=MHGH_App.battle,r=B.canvas2d.getBoundingClientRect();const dpr=Math.min(devicePixelRatio||1,2);return r.width<=430.5&&r.width>0&&r.height/r.width>=600/640-.005&&Math.abs(B.canvas2d.width-r.width*dpr)<=1&&Math.abs(B.canvas2d.height-r.height*dpr)<=1&&B.canvas2d.width===B.vfxCanvas.width&&B.canvas2d.height===B.vfxCanvas.height&&document.querySelectorAll('.r16-card-name').length>=5}")
        # Existing HUD refresh previously recreated every portrait/orb, leaving blank frames.
        page.wait_for_function("()=>[...document.querySelectorAll('#battle-cards-row .bc-p3,#battle-orbs .orb-img')].length===12&&[...document.querySelectorAll('#battle-cards-row .bc-p3,#battle-orbs .orb-img')].every(e=>e.complete&&e.naturalWidth>0)")
        assert page.evaluate("""()=>{const B=MHGH_App.battle,W=MHGH_WorldUI,selector='#battle-cards-row .bc-p3,#battle-orbs .orb-img',nodes=[...document.querySelectorAll(selector)],buttons=[...document.querySelectorAll('#battle-cards-row button,#battle-orbs button')];for(let i=0;i<8;i++)W.updateBattleHud(B.getHudSnapshot());const after=[...document.querySelectorAll(selector)],controls=[...document.querySelectorAll('#battle-cards-row button,#battle-orbs button')];return nodes.length===12&&nodes.every((n,i)=>n===after[i]&&n.complete&&n.naturalWidth>0)&&buttons.every((n,i)=>n===controls[i]);}""")
        page.locator("#btn-battle-auto").click()
        assert page.evaluate("()=>!MHGH_App.battle.autoBattle")
        page.locator("#btn-battle-speed").click()
        old=page.evaluate("()=>MHGH_App.battle.focusedEnemyIdx")
        page.locator("#btn-r19-target").click()
        assert page.evaluate("i=>MHGH_App.battle.focusedEnemyIdx!==i",old)
        page.wait_for_function("()=>MHGH_App.battle.getHudSnapshot().ourUnits.some(u=>u.ready)",timeout=30000)
        slot=page.evaluate("()=>MHGH_App.battle.getHudSnapshot().ourUnits.find(u=>u.ready).slot")
        # Actual player input, not injected morale; observe action at its true start.
        page.evaluate("""slot=>{const B=MHGH_App.battle,orig=B._beginAction;window.r19Actual=null;B._beginAction=function(u,ult){const out=orig.call(this,u,ult);if(ult&&u===this.ourUnits[slot])window.r19Actual={slot:u.slot,target:this.activeAction?.target?.name,hits:this.activeAction?.hitTargets?.map(t=>t.name),rage:u.rage};return out;};}""",slot)
        page.locator('[data-ult-slot="'+str(slot)+'"]').click()
        page.wait_for_function("()=>window.r19Actual!==null",timeout=30000)
        tactical=page.evaluate("()=>window.r19Actual")
        assert tactical["slot"]==slot and tactical["rage"]==0,tactical
        page.screenshot(path="portable-r19-tactical.png")
        page.locator("#btn-battle-auto").click()
        page.locator("#btn-battle-speed").click()
        page.locator("#btn-battle-speed").click()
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
        # R20 normal release isolation, actual JSON backup and separate GM transaction.
        page.evaluate("()=>MHGH_App.navigate('settings')")
        assert page.locator('#btn-float-gm').is_hidden()
        assert page.locator('#btn-profile-switch').count()==0
        assert page.locator('#btn-save-export').is_visible()
        with page.expect_download() as info:
            page.locator('#btn-save-export').click()
        download=info.value
        backup=json.loads(Path(download.path()).read_text(encoding="utf8"))
        assert backup["profile"]=="normal" and backup["nativeCampaign"]["stars"]["1001"]==3
        assert backup["gold"]==progress["gold"] and backup["heroRice"]==progress["rice"]
        normal=page.evaluate("()=>localStorage.getItem('mhgh_master_v4_save')")
        page.goto(origin+"/index.html?mode=demo",wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
        assert page.evaluate("()=>MHGH_State.isDemo()")
        page.evaluate("()=>MHGH_App.navigate('settings')")
        assert page.locator('#btn-profile-switch').is_visible()
        assert page.locator('#btn-float-gm').is_visible()
        page.evaluate("()=>MHGH_GmSettings.openGmModal()")
        page.locator('[data-gmt="res"]').click()
        demoGold=page.evaluate("()=>MHGH_State.data.gold")
        page.locator('[data-gm-res="gold"]').click()
        assert page.evaluate("()=>MHGH_State.data.gold")==demoGold+10000000
        demo=page.evaluate("()=>MHGH_State.exportJson()")
        assert page.evaluate("()=>localStorage.getItem('mhgh_master_v4_save')")==normal
        page.evaluate("()=>MHGH_UI.closeModal()")
        page.locator('#btn-profile-switch').click()
        page.locator("#btn-enter-game").click(timeout=60000)
        assert page.evaluate("()=>MHGH_State.isNormal()&& !MHGH_State.isDemo()&&!MHGH_State.data.gm.enabled&&!MHGH_State.data.gm.autoLevel")
        assert page.evaluate("()=>MHGH_State.data.gold")==progress["gold"]
        assert page.evaluate("str=>{const S=MHGH_State,before=S.exportJson();try{S.importJson(str);return false;}catch(e){return S.exportJson()===before;}}",demo)
        # An ordinary URL cannot select a developer art pilot.
        page.goto(origin+"/index.html?hero-ui=a1",wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
        page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
        page.locator(".native-skill-panel").wait_for()
        assert page.locator(".r143-master").count()==0
        page.evaluate("()=>MHGH_App.navigate('settings')")
        assert page.locator('#btn-profile-switch').count()==0
        page.screenshot(path="portable-r20-settings.png")
        # Missing native file must stop boot BEFORE reading/mutating the main Save.
        saved=page.evaluate("()=>JSON.stringify({stars:MHGH_State.data.nativeCampaign.stars,gold:MHGH_State.data.gold,rice:MHGH_State.data.heroRice})")
        raw=page.evaluate("()=>localStorage.getItem('mhgh_master_v4_save')")
        page.route("**/assets/data/native_campaign_r10.json",lambda route:route.fulfill(status=404,body="missing"))
        page.goto(origin+"/index.html",wait_until="domcontentloaded")
        page.wait_for_function("()=>document.querySelector('#loading-text').textContent.includes('Save chưa được thay đổi')")
        assert page.locator("#btn-enter-game").is_hidden()
        assert page.evaluate("()=>localStorage.getItem('mhgh_master_v4_save')")==raw
        page.unroute("**/assets/data/native_campaign_r10.json")
        # Expected console error is not a pageerror. Existing earned Save is restored by normal boot.
        print("R20_RELEASE "+json.dumps({"normal_gm_hidden":True,"demo_separate":True,"demo_import_rejected":True,"backup_json":True,"normal_native_visual":True,"missing_native_preserves_save":True}),flush=True)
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
        page.locator(".native-skill-panel").wait_for()
        assert page.evaluate("()=>{const b=document.querySelector('#hero-detail-body');return b.querySelectorAll('[data-stat]').length===14&&b.querySelectorAll('[data-jump-equip]').length===5}")
        page.locator('#btn-native-skill-inspect').click()
        assert page.locator('#modal-backdrop .native-skill-panel').is_visible()
        page.screenshot(path="portable-native-skill.png")
        page.evaluate("()=>MHGH_UI.closeModal()")
        page.locator(".native-inspect summary").first.click()
        assert page.locator('[data-stat="rec"]').is_visible()
        page.locator(".native-inspect summary").first.click()
        page.locator('#btn-toggle-live').click(timeout=10000)
        page.locator('#hero-det-canvas').wait_for(state="visible")
        page.evaluate("""()=>{const S=MHGH_Sprites,orig=S.drawRoleFrame;window.nrPreviewAttack=false;S.drawRoleFrame=function(ctx,role,action,...args){if(ctx.canvas.id==="hero-det-canvas"&&action==="attack")window.nrPreviewAttack=true;return orig.call(this,ctx,role,action,...args)}}""")
        page.locator("#hero-det-canvas").click(timeout=10000)
        page.wait_for_function("()=>window.nrPreviewAttack")
        page.screenshot(path="portable-native-preview.png")
        page.locator('#btn-toggle-live').click(timeout=10000)
        page.locator('.hero-det-portrait').wait_for(state="visible")
        page.screenshot(path="portable-playable.png")
        page.locator('[data-jump-equip="weapon"]').click()
        # Equipment gate may be locked for the fresh hero; no resource injection.
        assert page.evaluate("()=>MHGH_State.data.nativeCampaign.stars[1001]>0")
        page.evaluate("()=>MHGH_App.navigate('campaign')")
        assert page.evaluate("()=>document.querySelector('#app-shell').clientWidth===430")
        assert not errors,errors
        assert not external,external
        browser.close()
    receipt={"status":"PASS","origin":origin,"exe_sha256":hashlib.sha256(exe.read_bytes()).hexdigest(),"port_conflict":"PASS","duplicate_launch":"PASS","server_restart_save":"PASS","real_first_mission":"PASS","native_portrait":"PASS","native_preview_toggle":"PASS","native_exact_stat_expand":"PASS","r15_map_width":"PASS","r16_hud_stable_nodes":"PASS","r17_earned_progression":progress,"r18_inherited_verified_ci":53157616889,"r18_final_verified_ci":53158724528,"r19_manual":tactical,"r19_inherited_verified_ci":53163506945,"r20_release":{"normal_gm_hidden":True,"demo_separate":True,"demo_import_rejected":True,"backup_json":True,"normal_native_visual":True,"missing_native_preserves_save":True},"external_requests":external,"js_errors":errors,"scope":"Windows executable with --no-browser, Edge automation on same localhost origin; default-browser opening not exercised; external page requests blocked; service worker disabled for network proof."}
    print(json.dumps(receipt),flush=True)
    Path("portable-receipt.json").write_text(json.dumps(receipt,indent=2))
finally:
    stop(proc);log.close()
