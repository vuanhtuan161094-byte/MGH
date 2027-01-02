"""R16 direct runtime comparison, existing visual workflow. No saved fixture exported."""
import json, threading, base64, time, subprocess, os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import imageio_ffmpeg
FFMPEG=imageio_ffmpeg.get_ffmpeg_exe()
OUT=Path("native-restoration-evidence");OUT.mkdir(exist_ok=True)
ROOT=Path(__file__).resolve().parents[1]/"game"
BASE=Path("/tmp/mgh-native-before/game")
URL="http://127.0.0.1:8765/"
errors=[];blocked=[];results=[]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def emit(path):
    b64=base64.b64encode(path.read_bytes()).decode()
    for i in range(0,len(b64),3000):print("NATIVE_IMAGE "+path.name+" "+str(i//3000)+" "+b64[i:i+3000],flush=True)
# Full-screen inventory: same existing Playwright harness, no gameplay changes.
# Each PNG is the unscaled viewport. Contact sheets are only review aids.
def screen_inventory():
    import sys
    review=OUT/"screen-inventory";review.mkdir(exist_ok=True)
    rows=[];issues=[]
    screens=["home","campaign","heroes","hero-detail","formation","equip","train","break","skillup","trumps","pets","gacha","kyngo","shop","bag","book","pve","tower","arena","guild","settings"]
    def snap(page,label,name,group="primary"):
        page.evaluate("""async()=>{await document.fonts.ready;await Promise.race([Promise.all([...document.images].filter(i=>i.getBoundingClientRect().width>0).map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,1000))])}""")
        page.wait_for_timeout(80)
        path=review/(label+"__"+name+".png");page.screenshot(path=str(path),animations="disabled")
        metrics=page.evaluate("""()=>{const s=document.querySelector('#screen-container > .screen.active'),a=document.querySelector('#app-shell'),b=a.getBoundingClientRect(),m=document.querySelector('#modal-backdrop:not(.hidden)');return {screen:s?.id,shell:[b.x,b.y,b.width,b.height],viewport:[innerWidth,innerHeight],modal:!!m,scroll:[...(s?.querySelectorAll('.screen-scroll')||[])].map(x=>({height:x.clientHeight,content:x.scrollHeight,width:x.clientWidth,contentWidth:x.scrollWidth})),missingImages:[...document.images].filter(i=>i.getBoundingClientRect().width>0&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')).slice(0,12)}}""")
        rows.append({"label":label,"name":name,"group":group,"path":path.name,**metrics})
    def open_if(page,sel,label,name):
        q=page.locator(sel).first
        if q.count() and q.is_visible() and q.is_enabled():
            try:
                q.click(timeout=2500)
                snap(page,label,name,"subview")
                page.evaluate("()=>MHGH_UI.closeModal()")
            except Exception as e:issues.append({"label":label,"name":name,"error":str(e)[:400]});page.evaluate("()=>MHGH_UI.closeModal()")
    root=ROOT
    server=ThreadingHTTPServer(("127.0.0.1",8765),partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-networking"])
            for size in [(1280,720),(430,900)]:
                for advanced in [False,True]:
                    label=("desktop" if size[0]>430 else "mobile")+("_advanced" if advanced else "_fresh")
                    ctx=browser.new_context(viewport={"width":size[0],"height":size[1]},service_workers="block",device_scale_factor=1)
                    def route(r):
                        if r.request.url.startswith(URL):r.continue_()
                        else:blocked.append(r.request.url);r.abort()
                    ctx.route("**/*",route)
                    page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
                    page.goto(URL,wait_until="domcontentloaded")
                    page.locator("#btn-enter-game").wait_for(state="visible",timeout=60000)
                    snap(page,label,"login")
                    page.locator("#btn-enter-game").click()
                    page.wait_for_function("()=>MHGH_State.campaignNativeMode()")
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
                    for screen in screens:
                        allowed=page.evaluate("s=>MHGH_State.data.playerLv>=MHGH_State.gate(s)",screen)
                        if not allowed:
                            rows.append({"label":label,"name":screen,"group":"locked","level":page.evaluate("s=>MHGH_State.gate(s)",screen)})
                            continue
                        if screen=="hero-detail":page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
                        else:page.evaluate("s=>MHGH_App.navigate(s)",screen)
                        page.locator("#scr-"+screen+".active").wait_for(state="visible",timeout=10000)
                        snap(page,label,screen)
                        scroll=page.locator("#scr-"+screen+" .screen-scroll").first
                        if scroll.count() and scroll.evaluate("e=>e.scrollHeight>e.clientHeight+20"):
                            scroll.evaluate("e=>e.scrollTop=e.scrollHeight")
                            snap(page,label,screen+"-bottom","subview")
                            scroll.evaluate("e=>e.scrollTop=0")
                        if screen=="hero-detail":
                            open_if(page,"#btn-native-skill-inspect",label,"hero-skill")
                            open_if(page,"#btn-toggle-live",label,"hero-preview")
                            if page.locator("#hero-det-canvas").is_visible():open_if(page,"#hero-det-canvas",label,"hero-preview-attack")
                            open_if(page,"#btn-native-awake",label,"hero-awaken")
                            open_if(page,"#btn-hero-lvup",label,"hero-level")
                        if screen=="home":
                            open_if(page,'[data-action="mail"]',label,"home-mail")
                            open_if(page,'[data-action="tasks"]',label,"home-tasks")
                        if screen=="campaign":
                            open_if(page,"#map-star-sum",label,"campaign-missions")
                        if screen=="heroes":
                            open_if(page,'[data-rf="all"]',label,"heroes-all")
                        if screen=="equip":
                            open_if(page,"#btn-eq-swap",label,"equipment-select")
                            for k in ["soul","gem","str"]:open_if(page,'[data-eqtab="'+k+'"]',label,"equip-"+k)
                        if screen=="pets":
                            for k in ["passive","ling","growth"]:open_if(page,'[data-r151-pet-tab="'+k+'"]',label,"pets-"+k)
                        if screen=="bag":
                            for k in ["chests","gems","items"]:open_if(page,'[data-bagtab="'+k+'"]',label,"bag-"+k)
                        if screen=="book":
                            for k in ["equip","trumps","heroes"]:open_if(page,'[data-booktab="'+k+'"]',label,"book-"+k)
                        if screen=="shop":open_if(page,'[data-r111-market="materials"]',label,"shop-market")
                        if screen=="formation":open_if(page,'[data-fslot="0"]',label,"formation-selection")
                        if screen=="kyngo":
                            tabs=page.locator("[data-kn-tab]")
                            ids=tabs.evaluate_all("xs=>xs.map(x=>x.dataset.knTab)")
                            for k in ids:
                                open_if(page,'[data-kn-tab="'+k+'"]',label,"kyngo-"+k)
                    page.evaluate("()=>MHGH_App.navigate('campaign')")
                    if advanced:
                        page.evaluate("()=>{const S=MHGH_State,m=S.gameData.nativeCampaignR10.missions[2669];S.data.nativeCampaign.stars[m.preMission]=3;S.data.settings.speed=3;S.data.settings.autoBattle=false;}")
                        mid=2669
                    else:
                        page.evaluate("()=>{MHGH_State.data.settings.speed=1;MHGH_State.data.settings.autoBattle=false;}")
                        mid=1001
                    page.evaluate("id=>MHGH_WorldUI.launchNativeMission(id)",mid)
                    page.wait_for_function("()=>MHGH_App.battle.running",timeout=30000)
                    page.wait_for_timeout(500);snap(page,label,"battle")
                    page.locator("#btn-battle-pause").click();snap(page,label,"battle-pause","subview")
                    page.locator("#btn-bp-resume").click()
                    try:
                        page.wait_for_function("()=>MHGH_App.battle.getHudSnapshot().ourUnits.some(u=>u.ready)||MHGH_App.battle.finished",timeout=25000)
                        ready=page.locator("[data-ult-slot].ready").first
                        if ready.count() and ready.is_visible():
                            ready.click(timeout=3000)
                            page.wait_for_function("()=>!!MHGH_App.battle.cutIn||MHGH_App.battle.finished",timeout=15000)
                            snap(page,label,"battle-ultimate","subview")
                        page.locator("#btn-battle-auto").click()
                        page.locator("#btn-end-done").wait_for(state="visible",timeout=18000 if advanced else 60000)
                        snap(page,label,"battle-result","subview")
                    except Exception as ex:issues.append({"label":label,"name":"battle-extra","error":str(ex)[:400]})
                    ctx.close()
            browser.close()
    finally:server.shutdown();server.server_close()
    (review/"inventory.json").write_text(json.dumps({"rows":rows,"issues":issues,"page_errors":errors,"blocked":blocked},ensure_ascii=False,indent=2))
    # Pair every matching view against the immutable BEFORE run. The original
    # full-resolution screenshots are retained; pairs crop only the empty outer margin.
    before=Path("/tmp/mgh-before-evidence/screen-inventory")
    if before.exists():
        old=json.loads((before/"inventory.json").read_text())
        index={(x["label"],x["name"]):x for x in old["rows"] if "path" in x}
        pairs=review/"pairs";pairs.mkdir(exist_ok=True)
        matched=[]
        for x in rows:
            if "path" not in x:continue
            z=index.get((x["label"],x["name"]))
            if not z:continue
            ims=[]
            for rec,root in [(z,before),(x,review)]:
                im=Image.open(root/rec["path"]).convert("RGB");sx,sy,sw,sh=rec["shell"]
                ims.append(im.crop((round(sx),0,round(sx+sw),im.height)))
            sheet=Image.new("RGB",(sum(im.width for im in ims),max(im.height for im in ims)+24),(25,20,16));dr=ImageDraw.Draw(sheet)
            offset=0
            for name,im in zip(["BEFORE","AFTER"],ims):
                dr.text((offset+8,5),name,fill="white");sheet.paste(im,(offset,24));offset+=im.width
            out=pairs/(x["label"]+"__"+x["name"]+".jpg");sheet.save(out,quality=92)
            matched.append({"label":x["label"],"name":x["name"],"pair":out.name})
        (review/"comparison.json").write_text(json.dumps(matched,ensure_ascii=False,indent=2))
        print("SCREEN_COMPARISON "+json.dumps({"matched":len(matched),"primary":sum(x["name"] in screens+["login","battle"] for x in matched),"after_only":[x["name"] for x in rows if "path" in x and (x["label"],x["name"]) not in index]},ensure_ascii=False),flush=True)
        for name in ["hero-skill","hero-preview","equipment-select","formation-selection","battle-pause","battle-ultimate","battle-result"]:
            for label in ["desktop_advanced","desktop_fresh"]:
                file=pairs/(label+"__"+name+".jpg")
                if file.exists():emit(file)
    # Emit primary advanced views in reviewable groups; retain original full screenshots for both profiles.
    for label in ["desktop_advanced","mobile_advanced","desktop_fresh","mobile_fresh"]:
        rr=[x for x in rows if x["label"]==label and x["group"]=="primary"]
        for k in range(0,len(rr),4):
            batch=rr[k:k+4];height=720 if label.startswith("desktop") else 900
            sheet=Image.new("RGB",(430*len(batch),height+28),(25,20,16));draw=ImageDraw.Draw(sheet)
            for j,x in enumerate(batch):
                im=Image.open(review/x["path"]).convert("RGB");sx,sy,sw,sh=x["shell"]
                im=im.crop((round(sx),0,round(sx+sw),height))
                sheet.paste(im,(j*430+(430-im.width)//2,28));draw.text((j*430+8,6),x["name"],fill="white")
            out=review/(label+"__sheet"+str(k//4)+".jpg");sheet.save(out,quality=82);emit(out)
    print("SCREEN_INVENTORY "+json.dumps({"counts":{label:len([x for x in rows if x["label"]==label and x["group"]=="primary"]) for label in ["desktop_advanced","mobile_advanced","desktop_fresh","mobile_fresh"]},"screenshots":sum("path" in x for x in rows),"issues":issues,"page_errors":errors,"blocked":blocked},ensure_ascii=False),flush=True)
    assert not errors and not blocked,(errors,blocked)
    for label in ["desktop_advanced","mobile_advanced"]:
        assert set(screens+["login","battle"])=={x["name"] for x in rows if x["label"]==label and x["group"]=="primary"},label

if os.environ.get("MGH_SCREEN_REVIEW")=="inventory":
    screen_inventory()
    raise SystemExit(0)

with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-networking"])
    for version,root in [("before",BASE),("refined",ROOT)]:
        server=ThreadingHTTPServer(("127.0.0.1",8765),partial(Handler,directory=str(root)))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        for advanced in [False,True]:
            label=version+("_advanced" if advanced else "_fresh")
            ctx=browser.new_context(viewport={"width":1280,"height":720},service_workers="block",record_video_dir=str(OUT/"raw"),record_video_size={"width":1280,"height":720})
            def route(r):
                if r.request.url.startswith(URL):r.continue_()
                else:blocked.append(r.request.url);r.abort()
            ctx.route("**/*",route)
            ctx.add_init_script("(()=>{let seed=918273;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}})()")
            page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
            opened=time.monotonic()
            page.goto(URL,wait_until="domcontentloaded");page.locator("#btn-enter-game").click(timeout=60000)
            page.wait_for_function("()=>MHGH_State.campaignNativeMode()")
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

                page.evaluate("()=>{const S=MHGH_State,m=S.gameData.nativeCampaignR10.missions[2669];S.data.nativeCampaign.stars[m.preMission]=3;S.data.settings.speed=3;S.data.settings.autoBattle=false;}")
                mid=2669
            else:
                page.evaluate("()=>{MHGH_State.data.settings.speed=1;MHGH_State.data.settings.autoBattle=false;}")
                mid=1001
            for screen in (["home","formation","gacha"] if not advanced else ["equip","trumps","pets","train","pve"]):
                page.evaluate("s=>MHGH_App.navigate(s)",screen)
                page.screenshot(path=str(OUT/(label+"_"+screen+".png")))
            page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])")
            assert page.locator('.native-skill-panel').count()==1
            assert page.locator('[data-stat]').count()==14
            assert page.locator('[data-jump-equip]').count()==5
            if version=="refined":
                page.wait_for_function("()=>{const e=document.querySelector('.hero-det-portrait');return e?.complete&&e.naturalWidth===1071&&e.naturalHeight===874}")
                page.locator('#btn-native-skill-inspect').click()
                assert page.locator('#modal-backdrop .native-skill-panel').is_visible()
                page.screenshot(path=str(OUT/(label+"_skill_modal.png")))
                page.evaluate("()=>MHGH_UI.closeModal()")
            page.screenshot(path=str(OUT/(label+"_hero.png")))
            if version=="refined":
                assert page.locator('.native-preview-controls #btn-toggle-live').count()==1
                page.locator('.native-inspect summary').first.click()
                assert page.locator('[data-stat="rec"]').is_visible()
                page.locator('.native-inspect summary').first.click()
            page.locator('#btn-toggle-live').click(timeout=10000)
            page.locator("#hero-det-canvas").wait_for(state="visible")
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT/(label+"_preview.png")))
            if version=="refined":
                page.evaluate("""()=>{const S=MHGH_Sprites,orig=S.drawRoleFrame;window.nrPreviewAttack=false;S.drawRoleFrame=function(ctx,role,action,...args){if(ctx.canvas.id==="hero-det-canvas"&&action==="attack")window.nrPreviewAttack=true;return orig.call(this,ctx,role,action,...args)}}""")
                page.locator("#hero-det-canvas").click(timeout=10000)
                page.wait_for_function("()=>window.nrPreviewAttack")
                page.screenshot(path=str(OUT/(label+"_preview_attack.png")))
                page.locator("#btn-toggle-live").click(timeout=10000)
                page.locator(".hero-det-portrait").wait_for(state="visible")
                page.wait_for_function("()=>{const e=document.querySelector('.hero-det-portrait');return e?.complete&&e.naturalWidth>0}")
            page.evaluate("()=>MHGH_App.navigate('campaign')")
            launch=time.monotonic()-opened
            page.evaluate("""()=>{const S=MHGH_Sprites,orig=S.drawCutIn;window.nrCutIn=null;
              S.drawCutIn=function(ctx,cut,...rest){const v=orig.call(this,ctx,cut,...rest);
                if(!window.nrCutIn&&cut.age/cut.dur>=.55&&cut.age/cut.dur<=.8){
                  let fx=null;if(S.preloadCutIn){const l=S.preloadCutIn(),a=l.ctx2d.getImageData(0,0,640,600).data;let visible=0,transparent=0,opaqueBlack=0,bright=0;for(let i=0;i<a.length;i+=4){if(a[i+3]>0)visible++;if(a[i+3]===0)transparent++;if(a[i+3]>=250&&Math.max(a[i],a[i+1],a[i+2])<8)opaqueBlack++;if(a[i+3]>0&&Math.max(a[i],a[i+1],a[i+2])>100)bright++;}fx={visible,transparent,opaqueBlack,bright,systems:l.instances.map(x=>x.name),textures:[...l.images].map(([k,v])=>[k,v.loaded])};}
                  window.nrCutIn={image:ctx.canvas.toDataURL('image/png').split(',')[1],name:cut.skillName,side:cut.side,fx};
                }return v;};}""")
            page.evaluate("id=>MHGH_WorldUI.launchNativeMission(id)",mid)
            page.wait_for_function("()=>MHGH_App.battle.running",timeout=30000)
            started=time.monotonic()
            initial=page.evaluate("""()=>{const B=MHGH_App.battle,c=B.canvas2d,r=c.getBoundingClientRect();return {canvas:[c.width,c.height],css:[r.width,r.height],logicalH:B.curLogicalH,yOffset:B.yOffset,units:B.ourUnits.map(u=>({id:u.id,hp:u.hp,atk:u.atk,def:u.def,home:[u.homeX,u.homeY],scale:B._presentationScale?.(u)||1})),enemies:B.enemyUnits.map(u=>({id:u.id,hp:u.hp,home:[u.homeX,u.homeY]})),wave:B.waveIdx}}""")
            if version=="refined":
                assert initial["css"][0]<=430.5,initial
                assert all(u["scale"]==1 for u in initial["units"]),initial
                assert initial["canvas"][1]/initial["canvas"][0]>=600/640-.003,initial
                assert abs(initial["canvas"][0]-initial["css"][0])<=1 and abs(initial["canvas"][1]-initial["css"][1])<=1,initial
            page.wait_for_timeout(2200);page.screenshot(path=str(OUT/(label+"_opening.png")))
            if version=="refined":assert page.evaluate("()=>{const B=MHGH_App.battle,c=B.canvas2d,r=c.getBoundingClientRect();return Math.abs(c.width-r.width)<=1&&Math.abs(c.height-r.height)<=1&&c.width===B.vfxCanvas.width&&c.height===B.vfxCanvas.height}"),"canvas layers must match CSS after HUD settles"
            # Same actual input path as player; target first living enemy using current inverse projection.
            target=page.evaluate("""()=>{const B=MHGH_App.battle,r=B.canvas2d.getBoundingClientRect(),i=B.enemyUnits.findIndex(u=>u.hp>0);if(i<0)return null;const u=B.enemyUnits[i];return {i,x:r.left+u.homeX/640*r.width,y:r.top+(u.homeY-52+B.yOffset)/B.curLogicalH*r.height}}""")
            if target:page.mouse.click(target["x"],target["y"])
            if target:assert page.evaluate("()=>MHGH_App.battle.focusedEnemyIdx")==target["i"]
            manual=False;frames=[];lastWave=0
            duration=23 if advanced else 16
            while time.monotonic()-started<duration:
                if not page.evaluate("()=>MHGH_App.battle.running&&!MHGH_App.battle.finished"):break
                ready=page.locator('[data-ult-slot].ready').first
                if ready.count() and ready.is_visible() and not manual:
                    slot=int(ready.get_attribute("data-ult-slot"))
                    ready.click(timeout=5000)
                    manual=page.evaluate("i=>{const B=MHGH_App.battle,u=B.ourUnits[i];return B.ultQueue.includes(u)||B.activeAction?.actor===u&&B.activeAction.isUlt||B.cutIn!=null}",slot)
                now=page.evaluate("()=>{const B=MHGH_App.battle;return {wave:B.waveIdx+1,round:B.round,time:B.time,action:B.activeAction?.actor?.name||null,cutIn:!!B.cutIn}}")
                if now["wave"]>lastWave or (now["cutIn"] and not any(x["cutIn"] for x in frames)):
                    page.screenshot(path=str(OUT/(label+"_wave"+str(now["wave"])+"_"+str(len(frames))+".png")));lastWave=now["wave"]
                frames.append(now)
                page.wait_for_timeout(350)
            page.screenshot(path=str(OUT/(label+"_last.png")))
            cut=page.evaluate("()=>window.nrCutIn")
            if cut:
                (OUT/(label+"_cutin.png")).write_bytes(base64.b64decode(cut["image"]))
                if cut.get("fx"): print("NATIVE_BLEND "+label+" "+json.dumps(cut["fx"]),flush=True)
            if version=="refined":
                assert cut and cut["fx"] and cut["fx"]["visible"]>0 and "ui-1" in cut["fx"]["systems"] and all(x[1] for x in cut["fx"]["textures"]),("native particle not rendered",label,cut and cut["fx"])
                assert cut["fx"]["transparent"]>0 and cut["fx"]["bright"]>0,("ui-1 must retain transparent background and light strokes",cut["fx"])
                print("NATIVE_UI1 "+json.dumps(cut["fx"]),flush=True)
            end=time.monotonic()-opened
            # actual pause/resume, only if live; no gameplay changes.
            paused=False
            if page.evaluate("()=>MHGH_App.battle.running&&!MHGH_App.battle.finished"):
                page.locator('#btn-battle-pause').click();assert page.evaluate("()=>MHGH_App.battle.paused")
                page.locator('#btn-bp-resume').click();assert page.evaluate("()=>!MHGH_App.battle.paused");paused=True
            video=page.video;ctx.close()
            src=video.path()
            # Retain native Playwright video; trim approximate start based on actual launch wall-clock.
            crop=round(initial["css"][0])
            crop=min(1280,max(2,crop//2*2))
            out=OUT/(label+".mp4")
            subprocess.run([FFMPEG,"-loglevel","error","-y","-ss",str(max(0,launch-.25)),"-i",str(src),"-t",str(max(1,end-launch)), "-vf",f"crop={crop}:720:(iw-{crop})/2:0,scale=-2:720,pad=640:720:(ow-iw)/2:0:color=0x171411","-an","-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p",str(out)],check=True)
            results.append({"name":label,"mission":mid,"initial":initial,"manualAccepted":manual,"targetInput":target is not None,"pauseResume":paused,"frames":frames})
            print("NATIVE_CASE "+json.dumps({k:v for k,v in results[-1].items() if k!="frames"},ensure_ascii=False),flush=True)
        server.shutdown();server.server_close()
    browser.close()
for state in ["fresh","advanced"]:
    a,b=[OUT/(m+"_"+state+".mp4") for m in ["before","refined"]]
    dest=OUT/("compare_"+state+".mp4")
    subprocess.run([FFMPEG,"-loglevel","error","-y","-i",str(a),"-i",str(b),"-filter_complex","[0:v]fps=25[a];[1:v]fps=25[b];[a][b]hstack=inputs=2:shortest=1","-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p",str(dest)],check=True)
    pics=[Image.open(OUT/(m+"_"+state+"_opening.png")).convert("RGB") for m in ["before","refined"]]
    sheet=Image.new("RGB",(1280,744),(23,20,17));d=ImageDraw.Draw(sheet)
    for j,(m,img) in enumerate(zip(["Before","Refined"],pics)):
        crop=430
        img=img.crop(((1280-crop)//2,0,(1280+crop)//2,720));sheet.paste(img,(j*640+(640-img.width)//2,24));d.text((j*640+8,5),m,fill="white")
    path=OUT/("compare_"+state+".jpg");sheet.save(path,quality=85);emit(path)
    for screen in ["hero","preview"]:
        pics=[Image.open(OUT/(m+"_"+state+"_"+screen+".png")).convert("RGB").resize((960,540)) for m in ["before","refined"]]
        sheet=Image.new("RGB",(960,1128),(23,20,17));d=ImageDraw.Draw(sheet)
        for j,(m,img) in enumerate(zip(["Before","Refined"],pics)):
            sheet.paste(img,(0,j*564+24));d.text((8,j*564+5),m,fill="white")
        path=OUT/("compare_"+state+"_"+screen+".jpg");sheet.save(path,quality=85);emit(path)
receipt={"baseline":"ca63bb4dee49f47f193bf6c97e642c7c556fb192","cases":results,"page_errors":errors,"blocked":blocked,"scope":"actual browser video, fresh mission 1001 and isolated advanced native mission 2669. Same source stats; refined source coordinates checked against Lua. Cut-in captures are actual canvas frames."}
(OUT/"receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding="utf8")
assert len(results)==4 and not errors and not blocked,(errors,blocked)
assert all(x["manualAccepted"] and x["targetInput"] for x in results),[(x["name"],x["manualAccepted"],x["targetInput"]) for x in results]
for state in ["fresh","advanced"]:
    old,new=[next(x for x in results if x["name"]==m+"_"+state) for m in ["before","refined"]]
    assert old["initial"]["units"]==new["initial"]["units"]
    assert old["initial"]["enemies"]==new["initial"]["enemies"]
    assert [u["home"] for u in new["initial"]["units"]]==[[502,436],[411,376],[424,495],[551,337],[574,543]]
    assert [u["home"] for u in new["initial"]["enemies"]]==[[131,438],[78,337],[64,543],[226,378],[215,496]][:len(new["initial"]["enemies"])]
    for m in ["before","refined"]:
        f=OUT/(m+"_"+state+"_cutin.png")
        if f.exists():
            img=Image.open(f).convert("RGB");out=OUT/(m+"_"+state+"_cutin.jpg");img.save(out,quality=85);emit(out)
print("NATIVE_RECEIPT "+json.dumps({"cases":len(results),"errors":errors,"blocked":blocked}),flush=True)
