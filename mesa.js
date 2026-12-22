/* Oktopusjäger · Mesa: mapa 2.5D, combate, inimigos, rolagens, revelar e diário.
   Usa o que o app principal expõe em window.OKJ. */
(()=>{
const O=window.OKJ;if(!O)return;
const U=O.SBU,K=O.SBK,esc=O.esc,toast=O.toast;
const $=i=>document.getElementById(i);
const PREF=O.pref();
const S={arena:null,areas:{},combate:null,revelar:null,mestre:null,mapa:null,pins:{},best:{},diario:{},rol:[],tab:'mapa',secret:[]};
const isM=()=>!!PREF.mestre;
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const d20=()=>1+Math.floor(Math.random()*20);
const H=O.H;

/* ---------- API ---------- */
async function api(path,opt){opt=opt||{};const r=await fetch(U+'/rest/v1/'+path,{method:opt.method||'GET',headers:Object.assign({apikey:K,'Content-Type':'application/json'},opt.headers||{}),body:opt.body,cache:'no-store'});if(!r.ok)throw new Error(path+' '+r.status);const t=await r.text();return t?JSON.parse(t):null}
const upsert=(t,id,data)=>api(t+'?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify([{id,data,atualizado:new Date().toISOString()}])});
const rows=t=>api(t+'?select=id,data,atualizado');
async function loadAll(first){
 let [est,pins,best,dia,rol]=await Promise.all([rows('t_estado'),rows('t_mapa'),rows('t_bestiario'),rows('t_diario'),api('t_rolagens?select=id,data,criado&order=id.desc&limit=40')]);
 const J=JSON.stringify,old={a:J(S.areas),c:J(S.combate),r:J(S.revelar),p:J(S.pins),b:J(S.best),d:J(S.diario),l:J((S.rol[0]||{}).id)};
 const oldM=J(S.mestre),oldMap=J(S.mapa);est.forEach(r=>{if(r.id==='combate')S.combate=r.data;if(r.id==='revelar')S.revelar=r.data;if(r.id==='mestre')S.mestre=r.data;if(r.id==='arena')S.arena=r.data;if(r.id==='loja'&&window.OKJ_INV){const was=JSON.stringify(r.data);if(was!==loadAll.lj){loadAll.lj=was;window.OKJ_INV.onLoja(r.data);if(S.tab==='loja'&&!first)paintTab()}}});
 S.mapa=(pins.find(r=>r.id==='config')||{}).data||null;pins=pins.filter(r=>r.id!=='config');
 const pick=a=>{const o={};a.forEach(r=>{if(!r.data.apagado)o[r.id]=r.data});return o};
 S.pins=pick(pins.filter(r=>r.data.tipo!=='area'));S.areas=pick(pins.filter(r=>r.data.tipo==='area'));S.best=pick(best);S.diario=pick(dia);S.rol=rol||[];
 if(first){paintAll();combatChanged();paintReveal();mestreChanged(null,true);return}
 if(J(S.mestre)!==oldM)mestreChanged(JSON.parse(oldM||'null'));
 if(J(S.mapa)!==oldMap&&S.tab==='mapa'){stopMap();paintTab()}
 if(J(S.combate)!==old.c)combatChanged();
 if(J(S.revelar)!==old.r)paintReveal();
 if(J(S.pins)!==old.p)paintPins();
 if(J(S.areas)!==old.a&&M)M.drawAreas();
 const quiet=!typingInMesa()&&!bEdit&&!dEdit&&!(S.tab==='comb'&&setup)&&!(S.tab==='rev');
 if(quiet&&((S.tab==='best'&&J(S.best)!==old.b)||(S.tab==='diario'&&J(S.diario)!==old.d)||(S.tab==='rol'&&J((S.rol[0]||{}).id)!==old.l)))paintTab()}
const saveCombate=()=>upsert('t_estado','combate',S.combate).catch(()=>toast('Sem conexão: combate não salvo'));
const saveRevelar=()=>upsert('t_estado','revelar',S.revelar).catch(()=>toast('Sem conexão'));

/* ---------- tempo real ---------- */
let sb=null,rtOk=false;
async function realtime(){try{const m=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');sb=m.createClient(U,K,{auth:{persistSession:false}});
 const ch=sb.channel('mesa');
 const on=(table,fn)=>ch.on('postgres_changes',{event:'*',schema:'public',table},p=>{try{fn(p.new||{},p)}catch(e){}});
 on('t_estado',r=>{if(r.id==='arena'){S.arena=r.data;if(S.tab==='comb')paintTab()}if(r.id==='loja'&&window.OKJ_INV){window.OKJ_INV.onLoja(r.data);if(S.tab==='loja')paintTab()}if(r.id==='combate'){const was=S.combate;S.combate=r.data;combatChanged(was)}if(r.id==='revelar'){S.revelar=r.data;paintReveal()}if(r.id==='mestre'){const was=S.mestre;S.mestre=r.data;mestreChanged(was)}});
 on('t_mapa',r=>{if(r.id==='config'){S.mapa=r.data;if(S.tab==='mapa'&&!$('mesa').hidden){stopMap();paintTab()}return}const bag=r.data&&r.data.tipo==='area'?S.areas:S.pins;if(r.data&&!r.data.apagado)bag[r.id]=r.data;else{delete S.pins[r.id];delete S.areas[r.id]}paintPins();if(M)M.drawAreas()});
 on('t_bestiario',r=>{if(r.data&&!r.data.apagado)S.best[r.id]=r.data;else delete S.best[r.id];if(S.tab==='best')paintTab()});
 on('t_diario',r=>{if(r.data&&!r.data.apagado)S.diario[r.id]=r.data;else delete S.diario[r.id];if(S.tab==='diario')paintTab()});
 on('t_rolagens',r=>{if(r.data&&r.data.fx&&r.data.dev!==DEV&&S.tab==='comb')setTimeout(()=>playFX(r.data.fx),350);if(r.data&&r.data.fala&&r.data.dev!==DEV)setTimeout(()=>bubble(r.data.fala,String(r.data.l||'').replace(/^💬 /,'')),200);if(!r.id||S.rol.some(x=>x.id===r.id))return;S.rol.unshift(r);S.rol=S.rol.slice(0,40);if(r.data&&r.data.dev!==DEV)toast(`🎲 ${r.data.w?r.data.w+' · ':''}${r.data.l}: ${r.data.t}`);if(S.tab==='rol')paintTab()});
 on('t_cartas',()=>O.syncNow());on('t_fichas',()=>O.syncNow());
 ch.subscribe(st=>{rtOk=st==='SUBSCRIBED'})}catch(e){rtOk=false}}
setInterval(()=>{if(!rtOk&&!document.hidden)loadAll().catch(()=>{})},8000);

/* ---------- rolagens da mesa ---------- */
const DEV=(()=>{try{let d=localStorage.getItem('okj2.dev');if(!d){d=rid();localStorage.setItem('okj2.dev',d)}return d}catch(e){return rid()}})();
window.OKJ_roll=(x)=>{if(!x)return;api('t_rolagens',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify([{data:{w:x.w||'',l:x.l,t:x.t,c:x.c||0,dev:DEV,fala:x.fala||undefined,fx:x.fx||undefined}}])}).catch(()=>{})};

/* ---------- combate ---------- */
function healthWord(e){if(e.pvMax<=0)return '';const p=e.pv/e.pvMax;return p<=0?'Caído':p<=.35?'Muito ferido':p<1?'Ferido':'Ileso'}
function entryPV(e){if(e.tipo==='pc'){const p=O.pv(e.ref);return p}return {pv:e.pv,max:e.pvMax}}
function sortOrder(c){const cur=c.ordem[c.vez]&&c.ordem[c.vez].k;c.ordem.sort((a,b)=>b.ini-a.ini||(a.tipo==='pc'?-1:1));if(cur)c.vez=Math.max(0,c.ordem.findIndex(e=>e.k===cur))}
function alive(e){if(e.tipo==='pc'){const x=H(e.ref);return x&&x.estado!=='morto'}return e.pv>0}
function step(dir){const c=S.combate;if(!c||!c.ordem.length)return;let n=0;do{c.vez+=dir;if(c.vez>=c.ordem.length){c.vez=0;c.rodada++;c.ordem.forEach(e=>e.cond=(e.cond||[]).filter(k=>!k.ate||k.ate>=c.rodada))}if(c.vez<0){c.vez=c.ordem.length-1;c.rodada=Math.max(1,c.rodada-1)}n++}while(!alive(c.ordem[c.vez])&&n<c.ordem.length*2);saveCombate();paintCombatBanner();if(S.tab==='comb')paintTab()}
let lastVez='';
function combatChanged(){paintCombatBanner();if(S.tab==='comb'&&!typingInMesa())paintTab();
 const c=S.combate;if(c&&c.ativo){const e=c.ordem[c.vez];const key=c.rodada+':'+(e&&e.k);if(e&&key!==lastVez){lastVez=key;if(e.tipo==='pc'&&e.ref===O.me()){O.pattern([60,80,60,80,160]);toast('Sua vez, '+e.nome+'!')}}}}
function paintCombatBanner(){let b=$('cbBan');const c=S.combate;
 if(!c||!c.ativo||!c.ordem.length){if(b)b.hidden=true;return}
 if(!b){b=document.createElement('button');b.id='cbBan';b.className='cbban';document.body.appendChild(b);b.onclick=()=>openMesa('comb')}
 const e=c.ordem[c.vez]||{};const mine=e.tipo==='pc'&&e.ref===O.me();b.hidden=false;b.classList.toggle('mine',mine);
 b.innerHTML=`⚔ Rodada ${c.rodada} · <b>${mine?'Sua vez!':'Vez de '+esc(e.nome||'')}</b>`}

/* ---------- quem é o mestre (todos veem) ---------- */
function myName(){const me=O.me();if(me){const s=O.sheet(me);return (s.jogador||'').trim()||(H(me)||{}).nome||''}return (PREF.nomeMesa||'').trim()}
function mestreChanged(was,first){const m=S.mestre||{};const mine=m.dev===DEV;
 if(PREF.mestre&&m.dev&&!mine){PREF.mestre=false;O.savePref();toast('👑 '+m.nome+' assumiu como mestre. Seu modo mestre foi desligado.')}
 else if(!first&&m.dev&&!mine&&(!was||was.dev!==m.dev))toast(was&&was.dev?`⚠ ${m.nome} tomou o lugar de ${was.nome} como mestre`:`👑 ${m.nome} agora é o mestre da mesa`);
 else if(!first&&!m.dev&&was&&was.dev&&was.dev!==DEV)toast(`${was.nome} deixou de ser o mestre`);
 paintMestreTag();if($('mesa'))paintAll()}
function paintMestreTag(){const m=S.mestre||{},sub=$('mSub');if(sub)sub.innerHTML=`${m.dev?'👑 Mestre: <b>'+esc(m.nome)+'</b>':'Sem mestre agora'} · Você: <u id="mWho">${esc(O.me()&&H(O.me())?H(O.me()).nome:'escolher')}</u>`;
 let t=$('mestreTag');if(!t){t=document.createElement('div');t.id='mestreTag';t.className='mtag';const nav=document.querySelector('#home .nav');if(nav)nav.after(t)}
 t.innerHTML=m.dev?`👑 Mestre da mesa: <b>${esc(m.nome)}</b>`:'';t.hidden=!m.dev}
async function claimMestre(nome){PREF.mestre=true;PREF.nomeMesa=nome;O.savePref();const was=S.mestre;S.mestre={nome,dev:DEV,em:Date.now()};
 await upsert('t_estado','mestre',S.mestre).catch(()=>toast('Sem conexão'));paintAll();paintMestreTag();toast(was&&was.dev&&was.dev!==DEV?`Você tomou o lugar de ${was.nome}. Todos foram avisados.`:'Você é o mestre. Todos na mesa estão vendo.')}
async function dropMestre(){PREF.mestre=false;O.savePref();if(S.mestre&&S.mestre.dev===DEV){S.mestre={nome:'',dev:'',em:Date.now()};await upsert('t_estado','mestre',S.mestre).catch(()=>{})}paintAll();paintMestreTag();toast('Modo jogador')}

/* ---------- revelar ---------- */
let dismissed=(()=>{try{return localStorage.getItem('okj2.rev')||''}catch(e){return ''}})();
function paintReveal(){let o=$('revO');const r=S.revelar;const forMe=r&&(!r.para||!r.para.length||r.para.includes(O.me()));
 if(!r||!r.id||String(r.id)===dismissed||!forMe||isM()){if(o)o.hidden=true;if(S.tab==='rev')paintTab();return}
 if(!o){o=document.createElement('div');o.id='revO';o.className='revo';document.body.appendChild(o);o.onclick=e=>{if(e.target.closest('[data-revnote]')){noteReveal(S.revelar);e.target.closest('[data-revnote]').setAttribute('data-revx','')}if(e.target.closest('[data-revx]')){dismissed=String(S.revelar&&S.revelar.id);try{localStorage.setItem('okj2.rev',dismissed)}catch(_){}o.hidden=true}}}
 o.hidden=false;o.innerHTML=`<div class="revc">${r.img?`<img src="${esc(r.img)}" alt="">`:''}${r.titulo?`<h3>${esc(r.titulo)}</h3>`:''}${r.texto?`<p>${esc(r.texto).replace(/\n/g,'<br>')}</p>`:''}${true?(noted(r)?'<p class="calc">📓 Já está no seu caderno.</p><button class="btn gold" data-revx>Fechar</button>':'<div class="row"><button class="btn gold" data-revnote>📓 Anotar no meu caderno</button><button class="btn ghost" data-revx>Não anotar</button></div><p class="calc">Se não anotar, você não vê isso de novo, a menos que o mestre mostre outra vez.</p>'):'<p class="calc">📜 Guardado no Diário da mesa.</p><button class="btn gold" data-revx>Fechar</button>'}</div>`;
 O.pattern([30,60,30]);if(S.tab==='rev')paintTab()}

/* ---------- painel ---------- */
function typingInMesa(){const a=document.activeElement;return a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&$('mesa').contains(a)}
const TABS=[['mapa','Mapa',0],['comb','Combate',0],['loja','Loja',0],['rol','Rolagens',0],['diario','Diário',0],['itens','Itens',1],['best','Inimigos',1],['rev','Revelar',1]];
function buildShell(){if($('mesa'))return;const d=document.createElement('div');d.id='mesa';d.hidden=true;d.innerHTML=`
 <header class="bar"><button class="btn ic" id="mX" aria-label="Voltar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M15 5l-7 7 7 7"/></svg></button><h1>Mesa<small id="mSub">Mapa, combate e rolagens da campanha</small></h1><button class="btn" id="mMode"></button></header>
 <nav class="mtabs" id="mTabs"></nav><section class="mbody" id="mBody"></section>`;
 document.body.appendChild(d);
 $('mX').onclick=closeMesa;
 $('mMode').onclick=()=>{if(isM())return dropMestre();openWho(true)};
 $('mSub').onclick=e=>{if(e.target.id==='mWho')openWho(false)};
 $('mTabs').onclick=e=>{const b=e.target.closest('button');if(b){S.tab=b.dataset.t;paintAll()}};
 $('mBody').addEventListener('click',onBodyClick);$('mBody').addEventListener('change',onBodyChange)}
function openWho(asMestre){let D=$('whoD');if(!D){D=document.createElement('dialog');D.id='whoD';document.body.appendChild(D)}
 const m=S.mestre||{},hs=O.heroes().filter(h=>h.id!=='mestre');
 D.innerHTML=asMestre?`<div class="dh"><h3 style="font-size:20px">Ser o mestre</h3><button class="btn ic" data-x aria-label="Fechar">✕</button></div>
  <p class="calc">${m.dev&&m.dev!==DEV?`⚠ <b>${esc(m.nome)}</b> é o mestre agora. Se você continuar, <b>todos na mesa vão ver que você tomou o lugar dele</b>.`:'Todos na mesa vão ver o seu nome como mestre.'}</p>
  <label>Seu nome<input id="whoN" maxlength="24" value="${esc(PREF.nomeMesa||myName())}" placeholder="Ex.: Alex"></label>
  <div class="row"><button class="btn gold" id="whoOk">${m.dev&&m.dev!==DEV?'Tomar o lugar':'Sou o mestre'}</button><button class="btn" data-x>Cancelar</button></div>`
 :`<div class="dh"><h3 style="font-size:20px">Quem é você?</h3><button class="btn ic" data-x aria-label="Fechar">✕</button></div><p class="calc">Assim o app avisa quando for a sua vez e o mestre pode mostrar coisas só para você.</p>
  <div class="chk">${hs.map(h=>`<button class="pick" data-me="${h.id}"><img src="${esc(O.imgOf(h))}" alt="" style="opacity:${O.me()===h.id?1:.5};filter:none;border-color:${O.me()===h.id?'var(--gold)':'transparent'}"><span>${esc(h.nome)}</span></button>`).join('')}</div>`;
 D.onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x' in b.dataset)D.close();if(b.id==='whoOk'){const n=$('whoN').value.trim();if(!n){toast('Escreva seu nome');return}D.close();claimMestre(n)}if(b.dataset.me){PREF.me=b.dataset.me;O.savePref();D.close();paintMestreTag();toast('Você é '+H(b.dataset.me).nome)}};
 D.showModal()}
function paintMode(){const b=$('mMode');if(!b)return;b.classList.remove('warn');b.className='btn'+(isM()?' gold':'');b.textContent=isM()?'Mestre ✓':'Sou o mestre'}
function paintAll(){paintCombatBanner();paintMestreTag();if(!$('mesa'))return;paintMode();if(!isM()&&TABS.find(t=>t[0]===S.tab)[2])S.tab='mapa';
 $('mTabs').innerHTML=TABS.filter(t=>!t[2]||isM()).map(([k,n])=>`<button class="${S.tab===k?'on':''}" data-t="${k}">${n}</button>`).join('');
 paintTab();paintCombatBanner();paintReveal()}
function openMesa(t){buildShell();if(t)S.tab=t;$('mesa').hidden=false;document.body.classList.add('mesaon');paintAll();loadAll().catch(()=>toast('Sem conexão com a mesa'))}
function closeMesa(){$('mesa').hidden=true;document.body.classList.remove('mesaon');stopMap()}

function paintTab(){const B=$('mBody');if(!B||!$('mesa')||$('mesa').hidden)return;B.className='mbody t-'+S.tab;
 if(S.tab!=='mapa')stopMap();
 if(S.tab==='mapa')return paintMap();
 if(S.tab==='comb'){B.innerHTML=combatHTML();requestAnimationFrame(arenaFX)}
 if(S.tab==='rol')B.innerHTML=rolHTML();
 if(S.tab==='best')B.innerHTML=bestHTML();
 if(S.tab==='diario')B.innerHTML=diarioHTML();
 if(S.tab==='rev')B.innerHTML=revHTML();
 const IV=window.OKJ_INV;if(S.tab==='loja')B.innerHTML=IV?IV.lojaHTML():'<div class="empty"><b>Carregando…</b></div>';if(S.tab==='itens')B.innerHTML=IV?IV.mestreHTML():''}
window.OKJ_fx=f=>playFX(f);
window.OKJ_mesaPaint=()=>{if(S.tab==='loja'||S.tab==='itens')paintTab()};
window.OKJ_sheetsChanged=()=>{if(S.combate&&S.combate.ativo){paintCombatBanner();if(S.tab==='comb'&&$('mesa')&&!$('mesa').hidden&&!typingInMesa())paintTab()}};

/* ----- combate (HTML) ----- */
let setup=null;
function combatHTML(){const c=S.combate;
 if(!c||!c.ativo){
  if(!isM())return `<div class="empty"><b>Nenhum combate agora</b><p>Quando o mestre começar um combate, a ordem de iniciativa aparece aqui e o app avisa quando for a sua vez.</p></div>`;
  if(!setup){setup={cards:{},foes:{}};O.heroes().filter(h=>h.id!=='mestre'&&h.estado!=='morto'&&h.tipo!=='npc').forEach(h=>setup.cards[h.id]=true)}
  const hs=O.heroes().filter(h=>h.id!=='mestre'&&h.estado!=='morto');const bs=Object.entries(S.best);
  return `<div class="mbox"><h3>Começar combate</h3><p class="calc">1. Marque quem luta</p><div class="chk">${hs.map(h=>`<label class="pick"><input type="checkbox" data-cpick="${h.id}" ${setup.cards[h.id]?'checked':''}><img src="${esc(O.imgOf(h))}" alt=""><span>${esc(h.nome)}</span></label>`).join('')}</div>
  <p class="calc">2. Escolha os inimigos (crie na aba Inimigos)</p>${bs.length?`<div class="foes">${bs.map(([id,b])=>`<div class="foe">${b.img?`<img src="${esc(b.img)}" alt="">`:'<i>☠</i>'}<span>${esc(b.nome)}<small>PV ${b.pv||0} · Def ${b.def||0}</small></span><div class="stp"><button data-fq="${id}" data-d="-1">−</button><b>${setup.foes[id]||0}</b><button data-fq="${id}" data-d="1">+</button></div></div>`).join('')}</div>`:'<p class="calc">Nenhum inimigo criado ainda.</p>'}
  <button class="btn gold big" data-cstart>⚔ Rolar iniciativa e começar</button><p class="calc">O app rola 1d20 + Iniciativa de cada um. Você pode corrigir os números depois.</p></div>`}
 if(cview==='arena')return arenaHTML(c);
 const cur=c.ordem[c.vez]||{};
 return `<div class="vtog"><button data-cview="arena">🃏 Arena</button><button class="on" data-cview="lista">☰ Lista</button></div><div class="ctop"><div><small>Rodada</small><b>${c.rodada}</b></div><div class="cnow"><small>Agora</small><b>${esc(cur.nome||'')}</b></div></div>
 ${isM()?`<div class="row cbtn"><button class="btn" data-cprev>‹ Voltar</button><button class="btn gold" data-cnext>Próximo turno ›</button></div>`:''}
 <ol class="ini">${c.ordem.map((e,i)=>{const p=entryPV(e),dead=!alive(e),me=e.tipo==='pc'&&e.ref===O.me();const x=e.tipo==='pc'?H(e.ref):null;const img=x?O.imgOf(x):e.img;
  const hp=e.tipo==='pc'||isM()?`<span class="hp">PV ${p.pv}/${p.max}${e.tipo==='pc'?(q=>num(q.pmMax)?' · PM '+num(q.pm)+'/'+num(q.pmMax):'')(O.sheet(e.ref)||{}):''}</span>`:`<span class="hp w">${healthWord(e)}</span>`;
  return `<li class="${i===c.vez?'now':''}${dead?' dead':''}${me?' me':''}"><div class="ih">${isM()?`<input type="number" class="inin" data-ini="${e.k}" value="${e.ini}">`:`<b class="inib">${e.ini}</b>`}${img?`<img src="${esc(img)}" alt="">`:'<i>☠</i>'}<div class="inm"><b>${esc(e.nome)}</b>${hp}<div class="bar2"><i style="width:${p.max?Math.max(0,Math.min(100,p.pv/p.max*100)):0}%"></i></div></div></div>
  ${(e.cond||[]).length?`<div class="cds">${e.cond.map((k,j)=>`<span class="cd">${esc(k.n)}${k.ate?` · até rodada ${k.ate}`:''}${isM()?` <button data-cdx="${e.k}:${j}" aria-label="Tirar">×</button>`:''}</span>`).join('')}</div>`:''}
  ${isM()?`<div class="iact"><button data-hp="${e.k}" data-d="-5">−5</button><button data-hp="${e.k}" data-d="-1">−1</button><button data-hp="${e.k}" data-d="1">+1</button><button data-hp="${e.k}" data-d="5">+5</button><select data-cadd="${e.k}"><option value="">+ condição</option>${O.CONDS.map(n=>`<option>${n}</option>`).join('')}</select><select data-cdur="${e.k}"><option value="1">1 rodada</option><option value="2">2 rodadas</option><option value="3">3 rodadas</option><option value="0">cena</option></select>${e.tipo==='npc'?`<button data-crm="${e.k}" aria-label="Tirar do combate">🗑</button>`:''}</div>`:''}</li>`}).join('')}</ol>
 ${isM()?`<div class="row" style="margin-top:12px"><button class="btn" data-csort>Reordenar pela iniciativa</button><button class="btn red" data-cend>Encerrar combate</button></div>${Object.keys(S.best).length?`<div class="mbox"><h3>Chamar reforço</h3><div class="row">${Object.entries(S.best).map(([id,b])=>`<button class="btn" data-cadd1="${id}">+ ${esc(b.nome)}</button>`).join('')}</div></div>`:''}`:''}`}
/* ----- arena de cartas (visual imersivo do combate) ----- */
let cview='arena',arSel=null,arPrev={},arTurn='';
function arCard(e,i,c,sz){const p=entryPV(e),x=e.tipo==='pc'?H(e.ref):null,img=x?O.imgOf(x):e.img,dead=x&&x.estado==='morto',down=!dead&&p.max>0&&p.pv<=0,now=i===c.vez,me=e.tipo==='pc'&&e.ref===O.me();
 const pct=p.max?Math.max(0,Math.min(100,p.pv/p.max*100)):0,showN=e.tipo==='pc'||isM();
 return `<button class="acard ${sz||''} ${e.tipo}${now?' now':''}${dead?' dead':''}${down?' down':''}${me?' me':''}${arSel===e.k?' sel':''}" data-ak="${e.k}" style="--i:${i}">
  <div class="aimg">${img?`<img src="${esc(img)}" alt="">`:'<i>☠</i>'}${dead?'<span class="atag">CAIU</span>':down?`<span class="atag">${e.tipo==='pc'?'CAÍDO':'DERROTADO'}</span>`:''}<b class="aini">${e.ini}</b></div>
  <span class="anm">${esc(e.nome)}</span>
  ${showN?`<div class="ahp"><i style="width:${pct}%;--h:${pct>50?'#5fd068':pct>25?'#e8b23a':'#e0473a'}"></i></div>`:''}${e.tipo==='pc'?(q=>num(q.pmMax)?`<div class="ahp pm"><i style="width:${Math.max(0,Math.min(100,num(q.pm)/num(q.pmMax)*100))}%"></i></div>`:'')(O.sheet(e.ref)||{}):''}
  <small>${showN?(p.max?`${p.pv}/${p.max}`:'—'):esc(healthWord(e))}${e.tipo==='pc'?(q=>num(q.pmMax)?` · <b class="apm">${num(q.pm)} PM</b>`:'')(O.sheet(e.ref)||{}):''}${(e.cond||[]).length?' · '+esc(e.cond.map(k=>k.n).join(', ')):''}</small></button>`}
let bgOpen=false;const BGP=[['','Padrão'],['floresta','Floresta'],['masmorra','Masmorra'],['mar','Mar'],['neve','Neve'],['vulcao','Vulcão'],['deserto','Deserto'],['tormenta','Tormenta']];
function bgHTML(){const a=S.arena||{};return `<div class="mbox abgbox"><h3>Fundo do campo de batalha <small>todos veem na hora</small></h3><div class="chips">${BGP.map(([k,n])=>`<button data-abgp="${k}" aria-pressed="${!a.img&&(a.p||'')===k}">${n}</button>`).join('')}</div>
 <div class="row"><label class="btn gold" for="abgFile">Enviar imagem</label><input type="file" id="abgFile" accept="image/*" hidden>${a.img?'<button class="btn ghost" data-abgx>Tirar imagem</button>':''}<button class="btn" data-abg>Fechar</button></div><p class="calc">Dica: use uma imagem deitada (paisagem), como uma clareira, um navio ou uma caverna.</p></div>`}
const saveArena=()=>upsert('t_estado','arena',S.arena).catch(()=>toast('Sem conexão'));
function arenaHTML(c){const cur=c.ordem[c.vez]||{},foes=[],pcs=[];c.ordem.forEach((e,i)=>(e.tipo==='pc'?pcs:foes).push([e,i]));
 const sel=arSel&&c.ordem.find(e=>e.k===arSel);const ti=sel&&sel.k!==cur.k?c.ordem.indexOf(sel):-1;
 const myTurn=cur.tipo==='pc'&&cur.ref===O.me();
 const strip=(L,lbl,cls)=>`<div class="astrip ${cls}"><span>${lbl}</span><div class="ascroll" style="--n:${L.length}">${L.map(([e,i])=>arCard(e,i,c,'mini')).join('')||'<em class="calc">—</em>'}</div></div>`;
 return `<div class="vtog"><button class="on" data-cview="arena">🃏 Arena</button><button data-cview="lista">☰ Lista</button></div>
 <div class="arena${myTurn?' myturn':''}${S.arena&&S.arena.p?' bg-'+S.arena.p:''}"${S.arena&&S.arena.img?` style="--abg:url('${esc(S.arena.img)}')"`:''}>
  ${(()=>{const me=O.me(),q=me&&O.sheet(me);if(!q||isM()||!c.ordem.some(e=>e.ref===me))return '';return `<div class="amine"><span>${esc(H(me).nome)}</span><b class="r">❤ ${num(q.pv)}/${num(q.pvMax)}</b><b class="b">💧 ${num(q.pm)}/${num(q.pmMax)} PM</b><b>🛡 ${O.defesa(q)}</b></div>`})()}
  <div class="atop"><span>Rodada <b>${c.rodada}</b>${isM()?' <button class="abgb" data-abg aria-label="Trocar fundo">🖼 Fundo</button>':''}</span><span class="avez">${myTurn?'⚔ SUA VEZ':'Vez de <b>'+esc(cur.nome||'')+'</b>'}</span></div>
  <div class="astage${ti>=0?' two':''}"><div class="aslot"><i class="alab now">${myTurn?'VOCÊ':'NA VEZ'}</i>${cur.k?arCard(cur,c.vez,c,'big'):''}</div>${ti>=0?`<div class="avs2">⚔</div><div class="aslot"><i class="alab tg">${sel.tipo==='npc'?'ALVO':'SELECIONADO'}</i>${arCard(sel,ti,c,'big')}</div>`:''}</div>
  ${strip(foes,'Inimigos','foes')}${strip(pcs,'Heróis','pcs')}
  <div class="asplash" id="aSplash"></div>
 </div>
 ${sel?arPanel(sel):`<p class="calc acen">${isM()?'Toque numa carta para mudar PV e condições.':'Toque num inimigo para ver o que se sabe dele e escolher o alvo.'}</p>`}
 ${isM()&&bgOpen?bgHTML():''}
 ${isM()?mestreAids(c):''}
 ${!isM()&&myEntry()?actHTML(c,myTurn):''}
 ${isM()?pcs.filter(([e])=>{const x=H(e.ref),q=entryPV(e);return x&&x.estado!=='morto'&&q.max>0&&q.pv<=0}).map(([e])=>`<div class="adown"><span>💀 <b>${esc(e.nome)}</b> está com ${entryPV(e).pv} PV.</span><button class="btn red" data-akill="${e.ref}">✝ Marcar como morto</button></div>`).join(''):''}
 ${isM()?`<div class="row cbtn"><button class="btn" data-cprev>‹ Voltar</button><button class="btn gold big" data-cnext>Próximo turno ›</button></div><div class="row" style="margin-top:8px"><button class="btn red" data-cend>Encerrar combate</button></div>`:''}`}
function arPanel(e){const p=entryPV(e);
 const pub=e.tipo==='npc'?`${e.tp||e.tam?`<p class="apub">${esc([e.tp,e.tam].filter(Boolean).join(' · '))}</p>`:''}${e.pub?`<p>${esc(e.pub)}</p>`:''}${isM()&&e.at?`<p class="calc"><b>Ataques:</b> ${esc(e.at)}</p>`:''}${isM()&&e.no?`<p class="calc"><b>Notas:</b> ${esc(e.no)}</p>`:''}${!isM()&&!e.tp&&!e.pub?'<p class="calc">O mestre ainda não revelou nada sobre esta criatura.</p>':''}`:'';
 return `<div class="mbox apanel"><h3>${esc(e.nome)} <small>${e.tipo==='pc'||isM()?`PV ${p.pv}/${p.max}`:esc(healthWord(e))}${e.def&&isM()?' · Def '+e.def:''}</small></h3>${pub}
 ${(e.cond||[]).length?`<div class="cds">${e.cond.map((k,j)=>`<span class="cd">${esc(k.n)}${k.ate?` · até rodada ${k.ate}`:''}${isM()?` <button data-cdx="${e.k}:${j}" aria-label="Tirar">×</button>`:''}</span>`).join('')}</div>`:''}
 ${isM()?`<div class="iact"><button data-hp="${e.k}" data-d="-10">−10</button><button data-hp="${e.k}" data-d="-5">−5</button><button data-hp="${e.k}" data-d="-1">−1</button><button data-hp="${e.k}" data-d="1">+1</button><button data-hp="${e.k}" data-d="5">+5</button><button data-hp="${e.k}" data-d="10">+10</button></div>
 <div class="row"><select data-cadd="${e.k}"><option value="">+ condição</option>${O.CONDS.map(n=>`<option>${n}</option>`).join('')}</select><select data-cdur="${e.k}"><option value="1">1 rodada</option><option value="2">2 rodadas</option><option value="3">3 rodadas</option><option value="0">cena</option></select></div>`:''}
 ${isM()&&e.tipo==='pc'&&H(e.ref)&&H(e.ref).estado!=='morto'?`<div class="row"><button class="btn red" data-akill="${e.ref}">✝ Marcar como morto</button></div>`:''}
 <div class="row"><button class="btn ghost" data-asel="">Fechar</button></div></div>`}
function arTone(f,dur,type,vol){try{const A=arTone.A||(arTone.A=new (window.AudioContext||window.webkitAudioContext)()),t=A.currentTime,o=A.createOscillator(),g=A.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(30,f*.4),t+dur);g.gain.setValueAtTime(vol||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(A.destination);o.start(t);o.stop(t+dur+.05)}catch(e){}}
function arenaFX(){const c=S.combate,A=document.querySelector('.arena');if(!c||!c.ativo||!A){arPrev={};return}
 const fx=fxLayer().L;
 c.ordem.forEach(e=>{const p=entryPV(e),old=arPrev[e.k];arPrev[e.k]=p.pv;if(old==null||old===p.pv)return;
  const el=A.querySelector(`[data-ak="${e.k}"]`);if(!el||!fx)return;const r=el.getBoundingClientRect(),R=A.getBoundingClientRect(),d=p.pv-old;
  const showN=e.tipo==='pc'||isM();const f=document.createElement('b');f.className='afl '+(d<0?'dmg':'heal');f.textContent=showN?(d>0?'+':'')+d:(d<0?'💥':'✚');
  f.style.left=(r.left-R.left+r.width/2)+'px';f.style.top=(r.top-R.top+r.height*.35)+'px';fx.appendChild(f);setTimeout(()=>f.remove(),1300);
  el.classList.remove('hit','healed');void el.offsetWidth;el.classList.add(d<0?'hit':'healed');
  if(d<0){arTone(160,.25,'square',.12);if(p.pv<=0&&old>0){arTone(90,.6,'sawtooth',.2);el.classList.add('ko');if(isM()&&e.tipo==='pc')toast(e.nome+' zerou! Você pode marcar como morto abaixo.')}}else arTone(660,.3,'sine',.12)});
 const key=c.rodada+':'+c.vez+':'+((c.ordem[c.vez]||{}).k||'');
 if(key!==arTurn){const first=!arTurn;arTurn=key;if(first)return;const e=c.ordem[c.vez];if(!e)return;const x=e.tipo==='pc'?H(e.ref):null,img=x?O.imgOf(x):e.img,me=e.tipo==='pc'&&e.ref===O.me();
  const sp=$('aSplash');if(!sp)return;sp.className='asplash '+e.tipo+(me?' me':'');sp.innerHTML=`${img?`<img src="${esc(img)}" alt="">`:'<i>☠</i>'}<div><small>${me?'SUA VEZ':'VEZ DE'}</small><b>${esc(e.nome)}</b></div>`;
  void sp.offsetWidth;sp.classList.add('go');arTone(me?520:330,.35,'triangle',.15);setTimeout(()=>sp.classList.remove('go'),1900)}}
/* ----- painel do jogador na vez dele: atacar, manobras, social, poderes, magias, itens, falar ----- */
let actTab='atk',actRes=null;
const PMC=[0,1,3,6,10,15];
const MAN=[['Derrubar','Luta','Teste de manobra (Luta) oposto ao do alvo. Se vencer, o alvo cai (fica caído: –5 na Defesa e nos ataques corpo a corpo, precisa de uma ação de movimento para levantar).','Você tenta jogar o inimigo no chão.'],
 ['Desarmar','Luta','Teste de manobra oposto. Se vencer, o alvo derruba o item que está segurando.','Você tenta arrancar a arma da mão dele.'],
 ['Empurrar','Luta','Teste de manobra oposto. Se vencer, empurra o alvo 1,5m (+1,5m a cada 5 pontos de diferença).','Você empurra o inimigo para longe (bom para jogar de um penhasco).'],
 ['Agarrar','Luta','Teste de manobra oposto. Se vencer, o alvo fica agarrado (desprevenido, imóvel, –2 nos ataques).','Você segura o inimigo e não deixa ele fugir.'],
 ['Quebrar','Luta','Teste de manobra oposto para atingir um item que o alvo segura. Se vencer, causa dano ao item.','Você tenta quebrar o escudo ou a arma dele.']];
const SOC=[['Fintar','Enganação','Ação padrão. Enganação oposta aos Reflexos do alvo. Se vencer, ele fica desprevenido contra o seu próximo ataque até o fim do seu próximo turno.','Você engana o inimigo com um movimento falso e abre a guarda dele.'],
 ['Assustar','Intimidação','Ação padrão. Intimidação oposta à Vontade do alvo. Se vencer, ele fica abalado (–2 nos testes) por uma rodada. O mestre decide efeitos maiores.','Você grita, ameaça e faz o inimigo tremer.'],
 ['Negociar / acalmar','Diplomacia','Diplomacia para convencer, pedir rendição ou acalmar. Criaturas hostis em combate são difíceis de convencer: o mestre define a dificuldade.','Você tenta conversar em vez de lutar.'],
 ['Perceber algo','Percepção','Percepção para notar detalhes da cena, inimigos escondidos ou armadilhas.','Você olha em volta procurando vantagem.'],
 ['Esconder-se','Furtividade','Furtividade oposta à Percepção dos inimigos. Precisa de cobertura ou camuflagem.','Você some das vistas do inimigo.']];
const OUT=[['Investida','Move até o dobro do deslocamento em linha reta e faz um ataque corpo a corpo com +2 no teste de ataque, mas sofre –2 na Defesa até o seu próximo turno.','Você corre e acerta com força, mas fica mais exposto.'],
 ['Mover-se','Ação de movimento: anda até o seu deslocamento. Pode ser trocada por sacar um item ou levantar.','Você se reposiciona.'],
 ['Preparar ação','Ação padrão: escolha uma ação e uma condição (ex.: "atacar quem passar pela porta"). Ela acontece quando a condição ocorrer, antes do seu próximo turno.','Você espera o momento certo.']];
function rollTerms(expr,mult){const clean=String(expr||'').replace(/[^0-9d+\-]/gi,' ').replace(/\s+/g,' ').trim().replace(/ (?=\d)/g,'+').replace(/\s/g,'');const t=O.parseRoll(clean);if(!t)return null;let tot=0,first=true,parts=[];
 t.forEach(x=>{if(x.d){const n=x.n*(first&&mult?mult:1);first=false;const rs=Array.from({length:Math.min(n,60)},()=>1+Math.floor(Math.random()*x.d));tot+=x.s*rs.reduce((a,b)=>a+b,0);parts.push(n+'d'+x.d+'['+rs.join(',')+']')}else{tot+=x.k;parts.push(String(x.k))}});return {tot:Math.max(0,tot),det:parts.join(' + ')}}
const toInt=v=>parseInt(String(v||'0').replace(/[^\d\-+]/g,''))||0;
function critOf(c){let m=20,x=2;String(c||'').split('/').forEach(p=>{p=p.trim();if(/^x\d/.test(p))x=+p.slice(1);else if(/^\d+$/.test(p))m=+p});return {m,x}}
function logMesa(l,t,c,fx){const me=O.me(),x=me&&H(me);window.OKJ_roll({w:x?x.nome:'',l,t,c:c||0,fx});if(fx)playFX(fx)}
function myEntry(){const c=S.combate;return c&&c.ordem.find(e=>e.tipo==='pc'&&e.ref===O.me())}
function targetOf(){const c=S.combate;const t=arSel&&c.ordem.find(e=>e.k===arSel);return t&&t.tipo==='npc'?t:null}
let actSel=null,respSeen=0;
const avgOf=d=>{const st=window.OKJ_COMBO&&window.OKJ_COMBO.dmgStats?window.OKJ_COMBO.dmgStats(d):null;return st?Math.round(st.av):0};
function pushPend(x){const c=S.combate;if(!c)return;c.pend=c.pend||[];c.pend.push(Object.assign({id:rid(),em:Date.now()},x));saveCombate()}
function skillRoll(sk,label,pend){const me=O.me(),b=O.skill(me,sk),n=d20(),tot=n+b;logMesa(label+' ('+sk+')',tot,n===20?1:n===1?-1:0);
 actRes={k:'info',big:String(tot),t:`${label}: d20 ${n} ${b>=0?'+':''}${b} = ${tot}`,s:pend?'⏳ Esperando o mestre decidir se deu certo.':(n===20?'20 natural!':n===1?'1 natural…':'')};
 if(pend)pushPend({kind:'teste',ref:me,nome:H(me).nome,txt:`${label}: ${sk} ${tot}`});pattern([18,40,18]);paintTab()}
function attack(i){const me=O.me(),sh=O.sheet(me),a=(sh.ataques||[])[i];if(!a)return;attackWith(a)}
function attackWith(a,fxn){const me=O.me(),tg=targetOf();const myk='p_'+me;
 const b=toInt(a.b),n=d20(),tot=n+b,cr=critOf(a.c),nm=tg?tg.nome:'alvo';
 if(!tg){toast('Escolha um alvo');return}
 const def=+tg.def||0;
 if(!def){const r=rollTerms(a.d,n>=cr.m?cr.x:0)||{tot:0,det:'?'};pushPend({kind:'atk',ref:me,nome:H(me).nome,to:tg.k,dmg:r.tot,txt:`${a.n} em ${nm}: ataque ${tot}${n>=cr.m?' (ameaça de crítico)':''}, ${r.tot} de dano se acertar`});
  actRes={k:'info',big:String(tot),t:`Ataque em ${nm}: ${tot}`,s:`⏳ ${nm} não tem Defesa cadastrada: o mestre decide se acertou (${r.tot} de dano).`};paintTab();logMesa(`${a.n} em ${nm}: ataque ${tot} (mestre decide)`,tot,0,{t:fxOf(me),to:tg.k,from:myk,n:fxn,res:'?'});return}
 const hit=tot>=def,crit=hit&&n>=cr.m;
 if(!hit){actRes={k:'miss',big:'ERROU',t:`d20 ${n} ${b>=0?'+':''}${b} = ${tot}`,s:'Não passou da Defesa dele.'};pattern([120]);paintTab();logMesa(`${a.n} em ${nm}: errou`,tot,n===1?-1:0,{t:'miss',to:tg.k,from:myk,res:'ERROU'});return}
 const r=rollTerms(a.d,crit?cr.x:0)||{tot:0,det:'?'};tg.pv=(+tg.pv||0)-r.tot;saveCombate();
 actRes={k:crit?'crit':'hit',big:crit?'CRÍTICO!':'ACERTOU!',t:`${r.tot} de dano em ${nm}`,s:`Ataque ${tot} (d20 ${n}). Dano: ${r.det}${crit?' · dados ×'+cr.x:''}`};paintTab();
 logMesa(`${crit?'CRÍTICO! ':''}${a.n} em ${nm}: ${r.tot} de dano`,tot,crit?1:0,{t:fxOf(me),to:tg.k,from:myk,crit,n:fxn,res:(crit?'CRÍTICO ':'')+r.tot});pattern(crit?[40,40,40,40,160]:[30,30,60])}
function comboCost(cb){const me=O.me(),CB=window.OKJ_COMBO,t=CB.totals(me,cb),on=((S.combate&&S.combate.cena)||{})[me]||[],nova=(cb.parts||[]).filter(p=>p.cena&&!on.includes(p.n));return {t,nova,pm:t.pm+nova.reduce((a,p)=>a+num(p.pm),0)}}
function useComboObj(cb){const me=O.me(),sh=O.sheet(me),CB=window.OKJ_COMBO;const {t,nova,pm}=comboCost(cb);const cc=S.combate;
 if(pm){if(num(sh.pm)<pm){toast(`Faltam PM: precisa de ${pm}, tem ${sh.pm||0}`);return false}sh.pm=String(num(sh.pm)-pm);O.persist();O.syncNow()}
 if(nova.length){cc.cena=cc.cena||{};cc.cena[me]=(cc.cena[me]||[]).concat(nova.map(p=>p.n));saveCombate()}
 if(t.hasAtk){attackWith({n:cb.n,b:sgn(t.ba),d:t.dmg,c:t.crit},cb.n);if(pm&&actRes){actRes.s=(actRes.s||'')+` · –${pm} PM (restam ${sh.pm})`;paintTab()}return true}
 const tg=targetOf(),r=t.dmg?rollTerms(t.dmg):null;
 actRes={k:'info',big:r?String(r.tot):'✦',t:`${cb.n}${tg?' em '+tg.nome:''}${r?': '+r.tot+' de dano':''}`,s:`${pm?'–'+pm+' PM (restam '+sh.pm+') · ':''}${r?'⏳ O mestre decide se o alvo resiste.':''}`};paintTab();
 if(r&&tg)pushPend({kind:'res',ref:me,nome:H(me).nome,to:tg.k,dmg:r.tot,txt:`${cb.n} em ${tg.nome}: ${r.tot} de dano (resistência?)`});
 logMesa(`${cb.n}${tg?' em '+tg.nome:''}${r?': '+r.tot+' de dano':''}${pm?' (–'+pm+' PM)':''}`,r?r.tot:'✦',0,{t:fxOf(me),to:tg?tg.k:'p_'+me,from:'p_'+me,n:cb.n,res:r?String(r.tot):''});return true}
function useCombo(i){const sh=O.sheet(O.me()),cb=window.OKJ_COMBO.combos(sh)[i];if(cb)useComboObj(cb)}
/* o que cada escolha faz, antes de completar */
function selInfo(sel){const me=O.me(),sh=O.sheet(me),CB=window.OKJ_COMBO,x={ic:'⚔',title:'',desc:'',pm:0,needT:false,pwAtk:false};
 if(sel.k==='atk'){const a=sh.ataques[sel.i];x.title=a.n;x.desc=`Teste ${a.b||'+0'} · dano ${a.d} (média ${avgOf(a.d)}) · crítico ${a.c||'x2'}`;x.needT=true}
 if(sel.k==='cb'){const cb=CB.combos(sh)[sel.i],k=comboCost(cb);x.ic='⚡';x.title=cb.n;x.pm=k.pm;x.needT=k.t.hasAtk;x.desc=`${k.pm?k.pm+' PM'+(k.nova.length?' (inclui marcar '+k.nova.map(p=>p.n.replace('Julgamento Divino: ','')).join(', ')+')':'')+' · ':''}${k.t.hasAtk?'ataque d20 '+sgn(k.t.ba)+' · ':''}${k.t.dmg?'dano '+k.t.dmg+' (média '+avgOf(k.t.dmg)+')':''}`}
 if(sel.k==='pw'){const p=sh.pw[sel.i],part=CB.partFor(sh,sel.i);x.ic='✦';x.title=p.n;
  if(CB.affectsAttack(p)&&(sh.ataques||[]).length){x.pwAtk=true;x.needT=true;const cb={n:p.n,atk:num(sel.atk),parts:[part]},k=comboCost(cb);x.pm=k.pm;x.desc=`Junto com ${esc((sh.ataques[num(sel.atk)]||{}).n||'')}: ${k.pm} PM · ataque d20 ${sgn(k.t.ba)} · dano ${k.t.dmg} (média ${avgOf(k.t.dmg)})${part.obs?' · ⚠ '+part.obs:''}`}
  else{x.pm=num(part.pm);x.desc=`${x.pm?x.pm+' PM · ':''}${(CB.pwData(p).e||CB.pwData(p).r||'').slice(0,160)}`}}
 if(sel.k==='mg'){const n=sh.mg[sel.i],d=window.T20M&&window.T20M.find(m=>m[0]===n);x.ic='✨';x.title=n;x.pm=d?PMC[d[1]]||0:0;const dm=d&&/(\d+d\d+(?:\s*\+\s*\d+)?)/.exec(d[9]||'');x.dmg=dm?dm[1].replace(/\s/g,''):'';x.desc=`${x.pm} PM${d?' · '+d[4]+' · '+d[5]:''}${x.dmg?' · dano '+x.dmg+' (média '+avgOf(x.dmg)+')':''}${d&&d[8]?' · resistência: '+d[8]:''}`}
 if(sel.k==='man'||sel.k==='soc'){const m=(sel.k==='man'?MAN:SOC)[sel.i];x.ic=sel.k==='man'?'🤼':'🗣';x.title=m[0];x.desc=`${m[1]} ${sgn(O.skill(me,m[1]))} · ${m[3]} O mestre decide o resultado.`}
 if(sel.k==='out'){const m=OUT[sel.i];x.ic='➜';x.title=m[0];x.desc=m[2]}
 if(sel.k==='it'){const it=sh.inv[sel.i];x.ic='🎒';x.title=it.n;x.desc='Gasta 1. '+(it.x||it.e||'')}
 x.tg=targetOf();x.ok=!(x.needT&&!x.tg)&&!(x.pm>num(sh.pm));x.why=x.needT&&!x.tg?'Toque num inimigo lá em cima para escolher o alvo.':x.pm>num(sh.pm)?`PM insuficientes: precisa de ${x.pm}, você tem ${sh.pm||0}.`:'';return x}
function runSel(){const sel=actSel;if(!sel)return;const x=selInfo(sel);if(!x.ok){toast(x.why);return}
 const A=document.querySelector('.arena');if(A)A.scrollIntoView({behavior:'smooth',block:'center'});actSel=null;respSeen=Date.now();
 setTimeout(()=>execSel(sel,x),A?650:0)}
function execSel(sel,x){const me=O.me(),sh=O.sheet(me),CB=window.OKJ_COMBO,tg=targetOf();
 if(sel.k==='atk')return attack(sel.i);
 if(sel.k==='cb')return useCombo(sel.i);
 if(sel.k==='pw'){const p=sh.pw[sel.i],part=CB.partFor(sh,sel.i);if(x.pwAtk)return useComboObj({n:p.n,atk:num(sel.atk),parts:[part]});
  if(x.pm){sh.pm=String(num(sh.pm)-x.pm);O.persist();O.syncNow()}actRes={k:'info',big:'✦',t:`${p.n}${x.pm?' · –'+x.pm+' PM (restam '+sh.pm+')':''}`,s:'Avisado à mesa. O mestre aplica o efeito.'};paintTab();
  logMesa(`usou ${p.n}${x.pm?' (–'+x.pm+' PM)':''}`,x.pm?'–'+x.pm+' PM':'✦',0,{t:fxOf(me),to:tg?tg.k:'p_'+me,from:'p_'+me,n:p.n});return}
 if(sel.k==='mg'){const n=sh.mg[sel.i];if(x.pm){sh.pm=String(num(sh.pm)-x.pm);O.persist();O.syncNow()}const r=x.dmg?rollTerms(x.dmg):null;
  actRes={k:'info',big:r?String(r.tot):'✨',t:`${n}${tg?' em '+tg.nome:''}${r?': '+r.tot+' de dano':''}`,s:`${x.pm?'–'+x.pm+' PM (restam '+sh.pm+') · ':''}${r&&tg?'⏳ O mestre decide se o alvo resiste.':'O mestre aplica o efeito.'}`};paintTab();
  if(r&&tg)pushPend({kind:'res',ref:me,nome:H(me).nome,to:tg.k,dmg:r.tot,txt:`${n} em ${tg.nome}: ${r.tot} de dano (resistência?)`});
  logMesa(`lançou ${n}${tg?' em '+tg.nome:''}${r?': '+r.tot+' de dano':''}`,r?r.tot:'✨',0,{t:'arcano',to:tg?tg.k:'p_'+me,from:'p_'+me,n,res:r?String(r.tot):''});return}
 if(sel.k==='man'||sel.k==='soc'){const m=(sel.k==='man'?MAN:SOC)[sel.i];return skillRoll(m[1],m[0]+(tg?' '+tg.nome:''),true)}
 if(sel.k==='out'){const m=OUT[sel.i];logMesa(m[0],'➜');actRes={k:'info',big:m[0],t:'Avisado à mesa.',s:m[0]==='Investida'?'Lembre: +2 no próximo ataque e –2 na Defesa até seu próximo turno.':''};paintTab();return}
 if(sel.k==='it'){const it=sh.inv[sel.i];if(!it)return;it.q=Math.max(0,(+it.q||1)-1);if(!it.q)sh.inv.splice(sel.i,1);O.persist();O.syncNow();logMesa('usou '+it.n,'🎒');actRes={k:'info',big:'🎒',t:'Usou '+it.n,s:it.x||it.e||''};paintTab()}}
const num=v=>Number(v)||0;
/* ações fora das regras: ideias dos jogadores e ajuda para o mestre */
const SKW=[[/convenc|negoci|pedir|acalm|persuad|implor|subornar/,'Diplomacia'],[/engan|ment|blef|fing|distra|disfar/,'Enganação'],[/amea[cç]|assust|intimid|grit|rugir/,'Intimidação'],[/pul|equilibr|acrob|rolar|balan[cç]|cambalh|desviar/,'Acrobacia'],[/empurr|levant|quebr|escal|arremess|corr|nad|segur|puxar|derrub/,'Atletismo'],[/escond|furtiv|sorrat|silenc/,'Furtividade'],[/toc|cant|dan[cç]|atu|piada|poema|discurso/,'Atuação'],[/lembr|saber|conhe|identific/,'Conhecimento'],[/magia|runa|arcan|ritual|feiti/,'Misticismo'],[/rez|deus|divin|or[aá]/,'Religião'],[/observ|procur|not|ouv|vigi/,'Percepção'],[/cur|ferid|estanc|enfaix/,'Cura'],[/fechadur|armadilh|abrir|roubar|bols/,'Ladinagem'],[/animal|cavalo|montar|bicho/,'Adestramento'],[/mir|acert|atir|lan[cç]ar/,'Pontaria']];
const sugSk=t=>{t=nrm(t);const f=SKW.find(([r])=>r.test(t));return f?f[1]:'Atletismo'};
const SKL=['Acrobacia','Adestramento','Atletismo','Atuação','Cavalgar','Conhecimento','Cura','Diplomacia','Enganação','Fortitude','Furtividade','Guerra','Intimidação','Intuição','Investigação','Jogatina','Ladinagem','Luta','Misticismo','Nobreza','Ofício','Percepção','Pilotagem','Pontaria','Reflexos','Religião','Sobrevivência','Vontade'];
const CDS=[[10,'Fácil'],[15,'Média'],[20,'Difícil'],[25,'Muito difícil'],[30,'Quase impossível']];
function pedidoForm(k,ref,txt){const sk=sugSk(txt||'');return `<div class="row wrap pform" data-pk="${k}"><select data-pf="sk">${SKL.map(n=>`<option${n===sk?' selected':''}>${n}</option>`).join('')}</select><select data-pf="cd">${CDS.map(([v,n])=>`<option value="${v}"${v===15?' selected':''}>${n} (CD ${v})</option>`).join('')}</select><select data-pf="bn"><option value="2">Ideia criativa: +2</option><option value="0" selected>Sem bônus</option><option value="-2">Situação ruim: –2</option></select><button class="btn gold" data-ped="${ref}">Pedir teste</button></div>`}
let npcSel={at:0,to:''};
function parseAt(t){const L=[];String(t||'').split(/[;\n]|,(?![^(]*\))/).forEach(x=>{const m=/(.+?)\s*([+-]\d+)\s*\(([^)]+)\)/.exec(x.trim());if(m){const inner=m[3].split(/,\s*/);L.push({n:m[1].trim(),b:m[2],d:inner[0].trim(),c:(inner.find(q=>/^\d+(\/x\d)?$|^x\d$/.test(q.trim()))||'x2').trim()})}});return L}
function npcTurnHTML(c,e){const L=parseAt(e.at),pcs=c.ordem.filter(q=>q.tipo==='pc'&&alive(q));const p=entryPV(e);if(!npcSel.to||!pcs.some(q=>q.ref===npcSel.to))npcSel.to=(pcs[0]||{}).ref||'';
 return `<div class="mbox anpc"><h3>👹 Vez de ${esc(e.nome)} <small>PV ${p.pv}/${p.max} · Def ${e.def||'?'}${e.tp?' · '+esc(e.tp):''}</small></h3>${e.no?`<p class="calc"><b>Suas notas:</b> ${esc(e.no)}</p>`:''}
 ${L.length?`<label>Ataque<select data-npcat>${L.map((a,i)=>`<option value="${i}"${npcSel.at===i?' selected':''}>${esc(a.n)} ${esc(a.b)} (${esc(a.d)}${a.c!=='x2'?', '+esc(a.c):''})</option>`).join('')}</select></label>
 <p class="olab">Alvo</p><div class="chips">${pcs.map(q=>{const s=O.sheet(q.ref);return `<button data-npcto="${q.ref}" aria-pressed="${npcSel.to===q.ref}">${esc(q.nome)} <small>Def ${O.defesa(s)}</small></button>`}).join('')}</div>
 <div class="row"><button class="btn gold big" data-npcgo>✔ Completar ação</button></div>`:`<p class="calc">Cadastre os ataques na aba Inimigos no formato <b>Nome +bônus (dano)</b>, ex.: Machado +8 (2d6+5, x3), para o app rolar sozinho.</p>`}
 <div class="row wrap anar"><input id="npcTx" placeholder="Outra ação: ex.: foge pela janela" autocomplete="off"><button class="btn" data-npcfree>Narrar</button></div></div>`}
function pendHTML(c){const P=c.pend||[];if(!P.length)return '';return `<div class="mbox apend"><h3>⏳ Precisa da sua decisão</h3>${P.map((x,i)=>`<div class="apitem"><p><b>${esc(x.nome)}</b>: ${esc(x.txt)}</p><div class="row wrap">${x.kind==='atk'?`<button class="btn gold" data-pok="${i}">✅ Acertou (−${x.dmg} PV)</button><button class="btn ghost" data-pno="${i}">❌ Errou</button>`:x.kind==='res'?`<button class="btn gold" data-pok="${i}">💥 Falhou na resistência (−${x.dmg})</button><button class="btn" data-phalf="${i}">½ Passou (−${Math.floor(x.dmg/2)})</button><button class="btn ghost" data-pno="${i}">Sem efeito</button>`:`<button class="btn gold" data-pok="${i}">✅ Deu certo</button><button class="btn ghost" data-pno="${i}">❌ Não deu</button>`}</div></div>`).join('')}</div>`}
function mestreAids(c){const id=(c.ideias||[]);const cur=c.ordem[c.vez];const pcs=c.ordem.filter(e=>e.tipo==='pc');
 return `${pendHTML(c)}${cur&&cur.tipo==='npc'?npcTurnHTML(c,cur):''}${id.map((x,i)=>`<div class="mbox aidea"><h3>🎭 ${esc(x.nome)} quer fazer algo <small>fora das regras?</small></h3><p class="aq">“${esc(x.t)}”</p>
  <p class="calc">Sugestão: teste de <b>${sugSk(x.t)}</b>. Se fizer sentido e for divertido, deixe tentar.</p>${pedidoForm('i'+i,x.ref,x.t)}
  <div class="row wrap"><button class="btn" data-iok="${i}">✅ Pode, sem teste</button><button class="btn ghost" data-ino="${i}">✋ Não dá agora</button></div></div>`).join('')}
 ${c.pedido?`<div class="mbox"><p class="calc">⏳ Esperando ${esc((H(c.pedido.ref)||{}).nome||'')} rolar ${esc(c.pedido.sk)} (CD ${c.pedido.cd}). <button class="btn ghost" data-pedx>Cancelar</button></p></div>`:''}
 <details class="mbox aguide"><summary>🎭 Ajuda: jogador fez algo que não está nas regras</summary>
  <ol><li><b>Diga "sim, e…" ou "sim, mas…"</b> em vez de "não". Só negue se for impossível na história.</li>
  <li><b>Escolha a perícia mais próxima</b> do que ele descreveu (o app sugere). Conversar = Diplomacia, enganar = Enganação, força bruta = Atletismo, malabarismo = Acrobacia.</li>
  <li><b>Escolha a dificuldade:</b> Fácil 10 · Média 15 · Difícil 20 · Muito difícil 25 · Quase impossível 30.</li>
  <li><b>Recompense criatividade</b> com +2. Situação ruim (escuro, ferido, pressa): –2.</li>
  <li><b>Defina o custo:</b> algo rápido gasta a ação padrão; algo demorado, a rodada inteira (ação completa).</li>
  <li><b>Se falhar, a história anda mesmo assim</b>: algo dá errado de um jeito interessante, mas o jogo não trava.</li></ol>
  <p class="olab">Pedir um teste agora</p><div class="row wrap"><select data-pf="who">${pcs.map(e=>`<option value="${e.ref}">${esc(e.nome)}</option>`).join('')}</select></div>${pedidoForm('g','?','')}</details>`}
function pedidoHTML(c){const p=c&&c.pedido;if(!p||p.ref!==O.me())return '';return `<div class="mbox apedido"><h3>🎲 O mestre pede um teste</h3><p>${p.t?'“'+esc(p.t)+'” · ':''}Teste de <b>${esc(p.sk)}</b>${p.bn?` (${p.bn>0?'+':''}${p.bn} de circunstância)`:''}</p><button class="btn gold big" data-pedroll>Rolar ${esc(p.sk)} ${sgn(O.skill(O.me(),p.sk)+num(p.bn))}</button></div>`}
function actHTML(c,mine){const me=O.me(),sh=O.sheet(me),x=H(me),tg=targetOf(),CB=window.OKJ_COMBO;
 const tabs=[['atk','⚔ Atacar'],['pw','✦ Poderes'],['mg','✨ Magias'],['man','🤼 Manobras'],['soc','🗣 Social'],['it','🎒 Itens'],['fal','💬 Falar'],['idea','🎭 Ideia'],['def','🛡 Defesa']];
 const R=actRes,isSel=(k,i)=>actSel&&actSel.k===k&&actSel.i===i?' pick':'';
 const resp=(c.resp||{})[me];let res='';
 if(resp&&resp.em>respSeen)res+=`<div class="ares ${resp.ok?'hit':'miss'}"><b>${resp.ok?'DEU CERTO':'NÃO DEU'}</b><span>Mestre: ${esc(resp.t)}</span></div>`;
 if(R)res+=`<div class="ares ${R.k}"><b>${esc(R.big)}</b><span>${esc(R.t)}</span><small>${esc(R.s||'')}</small></div>`;
 const opt=(k,i,b,sm,em)=>`<button class="aact${k==='cb'?' cb':''}${isSel(k,i)}" data-sel="${k}:${i}"><b>${b}</b><small>${sm}</small>${em?`<em>${em}</em>`:''}</button>`;
 let body='';const CBL=CB?CB.combos(sh):[];
 if(actTab==='atk')body=`${CBL.length?`<p class="olab">⚡ Seus combos</p>${CBL.map((cb,i)=>{const k=comboCost(cb);return opt('cb',i,'⚡ '+esc(cb.n),`${k.pm?k.pm+' PM · ':''}${k.t.hasAtk?'d20 '+sgn(k.t.ba)+' · ':''}${esc(k.t.dmg||'')}${k.t.dmg?' (~'+avgOf(k.t.dmg)+')':''}`,esc((cb.parts||[]).map(p=>p.n).concat(k.t.a?[k.t.a.n]:[]).join(' + ')))}).join('')}<p class="olab">Ataques simples</p>`:''}${(sh.ataques||[]).map((a,i)=>opt('atk',i,esc(a.n||'Ataque'),`${esc(a.b||'+0')} · ${esc(a.d||'?')} (~${avgOf(a.d)}) · crít ${esc(a.c||'x2')}`)).join('')||'<p class="calc">Sem ataques na ficha.</p>'}
  <p class="olab">Outras ações</p>${OUT.map(([n,r,z],i)=>opt('out',i,n,z)).join('')}`;
 if(actTab==='pw'){const L=(sh.pw||[]).map((p,i)=>[p,i]),act=CB?L.filter(([p])=>CB.isActive(p)):L,pas=CB?L.filter(([p])=>!CB.isActive(p)):[];
  body=act.length?act.map(([p,i])=>opt('pw',i,esc(p.n),CB&&CB.affectsAttack(p)?'Usa junto com um ataque':esc(p.c||'Poder'))).join(''):'<p class="calc">Nenhum poder que se ativa.</p>';
  if(pas.length)body+=`<details class="cbpas"><summary>Passivos (já valem sozinhos): ${pas.length}</summary><p>${esc(pas.map(([p])=>p.n).join(', '))}</p></details>`}
 if(actTab==='mg')body=(sh.mg||[]).length?(sh.mg||[]).map((n,i)=>{const d=window.T20M&&window.T20M.find(m=>m[0]===n);return opt('mg',i,esc(n),d?d[1]+'º círculo · '+(PMC[d[1]]||'?')+' PM · '+esc(d[4]):'')}).join(''):'<p class="calc">Nenhuma magia na ficha.</p>';
 if(actTab==='man')body=MAN.map(([n,sk,r,z],i)=>opt('man',i,n,`${sk} ${sgn(O.skill(me,sk))} · ${z}`)).join('');
 if(actTab==='soc')body=SOC.map(([n,sk,r,z],i)=>opt('soc',i,n,`${sk} ${sgn(O.skill(me,sk))} · ${z}`)).join('')+`<label class="asel">Outra perícia<select data-askill><option value="">Escolha…</option>${SKL.map(n=>`<option>${n}</option>`).join('')}</select></label>`;
 if(actTab==='it'){const L=(sh.inv||[]).map((it,i)=>[it,i]).filter(([it])=>['alquimico','pocao','comida'].includes(it.c)||it.ct==='consumivel'||/poção|pocao/i.test(it.n));body=L.length?L.map(([it,i])=>opt('it',i,esc(it.n)+(+it.q>1?' ×'+it.q:''),'Usar (gasta 1)')).join(''):'<p class="calc">Nenhum consumível no inventário.</p>'}
 if(actTab==='fal')body=`<textarea id="aFala" maxlength="200" placeholder="O que ${esc(x?x.nome:'você')} diz?"></textarea><div class="row"><button class="btn gold" data-afala>Falar para a mesa</button></div>`;
 if(actTab==='idea')body=`<textarea id="aIdea" maxlength="240" placeholder="Ex.: cortar a corda do lustre para cair em cima do ogro"></textarea><div class="row"><button class="btn gold" data-aidea>Mandar para o mestre</button></div><p class="calc">Não está nas regras? O mestre decide se pede um teste, se deixa ou não.</p>`;
 if(actTab==='def')body=`<div class="adef"><div><small>Sua Defesa</small><b>${O.defesa(sh)}</b></div><div><small>PV</small><b>${sh.pv||0}/${sh.pvMax||0}</b></div><div><small>PM</small><b>${sh.pm||0}/${sh.pmMax||0}</b></div></div><div class="row wrap">${['Fortitude','Reflexos','Vontade','Iniciativa'].map(k=>`<button class="btn" data-ares="${k}">${k} ${sgn(O.skill(me,k))}</button>`).join('')}</div>`;
 let conf='';if(actSel){const q=selInfo(actSel);conf=`<div class="aconf"><small>Você vai usar</small><b>${q.ic} ${esc(q.title)}${q.tg&&q.needT?` <span>→ ${esc(q.tg.nome)}</span>`:''}</b><p>${esc(q.desc)}</p>${q.pm?`<p class="apmafter">💧 Seus PM: ${num(sh.pm)} → <b>${num(sh.pm)-q.pm}</b> depois de usar</p>`:''}
  ${q.pwAtk?`<label>Com qual ataque?<select data-pwatk>${sh.ataques.map((a,i)=>`<option value="${i}"${num(actSel.atk)===i?' selected':''}>${esc(a.n)} (${esc(a.b)}, ${esc(a.d)})</option>`).join('')}</select></label>`:''}
  ${q.why?`<p class="awhy">${esc(q.why)}</p>`:''}<div class="row"><button class="btn gold big" data-ago ${q.ok?'':'disabled'}>✔ Completar ação</button><button class="btn ghost" data-asx>Trocar</button></div></div>`}
 return pedidoHTML(c)+`<div class="mbox aturn${mine?' mine':''}"><h3>${mine?'⚔ Sua vez, '+esc(x?x.nome:''):'Suas ações'} <small>PM ${sh.pm||0}/${sh.pmMax||0}${tg?' · Alvo: <b>'+esc(tg.nome)+'</b>':''}</small></h3>
 ${res}${conf}<div class="atabs">${tabs.map(([k,n])=>`<button class="${actTab===k?'on':''}" data-atab="${k}">${n}</button>`).join('')}</div><div class="abody">${body}</div>
 <div class="row aroll"><input id="aRoll" placeholder="Rolar dados: 2d6+3" autocomplete="off"><button class="btn" data-aroll>Rolar</button></div>
 ${mine?'<button class="btn big aendb" data-aend>Terminar meu turno ›</button>':''}</div>`}
function actClick(d,b){const me=O.me(),sh=me&&O.sheet(me);if(!sh)return false;
 if(d.atab){actTab=d.atab;if(actTab==='pw'&&O.needP)O.needP(()=>paintTab());if(actTab==='mg'&&O.needM)O.needM(()=>paintTab());paintTab();return true}
 if(d.sel){const [k,i]=d.sel.split(':');const need=k==='pw'?(O.needP||(f=>f())):k==='mg'?(O.needM||(f=>f())):(f=>f());need(()=>{actSel={k,i:+i,atk:0};actRes=null;paintTab();setTimeout(()=>{const el=document.querySelector('.aconf');if(el)el.scrollIntoView({behavior:'smooth',block:'nearest'})},60)});return true}
 if('ago' in d){runSel();return true}
 if('asx' in d){actSel=null;paintTab();return true}
 if(d.ares){skillRoll(d.ares,'Teste de '+d.ares);return true}
 if('afala' in d){const t=($('aFala').value||'').trim();if(!t)return true;window.OKJ_roll({w:H(me).nome,l:'💬 "'+t+'"',t:'💬',fala:me});bubble(me,t);$('aFala').value='';return true}
 if('aroll' in d){const r=rollTerms($('aRoll').value);if(!r){toast('Ex.: 2d6+3');return true}logMesa('Rolagem '+$('aRoll').value,r.tot);actRes={k:'info',big:String(r.tot),t:$('aRoll').value,s:r.det};paintTab();return true}
 if('aend' in d){const c=S.combate,cur=c&&c.ordem[c.vez];if(cur&&cur.tipo==='pc'&&cur.ref===me){actRes=null;actSel=null;arSel=null;step(1)}return true}
 if('aidea' in d){const t=($('aIdea').value||'').trim();if(!t)return true;const c=S.combate;c.ideias=c.ideias||[];c.ideias.push({id:rid(),ref:me,nome:H(me).nome,t,em:Date.now()});saveCombate();logMesa('🎭 ideia: "'+t+'"','🎭');actRes={k:'info',big:'🎭',t:'Ideia enviada ao mestre',s:'Ele vai decidir: pedir um teste, deixar ou não.'};paintTab();return true}
 if('pedroll' in d){const c=S.combate,p=c&&c.pedido;if(!p)return true;const b0=O.skill(me,p.sk)+num(p.bn),n=d20(),tot=n+b0,ok=tot>=p.cd;c.pedido=null;saveCombate();
  logMesa(`${p.sk}${p.t?' ('+p.t+')':''}: ${ok?'SUCESSO':'FALHOU'}`,tot,n===20?1:n===1?-1:0);actRes={k:ok?'hit':'miss',big:ok?'SUCESSO!':'FALHOU',t:`${p.sk}: d20 ${n} ${sgn(b0)} = ${tot}`,s:ok?'Conseguiu! O mestre narra o resultado.':'Não deu certo… mas a história continua.'};pattern(ok?[30,30,60]:[120]);paintTab();return true}
 return false}
function bubble(ref,t){const {A,L:fx}=fxLayer();if(!A)return;const el=A.querySelector(`[data-ak="p_${ref}"]`);if(!el||!fx)return;const r=el.getBoundingClientRect(),R=A.getBoundingClientRect();
 const bb=document.createElement('div');bb.className='abub';bb.textContent=t;bb.style.left=Math.min(R.width-110,Math.max(110,r.left-R.left+r.width/2))+'px';bb.style.top=(r.top-R.top-6)+'px';fx.appendChild(bb);setTimeout(()=>bb.remove(),6000)}
const sgn=v=>(v>=0?'+':'')+v;
/* camada fixa dos efeitos: sobrevive quando a arena é redesenhada */
function fxLayer(){const A=document.querySelector('.arena');if(!A)return {};let L=$('fxL');if(!L){L=document.createElement('div');L.id='fxL';document.body.appendChild(L)}const R=A.getBoundingClientRect();Object.assign(L.style,{left:R.left+'px',top:R.top+'px',width:R.width+'px',height:R.height+'px'});return {A,L,R}}
/* ----- efeitos de luta por classe (vistos por toda a mesa) ----- */
const FXCLS=[['paladino','divino'],['clerigo','sagrado'],['ladino','furtivo'],['bucaneiro','bucaneiro'],['arcanista','arcano'],['mago','arcano'],['feiticeiro','arcano'],['bruxo','arcano'],['barbaro','furia'],['bardo','musica'],['cacador','flecha'],['cavaleiro','cavaleiro'],['druida','natureza'],['guerreiro','corte'],['inventor','invento'],['lutador','soco'],['nobre','nobre'],['treinador','natureza'],['frade','sagrado'],['santo','sagrado']];
const nrm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function fxOf(ref){const sh=O.sheet(ref)||{},c=nrm(sh.multi&&sh.classes&&sh.classes[0]?sh.classes[0].c:sh.classe||(H(ref)||{}).classe);const f=FXCLS.find(([k])=>c.includes(k));return f?f[1]:'corte'}
const FXN={divino:'Golpe Divino',sagrado:'Luz Sagrada',furtivo:'Ataque Furtivo',bucaneiro:'Lâmina Ousada',arcano:'Feitiço Arcano',furia:'Fúria',musica:'Canção de Batalha',flecha:'Disparo Certeiro',cavaleiro:'Investida',natureza:'Fúria da Natureza',corte:'Golpe de Aço',invento:'Engenhoca',soco:'Golpe Marcial',nobre:'Comando Real'};
function fxSound(t,crit){const T=(f,d,ty,v,dl)=>setTimeout(()=>arTone(f,d,ty,v),dl||0);
 ({divino:()=>{T(880,.6,'sine',.15);T(1320,.7,'sine',.1,80);T(220,.5,'triangle',.2,180)},sagrado:()=>{T(990,.8,'sine',.14);T(1480,.8,'sine',.08,120)},furtivo:()=>{T(2400,.08,'sawtooth',.08);T(1800,.1,'sawtooth',.08,120);T(120,.25,'square',.12,200)},
  arcano:()=>{T(400,.5,'sine',.12);T(800,.4,'triangle',.1,150);T(1600,.3,'sine',.08,300)},furia:()=>{T(70,.7,'sawtooth',.25);T(55,.6,'square',.15,100)},musica:()=>{[523,659,784,1046].forEach((f,i)=>T(f,.25,'triangle',.1,i*90))},
  flecha:()=>{T(1200,.15,'sine',.08);T(300,.15,'square',.12,260)},cavaleiro:()=>{T(150,.4,'sawtooth',.18);T(900,.3,'triangle',.1,250)},natureza:()=>{T(300,.6,'triangle',.12);T(450,.5,'sine',.08,120)},
  corte:()=>{T(2000,.1,'sawtooth',.08);T(1700,.1,'sawtooth',.08,110);T(1400,.12,'sawtooth',.08,220)},invento:()=>{T(600,.1,'square',.08);T(90,.5,'sawtooth',.2,200)},soco:()=>{T(110,.2,'square',.2);T(90,.25,'square',.2,150)},
  nobre:()=>{T(523,.3,'triangle',.12);T(784,.5,'triangle',.12,150)},bucaneiro:()=>{T(2200,.08,'sawtooth',.08);T(1500,.1,'sawtooth',.08,90)}}[t]||(()=>T(300,.2)))();if(crit)T(1760,.5,'sine',.1,350)}
function playFX(f){const {A,L,R}=fxLayer();if(!A||!f)return;
 const pos=k=>{const el=k&&A.querySelector(`[data-ak="${k}"]`);if(!el)return [R.width/2,R.height/2,el];const r=el.getBoundingClientRect();return [r.left-R.left+r.width/2,r.top-R.top+r.height*.4,el]};
 const [tx,ty,tel]=pos(f.to||f.from),[ax,ay]=pos(f.from),t=f.t||'corte',big=f.crit?1.35:1;
 const add=(cls,css,html)=>{const e=document.createElement('div');e.className='fx '+cls;Object.assign(e.style,css||{});if(html)e.innerHTML=html;L.appendChild(e);setTimeout(()=>e.remove(),1900);return e};
 const at={left:tx+'px',top:ty+'px','--s':big};
 const parts=(n,cls,ch,spread)=>{for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,d=(spread||70)*(0.4+Math.random()*.8)*big;add(cls,Object.assign({},at,{'--dx':Math.cos(a)*d+'px','--dy':Math.sin(a)*d+'px',animationDelay:(Math.random()*.25)+'s'}),ch||'')}};
 const beam=(cls)=>{const dx=tx-ax,dy=ty-ay,len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx)*180/Math.PI;add(cls,{left:ax+'px',top:ay+'px',width:len+'px',transform:`rotate(${ang}deg)`})};
 if(t!=='miss')add('flash fx-'+t,{});
 if(f.res)setTimeout(()=>add('fxres'+(t==='miss'?' bad':f.res==='?'?' wait':''),{left:tx+'px',top:(ty+10)+'px'},esc(f.res==='?'?'MESTRE DECIDE':t==='miss'?'ERROU':f.res)),t==='miss'?0:450);
 if(t==='miss'){add('whoosh',{left:ax+'px',top:ay+'px','--dx':(tx-ax)+'px','--dy':(ty-ay)+'px'});arTone(900,.25,'sine',.06);return}
 ({divino:()=>{add('pillar gold',{left:tx+'px'});add('ring gold',at);add('cross gold',at);parts(16,'spark gold')},
  sagrado:()=>{add('pillar white',{left:tx+'px'});add('ring white',at);add('cross white',at);parts(12,'spark white')},
  furtivo:()=>{add('smoke',at);add('slash x1 dark',at);add('slash x2 dark',at);parts(10,'spark purple',null,50)},
  bucaneiro:()=>{add('slash x1',at);add('slash x2',at);add('slash x3',at);parts(10,'spark gold',null,60)},
  arcano:()=>{add('rune',at,'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="34"/><polygon points="50,6 88,72 12,72"/><polygon points="50,94 12,28 88,28"/></svg>');beam('bolt purple');add('ring purple',at);parts(14,'spark purple')},
  furia:()=>{add('ring red',at);add('ring red r2',at);add('crack',at,'<svg viewBox="0 0 100 100"><path d="M50 50 L30 20 L38 10 M50 50 L80 30 L92 34 M50 50 L60 85 L52 96 M50 50 L15 62 L4 58 M50 50 L72 70"/></svg>');parts(14,'spark red',null,90)},
  musica:()=>{for(let i=0;i<7;i++)add('note',{left:ax+'px',top:ay+'px','--dx':(tx-ax)+'px','--dy':(ty-ay)+'px',animationDelay:i*.08+'s'},['♪','♫','♬'][i%3]);add('ring gold',Object.assign({},at,{animationDelay:'.5s'}))},
  flecha:()=>{add('arrow',{left:ax+'px',top:ay+'px','--dx':(tx-ax)+'px','--dy':(ty-ay)+'px',transform:`rotate(${Math.atan2(ty-ay,tx-ax)*180/Math.PI}deg)`});add('ring white',Object.assign({},at,{animationDelay:'.3s'}));parts(8,'spark white',null,40)},
  cavaleiro:()=>{beam('lance');add('shield',at);add('ring white',at);parts(10,'spark gold')},
  natureza:()=>{for(let i=0;i<10;i++){const a=i/10*Math.PI*2;add('leaf',Object.assign({},at,{'--dx':Math.cos(a)*80*big+'px','--dy':Math.sin(a)*80*big+'px',animationDelay:i*.03+'s'}),'🍃')}add('ring green',at);add('thorns',at)},
  corte:()=>{add('slash x1',at);add('slash x2',at);add('slash x3',at);parts(12,'spark white',null,60)},
  invento:()=>{add('gear',Object.assign({},at,{'--o':'-30px'}),'⚙');add('gear g2',Object.assign({},at,{'--o':'30px'}),'⚙');add('boom',at);parts(16,'spark orange',null,90)},
  soco:()=>{add('star',at);add('ring white',at);add('ring white r2',at);parts(8,'spark white',null,50)},
  nobre:()=>{add('crown',at,'👑');add('ring gold',at);parts(14,'spark gold')}}[t]||(()=>add('slash x1',at)))();
 add('fxname'+(f.crit?' crit':''),{left:tx+'px',top:(ty-70)+'px'},(f.crit?'CRÍTICO · ':'')+esc(f.n||FXN[t]||''));
 if(tel){tel.classList.remove('hit');void tel.offsetWidth;tel.classList.add('hit')}if(t==='furia'){L.classList.remove('ashake');void L.offsetWidth;L.classList.add('ashake')}fxSound(t,f.crit)}
function startCombat(){const ordem=[];
 Object.keys(setup.cards).filter(id=>setup.cards[id]&&H(id)).forEach(id=>{const x=H(id);ordem.push({k:'p_'+id,ref:id,tipo:'pc',nome:x.nome,ini:d20()+O.iniMod(id),cond:[]})});
 Object.entries(setup.foes).forEach(([bid,q])=>{const b=S.best[bid];if(!b)return;for(let i=0;i<q;i++)ordem.push(foeEntry(b,bid,q>1?i+1:0))});
 if(!ordem.length){toast('Marque pelo menos um participante');return}
 S.combate={ativo:true,rodada:1,vez:0,ordem,inicio:Date.now()};sortOrder(S.combate);S.combate.vez=0;setup=null;saveCombate();lastVez='';combatChanged();toast('Combate começou!')}
function foeEntry(b,bid,n){return {k:'e_'+rid(),bid,tipo:'npc',nome:b.nome+(n?' '+n:''),img:b.img||'',tp:b.tp||'',tam:b.tam||'',pub:b.pub||'',at:b.at||'',no:b.no||'',pv:+b.pv||1,pvMax:+b.pv||1,def:+b.def||0,ini:d20()+(+b.ini||0),cond:[]}}

/* ----- rolagens ----- */
function rolHTML(){const t=d=>new Date(d).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 return `${isM()?`<div class="mbox"><h3>Rolagem escondida <small>só você vê</small></h3><div class="row"><input id="srIn" value="1d20" style="max-width:140px" autocomplete="off"><button class="btn gold" data-sroll>Rolar escondido</button></div>${S.secret.length?`<div class="rlist">${S.secret.map(x=>`<div><span>${esc(x.e)} · ${x.h}</span><b>${x.t}</b></div>`).join('')}</div>`:''}</div>`:''}
 <div class="mbox"><h3>Rolagens da mesa <small>toda rolagem feita no app aparece aqui</small></h3>${S.rol.length?`<div class="rlist">${S.rol.map(r=>`<div class="${r.data.c===1?'c20':r.data.c===-1?'c1':''}"><span>${esc(r.data.w?r.data.w+' · ':'')}${esc(r.data.l)} · ${t(r.criado)}</span><b>${r.data.t}</b></div>`).join('')}</div>`:'<p class="calc">Ninguém rolou ainda.</p>'}</div>`}

/* ----- bestiário ----- */
let bEdit=null;
function bestHTML(){const bs=Object.entries(S.best).sort((a,b)=>(a[1].nome||'').localeCompare(b[1].nome||''));
 if(bEdit){const b=bEdit.d;return `<div class="mbox"><h3>${bEdit.id?'Editar inimigo':'Novo inimigo'}</h3>
  <div class="bimg">${b.img?`<img src="${esc(b.img)}" alt="">`:'<i>☠</i>'}<label class="btn" for="bFile">Imagem (opcional)</label><input type="file" id="bFile" accept="image/*" hidden></div>
  <label>Nome<input id="bN" value="${esc(b.nome||'')}" maxlength="30" placeholder="Ex.: Goblin Saqueador"></label>
  <div class="g3"><label>PV<input id="bPV" type="number" value="${b.pv||''}"></label><label>Defesa<input id="bDef" type="number" value="${b.def||''}"></label><label>Iniciativa<input id="bIni" type="number" value="${b.ini||''}" placeholder="+0"></label></div>
  <label>ND <small>nível de desafio</small><input id="bND" value="${esc(b.nd||'')}" maxlength="6" placeholder="Ex.: 1/2"></label>
  <div class="g2"><label>Raça / tipo <small>jogadores veem</small><input id="bTp" value="${esc(b.tp||'')}" maxlength="40" placeholder="Ex.: Humanoide (goblin)"></label><label>Tamanho <small>jogadores veem</small><select id="bTam">${['','Minúsculo','Pequeno','Médio','Grande','Enorme','Colossal'].map(t=>`<option${(b.tam||'')===t?' selected':''}>${t}</option>`).join('')}</select></label></div>
  <label>O que os jogadores sabem <small>aparece para todos</small><textarea id="bPub" placeholder="Ex.: Covardes, atacam em bando e fogem quando o líder cai.">${esc(b.pub||'')}</textarea></label>
  <label>Ataques <small>só o mestre</small><textarea id="bAt" placeholder="Ex.: Lança +6 (1d8+3)">${esc(b.at||'')}</textarea></label>
  <label>Anotações do mestre<textarea id="bNo" placeholder="Táticas, fraquezas, tesouro…">${esc(b.no||'')}</textarea></label>
  <div class="row"><button class="btn gold" data-bsave>Salvar</button><button class="btn" data-bcancel>Cancelar</button>${bEdit.id?'<button class="btn ghost" data-bdel>Apagar</button>':''}</div></div>`}
 return `<div class="row" style="margin-bottom:10px"><button class="btn gold" data-bnew>+ Novo inimigo</button></div>${bs.length?`<div class="blist">${bs.map(([id,b])=>`<button class="bitem" data-bedit="${id}">${b.img?`<img src="${esc(b.img)}" alt="">`:'<i>☠</i>'}<span><b>${esc(b.nome)}</b><small>${b.nd?'ND '+esc(b.nd)+' · ':''}PV ${b.pv||0} · Def ${b.def||0} · Ini ${b.ini>=0?'+':''}${b.ini||0}</small></span></button>`).join('')}</div>`:'<div class="empty"><b>Seu bestiário está vazio</b><p>Crie inimigos e NPCs uma vez e reutilize em qualquer combate.</p></div>'}`}

/* ----- diário ----- */
let dEdit=null;
function diarioHTML(){const all=Object.entries(S.diario),ds=all.filter(([,d])=>!d.k).sort((a,b)=>(b[1].n||0)-(a[1].n||0));
 if(dEdit){const d=dEdit.d;return `<div class="mbox"><h3>${dEdit.id?'Editar sessão':'Nova sessão'}</h3><div class="g2"><label>Sessão nº<input id="dNum" type="number" value="${d.n||''}"></label><label>Data<input id="dDt" type="date" value="${esc(d.dt||'')}"></label></div>
  <label>Título<input id="dTi" value="${esc(d.ti||'')}" maxlength="60" placeholder="Ex.: A queda de Meteora"></label>
  <label>O que aconteceu<textarea id="dRe" style="min-height:140px">${esc(d.re||'')}</textarea></label>
  <div class="g2"><label>Tesouro<input id="dTe" value="${esc(d.te||'')}" placeholder="Ex.: T$ 300, Anel do capitão"></label><label>XP / níveis<input id="dXp" value="${esc(d.xp||'')}" placeholder="Ex.: todos sobem para 7"></label></div>
  <div class="row"><button class="btn gold" data-dsave>Salvar</button><button class="btn" data-dcancel>Cancelar</button>${dEdit.id?'<button class="btn ghost" data-ddel>Apagar</button>':''}</div></div>`}
 const me=O.me(),cad=me?(O.sheet(me).caderno||[]):[];
 const revs=all.filter(([,d])=>d.k==='rev'&&(isM()||!d.para||!d.para.length||d.para.includes(me))).sort((a,b)=>b[1].em-a[1].em);
 const npcs=all.filter(([,d])=>d.k==='npc').sort((a,b)=>b[1].em-a[1].em);
 const who=id=>O.heroes().filter(h=>((O.sheet(h.id)||{}).caderno||[]).some(x=>x.id===id)).map(h=>h.nome);
 const tabs=`<div class="vtog"><button class="${dView==='rev'?'on':''}" data-dview="rev">📜 ${isM()?'Revelações':'Informações'}</button><button class="${dView==='cad'?'on':''}" data-dview="cad">${isM()?'👤 Personagens':'📓 Personagens'}</button><button class="${dView==='ses'?'on':''}" data-dview="ses">🗓 Sessões</button></div>`;
 const card=(id,d,extra)=>`<article class="mbox drev">${d.img?`<img src="${esc(d.img)}" alt="">`:''}<div><h3>${esc(d.ti||'Sem título')}<small>${new Date(d.em).toLocaleDateString('pt-BR')}</small></h3>${d.tx?`<p>${esc(d.tx).replace(/\n/g,'<br>')}</p>`:''}${extra||''}</div></article>`;
 const myCad=t=>cad.map((x,i)=>[x,i]).filter(([x])=>(x.tipo||'npc')===t);
 const cadCards=(L,empty)=>L.length?L.map(([x,i])=>card(x.id,{ti:x.ti,tx:x.tx,img:x.img,em:x.em},`<label>Minhas anotações<textarea data-cnota="${i}" placeholder="O que você acha disso?">${esc(x.nota||'')}</textarea></label><button class="btn ghost" data-cdel="${i}">Tirar do caderno</button>`)).join(''):`<div class="empty"><b>Nada anotado</b><p>${empty}</p></div>`;
 if(dView==='rev'&&!isM())return tabs+cadCards(myCad('info'),'Quando o mestre revelar algo, toque em "Anotar no meu caderno" para guardar aqui.');
 if(dView==='rev')return tabs+(revs.length?revs.map(([id,d])=>card(id,d,isM()?`${d.para&&d.para.length?`<p class="calc">Só para ${esc(d.para.map(i=>(H(i)||{}).nome).join(', '))}</p>`:''}<p class="calc">📓 ${(w=>w.length?'Anotado por '+esc(w.join(', ')):'Ninguém anotou')(who(id))}</p><div class="row"><button class="btn" data-dshow="${id}">Mostrar de novo</button><button class="btn ghost" data-ddelr="${id}">Apagar</button></div>`:'')).join(''):'<div class="empty"><b>Nada revelado ainda</b><p>Tudo que o mestre revelar como informação fica guardado aqui.</p></div>');
 if(dView==='cad'){if(isM())return tabs+(npcs.length?npcs.map(([id,d])=>{const w=who(id);return card(id,d,`<p class="calc">📓 ${w.length?'Anotado por '+esc(w.join(', ')):'Ninguém anotou'}</p><div class="row"><button class="btn" data-dshow="${id}">Mostrar de novo</button><button class="btn ghost" data-ddelr="${id}">Apagar</button></div>`)}).join(''):'<div class="empty"><b>Nenhum personagem apresentado</b><p>Em Revelar, escolha "Personagem ou NPC". Cada jogador decide se anota.</p></div>');
  return tabs+cadCards(myCad('npc'),'Quando o mestre apresentar um personagem, toque em "Anotar no meu caderno".')}
 return tabs+`${isM()?'<div class="row" style="margin-bottom:10px"><button class="btn gold" data-dnew>+ Registrar sessão</button></div>':''}${ds.length?ds.map(([id,d])=>`<article class="mbox ses"><h3>${d.n?'Sessão '+d.n+' · ':''}${esc(d.ti||'Sem título')}<small>${d.dt?new Date(d.dt+'T12:00').toLocaleDateString('pt-BR'):''}</small></h3>${d.re?`<p>${esc(d.re).replace(/\n/g,'<br>')}</p>`:''}${d.te||d.xp?`<p class="calc">${d.te?'💰 '+esc(d.te):''}${d.te&&d.xp?' · ':''}${d.xp?'⭐ '+esc(d.xp):''}</p>`:''}${isM()?`<button class="btn" data-dedit="${id}">Editar</button>`:''}</article>`).join(''):'<div class="empty"><b>Nenhuma sessão registrada</b><p>O resumo de cada sessão fica aqui para a mesa relembrar.</p></div>'}`}

/* revelações: Diário (informação) e caderno pessoal (personagens e NPCs) */
function logReveal(r){const row={k:r.tipo==='npc'?'npc':'rev',ti:r.titulo||'',tx:r.texto||'',img:r.img||'',para:r.para||[],em:Date.now()};S.diario[r.src]=row;upsert('t_diario',r.src,row).catch(()=>toast('Sem conexão: não foi para o Diário'))}
function noted(r){const me=O.me();if(!me)return false;const c=(O.sheet(me).caderno)||[];return c.some(x=>x.id===(r.src||'r'+r.id))}
function noteReveal(r){const me=O.me();if(!me){toast('Marque seu herói na ficha para ter um caderno');return}const s=O.sheet(me);s.caderno=s.caderno||[];const id=r.src||'r'+r.id;
 if(!s.caderno.some(x=>x.id===id))s.caderno.unshift({id,ti:r.titulo||'',tx:r.texto||'',img:r.img||'',tipo:r.tipo==='npc'?'npc':'info',em:Date.now(),nota:''});O.persist();O.syncNow();toast('Anotado no caderno de '+H(me).nome)}
function reshow(id){const d=S.diario[id];if(!d)return;S.revelar={id:Date.now(),src:id,titulo:d.ti,texto:d.tx,img:d.img,para:d.para||[],tipo:d.k==='npc'?'npc':'info'};dismissed=String(S.revelar.id);saveRevelar();toast('Mostrando de novo')}
let dView='rev';
/* ----- revelar ----- */
let rv={img:'',titulo:'',texto:'',para:[],tipo:'info'};
function revHTML(){const r=S.revelar;
 return `${r&&r.id?`<div class="mbox live"><h3>Mostrando agora <small>${r.para&&r.para.length?'só para '+r.para.map(i=>esc((H(i)||{}).nome||'')).join(', '):'para todos'}</small></h3>${r.img?`<img class="rvp" src="${esc(r.img)}" alt="">`:''}<p><b>${esc(r.titulo||'')}</b> ${esc(r.texto||'')}</p><button class="btn red" data-rhide>Esconder de todos</button></div>`:''}
 <div class="mbox"><h3>Mostrar para os jogadores <small>abre na tela de todo mundo</small></h3>
 <div class="bimg">${rv.img?`<img src="${esc(rv.img)}" alt="">`:'<i>🖼</i>'}<label class="btn" for="rFile">Escolher imagem</label><input type="file" id="rFile" accept="image/*" hidden>${rv.img?'<button class="btn ghost" data-rclr>Tirar imagem</button>':''}</div>
 <label>Título <small>opcional</small><input id="rTi" value="${esc(rv.titulo)}" maxlength="60" placeholder="Ex.: Uma carta lacrada"></label>
 <label>Texto <small>opcional</small><textarea id="rTx" placeholder="Ex.: “Encontrem-me na Baía das Cinzas à meia-noite.”">${esc(rv.texto)}</textarea></label>
 ${Object.keys(S.best).length?`<p class="calc">Ou mostre um inimigo:</p><div class="row">${Object.entries(S.best).map(([id,b])=>`<button class="btn" data-rbest="${id}">${esc(b.nome)}</button>`).join('')}</div>`:''}
 <p class="olab">O que é?</p><div class="chips"><button data-rtipo="info" aria-pressed="${rv.tipo!=='npc'}">📜 Informação</button><button data-rtipo="npc" aria-pressed="${rv.tipo==='npc'}">👤 Personagem ou NPC</button></div>
 <p class="calc">Cada jogador escolhe se anota no caderno. Quem não anotar não vê de novo, a menos que você mostre outra vez.</p>
 <p class="olab">Para quem?</p><div class="chk">${[{id:'',nome:'Todos'},...O.heroes().filter(h=>h.id!=='mestre'&&h.estado!=='morto')].map(h=>`<button class="pick tgt${(h.id?rv.para.includes(h.id):!rv.para.length)?' on':''}" data-rto="${h.id}">${h.id?`<img src="${esc(O.imgOf(h))}" alt="">`:'<i class="all">👥</i>'}<span>${esc(h.nome)}</span></button>`).join('')}</div>
 <button class="btn gold big" data-rshow>${rv.para.length?'Mostrar só para '+rv.para.map(i=>esc((H(i)||{}).nome||'')).join(', '):'Mostrar para todos'}</button></div>`}

/* ----- eventos ----- */
async function upload(file,prefix){const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
 const mx=1600,s=Math.min(1,mx/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 const blob=await new Promise(r=>c.toBlob(b=>{if(b&&b.type==='image/webp')r(b);else c.toBlob(r,'image/jpeg',.86)},'image/webp',.85));return O.uploadImg(blob,prefix)}
function onBodyChange(e){const t=e.target,c=S.combate;
 if(t.dataset.pwatk!==undefined&&actSel){actSel.atk=+t.value;paintTab();return}
 if(t.dataset.npcat!==undefined){npcSel.at=+t.value;paintTab();return}
 if(t.id==='abgFile'&&t.files[0]){toast('Enviando fundo…');upload(t.files[0],'fundo-'+rid()).then(u=>{S.arena={p:'',img:u};saveArena();paintTab();toast('Fundo trocado')}).catch(()=>toast('Não deu para enviar'));return}
 if(t.dataset.cnota!==undefined){const s=O.sheet(O.me());if(s.caderno[+t.dataset.cnota]){s.caderno[+t.dataset.cnota].nota=t.value;O.persist();O.syncNow()}return}
 if(t.dataset.askill!==undefined){if(t.value)skillRoll(t.value,t.value);return}
 if(t.dataset.cpick){setup.cards[t.dataset.cpick]=t.checked}
 else if(t.dataset.ini&&c){const en=c.ordem.find(x=>x.k===t.dataset.ini);if(en){en.ini=+t.value||0;saveCombate()}}
 else if(t.dataset.cadd&&c&&t.value){const en=c.ordem.find(x=>x.k===t.dataset.cadd);const dur=+$('mBody').querySelector(`[data-cdur="${t.dataset.cadd}"]`).value;en.cond=en.cond||[];en.cond.push({n:t.value,ate:dur?c.rodada+dur:0});saveCombate();paintTab()}
 else if(t.id==='bFile'&&t.files[0]){bEdit.d=Object.assign(bEdit.d,readBest());toast('Enviando imagem…');upload(t.files[0],'b'+rid()).then(u=>{bEdit.d.img=u;paintTab()}).catch(()=>toast('Não deu para enviar a imagem'))}
 else if(t.id==='rFile'&&t.files[0]){rv.titulo=$('rTi').value;rv.texto=$('rTx').value;toast('Enviando imagem…');upload(t.files[0],'r'+rid()).then(u=>{rv.img=u;paintTab()}).catch(()=>toast('Não deu para enviar a imagem'))}}
const readBest=()=>({nome:$('bN').value.trim(),pv:+$('bPV').value||0,def:+$('bDef').value||0,ini:+$('bIni').value||0,nd:$('bND').value.trim(),tp:$('bTp').value.trim(),tam:$('bTam').value,pub:$('bPub').value,at:$('bAt').value,no:$('bNo').value});
function onBodyClick(e){const b=e.target.closest('button');if(!b)return;const IV=window.OKJ_INV;if(IV&&S.tab==='loja'&&IV.lojaClick(e,paintTab))return;if(IV&&S.tab==='itens'&&IV.mestreClick(e))return;const d=b.dataset,c=S.combate;
 if(d.cview){cview=d.cview;paintTab();return}
 if(d.dview){dView=d.dview;paintTab();return}
 if(d.dshow){reshow(d.dshow);return}
 if(d.ddelr){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo';return}upsert('t_diario',d.ddelr,Object.assign({},S.diario[d.ddelr],{apagado:true}));delete S.diario[d.ddelr];paintTab();return}
 if(d.cdel!==undefined){const s=O.sheet(O.me());s.caderno.splice(+d.cdel,1);O.persist();O.syncNow();paintTab();return}
 if(S.tab==='comb'&&!isM()&&actClick(d,b))return;
 if(S.tab==='comb'&&isM()){
  if('abg' in d){bgOpen=!bgOpen;paintTab();return}
  if(d.abgp!==undefined){S.arena={p:d.abgp,img:''};saveArena();paintTab();return}
  if('abgx' in d){S.arena={p:'',img:''};saveArena();paintTab();return}}
 if(S.tab==='comb'&&isM()&&c){
  if(d.pok!==undefined||d.pno!==undefined||d.phalf!==undefined){const k=+(d.pok??d.pno??d.phalf),x=(c.pend||[])[k];if(!x)return;c.pend.splice(k,1);const ok=d.pno===undefined;let dmg=d.pok!==undefined?x.dmg:d.phalf!==undefined?Math.floor(x.dmg/2):0;const tg=x.to&&c.ordem.find(q=>q.k===x.to);
   if(dmg&&tg){tg.pv=(+tg.pv||0)-dmg}c.resp=c.resp||{};c.resp[x.ref]={t:x.txt+(dmg?` → ${dmg} de dano`:ok?'':' → sem efeito'),ok,em:Date.now()};saveCombate();
   window.OKJ_roll({w:'Mestre',l:`${ok?'✅':'❌'} ${x.nome}: ${x.txt}${dmg?' → '+dmg+' de dano':''}`,t:ok?'✅':'❌',fx:dmg&&tg?{t:fxOf(x.ref),to:tg.k,from:'p_'+x.ref,res:String(dmg)}:undefined});if(dmg&&tg)setTimeout(()=>playFX({t:fxOf(x.ref),to:tg.k,from:'p_'+x.ref,res:String(dmg)}),100);paintTab();return}
  if(d.npcto){npcSel.to=d.npcto;paintTab();return}
  if('npcfree' in d){const cur=c.ordem[c.vez];const t=($('npcTx').value||'').trim();if(t){window.OKJ_roll({w:cur.nome,l:t,t:'👹'});$('npcTx').value='';toast('Narrado para a mesa')}return}
  if('npcgo' in d){const cur=c.ordem[c.vez],a=parseAt(cur.at)[npcSel.at],ref=npcSel.to;if(!a||!ref)return;const sh=O.sheet(ref),def=O.defesa(sh),n=d20(),tot=n+toInt(a.b),cr=critOf(a.c),hit=tot>=def,crit=hit&&n>=cr.m;
   const A=document.querySelector('.arena');if(A)A.scrollIntoView({behavior:'smooth',block:'center'});
   setTimeout(()=>{if(!hit){window.OKJ_roll({w:cur.nome,l:`${a.n} em ${H(ref).nome}: errou (${tot} vs Def ${def})`,t:tot,fx:{t:'miss',to:'p_'+ref,from:cur.k,res:'ERROU'}});playFX({t:'miss',to:'p_'+ref,from:cur.k,res:'ERROU'});return}
    const r=rollTerms(a.d,crit?cr.x:0)||{tot:0};const p=O.pv(ref);O.setPV(ref,p.pv-r.tot);const fx={t:'furia',to:'p_'+ref,from:cur.k,crit,res:(crit?'CRÍTICO ':'')+r.tot,n:a.n};
    window.OKJ_roll({w:cur.nome,l:`${crit?'CRÍTICO! ':''}${a.n} em ${H(ref).nome}: ${r.tot} de dano (${tot} vs Def ${def})`,t:tot,c:crit?1:0,fx});playFX(fx);setTimeout(paintTab,900)},650);return}
  if(d.iok!==undefined){const x=c.ideias.splice(+d.iok,1)[0];saveCombate();window.OKJ_roll({w:'Mestre',l:`✅ ${x.nome} pode: "${x.t}"`,t:'✅'});paintTab();return}
  if(d.ino!==undefined){const x=c.ideias.splice(+d.ino,1)[0];saveCombate();window.OKJ_roll({w:'Mestre',l:`✋ Não deu: "${x.t}"`,t:'✋'});paintTab();return}
  if(d.ped){const f=b.closest('.pform'),g=k=>f.querySelector(`[data-pf="${k}"]`).value;let ref=d.ped,t='';const pk=f.dataset.pk;
   if(ref==='?')ref=(b.closest('details').querySelector('[data-pf="who"]')||{}).value;
   if(pk[0]==='i'){const x=c.ideias.splice(+pk.slice(1),1)[0];t=x.t}
   c.pedido={ref,sk:g('sk'),cd:+g('cd'),bn:+g('bn'),t};saveCombate();toast('Pedido enviado a '+(H(ref)||{}).nome);paintTab();return}
  if('pedx' in d){c.pedido=null;saveCombate();paintTab();return}}
 if(d.akill){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo: '+H(d.akill).nome+' morre de verdade';setTimeout(()=>{if(b.isConnected){b.dataset.ok='';b.textContent='✝ Marcar como morto'}},4000);return}O.kill&&O.kill(d.akill);arSel=null;setTimeout(paintTab,400);return}
 if(d.asel!==undefined){arSel=d.asel||null;paintTab();return}
 if(b.classList.contains('acard')){arSel=arSel===b.dataset.ak?null:b.dataset.ak;paintTab();return}
 if(d.fq){setup.foes[d.fq]=Math.max(0,(setup.foes[d.fq]||0)+(+d.d));paintTab()}
 else if('cstart' in d)startCombat();
 else if('cnext' in d)step(1);else if('cprev' in d)step(-1);
 else if('csort' in d){sortOrder(c);saveCombate();paintTab()}
 else if('cend' in d){if(d.arm!=='1'){d.arm='1';b.textContent='Toque de novo para encerrar';setTimeout(()=>{if(b.isConnected){d.arm='';b.textContent='Encerrar combate'}},3000);return}c.ativo=false;saveCombate();paintAll();toast('Combate encerrado')}
 else if(d.hp&&c){const en=c.ordem.find(x=>x.k===d.hp);if(!en)return;if(en.tipo==='pc'){const p=O.pv(en.ref);O.setPV(en.ref,Math.min(p.max||9999,p.pv+(+d.d)))}else{en.pv=Math.min(en.pvMax,en.pv+(+d.d));saveCombate()}paintTab()}
 else if(d.cdx&&c){const [k,j]=d.cdx.split(':');const en=c.ordem.find(x=>x.k===k);en.cond.splice(+j,1);saveCombate();paintTab()}
 else if(d.crm&&c){c.ordem=c.ordem.filter(x=>x.k!==d.crm);c.vez=Math.min(c.vez,c.ordem.length-1);saveCombate();paintTab()}
 else if(d.cadd1&&c){const bb=S.best[d.cadd1];const n=c.ordem.filter(x=>x.bid===d.cadd1).length+1;c.ordem.push(foeEntry(bb,d.cadd1,n));sortOrder(c);saveCombate();paintTab();toast(bb.nome+' entrou no combate')}
 else if('sroll' in d){const ex=$('srIn').value;const terms=O.parseRoll(ex);if(!terms){toast('Use algo como 1d20+5');return}let t=0;terms.forEach(x=>{if(x.d){for(let i=0;i<x.n;i++)t+=x.s*(1+Math.floor(Math.random()*x.d))}else t+=x.k});S.secret.unshift({e:ex,t,h:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})});S.secret=S.secret.slice(0,8);paintTab()}
 else if('bnew' in d){bEdit={id:null,d:{}};paintTab()}
 else if(d.bedit){bEdit={id:d.bedit,d:Object.assign({},S.best[d.bedit])};paintTab()}
 else if('bcancel' in d){bEdit=null;paintTab()}
 else if('bsave' in d){const x=Object.assign(bEdit.d,readBest());if(!x.nome){toast('Dê um nome');return}const id=bEdit.id||'b'+rid();S.best[id]=x;upsert('t_bestiario',id,x).then(()=>toast('Inimigo salvo')).catch(()=>toast('Sem conexão'));bEdit=null;paintTab()}
 else if('bdel' in d){const id=bEdit.id;S.best[id].apagado=true;upsert('t_bestiario',id,S.best[id]);delete S.best[id];bEdit=null;paintTab()}
 else if('dnew' in d){const n=Math.max(0,...Object.values(S.diario).map(x=>+x.n||0))+1;dEdit={id:null,d:{n,dt:new Date().toISOString().slice(0,10)}};paintTab()}
 else if(d.dedit){dEdit={id:d.dedit,d:Object.assign({},S.diario[d.dedit])};paintTab()}
 else if('dcancel' in d){dEdit=null;paintTab()}
 else if('dsave' in d){const x={n:+$('dNum').value||0,dt:$('dDt').value,ti:$('dTi').value.trim(),re:$('dRe').value,te:$('dTe').value,xp:$('dXp').value};const id=dEdit.id||'s'+rid();S.diario[id]=x;upsert('t_diario',id,x).then(()=>toast('Sessão salva')).catch(()=>toast('Sem conexão'));dEdit=null;paintTab()}
 else if('ddel' in d){const id=dEdit.id;upsert('t_diario',id,Object.assign({},S.diario[id],{apagado:true}));delete S.diario[id];dEdit=null;paintTab()}
 else if('rclr' in d){rv.img='';paintTab()}
 else if(d.rbest){const bb=S.best[d.rbest];rv=Object.assign(rv,{img:bb.img||'',titulo:bb.nome,texto:bb.pub||'',tipo:'npc'});paintTab()}
 else if('rshow' in d){rv.titulo=$('rTi').value.trim();rv.texto=$('rTx').value.trim();if(!rv.img&&!rv.titulo&&!rv.texto){toast('Escolha uma imagem ou escreva algo');return}S.revelar=Object.assign({id:Date.now()},rv);S.revelar.src='r'+S.revelar.id;dismissed=String(S.revelar.id);saveRevelar();logReveal(S.revelar);const who=rv.para.length?rv.para.map(i=>(H(i)||{}).nome).join(', '):'todos';rv={img:'',titulo:'',texto:'',para:[],tipo:rv.tipo};paintTab();toast('Mostrando para '+who)}
 else if(d.rtipo){rv.titulo=$('rTi').value;rv.texto=$('rTx').value;rv.tipo=d.rtipo;paintTab()}
 else if(d.rto!==undefined){rv.titulo=$('rTi').value;rv.texto=$('rTx').value;if(!d.rto)rv.para=[];else rv.para=rv.para.includes(d.rto)?rv.para.filter(x=>x!==d.rto):[...rv.para,d.rto];paintTab()}
 else if('rhide' in d){S.revelar={id:0};saveRevelar();paintTab()}}

/* ---------- mapa 2.5D ---------- */
const MAP={W:10.66,H:8,scale:.55,src:'',alt:'',nrm:''};
const RELEVOS=[['0','Plano'],['.3','Suave'],['.55','Médio'],['.85','Forte']];
let M=null,pinSel=null,pinEdit=false;
function paintMap(){const B=$('mBody');const cfg=S.mapa;
 if(!cfg||!cfg.img){stopMap();B.innerHTML=isM()?`<div class="empty"><b>Nenhum mapa na mesa</b><p>Envie o mapa da campanha. O app separa os nomes do terreno e cria o relevo 2.5D sozinho.</p><label class="btn gold big" for="mapFile">Enviar mapa</label><input type="file" id="mapFile" accept="image/*" hidden><p class="calc">Use a maior resolução que tiver (ideal: 2000 px ou mais de largura).</p></div>`:'<div class="empty"><b>Sem mapa ainda</b><p>Quando o mestre colocar o mapa da campanha, ele aparece aqui.</p></div>';
  const f=$('mapFile');if(f)f.onchange=e=>{if(e.target.files[0])sendMap(e.target.files[0])};return}
 MAP.src=cfg.img;MAP.alt=cfg.alt;MAP.nrm=cfg.nrm;MAP.scale=cfg.scale!=null?+cfg.scale:.55;MAP.W=10.66;MAP.H=10.66*(cfg.h||800)/(cfg.w||1066);
 if(!M||!B.querySelector('#mapWrap')){B.innerHTML=`<div id="mapWrap"><canvas id="mapC"></canvas><div id="pins"></div><div class="mapui"><div class="mhint" id="mHint">Arraste para mover · pinça para aproximar e girar</div>${isM()?`<div class="mtools"><select id="relevo" aria-label="Relevo">${RELEVOS.map(([v,n])=>`<option value="${v}"${+v===MAP.scale?' selected':''}>Relevo: ${n}</option>`).join('')}</select><label class="btn" for="mapFile">Trocar mapa</label><input type="file" id="mapFile" accept="image/*" hidden><button class="btn ${pinEdit?'gold':''}" id="pinMode">${pinEdit?'Toque no mapa para marcar':'+ Marcar local'}</button><button class="btn" id="areaMode">+ Dividir área</button></div>`:''}</div><div class="adraw" id="aDraw" hidden><span id="aInfo">Toque nos cantos da área, em volta</span><button class="btn" id="aUndo">Desfazer</button><button class="btn gold" id="aDone">Concluir</button><button class="btn ghost" id="aCancel">Cancelar</button></div><svg id="aSvg" class="asvg"></svg><div class="pinbox" id="pinBox" hidden></div><div class="mload" id="mLoad">Carregando mapa…</div></div>`;startMap()}
 else{paintPins();const pm=$('pinMode');if(pm){pm.className='btn'+(pinEdit?' gold':'');pm.textContent=pinEdit?'Toque no mapa para marcar':'+ Marcar local'}}
 const pm=$('pinMode');if(pm)pm.onclick=()=>{pinEdit=!pinEdit;aPts=null;paintMap();paintDraw()};
 const am=$('areaMode');if(am)am.onclick=()=>{pinEdit=false;aPts=[];paintMap();paintDraw()};
 if($('aUndo')){$('aUndo').onclick=()=>{aPts&&aPts.pop();paintDraw()};$('aCancel').onclick=()=>{aPts=null;paintDraw()};$('aDone').onclick=()=>{if(!aPts||aPts.length<3){toast('Toque pelo menos 3 pontos');return}areaSel={id:null,d:{tipo:'area',pts:aPts.map(q=>[+q[0].toFixed(4),+q[1].toFixed(4)]),nome:'',nota:'',cor:ACORES[Object.keys(S.areas).length%ACORES.length],rev:true}};aPts=null;paintDraw();openArea(true)}}
 const rl=$('relevo');if(rl)rl.onchange=()=>{S.mapa=Object.assign({},S.mapa,{scale:+rl.value});upsert('t_mapa','config',S.mapa);stopMap();paintTab()};
 const mf=$('mapFile');if(mf)mf.onchange=e=>{if(e.target.files[0])sendMap(e.target.files[0])}}
async function sendMap(file){const B=$('mBody');stopMap();B.innerHTML='<div class="empty"><b>Preparando o mapa…</b><p id="mapStep">Lendo a imagem</p></div>';const st=t=>{const e=$('mapStep');if(e)e.textContent=t};
 try{const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
  st('Separando nomes do terreno e criando o relevo…');await new Promise(r=>setTimeout(r,60));if(!window.gerarRelevo)await new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='relevo.js';sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)});
  const rel=window.gerarRelevo(im);
  st('Enviando…');const mx=2400,s2=Math.min(1,mx/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s2);c.height=Math.round(im.naturalHeight*s2);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const blob=(cv,t,q)=>new Promise(r=>cv.toBlob(b=>{if(b&&b.type===t)r(b);else cv.toBlob(r,'image/jpeg',.88)},t,q));
  const id=rid();const [u1,u2,u3]=await Promise.all([O.uploadImg(await blob(c,'image/webp',.88),'mapa-'+id),O.uploadImg(await new Promise(r=>rel.alt.toBlob(r,'image/png')),'alt-'+id),O.uploadImg(await new Promise(r=>rel.nrm.toBlob(r,'image/png')),'nrm-'+id)]);
  S.mapa={img:u1,alt:u2,nrm:u3,w:c.width,h:c.height,scale:.55,em:Date.now()};await upsert('t_mapa','config',S.mapa);toast('Mapa pronto!');paintTab()}
 catch(e){toast('Não deu para preparar o mapa');S.tab==='mapa'&&paintTab()}}
function paintPinList(){}
async function startMap(){
 let THREE,MC;try{THREE=await import('three');MC=(await import('three/addons/controls/MapControls.js')).MapControls}catch(e){$('mLoad').textContent='Não deu para carregar o mapa 3D (sem internet?)';return}
 const wrap=$('mapWrap');if(!wrap)return;const cv=$('mapC');
 const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:false});R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x0d1c22);scene.fog=new THREE.Fog(0x0d1c22,14,30);
 const cam=new THREE.PerspectiveCamera(42,1,.1,100);cam.position.set(0,8.2,6.4);
 const ld=new THREE.TextureLoader();const load=u=>new Promise((res,rej)=>ld.load(u,res,undefined,rej));
 let tex,alt,nrm;try{[tex,alt,nrm]=await Promise.all([load(MAP.src),load(MAP.alt),load(MAP.nrm)])}catch(e){$('mLoad').textContent='Não deu para carregar a imagem do mapa';return}
 const baseImg=tex.image;tex.dispose();const acv=document.createElement('canvas');acv.width=baseImg.width;acv.height=baseImg.height;const ag=acv.getContext('2d');
 tex=new THREE.CanvasTexture(acv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=R.capabilities.getMaxAnisotropy();
 const drawAreas=()=>{ag.drawImage(baseImg,0,0);const W=acv.width,Hh=acv.height,lw=Math.max(2,W/500);
  Object.entries(S.areas).filter(([,a])=>isM()||a.rev).forEach(([id,a])=>{if(!a.pts||a.pts.length<3)return;const sel=areaSel&&areaSel.id===id;ag.beginPath();a.pts.forEach(([u,v],i)=>i?ag.lineTo(u*W,v*Hh):ag.moveTo(u*W,v*Hh));ag.closePath();
   if(sel){ag.fillStyle=a.cor+'55';ag.fill()}ag.setLineDash(sel?[]:[lw*4,lw*3]);ag.lineWidth=sel?lw*2:lw;ag.strokeStyle=a.cor+(sel?'ff':'cc');ag.stroke()});
  ag.setLineDash([]);tex.needsUpdate=true};
 drawAreas();
 const geo=new THREE.PlaneGeometry(MAP.W,MAP.H,480,360);geo.rotateX(-Math.PI/2);
 const mat=new THREE.MeshStandardMaterial({map:tex,displacementMap:alt,displacementScale:MAP.scale,normalMap:nrm,normalScale:new THREE.Vector2(1.4,1.4),roughness:.92,metalness:0});
 const mesh=new THREE.Mesh(geo,mat);scene.add(mesh);
 const base=new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x2c4a52,roughness:1}));base.position.y=-.02;scene.add(base);
 scene.add(new THREE.HemisphereLight(0xe6eeff,0x2a1a0c,1.05));const sun=new THREE.DirectionalLight(0xfff0d8,2.1);sun.position.set(-6,7,-3);scene.add(sun);
 const ctl=new MC(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.maxPolarAngle=1.12;ctl.minDistance=2.2;ctl.maxDistance=16;ctl.screenSpacePanning=false;
 // amostrar altura para pinos
 const hc=document.createElement('canvas'),hi=alt.image;hc.width=hi.width;hc.height=hi.height;const hx=hc.getContext('2d');hx.drawImage(hi,0,0);const hd=hx.getImageData(0,0,hc.width,hc.height).data;
 const hAt=(u,v)=>{const x=Math.max(0,Math.min(hc.width-1,Math.round(u*(hc.width-1)))),y=Math.max(0,Math.min(hc.height-1,Math.round(v*(hc.height-1))));return hd[(y*hc.width+x)*4]/255*MAP.scale};
 const toW=(u,v)=>new THREE.Vector3((u-.5)*MAP.W,hAt(u,v)+.04,(v-.5)*MAP.H);
 const ray=new THREE.Raycaster();
 const pick=(cx,cy)=>{const r=cv.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1),cam);let y=.15,p=new THREE.Vector3();for(let i=0;i<4;i++){const pl=new THREE.Plane(new THREE.Vector3(0,1,0),-y);if(!ray.ray.intersectPlane(pl,p))return null;const u=p.x/MAP.W+.5,v=p.z/MAP.H+.5;if(u<0||u>1||v<0||v>1)return null;y=hAt(u,v)}return {u:p.x/MAP.W+.5,v:p.z/MAP.H+.5}};
 let down=null;cv.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:e.timeStamp}});
 cv.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7||e.timeStamp-down.t>500)return;
  const p=pick(e.clientX,e.clientY);
  if(aPts&&isM()){if(p){aPts.push([p.u,p.v]);paintDraw()}return}
  if(pinEdit&&isM()){if(p){pinSel={id:null,d:{u:p.u,v:p.v,nome:'',nota:'',img:'',rev:false}};openPin(true)}return}
  const hit=p&&Object.entries(S.areas).filter(([,a])=>isM()||a.rev).find(([,a])=>inPoly(p.u,p.v,a.pts));
  if(hit){areaSel={id:hit[0],d:Object.assign({},hit[1])};openArea(false)}else{closePin();if(areaSel){areaSel=null;M.drawAreas()}}});
 let framed=false;const resize=()=>{const w=wrap.clientWidth,h=wrap.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(!framed&&w&&h){framed=true;const vf=cam.fov*Math.PI/180,hf=2*Math.atan(Math.tan(vf/2)*cam.aspect),d=Math.min(15,Math.max(MAP.H*.62/Math.tan(vf/2),MAP.W*.5/Math.tan(hf/2))*.92);cam.position.set(0,d*.8,d*.6);ctl.target.set(0,0,0);ctl.update()}};
 const ro=new ResizeObserver(resize);ro.observe(wrap);resize();
 const v=new THREE.Vector3();let raf=0;
 const loop=()=>{raf=requestAnimationFrame(loop);ctl.update();R.render(scene,cam);
  const r=wrap.clientWidth,h=wrap.clientHeight;document.querySelectorAll('#pins .pin').forEach(el=>{const p=S.pins[el.dataset.id];if(!p)return;v.copy(toW(p.u,p.v)).project(cam);const vis=v.z<1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1;el.style.display=vis?'':'none';if(vis)el.style.transform=`translate(${(v.x*.5+.5)*r}px,${(-v.y*.5+.5)*h}px)`});if(aPts)paintDraw()};
 M={drawAreas,toScreen:(u,vv)=>{v.copy(toW(u,vv)).project(cam);return v.z<1?[(v.x*.5+.5)*wrap.clientWidth,(-v.y*.5+.5)*wrap.clientHeight]:null},R,scene,cam,ctl,ro,stop:()=>{cancelAnimationFrame(raf);ro.disconnect();ctl.dispose();R.dispose();geo.dispose();mat.dispose();tex.dispose();alt.dispose();nrm.dispose()}};
 $('mLoad').remove();paintPins();loop();
 setTimeout(()=>{const hh=$('mHint');if(hh)hh.style.opacity=0},5000)}
function stopMap(){if(M){M.stop();M=null}}
function paintPins(){const P=$('pins');if(!P)return;const list=Object.entries(S.pins).filter(([,p])=>isM()||p.rev);
 P.innerHTML=list.map(([id,p])=>`<button class="pin${p.rev?'':' hid'}" data-id="${id}"><i></i><span>${esc(p.nome||'Local')}</span></button>`).join('');
 P.querySelectorAll('.pin').forEach(b=>b.onclick=e=>{e.stopPropagation();pinSel={id:b.dataset.id,d:Object.assign({},S.pins[b.dataset.id])};openPin(false)})}
function openPin(edit){const B=$('pinBox');if(!B||!pinSel)return;const p=pinSel.d;B.hidden=false;
 if(edit&&isM()){B.innerHTML=`<h3>${pinSel.id?'Editar local':'Novo local'}</h3><label>Nome<input id="pN" value="${esc(p.nome)}" maxlength="40" placeholder="Ex.: Cicatriz de Vlask"></label><label>Descrição<textarea id="pT" placeholder="O que os jogadores sabem deste lugar">${esc(p.nota)}</textarea></label><div class="bimg">${p.img?`<img src="${esc(p.img)}" alt="">`:''}<label class="btn" for="pF">Imagem do local</label><input type="file" id="pF" accept="image/*" hidden></div><label class="tg"><input type="checkbox" id="pR" ${p.rev?'checked':''}> Jogadores podem ver</label><div class="row"><button class="btn gold" id="pS">Salvar</button><button class="btn" id="pC">Cancelar</button>${pinSel.id?'<button class="btn ghost" id="pD">Apagar</button>':''}</div>`;
  $('pF').onchange=ev=>{const f=ev.target.files[0];if(!f)return;p.nome=$('pN').value;p.nota=$('pT').value;p.rev=$('pR').checked;toast('Enviando imagem…');upload(f,'p'+rid()).then(u=>{p.img=u;openPin(true)}).catch(()=>toast('Não deu para enviar'))};
  $('pS').onclick=()=>{p.nome=$('pN').value.trim()||'Local';p.nota=$('pT').value;p.rev=$('pR').checked;const id=pinSel.id||'m'+rid();S.pins[id]=p;upsert('t_mapa',id,p).catch(()=>toast('Sem conexão'));pinEdit=false;closePin();paintMap();toast('Local salvo')};
  $('pC').onclick=closePin;if($('pD'))$('pD').onclick=()=>{upsert('t_mapa',pinSel.id,Object.assign({},p,{apagado:true}));delete S.pins[pinSel.id];closePin();paintPins()};return}
 B.innerHTML=`${p.img?`<img class="pimg" src="${esc(p.img)}" alt="">`:''}<h3>${esc(p.nome)}${isM()&&!p.rev?' <small>(escondido)</small>':''}</h3>${p.nota?`<p>${esc(p.nota).replace(/\n/g,'<br>')}</p>`:''}<div class="row">${isM()?'<button class="btn" id="pE">Editar</button><button class="btn" id="pV">Mostrar a todos</button>':''}<button class="btn" id="pC">Fechar</button></div>`;
 $('pC').onclick=closePin;if($('pE'))$('pE').onclick=()=>openPin(true);
 if($('pV'))$('pV').onclick=()=>{S.revelar={id:Date.now(),img:p.img||'',titulo:p.nome,texto:p.nota||''};dismissed=String(S.revelar.id);saveRevelar();toast('Mostrando '+p.nome+' para todos')}}
function closePin(){const B=$('pinBox');if(B)B.hidden=true;pinSel=null}
let aPts=null,areaSel=null;const ACORES=['#e0473a','#dba64f','#3dbdff','#3dffb5','#a64dff','#ff7ad9','#ffffff'];
function inPoly(x,y,pts){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c}return c}
function paintDraw(){const d=$('aDraw'),g=$('aSvg');if(!d||!g)return;d.hidden=!aPts;if(!aPts||!M){g.innerHTML='';return}
 $('aInfo').textContent=aPts.length?aPts.length+' ponto(s). Continue em volta da área.':'Toque nos cantos da área, em volta dela';
 const sp=aPts.map(([u,v])=>M.toScreen(u,v)).filter(Boolean);g.innerHTML=sp.length?`<polyline points="${sp.map(q=>q.join(',')).join(' ')}${sp.length>2?' '+sp[0].join(','):''}" fill="#dba64f33" stroke="#dba64f" stroke-width="2" stroke-dasharray="6 4"/>${sp.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="#dba64f"/>`).join('')}`:''}
function openArea(edit){const B=$('pinBox');if(!B||!areaSel)return;const a=areaSel.d;B.hidden=false;if(M)M.drawAreas();
 if(edit&&isM()){B.innerHTML=`<h3>${areaSel.id?'Editar área':'Nova área'}</h3><label>Nome<input id="aN" value="${esc(a.nome)}" maxlength="40" placeholder="Ex.: Reino de Trotsky"></label><label>Descrição<textarea id="aT" placeholder="Quem governa, o que tem lá…">${esc(a.nota)}</textarea></label><p class="olab">Cor</p><div class="sw" id="aC">${ACORES.map(c=>`<button type="button" style="--c:${c}" data-c="${c}" aria-pressed="${c===a.cor}"></button>`).join('')}</div><label class="tg"><input type="checkbox" id="aR" ${a.rev?'checked':''}> Jogadores podem ver</label><div class="row"><button class="btn gold" id="aS">Salvar</button><button class="btn" id="aX">Cancelar</button>${areaSel.id?'<button class="btn ghost" id="aDel">Apagar</button>':''}</div>`;
  $('aC').onclick=e=>{const b=e.target.closest('button');if(!b)return;a.cor=b.dataset.c;$('aC').querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b))};
  $('aS').onclick=()=>{a.nome=$('aN').value.trim()||'Área';a.nota=$('aT').value;a.rev=$('aR').checked;const id=areaSel.id||'a'+rid();S.areas[id]=a;areaSel={id,d:a};upsert('t_mapa',id,a).catch(()=>toast('Sem conexão'));openArea(false);toast('Área salva')};
  $('aX').onclick=()=>{closePin();areaSel=null;M&&M.drawAreas()};
  if($('aDel'))$('aDel').onclick=()=>{upsert('t_mapa',areaSel.id,Object.assign({},a,{apagado:true}));delete S.areas[areaSel.id];areaSel=null;closePin();M&&M.drawAreas()};return}
 B.innerHTML=`<h3><i class="adot" style="background:${esc(a.cor)}"></i>${esc(a.nome)}${isM()&&!a.rev?' <small>(escondida)</small>':''}</h3>${a.nota?`<p>${esc(a.nota).replace(/\n/g,'<br>')}</p>`:''}<div class="row">${isM()?'<button class="btn" id="aE">Editar</button>':''}<button class="btn" id="aX">Fechar</button></div>`;
 $('aX').onclick=()=>{closePin();areaSel=null;M&&M.drawAreas()};if($('aE'))$('aE').onclick=()=>openArea(true)}

/* ---------- entrada ---------- */
window.OKJ_openMesa=openMesa;
const mb=$('mesaBtn');if(mb)mb.onclick=()=>openMesa();
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('mesa')&&!$('mesa').hidden){if(pinSel)closePin();else closeMesa()}});
loadAll(true).catch(()=>{});realtime();
})();
