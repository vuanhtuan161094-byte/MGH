"""R12 targeted acceptance: actual fresh campaign; isolated late combat transactions.
Advanced fixture inventory is explicitly test-only, not an earned endgame journey."""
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
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:1800]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    boot()
    def early():
        assert ev("()=>MHGH_State.campaignNativeMode()&&MHGH_State.data.gold===0&&MHGH_State.awakeningQuote('fengzushi5')===null")
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        for mid in [1001,1002,1003]:
            nav("campaign");click('[data-native-hub="1001"]');click('[data-native-mission="'+str(mid)+'"]')
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.nativeCampaign.stars["+str(mid)+"]>0")
            click("#btn-end-done")
        return ev("()=>({level:MHGH_State.data.playerLv,gold:MHGH_State.data.gold,stars:MHGH_State.data.nativeCampaign.stars})")
    test("fresh_actual_three_missions_no_gm",early)
    def chance():
        d=ev("""()=>{const B=MHGH_App.battle,N=MHGH_App.gameData.nativeCombatR9;const a={uid:'a',crit:40,hit:1.1,nativeBuffs:[],hp:100,maxHp:100,homeX:0,homeY:0},t={uid:'t',dodge:.25,anti:.2,nativeBuffs:[],hp:100,maxHp:100,homeX:0,homeY:0};B.nativePlayerLevel=9;const before=B._nativeCritChance(a,t);B.nativePlayerLevel=14;const locked=B._nativeHitChance(a,t);B.nativePlayerLevel=15;const base=B._nativeHitChance(a,t),crit=B._nativeCritChance(a,t);B._nativeRegister(a,N.buffs[5005],a);const buff=B._nativeHitChance(a,t);return {before,locked,base,crit,buff};}""")
        assert d["before"]==0 and d["locked"]==1 and abs(d["base"]-.85)<1e-9 and abs(d["crit"]-.2)<1e-9 and d["buff"]==1,d
        return d
    test("source_hit_dodge_anti_crit_and_level_gates",chance)
    def damage():
        d=ev("""()=>{const B=MHGH_App.battle,a={nativeBuffs:[],abs:50,damageAdd:.1,critDmg:0},t={nativeBuffs:[],reduce:.2};return B._nativeDamage({actor:a,nativeSkill:{effectValue:1,batterWeight:[100]},dmgDealtTicks:1,dmgTickCount:1},t,1000,200,false)}""")
        assert d==770,d
        return d
    test("absolute_damage_and_reduction_kernel",damage)
    def awakening():
        # Fixture: all resources for nine-stage transaction coverage; never production grants.
        d=ev("""()=>{const S=MHGH_State,d=S.data,id='fengzushi5',p=S.getHeroProg(id);d.playerLv=100;d.gold=1e12;d.heroRice=1e12;d.breakStone=1e8;d.heroMaterials['22101']=100000;d.heroMaterials['5006']=100000;
          const before=S.computeHeroStats(id,true),first=S.awakeningQuote(id),initialGold=d.gold,initialPieces=S.heroMaterialCount(22101);
          const a=S.awakenNative(id);if(a.xp!==100||initialGold-d.gold!==200000||initialPieces-S.heroMaterialCount(22101)!==5)throw Error('first costs');
          let n=0,completed=[],failure=null,success=null;const rand=Math.random;
          try{while(S.awakeningState(id).completed<9&&n++<3000){const q=S.awakeningQuote(id);if(!q)throw Error('missing quote '+JSON.stringify(S.awakeningState(id)));
            if(q.advance&&q.stage===1&&!failure){Math.random=()=>.99;failure=S.awakenNative(id);if(failure.success||failure.fail!==1||S.awakeningQuote(id).chance!==.4)throw Error('failure handling');}
            Math.random=()=>0;const x=S.awakenNative(id);if(!x||!x.success)throw Error('transaction');if(q.advance&&q.stage===1)success=x;
            if(x.completed&&!completed.includes(x.completed))completed.push(x.completed);
          }}finally{Math.random=rand;}
          const after=S.computeHeroStats(id,true),old=d.gold,blocked=S.awakenNative(id);return {completed,state:S.awakeningState(id),blocked,goldUnchanged:d.gold===old,stats:{hp:after.hp-before.hp,spd:after.spd-before.spd,hit:after.hit-before.hit,dodge:after.dodge-before.dodge,anti:after.anti-before.anti,crit:after.crit-before.crit,reduce:after.reduce-before.reduce},failure,success};}""")
        assert d["completed"]==list(range(1,10)) and d["state"]["completed"]==9 and d["blocked"] is None and d["goldUnchanged"],d
        assert d["stats"]["hp"]>0 and d["stats"]["spd"]>0 and abs(d["stats"]["hit"]-.35)<1e-8 and abs(d["stats"]["dodge"]-.7)<1e-8 and abs(d["stats"]["anti"]-1.15)<1e-8 and abs(d["stats"]["reduce"]-.1)<1e-8,d
        ev("()=>MHGH_App.openHeroDetail('fengzushi5')");click("#btn-native-awake")
        page.screenshot(path="r12-awakening.png")
        return d
    test("isolated_nine_awakening_stages_costs_effects_and_final_cap",awakening)
    def items():
        d=ev("""()=>{const S=MHGH_State,d=S.data,id=d.squad[0],p=S.getHeroProg(id);p.trump=null;p.lingshou=null;const before=S.computeHeroStats(id,true);d.ownedTrumps.push('tr_8016');p.trump='tr_8016';const tr=S.computeHeroStats(id,true);d.ownedLingshou.push('ls_60001');p.lingshou='ls_60001';const ls=S.computeHeroStats(id,true);return {hp:tr.hp-before.hp,def:tr.def-before.def,animalHp:ls.hp-tr.hp,animalAtk:ls.atk-tr.atk}}""")
        assert all(v>0 for v in d.values()),d
        return d
    test("native_trump_percent_and_lingshou_position_consumers",items)
    def pet():
        nav("pets");click("#btn-r12-pet-mode")
        assert ev("()=>MHGH_State.nativePetHealMode()")
        old=ev("()=>({gold:MHGH_State.data.gold,lv:MHGH_State.data.petLv})");click("#btn-pet-lvup")
        assert ev("()=>({gold:MHGH_State.data.gold,lv:MHGH_State.data.petLv})")==old
        d=ev("""()=>{const B=MHGH_App.battle,N=MHGH_App.gameData.nativeCombatR9;B.nativePetHeal=true;B.nativePetUses=0;const a={hp:100,maxHp:1000,rec:200,nativeBuffs:[],homeX:0,homeY:0},b={hp:800,maxHp:1000,rec:400,nativeBuffs:[],homeX:0,homeY:0};B._nativeEffects({actor:{isPet:true},nativeSkill:N.skills[40001],allyPool:[a,b],hitTargets:[]});return {a:a.hp,b:b.hp};}""")
        assert d=={"a":300,"b":800},d
        return d
    test("pet_native_heal_and_no_ineffective_upgrade_spend",pet)
    def persistence():
        old=ev("()=>JSON.stringify({awake:MHGH_State.getHeroProg('fengzushi5').nativeAwake,pet:MHGH_State.data.nativePetMode,items:MHGH_State.data.ownedTrumps})")
        boot();assert ev("()=>JSON.stringify({awake:MHGH_State.getHeroProg('fengzushi5').nativeAwake,pet:MHGH_State.data.nativePetMode,items:MHGH_State.data.ownedTrumps})")==old
        boot("?mode=demo");assert ev("()=>!MHGH_State.combatNativeMode()&&!MHGH_State.nativePetHealMode()&&MHGH_State.data.gold===888888")
        boot();assert ev("()=>MHGH_State.combatNativeMode()&&MHGH_State.awakeningState('fengzushi5').completed===9")
    test("save_reload_and_demo_isolation",persistence)
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh actual early campaign, isolated combat and endgame awakening fixtures, not full earned endgame"}
Path("r12-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
