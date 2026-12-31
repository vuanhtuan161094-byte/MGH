"""R9 targeted browser acceptance, fresh play plus isolated production engine method fixtures."""
import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
n=json.loads((root/"assets/data/native_combat_r9.json").read_text())
assert len(n["skills"])==2724 and len(n["conflicts"])==79 and len(n["buffs"])==3548 and len(n["leaders"])==325
assert sum(len(v) for v in n["conflicts"].values())==158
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
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:1200]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    boot()
    def identity():
        assert ev("()=>{const S=MHGH_State,h='fengzushi5';return S.combatNativeMode()&&S.nativeSkill(h,false).id===101&&S.nativeSkill(h).id===2101&&S.nativeLeader().id===1001}")
        return ev("()=>MHGH_App.gameData.nativeCombatR9.coverage")
    test("exact_current_card_skill_and_leader",identity)
    def campaign():
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign")
        for i in [1,2]:
            click('[data-stage-id="'+str(i)+'"]');click("#btn-launch-stage")
            if i==1:page.screenshot(path="r9-battle.png")
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.campaign.maxStage")>=i+1
            click("#btn-end-done")
        d=ev("()=>({rice:MHGH_State.data.heroRice,gear:MHGH_State.data.ownedEquip,stage:MHGH_State.data.campaign.maxStage})")
        assert d["rice"]==4600 and len(d["gear"])==3
        return d
    test("fresh_actual_two_hubs_r81_r82_rewards",campaign)
    def skill_chain():
        d=ev("""()=>{const S=MHGH_State,h='fengzushi5',p=S.getHeroProg(h);p.stars=6;p.skillLv=2;const a=S.nativeSkill(h);p.stars=4;p.skillLv=1;return [a.id,a.targetNum,a.effectValue,S.nativeSkill(h).id]}""")
        assert d==[3102,42,1.5,2101],d
    test("star_and_skill_level_native_chain",skill_chain)
    def combat_cases():
        d=ev("""()=>{const B=MHGH_App.battle,N=MHGH_App.gameData.nativeCombatR9;
          const unit=(i,side=1)=>({uid:'f'+side+i,side,hp:1000,maxHp:1000,baseMaxHp:1000,atk:100+i*10,def:100,spd:100,crit:i,rec:100,rage:40,nativeBuffs:[],homeX:0,homeY:0,stun:0,sleep:0,silence:0});
          const u=unit(0,0),foes=[0,1,2,3,4].map(i=>unit(i));B.autoBattle=true;
          const t=B._nativeTargets(u,42,foes[0],foes);const top=B._nativeTargets(u,73,foes[0],foes);
          const hit=B._nativeDamage({actor:u,nativeSkill:N.skills[101],dmgDealtTicks:1,dmgTickCount:2},foes[0],1000,100,false);
          const flat=B._nativeDamage({actor:u,nativeSkill:N.skills[101],dmgDealtTicks:1,dmgTickCount:1},foes[0],100,500,false);
          return {targets:t.length,distinct:new Set(t).size,top:top[0].uid,hit,flat};}""")
        assert d=={"targets":2,"distinct":2,"top":"f14","hit":180,"flat":5},d
    test("native_target_count_highest_atk_and_damage_kernel",combat_cases)
    def effects():
        d=ev("""()=>{const B=MHGH_App.battle,N=MHGH_App.gameData.nativeCombatR9;
          const u={uid:'fixture',side:0,hp:500,maxHp:1000,baseMaxHp:1000,atk:100,def:100,spd:100,crit:0,rec:100,rage:40,hero:{nativeMoraleMax:10},nativeBuffs:[],homeX:0,homeY:0,stun:0,sleep:0,silence:0};
          B._nativeRegister(u,N.buffs[161],u);const speed=B._nativeStat(u,'spd');
          B._nativeRegister(u,N.buffs[161],u);const same=B._nativeStat(u,'spd');
          B._nativeRegister(u,N.buffs[530],u);const max=u.maxHp,hp=u.hp;
          B._nativeRegister(u,N.buffs[146],u);const stun=u.stun;
          B._nativeRegister(u,N.buffs[1530],u);B._nativeRegister(u,N.buffs[146],u);const immune=u.stun;
          B._tickNativeBuffs(u);B._tickNativeBuffs(u);
          return {speed,same,max,hp,stun,immune,expired:u.maxHp,afterSpeed:B._nativeStat(u,'spd')};}""")
        assert abs(d["speed"]-114)<1e-6 and abs(d["same"]-114)<1e-6 and d["max"] in (1140,1141) and d["hp"]==570 and d["stun"]==2 and d["immune"]==0 and d["expired"]==1000 and d["afterSpeed"]==100,d
    test("source_buff_duration_refresh_hp_and_immunity",effects)
    def healing():
        d=ev("""()=>{const B=MHGH_App.battle,N=MHGH_App.gameData.nativeCombatR9;
          const row=Object.values(N.skills).find(x=>x.effectType===2&&x.targetNum===1&&x.effectValue===1.4);
          const u={uid:'heal',side:0,hp:500,maxHp:1000,baseMaxHp:1000,atk:100,def:100,spd:100,crit:0,rec:100,rage:0,nativeBuffs:[],homeX:0,homeY:0};
          const oldO=B.ourUnits,oldE=B.enemyUnits;B.ourUnits=[u];B.enemyUnits=[];
          try{B._nativeEffects({actor:u,nativeSkill:row,allyPool:[u],hitTargets:[]});return {hp:u.hp,id:row.id};}finally{B.ourUnits=oldO;B.enemyUnits=oldE;}}""")
        assert d["hp"]>=640,d
    test("native_recovery_skill",healing)
    def persist():
        old=ev("()=>JSON.stringify({gear:MHGH_State.data.ownedEquip,rice:MHGH_State.data.heroRice,heroes:MHGH_State.data.heroes})")
        boot();assert ev("()=>JSON.stringify({gear:MHGH_State.data.ownedEquip,rice:MHGH_State.data.heroRice,heroes:MHGH_State.data.heroes})")==old
        boot("?mode=demo");assert ev("()=>!MHGH_State.combatNativeMode()&&MHGH_State.data.gold===888888")
        boot();assert ev("()=>MHGH_State.combatNativeMode()")
    test("save_and_gm_isolation",persist)
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh actual campaign plus isolated engine fixtures; not full native combat parity"}
Path("r9-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
