"""R14.1 actual opt-in runtime comparison; never export fixture saves."""
import json, threading, base64
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]/"game";OUT=Path("r143-evidence");OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL="http://127.0.0.1:8765/";results=[];errors=[];blocked=[]
def emit(path):
    b64=base64.b64encode(path.read_bytes()).decode()
    for i in range(0,len(b64),3000):print("R143_IMAGE "+path.name+" "+str(i//3000)+" "+b64[i:i+3000],flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for mode in ["a3","a3-final"]:
        for advanced in [False,True]:
            ctx=browser.new_context(viewport={"width":1280,"height":720},service_workers="block")
            def route(r):
                if r.request.url.startswith(URL):r.continue_()
                else:blocked.append(r.request.url);r.abort()
            ctx.route("**/*",route);page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(URL+"?hero-ui="+mode,wait_until="domcontentloaded");page.locator("#btn-enter-game").click(timeout=60000)
            if advanced:
                fixture=page.evaluate("""()=>{const S=MHGH_State,d=S.data,N=S.gameData.nativeItemsR81,H=S.gameData.nativeHeroesR82;
                  d.playerLv=120;d.playerExp=S.xpThreshold(120);d.gold=9876543210;d.knb=123456789;d.heroRice=987654321;d.food=987;d.essence=12345678;d.breakStone=9876543;
                  d.ownedEquip=N.equipment.map(e=>e.id);d.ownedTrumps=N.trumps.map(e=>e.id);d.ownedLingshou=N.lingshou.map(e=>e.id);d.nativeMagic={};d.nativeCollectibleProgress={};
                  const ids=d.squad.slice(),slots=S.equipmentSlots(),used=new Set();
                  for(const [j,id] of ids.entries()){const p=S.getHeroProg(id),chain=S.heroChain(id);p.stars=Math.max(...Object.keys(chain.cards).map(Number));p.nativeCardId=chain.cards[p.stars].id;p.lv=120;p.nativeXP=H.card_level[120].xp;p.breakLv=60;p.skillLv=3;p.nativeAwake={stage:9,xp:500000,fail:0,completed:9};
                    p.equip={};p.eqLv={};p.eqGems={};for(const slot of slots){const e=N.equipment.filter(x=>x.slot===slot&&!used.has(x.id)).sort((a,b)=>b.effectValue-a.effectValue)[0];if(!e)continue;used.add(e.id);p.equip[slot]=e.id;p.eqLv[slot]=100;d.nativeGearLevels[e.id]=100;
                    const gem=N.gems.filter(x=>x.raw.effectType===e.effectType).sort((a,b)=>b.raw.effectValue-a.raw.effectValue)[0]||N.gems[j];p.eqGems[slot]=gem.id;d.nativeGemCounts[gem.id]=10000;if(!d.gemBag.includes(gem.id))d.gemBag.push(gem.id);
                    const magic=N.magic.find(x=>x.raw['magicEffect'+(slots.indexOf(slot)+1)]?.length);if(magic)d.nativeMagic[e.id]=magic.id;
                    }
                    p.trump=N.trumps[20+j].id;p.lingshou=N.lingshou[20+j].id;
                    d.nativeCollectibleProgress[p.trump]={xp:N.equipment2_level[20]['xp'+N.trumps[20+j].color],star:3,breakLv:0,fail:0};
                    d.nativeCollectibleProgress[p.lingshou]={xp:N.lingshou_level[10]['xp'+N.lingshou[20+j].color],breakLv:1,fail:0};
                    const card=S.heroCard(id);if(card?.breakPieceId)d.heroMaterials[card.breakPieceId]=123456;
                  }
                  for(const k of Object.keys(N.materials).slice(0,40))d.nativeMaterials[k]=1234567;
                  for(const k of ['99011','99012','99013','3301','3302','3303','4299','4300','7002'])d.nativeCampaign.loot[k]=123456;
                  d.nativePetMode='native';d.nativePetProgress={star:10,xp:H.card_level[100].xp,active:40006,passives:[1004,1005]};
                  const a=S.activityState();a.essence81=123456789;a.beast101=87654321;a.reputation=12345678;
                  MHGH_App.refreshHeader();return {profile:S.campaignNativeMode(),player:d.playerLv,heroes:ids.map(id=>({id,lv:S.getHeroProg(id).lv,stars:S.getHeroProg(id).stars,breakLv:S.getHeroProg(id).breakLv,awake:S.awakeningState(id).completed,equip:S.getHeroProg(id).equip,stats:S.computeHeroStats(id,true)})),pet:S.r121PetState(),gold:d.gold,knb:d.knb};}""")
            label=mode+"_"+("advanced" if advanced else "fresh")
            page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
            page.locator(".r143-master" if mode=="a3-final" else ".r141-a3").wait_for()
            before=page.evaluate("()=>JSON.stringify(MHGH_State.data)")
            for w,h in [(1280,720),(430,900)]:
                page.set_viewport_size({"width":w,"height":h})
                page.evaluate("()=>document.querySelector('#hero-detail-body').scrollTop=0")
                page.wait_for_timeout(350)
                stem=label+"_"+str(w)
                page.screenshot(path=str(OUT/(stem+".png")))
                met=page.evaluate("""()=>{const body=document.querySelector('#hero-detail-body'),s=MHGH_State.computeHeroStats(MHGH_State.data.squad[0],true),exact=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:8});const vals=Object.fromEntries([...body.querySelectorAll('[data-stat]')].map(e=>[e.dataset.stat,e.querySelector('strong').textContent]));return {shell:document.querySelector('#app-shell').clientWidth,slots:body.querySelectorAll('[data-jump-equip]').length,stats:vals,exact:vals.hp===exact(s.hp)&&vals.atk===exact(s.atk)&&vals.def===exact(s.def)&&vals.power===exact(s.power),scroll:[body.clientHeight,body.scrollHeight],missing:[...body.querySelectorAll('img')].filter(e=>e.complete&&!e.naturalWidth).map(e=>e.src),overflow:body.scrollWidth>body.clientWidth+2}}""")
                assert met["slots"]==5 and met["exact"] and not met["missing"] and not met["overflow"],met
                if w==1280:assert met["shell"]==1180,met
                if mode in ["a3","a3-final"]:
                    assert len(met["stats"])==14,met
                    if mode=="a3-final" and w==1280:assert met["scroll"][1]<=met["scroll"][0]+5,met
                    page.locator('[data-tab="skill"]').click();assert page.locator(".r141-skill").is_visible()
                    if mode=="a3-final":page.screenshot(path=str(OUT/(stem+"_skill.png")))
                    page.locator('[data-tab="bonds"]').click();assert page.locator(".r141-bonds").is_visible()
                    page.locator('[data-tab="growth"]').click();assert page.locator(".r141-actions").is_visible()
                    page.evaluate("()=>document.querySelector('#hero-detail-body').scrollTop=0")
                if advanced:
                    page.locator("#btn-native-awake").scroll_into_view_if_needed();page.screenshot(path=str(OUT/(stem+"_development.png")))
                    page.locator("#btn-native-awake").click();page.locator(".r141-awake-modal").wait_for()
                    assert page.locator(".r141-awake-modal .h-card").count()==9
                    page.screenshot(path=str(OUT/(stem+"_awakening.png")))
                    page.evaluate("()=>MHGH_UI.closeModal()")
                    page.locator(".r141-inspect summary").click();page.screenshot(path=str(OUT/(stem+"_equipment_inspect.png")))
                    page.locator(".r141-inspect summary").click()
                assert page.evaluate("()=>JSON.stringify(MHGH_State.data)")==before,"visual pilot mutated Save"
                results.append({"name":stem,**met});print("R143_METRIC "+json.dumps(results[-1],ensure_ascii=False),flush=True)
            page.locator("#btn-toggle-live").click();page.locator("#hero-det-canvas").wait_for();page.wait_for_timeout(500)
            page.screenshot(path=str(OUT/(label+"_animation.png")))
            page.locator("#btn-toggle-live").click();page.locator(".hero-det-portrait").wait_for()
            if advanced:
                page.locator('[data-jump-equip="weapon"]').click()
                assert page.evaluate("()=>MHGH_App.currentScreen==='equip'&&MHGH_GearInv.selectedSlot==='weapon'")
                assert page.evaluate("()=>document.querySelector('#app-shell').clientWidth") ==430
            ctx.close()
    browser.close()
server.shutdown()
# Compare real captures side by side; retain full individual PNGs.
for width in [1280,430]:
    for state in ["fresh","advanced"]:
        pics=[Image.open(OUT/(m+"_"+state+"_"+str(width)+".png")).convert("RGB") for m in ["a3","a3-final"]]
        W=sum(x.width for x in pics)+12;H=max(x.height for x in pics)+32
        sheet=Image.new("RGB",(W,H),(25,22,21));d=ImageDraw.Draw(sheet);x=0
        for label,im in zip(["R14.2 | Imperial Jade","R14.3 | Refined master"],pics):
            d.text((x+8,7),label,fill="white");sheet.paste(im,(x,28));x+=im.width+12
        sheet.thumbnail((1500,900))
        path=OUT/("compare_"+state+"_"+str(width)+".jpg");sheet.save(path,quality=82,optimize=True);emit(path)
receipt={"results":results,"page_errors":errors,"blocked_external":blocked,"scope":"R13 isolated visual fixtures only, no Save or production gameplay mutation"}
(OUT/"receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding="utf8")
print("R143_RECEIPT "+json.dumps({"cases":len(results),"errors":errors,"blocked":blocked}),flush=True)
assert len(results)==8 and not errors and not blocked
