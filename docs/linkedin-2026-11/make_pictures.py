"""Scripted 'What's new' demo of Apollo's Maths Missions for the hub card (silent, captioned)."""
import sys, json, time, asyncio, pathlib, subprocess
sys.path.insert(0, '/home/user/ApolloMaths/tests')
from rig import serve, add_player, close_dialogs, until
from playwright.async_api import async_playwright
W, H = 1600, 900
INIT = """
sessionStorage.setItem('am-skip-picker','1');
window.addEventListener('DOMContentLoaded',()=>{
 const st=document.createElement('style');st.textContent=`#toast{display:none!important}
 #demoCur{position:fixed;z-index:2147483647;width:26px;height:26px;margin:-4px 0 0 -4px;pointer-events:none;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid #111;box-shadow:0 0 0 2px #fff;transition:transform .12s}
 #demoCur.down{transform:scale(.7)}
 #demoCap{position:fixed;z-index:2147483646;left:50%;bottom:36px;transform:translateX(-50%);max-width:1200px;padding:16px 28px;border-radius:18px;background:rgba(10,12,28,.88);color:#fff;font:700 30px/1.3 Inter,system-ui,sans-serif;text-align:center;box-shadow:0 10px 30px #0006;opacity:0;transition:opacity .35s}
 #demoCap.on{opacity:1}
 #demoCard{position:fixed;inset:0;z-index:2147483645;display:none;align-items:center;justify-content:center;flex-direction:column;gap:18px;background:rgba(10,12,28,.94);color:#fff;font-family:Inter,system-ui,sans-serif;text-align:center;padding:40px}
 #demoCard.on{display:flex}#demoCard h1{font-size:64px;margin:0;letter-spacing:-1.5px}#demoCard p{font-size:32px;margin:0;max-width:1200px;line-height:1.35;color:#d9dcf0}#demoCard .warn{color:#ffd166;font-weight:800}`;
 document.head.appendChild(st);
 const c=document.createElement('div');c.id='demoCur';document.body.appendChild(c);
 const cap=document.createElement('div');cap.id='demoCap';document.body.appendChild(cap);
 const card=document.createElement('div');card.id='demoCard';document.body.appendChild(card);
 document.addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px';},true);
 document.addEventListener('mousedown',()=>c.classList.add('down'),true);document.addEventListener('mouseup',()=>c.classList.remove('down'),true);
 window.demoCap=t=>{cap.innerHTML=t;cap.classList.toggle('on',!!t);};
 window.demoCard=h=>{card.innerHTML=h||'';card.classList.toggle('on',!!h);};
});
"""

async def glide(pg, sel, click=True, dy=0):
    loc = pg.locator(sel).first
    await loc.scroll_into_view_if_needed()
    b = await loc.bounding_box()
    x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2 + dy
    await pg.mouse.move(x, y, steps=18); await pg.wait_for_timeout(250)
    if click: await pg.mouse.click(x, y)


O = pathlib.Path(__file__).parent
S = 1000
H = 860
CAPS = {}
async def main():
    base = serve()
    async with async_playwright() as p:
        br = await p.chromium.launch()
        ctx = await br.new_context(viewport={'width': S, 'height': S})
        pg = await ctx.new_page()
        await pg.goto(f'{base}/ApolloMaths/index.html'); await pg.evaluate('localStorage.clear();sessionStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1500)
        kids = [('Ella', 'y1', 'animals'), ('Sam', 'ks2sats', 'space'), ('Jo', 'gcse_aqa', 'hb:music')]
        for n, ex, th in kids:
            await add_player(pg, n, exam=ex, theme=th); await pg.wait_for_timeout(800); await close_dialogs(pg)
            if n == 'Jo': await pg.evaluate("stats.points=1400;save(false)"); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("Object.fromEntries(Storage.profiles().map(p=>[p.name,p.id]))")
        state = await ctx.storage_state(); await ctx.close()
        rctx = await br.new_context(viewport={'width': S, 'height': H}, device_scale_factor=2, storage_state=state)
        await rctx.add_init_script(INIT)
        async def page(who):
            pg = await rctx.new_page(); await pg.goto(f'{base}/ApolloMaths/index.html'); await pg.wait_for_timeout(600)
            await pg.evaluate(f"Storage.setActive({json.dumps(ids[who])})"); await pg.reload(); await pg.wait_for_timeout(2200)
            await close_dialogs(pg); await pg.wait_for_timeout(300); await close_dialogs(pg)
            await pg.evaluate("document.getElementById('demoCur').style.display='none';const st=document.createElement('style');st.textContent='#sSave,#sSaveMini,.save-ribbon,#saveBar{display:none!important}';document.head.appendChild(st)")
            return pg
        async def cap(pg, t): CAPS['cur'] = t
        async def shot(pg, name): await pg.wait_for_timeout(500); await pg.screenshot(path=str(O / f'raw-{name}.png')); CAPS[name] = CAPS.get('cur', ''); CAPS['cur'] = ''
        # 1 cover
        pg = await page('Jo')
        await pg.evaluate("demoCard('<h1>Apollo’s Maths Missions</h1><p>Now <b>Year 1 to GCSE</b>: SATs, the times-tables check, every GCSE board, and a grown-up look for teenagers</p><p class=\"warn\">Brand new and not yet tested with children. Testers wanted!</p><p><b>horizonqltd.com/ApolloMaths</b></p>')")
        await pg.set_viewport_size({'width': S, 'height': S}); await shot(pg, '1-cover'); await pg.close()
        # 2 Year 1
        pg = await page('Ella')
        await pg.evaluate("Hub.show('practise');chosenTopic='ks1_measure';setMode('training');restartSession()"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{for(let i=0;i<200;i++){done=true;finished=false;matchDone=0;newQuestion();if(current.generator===3)break;}})()"); await close_dialogs(pg)
        await pg.evaluate("document.getElementById('question').scrollIntoView({block:'start'});window.scrollBy(0,-140)")
        await cap(pg, 'Years 1–2: picture questions to tap, read aloud'); await shot(pg, '2-year1'); await pg.close()
        # 3 SATs
        pg = await page('Sam')
        await pg.evaluate("Hub.show('mock')"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-mode=\"mock\"]').click()"); await pg.wait_for_timeout(400); await close_dialogs(pg)
        await pg.evaluate("document.querySelector('#paperPick [data-paper=\"1\"]').click()"); await pg.wait_for_timeout(800); await close_dialogs(pg)
        await pg.evaluate("document.getElementById('mission').scrollIntoView({block:'start'});window.scrollBy(0,-110)")
        await cap(pg, 'KS2 SATs: arithmetic and reasoning papers, in marks'); await shot(pg, '3-sats'); await pg.close()
        # 4 GCSE
        pg = await page('Jo'); await until(pg, "!!window.katex", 8000)
        await pg.evaluate("Hub.show('practise');chosenTopic='gcse_algebra';setMode('training');restartSession()"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{for(let i=0;i<300;i++){done=true;finished=false;matchDone=0;newQuestion();if(current.generator===2)break;}})()"); await close_dialogs(pg)
        await pg.evaluate("window.scrollTo(0,0)")
        await cap(pg, 'GCSE: every board, Foundation and Higher'); await shot(pg, '4-gcse')
        # 5 light theme
        await pg.evaluate("document.getElementById('snTheme').click()"); await pg.wait_for_timeout(600)
        await cap(pg, 'Night study, or a light theme'); await shot(pg, '5-light')
        await pg.evaluate("document.getElementById('snTheme').click()"); await pg.wait_for_timeout(400)
        # 6 Customise
        await cap(pg, 'Customise: grown-up outfits and desk set-ups, earned with XP'); await pg.evaluate("Senior.open('outfits')"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#snShop [data-ask=sn_bomber]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#snShop [data-buy=sn_bomber]').click()"); await pg.wait_for_timeout(600)
        await shot(pg, '6-customise'); await pg.close()
        await rctx.close(); await br.close()
    json.dump(CAPS, open(O / 'caps.json', 'w'))
asyncio.run(main())

# ---- caption band: dark navy band, Inter Bold, thin yellow line; saved as 1600 x 1600 JPEGs ----
from PIL import Image, ImageDraw, ImageFont
caps = json.load(open(O / 'caps.json')); fp = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
for name, t in caps.items():
    if name == 'cur': continue
    im = Image.open(O / f'raw-{name}.png').convert('RGB')
    if not t: im.resize((1600, 1600)).save(O / f'{name}.jpg', quality=90); continue
    W = im.width; band = 2000 - im.height; out = Image.new('RGB', (W, 2000), (14, 16, 36)); out.paste(im, (0, band)); d = ImageDraw.Draw(out)
    size = 76; f = ImageFont.truetype(fp, size)
    while d.textlength(t, font=f) > W - 120 and size > 40: size -= 2; f = ImageFont.truetype(fp, size)
    d.text(((W - d.textlength(t, font=f)) / 2, band / 2 - size * 0.62), t, font=f, fill=(255, 255, 255)); d.rectangle([0, band - 8, W, band], fill=(255, 209, 102))
    out.resize((1600, 1600)).save(O / f'{name}.jpg', quality=90)
