"""R8.1 targeted acceptance, real browser transactions and isolated fixtures."""
import json, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/"game"
native=json.loads((root/"assets/data/native_items_r81.json").read_text())
assert [len(native[k]) for k in ["equipment","trumps","lingshou","gems","magic","pets"]]==[119,243,95,165,25,21]
assert len(native["icons"])==647 and len(native["upgrades"])==114
import hashlib
for i in native["icons"]:
    b=(root/"assets/items/native"/(str(i["id"])+".png")).read_bytes()
    assert b.startswith(b"\x89PNG\r\n\x1a\n") and hashlib.sha256(b).hexdigest()==i["sha256"]
server=ThreadingHTTPServer(("127.0.0.1",8765),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url="http://127.0.0.1:8765/"
cases=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    ctx=browser.new_context(viewport={"width":375,"height":812},service_workers="block")
    ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page=ctx.new_page(); errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    def ev(js):return page.evaluate(js)
    def click(s):page.locator(s).first.click()
    def nav(s):page.evaluate("(s)=>MHGH_App.navigate(s)",s)
    def boot(s=""):
        page.goto(url+s,wait_until="domcontentloaded")
        page.locator("#btn-enter-game").click(timeout=60000)
    def test(name,fn):
        try:
            d=fn();cases.append({"case":name,"status":"PASS","detail":d})
        except Exception as e:cases.append({"case":name,"status":"FAIL","detail":str(e)[:800]})
        print(json.dumps(cases[-1],ensure_ascii=False),flush=True)
        ev("()=>MHGH_UI.closeModal()")
    boot()
    def fresh():
        assert ev("()=>MHGH_State.nativeMode() && MHGH_State.data.gold===0 && MHGH_State.equipmentCatalog().length===119")
        assert ev("()=>MHGH_State.equipmentSlots().length===5")
        assert ev("()=>MHGH_State.findEquipment('ne_1127').slot==='helm'&&MHGH_State.findEquipment('ne_1128').slot==='weapon'&&MHGH_State.findEquipment('ne_1129').slot==='armor'&&MHGH_State.findEquipment('ne_1130').slot==='belt'&&MHGH_State.findEquipment('ne_1131').slot==='shoe'")
    test("fresh_and_canonical_parts",fresh)
    def campaign():
        ev("()=>{MHGH_State.data.settings.autoBattle=true;MHGH_State.data.settings.speed=3;MHGH_State.save()}")
        nav("campaign")
        for i in [1,2]:
            click('[data-stage-id="'+str(i)+'"]');click("#btn-launch-stage")
            page.locator("#btn-end-done").wait_for(state="visible",timeout=120000)
            assert ev("()=>MHGH_State.data.campaign.maxStage")>=i+1
            click("#btn-end-done")
        return ev("()=>{const d=MHGH_State.data;if(!d.ownedEquip.includes('ne_1011')||d.nativeMaterials[3001]!==10)throw Error(JSON.stringify(d.nativeMaterials));return {gear:d.ownedEquip,materials:d.nativeMaterials,stage:d.campaign.maxStage}}")
    test("fresh_actual_first_two_hubs",campaign)
    # Isolated advanced transaction fixture; not a claim that a fresh save reaches level 40.
    ev("""()=>{const S=MHGH_State;S.data.playerLv=40;S.data.gold=100000;S.data.ownedEquip=['ne_1011'];S.data.nativeGearLevels={'ne_1011':0};S.data.nativeMaterials={'3001':10,'3006':10};S.save();MHGH_GearInv.selectedHeroId=S.data.squad[0];MHGH_GearInv.selectedSlot='weapon';MHGH_GearInv.eqTab='str'}""")
    def equip():
        nav("equip")
        assert page.locator("[data-eq-sl]").count()==5
        click("#btn-eq-swap");assert page.locator("[data-pick-eq]").count()==1
        click('[data-pick-eq="ne_1011"]')
        old=ev("()=>MHGH_State.data.gold")
        click("#btn-eq-up1")
        assert ev("()=>MHGH_State.nativeLevel('ne_1011')")==1
        assert old-ev("()=>MHGH_State.data.gold")==112
        assert ev("()=>MHGH_State.nativeValue(MHGH_State.findEquipment('ne_1011'))")==105
        assert ev("()=>{const S=MHGH_State,h=S.data.squad[1];return !S.equipNative(h,'weapon','ne_1011')&&!S.equipNative(h,'helm','ne_1127')}")
    test("native_equip_strength_cost_and_ownership",equip)
    def tier():
        click("#btn-eq-up5")
        assert ev("()=>MHGH_State.nativeLevel('ne_1011')")==6
        click("#btn-native-upgrade")
        assert ev("()=>{const S=MHGH_State,d=S.data;return !d.ownedEquip.includes('ne_1011')&&d.ownedEquip.includes('ne_1012')&&d.nativeGearLevels.ne_1012===6&&d.nativeMaterials[3001]===9&&d.nativeMaterials[3006]===9&&S.getHeroProg(d.squad[0]).equip.weapon==='ne_1012'}")
        return ev("()=>MHGH_State.nativeValue(MHGH_State.findEquipment('ne_1012'))")
    test("native_recipe_atomic_upgrade",tier)
    def gem():
        ev("()=>{const S=MHGH_State;S.addNativeGem('gem_10001');S.addNativeGem('gem_10001');S.addNativeGem('gem_10001');S.save();MHGH_GearInv.bagTab='gems';MHGH_GearInv.selectedBagKey='gem_10001'}")
        nav("bag");click("#btn-native-compose")
        assert ev("()=>MHGH_State.data.nativeGemCounts.gem_10001===0&&MHGH_State.data.nativeGemCounts.gem_10002===1")
        ev("()=>{MHGH_GearInv.eqTab='gem';MHGH_GearInv.selectedSlot='weapon'}")
        nav("equip");click('[data-native-gem="gem_10002"]')
        assert ev("()=>{const S=MHGH_State;return S.getHeroProg(S.data.squad[0]).eqGems.weapon==='gem_10002'&&S.nativeGemUsed('gem_10002')===1&&!S.composeNativeGem('gem_10002')}")
    test("three_to_one_gem_and_socket",gem)
    def save():
        old=ev("()=>JSON.stringify({g:MHGH_State.data.ownedEquip,l:MHGH_State.data.nativeGearLevels,m:MHGH_State.data.nativeMaterials,gem:MHGH_State.data.nativeGemCounts})")
        boot()
        assert ev("()=>JSON.stringify({g:MHGH_State.data.ownedEquip,l:MHGH_State.data.nativeGearLevels,m:MHGH_State.data.nativeMaterials,gem:MHGH_State.data.nativeGemCounts})")==old
        boot("?mode=demo")
        assert ev("()=>!MHGH_State.nativeMode()&&MHGH_State.equipmentCatalog().length===24&&MHGH_State.data.gold===888888")
        boot()
        assert ev("()=>MHGH_State.nativeMode()&&MHGH_State.data.ownedEquip.includes('ne_1012')")
    test("native_save_and_demo_isolation",save)
    page.screenshot(path="r81-home.png")
    nav("equip");page.screenshot(path="r81-equip.png")
    browser.close()
server.shutdown()
receipt={"cases":cases,"page_errors":errors,"scope":"fresh first two hubs; advanced isolated gear/gem fixture; no full campaign or service-worker acceptance"}
Path("r81-receipt.json").write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps(receipt,ensure_ascii=False))
assert not errors and all(c["status"]=="PASS" for c in cases)
