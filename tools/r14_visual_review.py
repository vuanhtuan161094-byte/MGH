"""Read-only R14 native visual review. Fixtures are isolated and NOT earned saves."""
import json, threading, base64, math
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image, ImageOps, ImageDraw
ROOT=Path(__file__).resolve().parents[1]/"game"
OUT=Path("r151-evidence");OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL="http://127.0.0.1:8765/"
results=[]; failures=[]; errors=[]; blocked=[]; fixture=None
def emit_image(path):
    b64=base64.b64encode(path.read_bytes()).decode()
    for i in range(0,len(b64),3000):print("R151_IMAGE "+path.name+" "+str(i//3000)+" "+b64[i:i+3000],flush=True)
def contact(names,name):
    pics=[(x,Image.open(OUT/(x+".png")).convert("RGB")) for x in names if (OUT/(x+".png")).exists()]
    if not pics:return
    w,h=(480,310) if any(p.width>500 for _,p in pics) else (320,620)
    im=Image.new("RGB",(w*3,h*math.ceil(len(pics)/3)),(24,20,20));d=ImageDraw.Draw(im)
    for i,(label,p) in enumerate(pics):
        if p.width>500:p=p.crop((max(0,(p.width-1180)//2),0,min(p.width,(p.width+1180)//2),p.height))
        p.thumbnail((w-12,h-30));x=(i%3)*w;y=(i//3)*h
        im.paste(p,(x+(w-p.width)//2,y+22));d.text((x+8,y+4),label,fill="white")
    path=OUT/(name+".jpg");im.save(path,quality=78,optimize=True);emit_image(path)
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-background-networking"])
    def boot(width,height):
        ctx=browser.new_context(viewport={"width":width,"height":height},service_workers="block",device_scale_factor=1)
        def route(r):
            if r.request.url.startswith(URL):r.continue_()
            else:blocked.append(r.request.url);r.abort()
        ctx.route("**/*",route)
        page=ctx.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL,wait_until="domcontentloaded");page.locator("#btn-enter-game").click(timeout=60000)
        page.wait_for_function("()=>MHGH_State.campaignNativeMode()")
        return ctx,page
    def capture(page,name,screen=None,action=None):
        try:
            if screen:page.evaluate("(s)=>MHGH_App.navigate(s)",screen)
            if action:action()
            page.wait_for_timeout(450)
            page.screenshot(path=str(OUT/(name+".png")),timeout=15000)
            metrics=page.evaluate("""()=>{const shell=document.querySelector('#app-shell'),r=shell.getBoundingClientRect(),active=document.querySelector('#screen-container>.screen.active'),font={},small=[],clipped=[],missing=[];
            function visible(e){const b=e.getBoundingClientRect(),c=getComputedStyle(e);return b.width>0&&b.height>0&&b.bottom>0&&b.top<innerHeight&&b.right>r.left&&b.left<r.right&&c.visibility!=='hidden'&&c.display!=='none'&&!e.closest('.hidden');}
            for(const e of shell.querySelectorAll('*')){
              if(!visible(e))continue;
              const c=getComputedStyle(e),b=e.getBoundingClientRect(),txt=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();
              if(txt){const n=parseFloat(c.fontSize);font[n]=(font[n]||0)+1;if(n<11&&small.length<16)small.push({text:txt.slice(0,85),px:n});
              if(e.scrollWidth>e.clientWidth+3&&e.clientWidth>0&&['hidden','clip','auto','scroll'].includes(c.overflowX)&&clipped.length<24)clipped.push({text:txt.slice(0,90),w:e.clientWidth,scroll:e.scrollWidth,cls:e.className});}
              if(e.tagName==='IMG'&&e.complete&&!e.naturalWidth&&missing.length<20)missing.push(e.getAttribute('src'));
            }
            return {screen:MHGH_App.currentScreen,viewport:[innerWidth,innerHeight],shell:[r.width,r.height],font,small,clipped,missing,buttons:[...shell.querySelectorAll('button')].filter(visible).length,screenScroll:active?[active.clientHeight,active.scrollHeight]:null,header:['hdr-gold','hdr-knb','hdr-food','hdr-power-fnum'].map(id=>{const e=document.getElementById(id);return {id,text:e?.textContent,w:e?.clientWidth,scroll:e?.scrollWidth};})};}""")
            metrics["name"]=name;results.append(metrics)
            print("R151_METRIC "+json.dumps(metrics,ensure_ascii=False),flush=True)
        except Exception as e:
            failures.append({"name":name,"error":str(e)[:500]});print("R14_CAPTURE_FAIL",name,str(e)[:500],flush=True)
    ctx,page=boot(1280,720)
    capture(page,"F01_home_desktop","home")
    capture(page,"F02_heroes","heroes")
    capture(page,"F03_hero_detail",action=lambda:page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])"))
    capture(page,"F04_formation","formation")
    for name,screen in [("F08_treasure","trumps"),("F09_pet","pets"),("F10_gacha","gacha"),("F11_pve","pve")]:
        capture(page,name,screen)
        assert page.evaluate("s=>MHGH_App.currentScreen===s",screen),screen
    capture(page,"F05_campaign","campaign")
    capture(page,"F06_mission",action=lambda:page.locator('[data-native-hub="1001"]').first.click())
    def fresh_battle():
        page.locator('[data-native-mission="1001"]').first.click()
        page.wait_for_function("()=>MHGH_App.battle.running",timeout=30000)
        page.wait_for_timeout(1200)
    capture(page,"F07_combat",action=fresh_battle)
    ctx.close()
    ctx,page=boot(1280,720)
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
    print("R14_FIXTURE "+json.dumps(fixture,ensure_ascii=False),flush=True)
    capture(page,"A02_hero_detail",action=lambda:page.evaluate("()=>MHGH_App.openHeroDetail(MHGH_State.data.squad[0])"))
    assert page.locator(".r143-master").count()==1
    assert page.evaluate("()=>{const b=document.querySelector('#hero-detail-body');return b.scrollHeight<=b.clientHeight+5&&b.querySelectorAll('[data-stat]').length===14}")
    capture(page,"A04_equipment","equip")
    capture(page,"A05_magic",action=lambda:page.locator('[data-eqtab="soul"]').first.click())
    capture(page,"A06_gems",action=lambda:page.locator('[data-eqtab="gem"]').first.click())
    capture(page,"A07_treasure","trumps")
    saved=page.evaluate("()=>JSON.stringify(MHGH_State.data)")
    page.locator('[data-r151-trfilter="owned"]').click()
    assert page.locator('.r151-treasure:not([hidden])').count()==page.evaluate("()=>MHGH_State.data.ownedTrumps.length")
    page.locator('#r151-trump-search').fill('zzzz-no-match')
    assert page.locator('.r151-treasure:not([hidden])').count()==0
    page.locator('#r151-trump-search').fill('')
    capture(page,"A08_treasure_growth",action=lambda:page.locator('[data-r121-trump]').first.click())
    page.evaluate("()=>MHGH_UI.closeModal()")
    assert page.evaluate("()=>JSON.stringify(MHGH_State.data)")==saved
    capture(page,"A09_pet","pets")
    assert page.evaluate("()=>{const b=document.querySelector('#pets-body'),l=b.querySelector('.r151-pet-left').getBoundingClientRect(),r=b.querySelector('.r151-pet-right').getBoundingClientRect();return getComputedStyle(b).display==='grid'&&r.left>=l.right-2&&Math.abs(r.top-l.top)<4}"),"pet two-column layout"
    saved=page.evaluate("()=>JSON.stringify(MHGH_State.data)")
    capture(page,"A10_pet_passive",action=lambda:page.locator('[data-r151-pet-tab="passive"]').click())
    assert page.locator('[data-r122-passive]').first.is_visible()
    capture(page,"A11_pet_ling",action=lambda:page.locator('[data-r151-pet-tab="ling"]').click())
    assert page.locator('[data-act-ls]').first.is_visible()
    page.locator('[data-r151-pet-tab="growth"]').click()
    assert page.evaluate("()=>JSON.stringify(MHGH_State.data)")==saved
    capture(page,"A15_gacha","gacha")
    assert page.locator('[data-pull]').count()==3
    assert page.evaluate("()=>[...document.querySelectorAll('.r151-recruit-hall .gd-door')].every(e=>getComputedStyle(e).visibility==='hidden')")
    page.evaluate("()=>{const S=MHGH_State,p=S.getHeroProg(S.data.squad[0]);p.train.hp=12345;p.train.atk=7654;p.train.def=4321;p.train.rec=2345;S.data.trainDan=123456}")
    capture(page,"A21_train","train")
    assert page.locator('[data-do-train]').count()==3
    capture(page,"A24_pve","pve")
    assert page.locator('.r151-pve-entry img').count()==6
    capture(page,"A26_campaign","campaign")
    assert page.evaluate("()=>document.querySelector('#app-shell').clientWidth===430")
    page.set_viewport_size({"width":430,"height":900})
    for name,screen in [("M01_equip","equip"),("M02_treasure","trumps"),("M03_pet","pets"),("M04_gacha","gacha"),("M05_train","train"),("M06_pve","pve")]:
        capture(page,name,screen)
    ctx.close();browser.close()
server.shutdown()
# Actual native files, not generated reconstructions.
assets=list((ROOT/"assets/orig_ui").glob("*.webp"))
tokens=["bg_main_base","btn_blue","btn_green","btn_yellow_mid","bg_hero_red","chapter_row_bg","home_ico_trangbi","home_ico_baovat","home_ico_linhthu","buff_atk_up","buff_heal","class_1","ico_knb","btn_back"]
chosen=[ROOT/"assets/orig_ui"/(x+".webp") for x in tokens]
chosen=[x for x in chosen if x.exists()]
im=Image.new("RGB",(900,math.ceil(len(chosen)/4)*145),(35,28,25));d=ImageDraw.Draw(im)
for j,path in enumerate(chosen):
    p=Image.open(path).convert("RGBA");p.thumbnail((208,112));x=(j%4)*225;y=(j//4)*145
    im.paste(p,(x+(225-p.width)//2,y),p);d.text((x+5,y+115),path.stem,fill="white")
im.save(OUT/"native_asset_samples.jpg",quality=85);emit_image(OUT/"native_asset_samples.jpg")
for name,group in [
 ("fresh_sheet",["F01_home_desktop","F02_heroes","F03_hero_detail","F04_formation","F05_campaign","F06_mission","F07_combat"]),
 ("fresh_target_sheet",["F08_treasure","F09_pet","F10_gacha","F11_pve"]),
 ("advanced_sheet1",["A02_hero_detail","A04_equipment","A05_magic","A06_gems","A07_treasure","A08_treasure_growth"]),
 ("advanced_sheet2",["A09_pet","A10_pet_passive","A11_pet_ling","A15_gacha","A21_train","A24_pve"]),
 ("mobile_sheet",["M01_equip","M02_treasure","M03_pet","M04_gacha","M05_train","M06_pve"])]:
    contact(group,name)
receipt={"baseline":"1b8cd5a50ca00a06ef13fcade35a7e965aedeaec","screens":results,"failures":failures,"page_errors":errors,"blocked_external":blocked,"advanced_fixture":fixture,"source_samples":[p.name for p in chosen],"scope":"visual review only; fresh and isolated advanced normal saves; no production gameplay changes"}
(OUT/"receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding="utf8")
print("R151_RECEIPT "+json.dumps({"captures":len(results),"failures":failures,"page_errors":errors,"blocked":blocked},ensure_ascii=False),flush=True)
assert len(results)==30 and not failures and not errors and not blocked,(len(results),failures,errors,blocked)
