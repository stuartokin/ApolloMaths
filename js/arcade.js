'use strict';
// PRESENTATION + INTERACTION: the hidden arcade shell — game picker, shared time limits, controls, scores.
// The games themselves are in js/games.js (all original). Admin play is unlimited and not counted.
let arcadeOpen=false;
// Starlane Trader now lives on its own site (stuartokin.github.io/Starlane); the arcade lists it and opens it there.
if(typeof GAME_LIST!=='undefined'&&!GAME_LIST.some(g=>g.id==='starlane'))GAME_LIST.push({id:'starlane',name:'Starlane Trader',icon:'🪐',desc:'Trade, fight and explore a whole galaxy. Your career is saved!',two:'none'});
if(typeof GAMES!=='undefined'&&!GAMES.starlane)GAMES.starlane=()=>null;
// Retro Arcade (stuartokin.github.io/RetroArcade): the original and AI-enhanced retro games, and any the AI adds later.
if(typeof GAME_LIST!=='undefined'&&!GAME_LIST.some(g=>g.id==='retro'))GAME_LIST.push({id:'retro',name:'Retro Arcade',icon:'👾',desc:'Original and AI-enhanced retro games. New ones appear over time!',two:'none'});
if(typeof GAMES!=='undefined'&&!GAMES.retro)GAMES.retro=()=>null;
const Arcade=(()=>{
 let sess=null,mp=null,keysP=[{},{}],latchP=[{},{}],padP=[{},{}],latch={},cv,ctx,raf=0,view='menu',admin=false,cap=0,played=0,last=0,paused=false,keys={},pad={l:false,r:false,u:false,d:false,f:false},game=null,gameId='invaders',avImg=null,ac=null;
 const dlg=()=>get('arcade');
 const hsKey=()=>gameId==='invaders'?stats.arcade.theme:gameId;
 const lookOf=id=>id==='invaders'?(stats.arcade.theme==='classic'?'classic':'player'):((stats.arcade.looks||{})[id]==='classic'?'classic':'player');
 const setLook=(id,v)=>{if(id==='invaders')stats.arcade.theme=v;else{stats.arcade.looks=stats.arcade.looks&&typeof stats.arcade.looks==='object'?stats.arcade.looks:{};stats.arcade.looks[id]=v;}};
 function beep(f,d=.08,type='square',vol=.04,slide=0){if(stats.arcade.mute)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),gn=ac.createGain();o.type=type;o.frequency.value=f;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(40,f*slide),ac.currentTime+d);gn.gain.value=vol;gn.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(gn).connect(ac.destination);o.start();o.stop(ac.currentTime+d);}catch(e){}}
 const fmt=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
 // A quick tap (pressed and released between two frames) is remembered until the game has seen it.
 const KEYMAP={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d',' ':'f',Enter:'f',b:'b',B:'b',x:'b',X:'b',Shift:'b'};
 const inp=()=>({l:!!(keys.ArrowLeft||keys.a||keys.A||pad.l||latch.l||gp.l),r:!!(keys.ArrowRight||keys.d||keys.D||pad.r||latch.r||gp.r),u:!!(keys.ArrowUp||keys.w||keys.W||pad.u||latch.u||gp.u),d:!!(keys.ArrowDown||keys.s||keys.S||pad.d||latch.d||gp.d),f:!!(keys[' ']||keys.Enter||pad.f||latch.f||gp.f),b:!!(keys.b||keys.B||keys.x||keys.X||keys.Shift||pad.b||latch.b||gp.b)});
 // Two players at once: P1 = W A S D + Space (Q = extra), P2 = arrow keys + Enter (Shift = extra). Each has their own touch buttons too.
 const K2={w:[0,'u'],W:[0,'u'],a:[0,'l'],A:[0,'l'],s:[0,'d'],S:[0,'d'],d:[0,'r'],D:[0,'r'],' ':[0,'f'],q:[0,'b'],Q:[0,'b'],ArrowUp:[1,'u'],ArrowLeft:[1,'l'],ArrowDown:[1,'d'],ArrowRight:[1,'r'],Enter:[1,'f'],Shift:[1,'b'],'/':[1,'b']};
 const inpP=i=>{const k=keysP[i],p=padP[i],l=latchP[i],g=gpP[i]||{};return{l:!!(k.l||p.l||l.l||g.l),r:!!(k.r||p.r||l.r||g.r),u:!!(k.u||p.u||l.u||g.u),d:!!(k.d||p.d||l.d||g.d),f:!!(k.f||p.f||l.f||g.f),b:!!(k.b||p.b||l.b||g.b)};};
 const sim2=()=>mp&&mp.mode==='sim';
 const modeOf=id=>{const t=(GAME_LIST.find(g=>g.id===id)||{}).two;return t==='sim'?'sim':t==='none'?'none':'turns';};
 // Top-5 high-score table per game (names and dates), saved with the player's progress.
 function recordTable(key,name,score){if(!(score>0))return;const T=(stats.arcade.tables[key] ||= []);T.push({n:String(name||'Player').slice(0,16),s:score,d:dayKey()});T.sort((a,b)=>b.s-a.s);T.length=Math.min(T.length,5);if(score>(stats.arcade.high[key]||0))stats.arcade.high[key]=score;}
 function tableHTML(key,mark){const T=stats.arcade.tables[key]||[];if(!T.length)return'';return `<table class="arc-hs"><thead><tr><th>#</th><th>Name</th><th>Score</th><th>Date</th></tr></thead><tbody>${T.map((r,i)=>`<tr class="${mark&&mark.some(m=>m.n===r.n&&m.s===r.s)?'me':''}"><td>${i+1}</td><td>${esc(r.n)}</td><td>${r.s.toLocaleString('en-GB')}</td><td>${new Date(r.d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</td></tr>`).join('')}</tbody></table>`;}
 // Sound helpers for the games: white-noise bursts (explosions) and a continuous engine tone.
 let nbuf=null,eng=null;
 function noise(d=.3,vol=.08,freq=1200){if(stats.arcade.mute)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(!nbuf){nbuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=nbuf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;}
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nbuf;f.type='lowpass';f.frequency.value=freq;g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);s.connect(f).connect(g).connect(ac.destination);s.start();s.stop(ac.currentTime+d);}catch(e){}}
 const engine={set(freq,vol=.03){if(stats.arcade.mute){this.stop();return;}try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(!eng){const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.connect(g).connect(ac.destination);g.gain.value=0;o.start();eng={o,g};}eng.o.frequency.setTargetAtTime(freq,ac.currentTime,.05);eng.g.gain.setTargetAtTime(vol,ac.currentTime,.05);}catch(e){}},stop(){if(eng){try{eng.g.gain.value=0;eng.o.stop();}catch(e){}eng=null;}}};
 function hud(){const tm=`<span class="${!admin&&cap-played<60?'arc-low':''}">⏱️ <b>${admin?'∞':fmt(cap-played)}</b></span>`;
  if(sim2()){get('arcHud').innerHTML=mp.names.map((n,i)=>`<span class="hp${i+1}">${esc(n)} <b>${(game.scores[i]||0).toLocaleString('en-GB')}</b> ${'❤️'.repeat(Math.max(0,Math.min(5,(game.livesArr||[])[i]||0)))}</span>`).join('')+tm;return;}
  if(mp){get('arcHud').innerHTML=`<span class="hp${mp.turn}">🎮 ${esc(mp.names[mp.turn-1])}</span><span>Score <b>${game.score.toLocaleString('en-GB')}</b></span>${mp.turn===2?`<span>(${esc(mp.names[0])}: ${(mp.scores[0]||0).toLocaleString('en-GB')})</span>`:''}<span>${'❤️'.repeat(Math.max(0,Math.min(6,game.lives)))||'💔'}</span>`+tm;return;}
  get('arcHud').innerHTML=`<span>Score <b>${game.score.toLocaleString('en-GB')}</b></span><span>${game.levelName} <b>${game.level}</b></span><span>${'❤️'.repeat(Math.max(0,Math.min(6,game.lives)))||'💔'}</span><span class="${!admin&&cap-played<60?'arc-low':''}">⏱️ <b>${admin?'∞':fmt(cap-played)}</b></span>`;}
 // ---- game controller (Dec 2026): standard-mapping pads through the Gamepad API ----
 // Games: left stick or D-pad moves, A fires, B / X / Y = the extra button, START pauses (two players at once: one
 // pad each). Menus and cards: D-pad or stick moves a yellow box over the buttons, A presses, B = back.
 // Starlane and the Retro Arcade read the controller themselves (view 'remote'), so this stays out of their way.
 let gp={},gpP=[{},{}],gpPrev=[[],[]],gpBlock=[new Set(),new Set()],gpView='',gpRaf=0,gpFocus=null,gpRep={k:'',t:0};
 function gpRead(){try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(p=>p&&p.connected);}catch(e){return[];}}
 function gpState(p){const B=i=>!!(p.buttons[i]&&(p.buttons[i].pressed||p.buttons[i].value>.5)),ax=i=>+p.axes[i]||0,dz=.45;
  return{l:B(14)||ax(0)<-dz,r:B(15)||ax(0)>dz,u:B(12)||ax(1)<-dz,d:B(13)||ax(1)>dz,f:B(0),b:B(1)||B(2)||B(3),start:B(9),btn:p.buttons.map((_,i)=>B(i))};}
 function gpEdges(i,st){const prev=gpPrev[i]||[],blk=gpBlock[i];st.btn.forEach((on,b)=>{if(!on)blk.delete(b);});const e=st.btn.map((on,b)=>on&&!prev[b]&&!blk.has(b));gpPrev[i]=st.btn;return e;}
 function gpGame(){const P=gpRead();gp={};gpP=[{},{}];if(!P.length)return;
  P.slice(0,sim2()?2:1).forEach((p,i)=>{const st=gpState(p),e=gpEdges(i,st),held={};['l','r','u','d','f','b'].forEach(k=>{held[k]=st[k]&&!(k==='f'?gpBlock[i].has(0):k==='b'&&[1,2,3].some(b=>gpBlock[i].has(b)));});
   if(sim2())gpP[i]=held;else gp=held;if(e[9]){if(game&&game.onPause)game.onPause();else{paused=!paused;const b=dlg().querySelector('[data-arc="pause"]');if(b)b.textContent=paused?'▶️ Play':'⏸️ Pause';}}});}
 const gpBtns=()=>[...get('arcBody').querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetParent);
 const gpKey=b=>b.dataset.game?'g:'+b.dataset.game:b.dataset.arc?'a:'+b.dataset.arc:b.dataset.theme?'t:'+b.dataset.theme:b.dataset.pl?'p:'+b.dataset.pl:'x:'+b.textContent.trim().slice(0,20);
 function gpCur(){const L=gpBtns();return gpFocus&&L.find(b=>gpKey(b)===gpFocus)||null;}
 function gpMark(b){dlg().querySelectorAll('.arc-padfocus').forEach(x=>x!==b&&x.classList.remove('arc-padfocus'));if(!b)return;gpFocus=gpKey(b);b.classList.add('arc-padfocus');try{b.focus({preventScroll:true});}catch(e){}b.scrollIntoView({block:'nearest'});}
 const gpDef=L=>L.find(b=>['start','again','turn2'].includes(b.dataset.arc))||L.find(b=>b.classList.contains('primary'))||L[0];
 function gpMove(dx,dy){const L=gpBtns();if(!L.length)return;const cur=gpCur();
  if(!cur){gpMark(gpDef(L));return;}
  const r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bd=1e9;
  for(const b of L){if(b===cur)continue;const q=b.getBoundingClientRect(),x=q.left+q.width/2-cx,y=q.top+q.height/2-cy,along=x*dx+y*dy;if(along<=4)continue;const d=along+2.5*Math.abs(x*dy+y*dx);if(d<bd){bd=d;best=b;}}
  if(best)gpMark(best);}
 function gpMenu(){const P=gpRead();if(!P.length)return;const st=gpState(P[0]),e=gpEdges(0,st),cur=gpCur();
  if(cur&&!cur.classList.contains('arc-padfocus'))gpMark(cur);
  const dir=st.l?'l':st.r?'r':st.u?'u':st.d?'d':'',now=performance.now();
  if(dir&&(dir!==gpRep.k||now>gpRep.t)){gpRep={k:dir,t:now+(dir!==gpRep.k?380:150)};gpMove(dir==='l'?-1:dir==='r'?1:0,dir==='u'?-1:dir==='d'?1:0);}else if(!dir)gpRep={k:'',t:0};
  if(e[0]){const b=gpCur()||gpDef(gpBtns());if(b){gpMark(b);b.click();}}
  else if(e[1]){const b=dlg().querySelector('[data-arc="menu"]');if(b)b.click();}}
 function gpLoop(){gpRaf=0;if(!arcadeOpen)return;
  if(view!==gpView){if(gpView)gpFocus=null;gpView=view;gpRead().slice(0,2).forEach((p,i)=>{gpBlock[i]=new Set(gpState(p).btn.map((on,b)=>on?b:-1).filter(b=>b>=0));gpPrev[i]=[];});if(view!=='game'){gp={};gpP=[{},{}];}}
  if(view!=='game'&&view!=='remote'&&document.visibilityState==='visible')gpMenu();
  gpRaf=requestAnimationFrame(gpLoop);}
 function gpStart(){gpView='';gpFocus=null;if(!gpRaf)gpRaf=requestAnimationFrame(gpLoop);}
 function loop(t){if(view!=='game'){raf=0;return;}const dt=Math.min(.05,(t-(last||t))/1000);last=t;gpGame();
  if(!paused&&document.visibilityState==='visible'){if(!game.intro&&!game.paused)played+=dt;if(sim2()){game.update(dt,inpP(0),inpP(1));latchP=[{},{}];}else game.update(dt,inp());latch={};if(game.over){finish('gameover');return;}if(!admin&&played>=cap){finish('time');return;}}
  ctx.save();ctx.scale(cv.width/game.W,cv.height/game.H);game.render(ctx);if(['pinball','blocks'].includes(gameId)&&lookOf(gameId)==='player'&&typeof AVH==='function')AVH({avatar:avImg,themeCol:(getComputedStyle(document.documentElement).getPropertyValue('--red')||'').trim()},ctx,game.W-34,game.H-38,44);
  if(paused){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(0,0,game.W,game.H);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 34px monospace';ctx.fillText('PAUSED',game.W/2,game.H/2);ctx.font='14px monospace';ctx.fillText('Tap ▶ Play or press P',game.W/2,game.H/2+30);}
  ctx.restore();hud();raf=requestAnimationFrame(loop);}
 function card(html){get('arcBody').innerHTML=html;}
 function locked(st){const r=st.reqs.map(q=>`<li class="${q.done?'ok':''}">${q.done?'✅':'⬜'} ${q.label} <small>(${q.unit==='min'?`${Math.min(q.have,q.need)} of ${q.need} min`:`${Math.min(q.have,q.need)}/${q.need}`})</small></li>`).join('');
  const why=st.blocks.length?st.blocks.map(b=>`<p>🔒 ${b}</p>`).join(''):!st.reqsDone?'<p>🔒 Unlock the arcade by doing some maths first:</p>':st.breakLeft?`<p>⏸️ Time for a break! The arcade opens again in <b>${fmt(st.breakLeft)}</b>.</p>`:st.available<30?(st.earned!==null&&st.earned-st.usedDay<st.dayLeft&&st.earned-st.usedDay<st.weekLeft?`<p>⚡ You’ve used the play time you’ve earned. Every ${stats.arcade.settings.earnPer} minutes of maths earns 1 more minute!</p>`:`<p>🏁 That’s all the arcade time for ${st.weekLeft<=st.dayLeft?'this week':'today'}. Well played!</p>`):'';
  card(`<div class="arc-card"><div class="arc-big">🕹️</div><h3>The Secret Arcade</h3>${why}${!st.reqsDone&&!st.blocks.length?`<ul class="arc-reqs">${r}</ul>`:''}<p class="mini">Shhh… keep the secret code to yourself! 🤫</p><button class="primary" data-arc="close" type="button">Back to maths</button></div>`);}
 function menu(st){gameId=stats.arcade.game||'invaders';const H=stats.arcade.high,t=lookOf(gameId);
  card(`<div class="arc-card"><h3>${admin?'🕹️ Arcade (admin — no limits)':'🕹️ You unlocked the Secret Arcade!'}</h3>
   ${admin?'':sess?`<p>⏱️ <b>${fmt(sessLeft())}</b> left in this session.</p>`:`<p>You can play for <b>${fmt(st.sessionSecs)}</b> now${st.bank?` (including <b>${fmt(st.bank)}</b> saved from last time 🎁)`:''}. Left today: <b>${fmt(st.dayLeft)}</b> · this week: <b>${fmt(st.weekLeft)}</b>${st.earned!==null?` · earned so far today: <b>${fmt(Math.max(0,st.earned-st.usedDay))}</b>`:''}.</p>`}
   <div class="arc-games">${GAME_LIST.map(g=>`<button class="arc-gm${g.id===gameId?' on':''}" data-game="${g.id}" type="button"><span>${g.icon}</span><b>${g.name}</b><small>${g.desc}</small>${g.id==='retro'?'<em>🆕 Original + AI</em>':`<em>🏆 ${(g.id==='invaders'?Math.max(H.player,H.classic):H[g.id]||0).toLocaleString('en-GB')}</em>`}</button>`).join('')}</div>
   ${!REMOTE_GAMES.includes(gameId)?`<div class="arc-themes"><button class="arc-theme${t==='player'?' on':''}" data-theme="player" type="button"><span>🧍${typeof Student!=='undefined'&&Student.themeEm?Student.themeEm():'⚽'}</span><b>My player</b></button><button class="arc-theme classic${t==='classic'?' on':''}" data-theme="classic" type="button"><span>👾</span><b>Classic</b></button></div>`:''}
   ${playersHTML()}
   <div class="actions" style="justify-content:center"><button class="primary" data-arc="start" type="button">▶️ Play ${GAME_LIST.find(g=>g.id===gameId).name}${stats.arcade.twoP.on&&modeOf(gameId)!=='none'?' (2 players)':''}</button><button class="ghost" data-arc="mute" type="button">${stats.arcade.mute?'🔇 Sound off':'🔊 Sound on'}</button><button class="ghost" data-arc="full" type="button" id="arcFullBtn">${dlg().classList.contains('arc-full')?'🗗 Exit full screen':'⛶ Full screen'}</button><button class="ghost" data-arc="close" type="button">Back to maths</button></div>
   <p class="mini">Keys: arrows (or WASD) to move, Space to fire, P to pause. 🎮 Game controller: stick or D-pad to move, A to fire, START to pause. Tablets: use the buttons under the game${gameId==='maze'?' or swipe on the maze':['snake','hopper'].includes(gameId)?' or swipe on the game':gameId==='bricks'?' or drag on the game':''}.</p></div>`);}
 function playersHTML(){if(stats.arcade&&stats.arcade.twoP)stats.arcade.twoP.on=false;return '';const tp=stats.arcade.twoP,on=tp.on,mode=modeOf(gameId),others=(typeof Storage!=='undefined'?Storage.profiles():[]).map(p=>p.name).filter(n=>n!==playerName());
  return `<div class="arc-players"><button class="arc-pl${on?'':' on'}" data-pl="1" type="button">👤 1 player</button><button class="arc-pl${on?' on':''}" data-pl="2" type="button">👥 2 players</button></div>${on?`<div class="arc-p2"><span class="hp1">P1: <b>${esc(playerName())}</b></span><label class="hp2">P2: <input id="p2Name" list="p2List" value="${esc(tp.p2)}" maxlength="16" aria-label="Player 2 name"></label><datalist id="p2List">${others.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
   <p class="mini">${mode==='none'?'<b>This game is for one player</b> — it keeps your own saved career.':mode==='sim'?'<b>Play together at the same time.</b> P1: W A S D + Space · P2: arrow keys + Enter. On a tablet each player has their own buttons.':'<b>Take turns:</b> Player 1 plays a game, then Player 2. The highest score wins!'}</p>`:''}`;}
 const LABEL={invaders:{l:'◀',r:'▶',f:'⚽ KICK'},maze:{l:'◀',r:'▶',u:'▲',d:'▼'},meteor:{l:'⟲',r:'⟳',u:'▲ Thrust',f:'● Fire',d:'🌀 Hyper'},guardian:{u:'▲',d:'▼',l:'◀',r:'▶',f:'🔥 Fire',b:'💣 Bomb'},ladder:{l:'◀',r:'▶',u:'▲ Climb',d:'▼',f:'⤴ Jump'},racer:{l:'◀',r:'▶',u:'▲ Go',d:'▼ Brake',f:'🔥 Nitro'},snake:{l:'◀',r:'▶',u:'▲',d:'▼'},pinball:{l:'◀ Flip',r:'Flip ▶',f:'⬆ Launch'},bricks:{l:'◀',r:'▶',f:'● Serve'},hopper:{l:'◀',r:'▶',u:'▲',d:'▼'},blocks:{l:'◀',r:'▶',u:'⟳ Turn',d:'▼',f:'⤓ Drop'}};
 // A session can hold several games (a game-over doesn't end it). It ends when its time runs out or the player leaves the arcade.
 function endSession(reason){if(!sess||admin)return;const left=Math.max(0,Math.round(sess.cap-sess.played)),st=stats.arcade.settings;stats.arcade.lastEnd=Date.now();
  stats.arcade.bank=st.carry&&reason!=='time'&&left>=30?{secs:Math.min(st.maxCarryMins*60,left),day:dayKey()}:{secs:0,day:''};sess=null;save();
  if(stats.arcade.bank.secs)toast(`🕹️ ${fmt(stats.arcade.bank.secs)} of arcade time saved for next time — you won’t miss out!`);}
 const sessLeft=()=>sess?Math.max(0,sess.cap-sess.played):0;
 // ---------------- Starlane, played from its own site (stuartokin.github.io/Starlane) ----------------
 // ApolloMaths opens the Starlane site full screen and offers it this host: the child's name and question bank,
 // Apollo's saved commander, the grown-up check for test mode, and a way back with the score.
 // If the site cannot be reached, the built-in copy is offered instead.
 let slLocal=false,slTimer=0;
 function remoteStarlane(){return !slLocal&&!(window.APP_CONFIG&&window.APP_CONFIG.starlaneRemote===false)&&/^https?:/.test(location.protocol);}
 function slBand(){const a=+(stats.age||(stats.profile&&stats.profile.age)||11);return a<=8?'7-8':a<=10?'9-10':a<=12?'11-12':'13-14';}
 function closeRemote(){clearInterval(slTimer);const o=document.getElementById('slRemote');if(o)o.remove();window.StarlaneHost=null;}
 function openRemoteStarlane(){closeRemote();view='remote';
  window.StarlaneHost={version:1,
   profile:()=>({name:playerName(),band:slBand()}),
   loadSave:()=>stats.arcade.saves.starlane||null,
   saveSave:v=>{stats.arcade.saves.starlane=v;save(false);},
   high:()=>stats.arcade.high[hsKey()]||0,
   bank:()=>typeof bank!=='undefined'?bank:null,
   question:(kind,ctx)=>typeof examQuestion==='function'?examQuestion(kind):null, // Starlane's questions follow this child's exam profile
   report:rec=>{if(typeof slRecord==='function')slRecord(rec);},
   requestTest:cb=>{const go=()=>{try{if(typeof Family!=='undefined'&&Family.log)Family.log('A grown-up opened Starlane test mode');}catch(e){}cb();};if(typeof Family!=='undefined'&&Family.guard)Family.guard('Open Starlane test mode',go);else go();},
   exit:res=>{const sc=Math.max(0,+(res&&res.score)||0);if(sc>(stats.arcade.high[hsKey()]||0))stats.arcade.high[hsKey()]=sc;try{recordTable(hsKey(),playerName(),sc);}catch(e){}save(false);closeRemote();view='menu';menu(admin?null:arcadeStatus(stats));}};
  const o=document.createElement('div');o.id='slRemote';o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;align-items:center;justify-content:center';
  const f=document.createElement('iframe');f.src=new URL('../Starlane/?host=apollo',location.href).href;f.title='Starlane Trader';f.allow='fullscreen; autoplay; gamepad';f.style.cssText='border:0;width:100%;height:100%;display:block';o.appendChild(f);dlg().appendChild(o);
  let ok=false;const t0=Date.now();
  slTimer=setInterval(()=>{let ready=false;try{ready=!!(f.contentWindow&&f.contentWindow.StarlaneSite&&f.contentWindow.StarlaneSite.ready);}catch(e){}
   if(ready&&!ok){ok=true;try{f.focus();}catch(e){}}
   if(!ok&&Date.now()-t0>9000){clearInterval(slTimer);o.innerHTML=`<div style="color:#fff;text-align:center;font:16px system-ui;max-width:420px;padding:20px"><h3 style="color:#ffe45e">Starlane can’t be reached right now</h3><p>Check the internet connection and try again, then try again.</p><p><button id="slRetry" type="button">Try again</button> <button id="slBack" type="button">Back</button></p></div>`;
    o.querySelector('#slRetry').onclick=()=>openRemoteStarlane();o.querySelector('#slBack').onclick=()=>{closeRemote();view='menu';menu(admin?null:arcadeStatus(stats));};return;}
   // play time keeps counting while Starlane runs on its own site
   if(ok&&!admin){played+=1;if(played>=cap){try{f.contentWindow.StarlaneSite.forceExit();}catch(e){}closeRemote();endSession('time');locked(arcadeStatus(stats));}}},1000);}
 // ---------------- Retro Arcade, played from its own site (stuartokin.github.io/RetroArcade) ----------------
 // Opened full screen in a frame. ApolloMaths lends it window.RetroHost: allowAI (the grown-ups' switch in Admin → Rules;
 // off = only the original games) and exit(). Play time counts as arcade time, as for Starlane.
 const REMOTE_GAMES=['starlane','retro'];
 let raTimer=0;
 function remoteRetro(){return !(window.APP_CONFIG&&window.APP_CONFIG.retroRemote===false)&&/^https?:/.test(location.protocol);}
 function closeRetro(){clearInterval(raTimer);const o=document.getElementById('raRemote');if(o)o.remove();window.RetroHost=null;}
 function openRemoteRetro(){closeRetro();view='remote';
  const back=()=>{closeRetro();view='menu';menu(admin?null:arcadeStatus(stats));};
  window.RetroHost={version:1,allowAI:admin||stats.arcade.settings.retroAI!==false,name:playerName(),exit:back};
  const o=document.createElement('div');o.id='raRemote';o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#07081a;display:flex;align-items:center;justify-content:center';
  const f=document.createElement('iframe');f.src=new URL('../RetroArcade/',location.href).href;f.title='Retro Arcade';f.allow='fullscreen; autoplay; gamepad';f.style.cssText='border:0;width:100%;height:100%;display:block';o.appendChild(f);dlg().appendChild(o);
  let ok=false;const t0=Date.now();
  raTimer=setInterval(()=>{let ready=false;try{const w=f.contentWindow;ready=!!(w&&((w.ARCADE_HOME&&w.ARCADE_HOME.ready)||(w.PLAY&&w.PLAY.ready)));}catch(e){}
   if(ready&&!ok){ok=true;try{f.focus();}catch(e){}}
   if(!ok&&Date.now()-t0>9000){clearInterval(raTimer);o.innerHTML=`<div style="color:#fff;text-align:center;font:16px system-ui;max-width:420px;padding:20px"><h3 style="color:#ffe45e">The Retro Arcade can’t be reached right now</h3><p>Check the internet connection, then try again.</p><p><button id="raRetry" type="button">Try again</button> <button id="raBack" type="button">Back</button></p></div>`;
    o.querySelector('#raRetry').onclick=()=>openRemoteRetro();o.querySelector('#raBack').onclick=back;return;}
   if(ok&&!admin){played+=1;if(played>=cap){closeRetro();endSession('time');locked(arcadeStatus(stats));}}},1000);}
 function start(){if(!admin){if(!sess){const st=arcadeStatus(stats);if(!st.canPlay){locked(st);return;}sess={cap:st.sessionSecs,played:0,carried:st.bank};if(stats.arcade.bank.secs){stats.arcade.bank={secs:0,day:''};save(false);}}
  if(sessLeft()<10){endSession('time');locked(arcadeStatus(stats));return;}}
  cap=admin?Infinity:sessLeft();played=0;paused=false;keys={};Object.keys(pad).forEach(k=>pad[k]=false);
  if(gameId==='retro'){if(remoteRetro())openRemoteRetro();else{view='menu';card(`<div class="arc-card"><h3>👾 Retro Arcade</h3><p>The Retro Arcade opens from its own website, so it needs the internet and the app opened from <b>stuartokin.github.io</b>.</p><div class="actions" style="justify-content:center"><button class="primary" data-arc="menu" type="button">◀ Other games</button></div></div>`);}return;}
  if(gameId==='starlane'){if(remoteStarlane())openRemoteStarlane();else{view='menu';card(`<div class="arc-card"><h3>🪐 Starlane Trader</h3><p>Starlane opens from its own website, so it needs the internet and the app opened from <b>stuartokin.github.io</b>.</p><div class="actions" style="justify-content:center"><button class="primary" data-arc="menu" type="button">◀ Other games</button></div></div>`);}return;}
  if(gameId!=='starlane'&&(gameId==='invaders'||lookOf(gameId)==='player')){avImg=new Image();avImg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(drawAvatar(stats.avatar,{scene:false}));}
  keysP=[{},{}];latchP=[{},{}];padP=[{},{}];
  const myLook=lookOf(gameId)==='player';if(!myLook&&gameId!=='invaders')avImg=null;
  game=GAMES[gameId]({theme:lookOf(gameId),avatar:avImg,themeEm:myLook&&typeof Student!=='undefined'&&Student.themeEm?Student.themeEm():undefined,themeCol:myLook?((getComputedStyle(document.documentElement).getPropertyValue('--red')||'').trim()||'#e51c35'):undefined,beep,noise,engine,hi:()=>stats.arcade.high[hsKey()]||0,players:sim2()?2:1,names:mp?mp.names:[playerName()],touch:matchMedia('(pointer:coarse)').matches,store:{get:()=>stats.arcade.saves[gameId]||null,set:v=>{stats.arcade.saves[gameId]=v;save(false);}}});if(!game.scores)game.scores=[0,0];view='game';
  const lab=Object.assign({},LABEL[gameId]);if(gameId==='invaders'&&stats.arcade.theme==='classic')lab.f='FIRE';
  card(`<div class="arc-game${sim2()?' two':''}${(PADS[gameId]||[]).length?'':' nopad'}"><div class="arc-hud" id="arcHud"></div><canvas id="arcCanvas" aria-label="Arcade game" style="aspect-ratio:${game.W}/${game.H}"></canvas>
   ${sim2()?`<div class="arc-pad two">${[0,1].map(p=>`<div class="arc-grp p${p+1}"><span class="pl">${esc(mp.names[p])}</span>${PADS[gameId].flat().map(k=>`<button data-pad="${k}" data-p="${p}" type="button" class="pad-${k}">${lab[k]}</button>`).join('')}</div>`).join('')}</div>`:`<div class="arc-pad">${PADS[gameId].map(grp=>`<div class="arc-grp">${grp.map(k=>`<button data-pad="${k}" type="button" class="pad-${k}">${lab[k]}</button>`).join('')}</div>`).join('')}</div>`}
   <div class="arc-ctl"><button class="ghost" data-arc="pause" type="button">⏸️ Pause</button><button class="ghost" data-arc="full" type="button" id="arcFullBtn">${dlg().classList.contains('arc-full')?'🗗 Exit full screen':'⛶ Full screen'}</button><button class="ghost" data-arc="quit" type="button">🏁 Stop</button></div></div>`);
  cv=get('arcCanvas');ctx=cv.getContext('2d');fit();
  if(game.preferFull&&matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<700&&!dlg().classList.contains('arc-full'))setTimeout(()=>setFull(true),50);
  if(game.onPointer){cv.style.touchAction='none';const gp=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*game.W,(e.clientY-r.top)/r.height*game.H];};
   cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(x){}game.onPointer('down',...gp(e),e.pointerId,e.pointerType);});
   cv.addEventListener('pointermove',e=>{game.onPointer('move',...gp(e),e.pointerId,e.pointerType);});
   ['pointerup','pointercancel'].forEach(t=>cv.addEventListener(t,e=>{game.onPointer('up',...gp(e),e.pointerId,e.pointerType);}));
   cv.addEventListener('wheel',e=>{if(game.onWheel){e.preventDefault();game.onWheel(e.deltaY);}},{passive:false});}
  const padEl=get('arcBody').querySelector('.arc-pad');padEl.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-pad]');if(b){if(b.dataset.p){padP[+b.dataset.p][b.dataset.pad]=true;latchP[+b.dataset.p][b.dataset.pad]=true;}else{pad[b.dataset.pad]=true;latch[b.dataset.pad]=true;}b.setPointerCapture(e.pointerId);e.preventDefault();}});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>padEl.addEventListener(ev,e=>{const b=e.target.closest('[data-pad]');if(b){if(b.dataset.p)padP[+b.dataset.p][b.dataset.pad]=false;else pad[b.dataset.pad]=false;}}));
  let sw=null;cv.addEventListener('pointerdown',e=>{if(game.onPointer)return;if(game.tap&&game.tap())return;sw=[e.clientX,e.clientY];const r=cv.getBoundingClientRect();if(game.pointer){game.pointer((e.clientX-r.left)/r.width);pad.f=true;setTimeout(()=>pad.f=false,120);}});
  cv.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();if(e.buttons&&game.pointer)game.pointer((e.clientX-r.left)/r.width);if(sw&&game.swipe){const dx=e.clientX-sw[0],dy=e.clientY-sw[1];if(Math.hypot(dx,dy)>24){game.swipe(dx,dy);sw=[e.clientX,e.clientY];}}});
  cv.addEventListener('pointerup',()=>sw=null);
  last=0;if(!raf)raf=requestAnimationFrame(loop);}
 // ---- size the game: normal (CSS limits) or full screen (largest size that fits) ----
 function fit(){if(!cv||!game)return;const dpr=Math.min(2,window.devicePixelRatio||1),d=dlg();
  if(d.classList.contains('arc-full')){const land=window.matchMedia('(orientation:landscape) and (max-height:520px)').matches,padEl=d.querySelector('.arc-pad'),padOn=padEl&&getComputedStyle(padEl).display!=='none';
   const tw=d.classList.contains('arc-tw'),extra=tw?0:sim2()?(padOn&&!land?150:44):0,availW=tw?innerWidth-6:innerWidth-(land&&padOn?(sim2()?240:250):24),availH=tw?innerHeight-6:innerHeight-(land?96:(padOn?170:110))-extra,k=Math.max(.2,Math.min(availW/game.W,availH/game.H));
   cv.style.width=Math.floor(game.W*k)+'px';cv.style.height=Math.floor(game.H*k)+'px';cv.style.maxHeight='none';cv.style.maxWidth='none';cv.classList.add('fitted');cv.width=Math.round(game.W*k*dpr);cv.height=Math.round(game.H*k*dpr);}
  else{cv.classList.remove('fitted');cv.style.width='';cv.style.height='';cv.style.maxHeight='';cv.style.maxWidth='';cv.width=game.W*dpr;cv.height=game.H*dpr;}}
 function setFull(on){const d=dlg();d.classList.toggle('arc-full',on);setTimeout(fit,0);setTimeout(fit,350);const fsEl=document.fullscreenElement||document.webkitFullscreenElement;
  try{if(on&&!fsEl){const r=d.requestFullscreen||d.webkitRequestFullscreen;if(r){const p=r.call(d);if(p&&p.catch)p.catch(()=>{});}}
   else if(!on&&fsEl){const x=document.exitFullscreen||document.webkitExitFullscreen;if(x){const p=x.call(document);if(p&&p.catch)p.catch(()=>{});}}}catch(e){}
  const b=get('arcFullBtn');if(b)b.textContent=on?'🗗 Exit full screen':'⛶ Full screen';setTimeout(fit,60);setTimeout(fit,400);}
 function finish(why){if(view!=='game')return;try{if(game.onEnd)game.onEnd(why);}catch(e){}view='over';engine.stop();cancelAnimationFrame(raf);raf=0;const key=hsKey(),best=game.score>(stats.arcade.high[key]||0);
  if(best)stats.arcade.high[key]=game.score;if(!mp)recordTable(key,playerName(),game.score);
  let sessionOver=false;if(!admin){const k=dayKey(),secs=Math.round(played);stats.arcade.used[k]=(stats.arcade.used[k]||0)+secs;if(sess){sess.played+=played;if(why==='time'||sessLeft()<10){sessionOver=true;}}stats.arcade.plays.push({t:Date.now(),secs,score:game.score,game:gameId,theme:lookOf(gameId),wave:game.level,end:why});if(stats.arcade.plays.length>200)stats.arcade.plays.shift();}
  save();if(sessionOver)endSession('time');const st=arcadeStatus(stats),nm=GAME_LIST.find(g=>g.id===gameId).name,more=!admin&&sess&&sessLeft()>=10;
  if(mp){const n=mp.names;
   if(mp.mode==='turns'){mp.scores[mp.turn-1]=game.score;mp.levels[mp.turn-1]=game.level;recordTable(key,n[mp.turn-1],game.score);save(false);
    if(mp.turn===1&&why!=='time'&&(admin||more)){card(`<div class="arc-card"><div class="arc-big">🔄</div><h3>${esc(n[0])} scored <span class="arc-score">${game.score.toLocaleString('en-GB')}</span>!</h3><p>Now it’s <b class="hp2">${esc(n[1])}</b>’s turn — pass it over!</p><div class="actions" style="justify-content:center"><button class="primary" data-arc="turn2" type="button">▶️ ${esc(n[1])}, start!</button><button class="ghost" data-arc="menu" type="button">Cancel the match</button></div></div>`);return;}}
   else{mp.scores=[game.scores[0]||0,game.scores[1]||0];n.forEach((nm2,i)=>recordTable(key,nm2,mp.scores[i]));save(false);}
   const s=mp.scores.map(x=>x||0),win=s[0]===s[1]?-1:s[0]>s[1]?0:1;
   card(`<div class="arc-card"><div class="arc-big">${win<0?'🤝':'🏆'}</div><h3>${win<0?'It’s a draw!':`${esc(n[win])} wins!`}</h3>
    <div class="arc-vs">${[0,1].map(i=>`<div class="hp${i+1}${win===i?' win':''}"><b>${esc(n[i])}</b><span class="arc-score">${s[i].toLocaleString('en-GB')}</span></div>`).join('<span>v</span>')}</div>
    ${tableHTML(key,n.map((nm2,i)=>({n:nm2.slice(0,16),s:s[i]})))}
    ${admin?'':more?`<p>⏱️ <b>${fmt(sessLeft())}</b> left in this session.</p>`:'<p>🧠 Back to the maths — every question earns more arcade time!</p>'}
    <div class="actions" style="justify-content:center">${admin||more?'<button class="secondary" data-arc="again" type="button">🔄 Rematch</button><button class="ghost" data-arc="menu" type="button">🎮 Other games</button>':''}<button class="primary" data-arc="close" type="button">Back to maths</button></div></div>`);return;}
  card(`<div class="arc-card"><div class="arc-big">${why==='time'?'⏱️':why==='gameover'?'💥':'🏁'}</div><h3>${why==='time'?'Full time!':why==='gameover'?'Game over!':'Game stopped'}</h3><p>${nm}: <b class="arc-score">${game.score.toLocaleString('en-GB')}</b> points · ${game.levelName} ${game.level}${best?'<br>🏆 <b>New high score!</b>':''}</p>${tableHTML(key,[{n:playerName().slice(0,16),s:game.score}])}
   ${admin?'':more?`<p>⏱️ <b>${fmt(sessLeft())}</b> left in this session — play again or try another game!</p><p class="mini">Leaving now? Any unplayed time ${stats.arcade.settings.carry?'is saved for next time':'is not saved (carry-over is switched off)'}.</p>`:`<p class="mini">Arcade time left today: <b>${fmt(st.dayLeft)}</b>${st.earned!==null?` (earned: ${fmt(Math.max(0,st.earned-st.usedDay))})`:''}${st.breakLeft?` · next game after a <b>${Math.ceil(st.breakLeft/60)}-minute</b> break`:''}.</p><p>🧠 Back to the maths — every question earns more arcade time!</p>`}
   <div class="actions" style="justify-content:center">${admin||more?'<button class="secondary" data-arc="again" type="button">🔄 Play again</button><button class="ghost" data-arc="menu" type="button">🎮 Other games</button>':''}<button class="primary" data-arc="close" type="button">Back to maths</button></div></div>`);}
 function open(opts={}){admin=!!opts.admin;if(!admin&&!(window.APP_CONFIG&&window.APP_CONFIG.arcade))return false;if(!admin&&typeof Family!=='undefined'){const why=Family.arcadeBlock();if(why){Family.blockedCard(why);return false;}}arcadeOpen=true;view='menu';gpStart();
  const d=dlg();if(d.showModal){if(!d.open)d.showModal();}else d.setAttribute('open','');
  if(admin)menu(null);else{const st=arcadeStatus(stats);(sess||st.canPlay)?menu(st):locked(st);}return true;}
 function close(){if(dlg().classList.contains('arc-full'))setFull(false);closeRetro();if(view==='game')finish('stopped');endSession('left');view='menu';arcadeOpen=false;const d=dlg();if(d.close)d.close();else d.removeAttribute('open');}
 function onClick(e){const b=e.target.closest('button');if(!b||!dlg().contains(b))return;const a=b.dataset.arc;
  if(b.dataset.game){stats.arcade.game=b.dataset.game;save(false);menu(admin?null:arcadeStatus(stats));return;}
  if(b.dataset.theme){setLook(gameId,b.dataset.theme);save(false);menu(admin?null:arcadeStatus(stats));return;}
  if(b.dataset.pl){stats.arcade.twoP.on=b.dataset.pl==='2';save(false);menu(admin?null:arcadeStatus(stats));return;}
  if(a==='start'||a==='again'){mp=stats.arcade.twoP.on&&modeOf(gameId)!=='none'?{mode:modeOf(gameId),names:[playerName(),stats.arcade.twoP.p2||'Player 2'],turn:1,scores:[null,null],levels:[0,0]}:null;start();}
  else if(a==='turn2'){mp.turn=2;start();}else if(a==='menu'){view='menu';menu(admin?null:arcadeStatus(stats));}else if(a==='close'||b.dataset.close!==undefined)close();else if(a==='quit')finish('stopped');
  else if(a==='full'){setFull(!dlg().classList.contains('arc-full'));}
  else if(a==='pause'&&game&&game.onPause){game.onPause();}
  else if(a==='pause'){paused=!paused;b.textContent=paused?'▶️ Play':'⏸️ Pause';}else if(a==='mute'){stats.arcade.mute=!stats.arcade.mute;save(false);menu(admin?null:arcadeStatus(stats));}else if(a==='crt'){stats.arcade.crt=stats.arcade.crt===false;save(false);menu(admin?null:arcadeStatus(stats));}}
 function init(){const d=dlg();d.addEventListener('click',onClick);d.addEventListener('change',e=>{if(e.target.id==='p2Name'){stats.arcade.twoP.p2=e.target.value.trim().slice(0,16)||'Player 2';save(false);menu(admin?null:arcadeStatus(stats));}});d.addEventListener('close',()=>{if(view==='game')finish('stopped');endSession('left');arcadeOpen=false;});
  d.addEventListener('cancel',e=>{if(view==='game'){e.preventDefault();if(game&&game.onPause)game.onPause('esc');else paused=true;}});
  window.addEventListener('keydown',e=>{if(!arcadeOpen||view!=='game')return;if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable))return;if((e.ctrlKey||e.metaKey)&&e.shiftKey)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='p'||e.key==='P'){if(game&&game.onPause)game.onPause();else paused=!paused;return;}if(game&&game.onKey){if(game.onKey('down',e.key,e.code)!==false)e.preventDefault();}keys[e.key]=true;if(KEYMAP[e.key])latch[KEYMAP[e.key]]=true;if(sim2()&&K2[e.key]){const[p,k]=K2[e.key];keysP[p][k]=true;latchP[p][k]=true;}});
  window.addEventListener('keyup',e=>{keys[e.key]=false;if(arcadeOpen&&view==='game'&&game&&game.onKey)game.onKey('up',e.key,e.code);if(K2[e.key]){const[p,k]=K2[e.key];keysP[p][k]=false;}});window.addEventListener('resize',()=>{if(view==='game')fit();});
  ['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{if(!(document.fullscreenElement||document.webkitFullscreenElement)&&dlg().classList.contains('arc-full')){dlg().classList.remove('arc-full');const b=get('arcFullBtn');if(b)b.textContent='⛶ Full screen';}setTimeout(fit,60);}));
  dlg().addEventListener('close',()=>{dlg().classList.remove('arc-full');});document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'&&view==='game'){if(game&&game.onPause)game.onPause('open');else paused=true;}});}
 return{init,open,close,status:()=>({view,played,cap,admin,mp:mp&&{...mp},sessLeft:sessLeft(),bank:stats.arcade.bank.secs,game:gameId,score:game&&game.score,full:dlg().classList.contains('arc-full')}),_game:()=>game,_pad:()=>({focus:gpFocus,paused:game&&game.onPause?!!game.paused:paused,gp:{...gp},gpP:gpP.map(x=>({...x}))})};
})();
