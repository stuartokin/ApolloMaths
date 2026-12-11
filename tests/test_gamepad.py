"""Game controller in the built-in arcade (11 Dec 2026): a simulated pad (navigator.getGamepads is replaced before
the page loads). In the menu the D-pad puts a yellow box on a button and moves it, A presses it; in a game the stick
moves, A fires and START pauses; a button still held from the menu does nothing in the game until it is let go;
on the end card A plays again. Starlane and the Retro Arcade read the controller themselves (their own repos test it)."""
from rig import *

PAD = """(()=>{const B=n=>Array.from({length:n},()=>({pressed:false,value:0,touched:false}));
 window.__gp={id:'Rig pad (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:B(17),timestamp:0};
 navigator.getGamepads=()=>[window.__gp,null,null,null];})()"""

async def press(pg, i, hold=160):
    await pg.evaluate(f"(()=>{{const b=__gp.buttons[{i}];b.pressed=true;b.value=1;}})()"); await pg.wait_for_timeout(hold)
    await pg.evaluate(f"(()=>{{const b=__gp.buttons[{i}];b.pressed=false;b.value=0;}})()"); await pg.wait_for_timeout(160)

async def main(p):
    R = Result('gamepad')
    pg = await browser(p, 1300, 900); await pg.context.add_init_script(PAD)
    await open_app(pg); await add_player(pg, 'Mia', exam='iseb', theme='animals')
    await pg.evaluate("Arcade.open({admin:true})"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-game=\"invaders\"]').click()"); await pg.wait_for_timeout(200)
    await press(pg, 13)
    f0 = await pg.evaluate("Arcade._pad().focus")
    R.check(f0 == 'a:start', 'the first D-pad press puts the box on ▶️ Play', f0)
    R.check(await pg.evaluate("!!document.querySelector('#arcade .arc-padfocus')"), 'the box is drawn on the button')
    path = []
    for b in (12, 12, 15):
        await press(pg, b); path.append(await pg.evaluate("Arcade._pad().focus"))
    R.check(all(x and x.startswith('g:') for x in path[1:]) and len(set(path)) == 3, 'up and right move the box over the games', path)
    await press(pg, 0); await pg.wait_for_timeout(200)
    chosen = await pg.evaluate("stats.arcade.game")
    R.check('g:' + chosen == path[-1], 'A picks the game under the box', [chosen, path[-1]])
    R.check(await pg.evaluate("Arcade._pad().focus") == path[-1] and await pg.evaluate("!!document.querySelector('#arcade .arc-padfocus')"),
            'the box stays on the same game after the menu redraws')
    # start Invaders with A on Play, holding A: it must not fire until let go
    await pg.evaluate("document.querySelector('[data-game=\"invaders\"]').click()"); await pg.wait_for_timeout(200)
    for _ in range(10):   # down to the buttons under the games, then left to ▶️ Play
        fo = await pg.evaluate("Arcade._pad().focus")
        if fo == 'a:start': break
        await press(pg, 14 if fo.startswith('a:') else 13)
    await pg.evaluate("(()=>{const b=__gp.buttons[0];b.pressed=true;b.value=1;})()"); await pg.wait_for_timeout(400)
    R.check(await pg.evaluate("Arcade.status().view") == 'game', 'A on ▶️ Play starts the game')
    R.check(await pg.evaluate("!Arcade._pad().gp.f"), 'A still held from the menu does not fire')
    await pg.evaluate("(()=>{const b=__gp.buttons[0];b.pressed=false;b.value=0;})()"); await pg.wait_for_timeout(200)
    await pg.evaluate("(()=>{const b=__gp.buttons[0];b.pressed=true;b.value=1;__gp.axes=[0.9,0,0,0];})()"); await pg.wait_for_timeout(200)
    st = await pg.evaluate("Arcade._pad().gp")
    R.check(st.get('f') and st.get('r') and not st.get('l'), 'in the game A fires and the stick moves right', st)
    await pg.evaluate("(()=>{const b=__gp.buttons[0];b.pressed=false;b.value=0;__gp.axes=[0,0,0,0];})()"); await pg.wait_for_timeout(150)
    await press(pg, 9); p1 = await pg.evaluate("Arcade._pad().paused")
    await press(pg, 9); p2 = await pg.evaluate("Arcade._pad().paused")
    R.check(p1 is True and p2 is False, 'START pauses and carries on', [p1, p2])
    await pg.evaluate("document.querySelector('[data-arc=\"quit\"]').click()"); await pg.wait_for_timeout(300)
    R.check(await pg.evaluate("Arcade.status().view") == 'over', 'the end card shows after Stop')
    await press(pg, 0); await pg.wait_for_timeout(300)
    R.check(await pg.evaluate("Arcade.status().view") == 'game', 'A on the end card plays again')
    await pg.evaluate("Arcade.close()")
    R.check(not pg.errors, 'no page errors', pg.errors[:3]); await pg.close_all(); return R

if __name__ == '__main__': run(main)
