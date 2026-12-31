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
        # Isolated advanced fixture; no claims of earned endgame.
        fixture=page.evaluate("""()=>{const S=MHGH_State,d=S.data,id=d.squad[0],p=S.getHeroProg(id);d.playerLv=50;d.gold=1000000;d.heroRice=1000000;
          d.ownedTrumps=['tr_8001','tr_8002','tr_8003'];p.trump='tr_8001';
          const before=S.computeHeroStats(id,true),guard=S.r121Feed('trump','tr_8002','tr_8001');
          const first=S.r121Feed('trump','tr_8001','tr_8002'),second=S.r121Feed('trump','tr_8001','tr_8003'),after=S.computeHeroStats(id,true);
          if(guard||!first||!second||S.r121Level('trump','tr_8001')!==1||after.atk<=before.atk||d.ownedTrumps.length!==1)throw Error('treasure growth '+JSON.stringify({guard,first,second,lv:S.r121Level('trump','tr_8001'),before:before.atk,after:after.atk}));
          d.ownedLingshou=['ls_60001','ls_60002'];p.lingshou='ls_60001';const l0=S.computeHeroStats(id,true),l=S.r121Feed('lingshou','ls_60001','ls_60002'),l1=S.computeHeroStats(id,true);
          if(!l||S.r121Level('lingshou','ls_60001')!==2||l1.hp<=l0.hp)throw Error('lingshou growth');
          const raw=S.gameData.nativeHeroesR82.card_level;d.nativePetProgress={star:1,xp:raw[20].xp-100,active:40001};
          d.nativeCampaign.loot['99011']=1;d.nativeCampaign.loot['3301']=2;d.nativeCampaign.loot['3302']=10;
          const gold=d.heroRice,feed=S.r121PetFeed('99011'),star=S.r121PetStar();
          if(!feed||!star||S.r121PetState().star!==2||S.r121PetConfig().id!==40002||d.heroRice!==gold-30000||S.r121PetSelect(40003))throw Error('pet first star');
          const B=MHGH_App.battle,N=S.gameData.nativeCombatR9;
          const t={uid:'fixture',hp:500,maxHp:1000,baseMaxHp:1000,rec:100,nativeBuffs:[],stun:2,sleep:1,silence:1,debuffAtk:1,debuffDef:1,homeX:0,homeY:0};
          const u={uid:'pet_fixture',isPet:true};B._nativeEffects({actor:u,nativeSkill:N.skills[40002],allyPool:[t],hitTargets:[]});
          if(t.stun||t.silence||!t.nativeBuffs.some(x=>x.row.id===423))throw Error('cleanse');
          const old=B.ourUnits;const dead={uid:'dead_fixture',hp:0,maxHp:800,homeX:0,homeY:0};B.ourUnits=[t,dead];B._nativeEffects({actor:u,nativeSkill:N.skills[40003],allyPool:[t],hitTargets:[]});B.ourUnits=old;
          if(dead.hp!==800||dead.rage!==100)throw Error('revive');
          return {treasureLevel:S.r121Level('trump','tr_8001'),treasureAtkDelta:after.atk-before.atk,lingshouLevel:S.r121Level('lingshou','ls_60001'),lingshouHpDelta:l1.hp-l0.hp,petStar:S.r121PetState().star,cleanse:true,revive:true};}""")
        print("R121_FIXTURE",json.dumps(fixture),flush=True)
        r122=page.evaluate("""()=>{const S=MHGH_State,d=S.data,N=S.gameData.nativeCombatR9,I=S.gameData.nativeItemsR81,B=MHGH_App.battle;d.playerLv=100;d.gold=1e12;d.heroRice=1e12;d.knb=100;const raw=S.gameData.nativeHeroesR82.card_level;d.nativePetProgress.xp=raw[100].xp;
          const stages=[];while(S.r121PetState().star<10){const q=S.r121PetStarQuote();if(!q)throw Error('star gate');for(const [k,v] of q.materials)d.nativeCampaign.loot[k]=v;if(!S.r121PetStar())throw Error('star transaction');stages.push(S.r121PetState().star);}
          if(S.r121PetConfig().id!==40010||S.r121PetSelect(40004)||S.r121PetStar())throw Error('pet skill gates');
          const pool=S.r122PassivePool();if(pool.length!==175)throw Error('passive pool '+pool.length);
          d.petSkinId='feiyunchedian1';const old=d.knb;if(!S.r122Refresh(0)||d.knb!==old||!S.r122Refresh(1)||d.knb!==old-50||S.r122Slots()!==5||S.r122Refresh(5))throw Error('passive slots cost');
          const unit={uid:'r122test',hp:1000,maxHp:1000,baseMaxHp:1000,nativeBuffs:[],hero:{nativeProfession:5},atk:100,homeX:0,homeY:0},oldUnits=B.ourUnits;
          const oldPet=B.petUnit;B.petUnit={uid:'r122_pet_fixture',isPet:true};B.ourUnits=[unit];B._r122ApplyPassives({skin:S.r122PetSkin(),passives:[1004,1005]});if(Math.abs(B._nativeStat(unit,'atk')-150)>1e-6)throw Error('passive modifiers '+B._nativeStat(unit,'atk'));B.ourUnits=oldUnits;B.petUnit=oldPet;
          const ally={uid:'heal',hp:50,maxHp:1000,nativeBuffs:[],rage:0,homeX:0,homeY:0},pet={uid:'pet',isPet:true,rec:500,nativeBuffs:[]};
          B._nativeEffects({actor:pet,nativeSkill:N.skills[40005],allyPool:[ally]});if(ally.rage!==100)throw Error('morale');
          B._nativeEffects({actor:pet,nativeSkill:N.skills[40006],allyPool:[ally]});if(ally.hp!==450)throw Error('team heal');
          d.nativeCollectibleProgress.tr_8001={xp:I.equipment2_level[20].xp1,breakLv:0,fail:0};const q=S.r122TrumpQuote('tr_8001');if(!q)throw Error('trump quote');for(const [k,v] of q.materials)d.nativeCampaign.loot[k]=v;S.activityState().essence81=q.point;
          const rand=Math.random;let ok;try{Math.random=()=>0;ok=S.r122TrumpStar('tr_8001');}finally{Math.random=rand;}if(!ok||S.r121Cap('trump','tr_8001')!==22)throw Error('trump star');
          d.nativeCollectibleProgress.ls_60001={xp:I.lingshou_level[10].xp1,breakLv:0,fail:0};const l=S.r121LingQuote('ls_60001');if(!l)throw Error('ling quote');for(const [k,v] of l.materials)d.nativeCampaign.loot[k]=v;
          try{Math.random=()=>0;ok=S.r121LingBreak('ls_60001');}finally{Math.random=rand;}if(!ok||S.r121Cap('lingshou','ls_60001')!==20)throw Error('ling break');
          return {stages,active:S.r121PetConfig().id,passivePool:pool.length,slots:S.r122Slots(),trumpCap:22,lingBreak:1,teamHeal:ally.hp,knbSpent:old-d.knb};}""")
        print("R122_FIXTURE",json.dumps(r122),flush=True)
        assert not errors,errors
        assert not external,external
        browser.close()
    receipt={"status":"PASS","origin":origin,"exe_sha256":hashlib.sha256(exe.read_bytes()).hexdigest(),"port_conflict":"PASS","duplicate_launch":"PASS","server_restart_save":"PASS","real_first_mission":"PASS","r121_fixture":fixture,"r122_fixture":r122,"external_requests":external,"js_errors":errors,"scope":"Windows executable with --no-browser, Edge automation on same localhost origin; default-browser opening not exercised; external page requests blocked; service worker disabled for network proof."}
    print(json.dumps(receipt),flush=True)
    Path("portable-receipt.json").write_text(json.dumps(receipt,indent=2))
finally:
    stop(proc);log.close()
