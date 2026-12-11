"""The secret arcade (opened here as Admin, so no codes are needed): every game except Starlane offers
My player / Classic; in My player the child's character is drawn in the game, in Classic it is not; each game
remembers its look; Starlane opens from its own site (needs the Starlane repo next to this one)."""
from rig import *

async def main(p):
    R = Result('arcade')
    pg = await browser(p, 1300, 900); await open_app(pg); await add_player(pg, 'Mia', exam='iseb', theme='animals')
    await pg.evaluate("(()=>{const o=window.AVH;window.__av={};window.AVH=function(){const r=o.apply(this,arguments);if(r)window.__av[window.__cur]=(window.__av[window.__cur]||0)+1;return r;};})()")
    ids = await pg.evaluate("GAME_LIST.map(g=>g.id)")
    R.check('starlane' in ids and 'retro' in ids and len(ids) == 13, 'the arcade lists 11 games plus Starlane and the Retro Arcade', ids)
    async def play(gid, look):
        await pg.evaluate("(()=>{try{Arcade.close()}catch(e){}})()"); await pg.wait_for_timeout(150)
        await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(300)
        await pg.evaluate(f"document.querySelector('[data-game=\"{gid}\"]').click()"); await pg.wait_for_timeout(150)
        await pg.evaluate(f"(document.querySelector('.arc-themes [data-theme=\"{look}\"]')||{{click(){{}}}}).click()"); await pg.wait_for_timeout(150)
        await pg.evaluate(f"window.__cur='{gid}:{look}'"); await pg.evaluate("document.querySelector('[data-arc=\"start\"]').click()")
        await pg.wait_for_timeout(300)
        for _ in range(6): await pg.keyboard.press(' '); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(900)
    games = [g for g in ids if g not in ('starlane', 'retro')]; noChoice = []
    for gid in games:
        await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(200)
        await pg.evaluate(f"document.querySelector('[data-game=\"{gid}\"]').click()"); await pg.wait_for_timeout(120)
        if await pg.evaluate("document.querySelectorAll('.arc-themes [data-theme]').length") != 2: noChoice.append(gid)
        await play(gid, 'player'); await play(gid, 'classic')
    R.check(not noChoice, 'every game offers 🧍 My player / 👾 Classic', noChoice)
    av = await pg.evaluate("window.__av")
    own = ['invaders', 'ladder']   # these two draw the character with their own code (the original My player games)
    mine = [g for g in games if g not in own and not av.get(f'{g}:player')]
    R.check(not mine, "My player draws the child's character in every game", mine or f'{len(games)-len(own)} games via the shared drawer, plus Invaders and Ladder Dash')
    classic = [g for g in games if g != 'invaders' and av.get(f'{g}:classic')]
    R.check(not classic, 'Classic leaves the character out', classic)
    looks = await pg.evaluate("stats.arcade.looks||{}")
    R.check(all(v == 'classic' for k, v in looks.items()), 'each game remembers its own look', looks)
    await pg.evaluate("(()=>{try{Arcade.close()}catch(e){}})()")
    if HAS_STARLANE:
        await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-game=\"starlane\"]').click()"); await pg.wait_for_timeout(150)
        R.check(await pg.evaluate("document.querySelectorAll('.arc-themes [data-theme]').length") == 0, 'Starlane has no look choice')
        await pg.evaluate("document.querySelector('[data-arc=\"start\"]').click()")
        ok = await until(pg, "(()=>{const f=document.querySelector('#slRemote iframe');try{return f&&f.contentWindow.StarlaneSite&&f.contentWindow.StarlaneSite.ready}catch(e){return false}})()", 20000)
        R.check(bool(ok), 'Starlane opens from its own site inside the arcade')
        R.skip('the rest of the Starlane bridge', 'tested in the Starlane repo (tests/test_bridge.py)')
    else: R.skip('Starlane opens from its own site', 'Starlane repo not found next to ApolloMaths')
    # the Retro Arcade (its own site, original + AI-enhanced games); grown-ups can hide the AI's versions
    R.check(await pg.evaluate("(()=>{const s=JSON.parse(JSON.stringify(stats));s.arcade.settings.retroAI=false;cleanArcade(s);const a=s.arcade.settings.retroAI;s.arcade.settings={};cleanArcade(s);return [a,s.arcade.settings.retroAI];})()") == [False, True],
            'the AI-enhanced switch is kept when saved, and on by default')
    if HAS_RETRO:
        RF = "document.querySelector('#raRemote iframe').contentWindow"
        async def open_retro():
            await pg.evaluate("(()=>{try{Arcade.close()}catch(e){}})()"); await pg.wait_for_timeout(150)
            await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelector('[data-game=\"retro\"]').click()"); await pg.wait_for_timeout(150)
            R.check(await pg.evaluate("document.querySelectorAll('.arc-themes [data-theme]').length") == 0, 'the Retro Arcade has no look choice')
            await pg.evaluate("document.querySelector('[data-arc=\"start\"]').click()")
            return await until(pg, f"(()=>{{try{{return {RF}.ARCADE_HOME.ready}}catch(e){{return false}}}})()", 20000)
        R.check(bool(await open_retro()), 'the Retro Arcade opens from its own site inside the arcade')
        st = await pg.evaluate(f"(()=>{{const w={RF};return{{hosted:w.ARCADE_HOME.hosted,ai:w.document.querySelectorAll('.acts a.ai').length,back:!w.document.getElementById('hostBack').hidden}}}})()")
        R.check(st['hosted'] and st['back'] and st['ai'] > 0, 'it knows it is inside ApolloMaths, shows ◀ Back and the AI versions (admin)', st)
        await pg.evaluate(f"{RF}.document.getElementById('hostBack').click()"); await pg.wait_for_timeout(300)
        R.check(await pg.evaluate("!document.getElementById('raRemote')&&Arcade.status().view==='menu'"), '◀ Back returns to the arcade menu')
        # a child whose grown-ups switched the AI versions off sees only the originals
        await pg.evaluate("(()=>{stats.arcade.settings.retroAI=false;})()")
        await pg.evaluate("(()=>{try{Arcade.close()}catch(e){}})()")
        await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-game=\"retro\"]').click()"); await pg.wait_for_timeout(150)
        allow = await pg.evaluate("(()=>{document.querySelector('[data-arc=\"start\"]').click();return window.RetroHost&&window.RetroHost.allowAI})()")
        R.check(allow is True, 'admin play always allows the AI versions')
        await pg.evaluate("(()=>{try{Arcade.close()}catch(e){}})()"); await pg.wait_for_timeout(200)
        await pg.evaluate("(()=>{window.RetroHost={version:1,allowAI:false,exit(){}};const o=document.createElement('div');o.id='raTest';o.innerHTML='<iframe id=\"raT\" style=\"width:1000px;height:700px\" src=\"../RetroArcade/\"></iframe>';document.body.appendChild(o);return 1})()")
        await until(pg, "(()=>{try{return document.getElementById('raT').contentWindow.ARCADE_HOME.ready}catch(e){return false}})()", 15000)
        n = await pg.evaluate("(()=>{const d=document.getElementById('raT').contentWindow.document;return [d.querySelectorAll('.acts a.ai').length,d.querySelectorAll('.tile').length]})()")
        R.check(n[0] == 0 and n[1] >= 11, 'with the switch off, only the original games show', n)
        await pg.evaluate("(()=>{document.getElementById('raTest').remove();window.RetroHost=null;stats.arcade.settings.retroAI=true;})()")
    else: R.skip('the Retro Arcade opens from its own site', 'RetroArcade repo (with play.html) not found next to ApolloMaths')
    R.check(not pg.errors, 'no page errors', pg.errors[:3]); await pg.close_all(); return R

if __name__ == '__main__': run(main)
