/* Oktopusjäger · Combos de ataque: o jogador monta ataque + poderes/magias, o app soma modificadores e PM.
   Usado na ficha, nas Infos da carta e na batalha (mesa.js). */
(()=>{
const O=window.OKJ;if(!O)return;
const esc=O.esc,toast=O.toast,num=O.num,$=i=>document.getElementById(i);
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const sgn=v=>(v>=0?'+':'')+v;
const toInt=v=>parseInt(String(v||'0').replace(/[^\d\-+]/g,''))||0;
const PMC=[0,1,3,6,10,15];
const ATR={'força':'FOR','forca':'FOR','destreza':'DES','constituição':'CON','constituicao':'CON','inteligência':'INT','inteligencia':'INT','sabedoria':'SAB','carisma':'CAR'};
const ATRN={FOR:'Força',DES:'Destreza',CON:'Constituição',INT:'Inteligência',SAB:'Sabedoria',CAR:'Carisma'};
const need=(cb)=>{let n=2;const d=()=>{if(--n===0)cb()};(O.needP||(f=>f()))(d);(O.needM||(f=>f()))(d)};
function combos(s){if(!Array.isArray(s.combos))s.combos=[];return s.combos}
function pwData(p){if(p.k==='it')return {r:p.obs||'',e:''};const d=window.T20P&&window.T20P.find(x=>x[1]===p.n&&(!p.c||x[0]===p.c));return p.custom?{r:p.r||'',e:p.e||''}:d?{r:d[4],e:d[5]}:{r:'',e:''}}
function mgData(n){const d=window.T20M&&window.T20M.find(m=>m[0]===n);return d?{r:d[9],e:d[10],c:d[1],ex:d[4],res:d[8]}:{r:'',e:''}}
/* lê o texto da regra e sugere PM, bônus de ataque e dano (o jogador pode corrigir) */
function suggest(kind,n,s,p){const d=kind==='mg'?mgData(n):pwData(p||{n});const t=(d.r||'').toLowerCase();const o={pm:0,ba:0,bd:'',atr:''};
 if(kind==='mg')o.pm=PMC[d.c]||0;else{const m=/(\d+)\s*pm/.exec(t);if(m)o.pm=+m[1]}
 const ma=/\+(\d+)\s+(?:no|nos|em)\s+(?:teste|testes)\s+de\s+ataque/.exec(t);if(ma)o.ba=+ma[1];
 const mattr=/som[ae]\s+(?:seu |sua )?(força|forca|destreza|constituição|constituicao|inteligência|inteligencia|sabedoria|carisma)\s+(?:no|nos|em)\s+(?:teste|testes)\s+de\s+ataque/.exec(t);if(mattr)o.atr=ATR[mattr[1]];
 const md=/\+(\d+d\d+)\s*(?:pontos\s+)?(?:de\s+)?(?:no\s+)?dano/.exec(t)||/\+(\d+)\s+(?:na|nas)\s+rolage(?:m|ns)\s+de\s+dano/.exec(t);if(md)o.bd='+'+md[1];
 if(kind==='mg'&&!o.bd){const m=/(\d+d\d+)/.exec(t);if(m)o.bd=m[1]}
 return o}
function atkOf(s,c){return c.atk>=0?(s.ataques||[])[c.atk]:null}
function fmtDmg(x){const t=String(x).replace(/[^0-9d+\-]/gi,' ').replace(/\s+/g,' ').trim().replace(/ (?=\d)/g,'+').replace(/\s/g,'').match(/[+-]?[^+-]+/g)||[];let k=0;const dice=[];t.forEach(v=>{if(/d/i.test(v))dice.push(v.replace(/^\+/,''));else k+=parseInt(v)||0});return dice.join(' + ')+(k?(dice.length?(k>0?' + ':' – ')+Math.abs(k):String(k)):'')}
function totals(id,c){const s=O.sheet(id),a=atkOf(s,c);let ba=a?toInt(a.b):0,pm=0,pmc=0;const cena=[];const dmg=[];if(a&&a.d)dmg.push(a.d);const lines=[];
 if(a)lines.push(['⚔',a.n||'Ataque',`teste ${a.b||'+0'} · dano ${a.d||'?'} · crítico ${a.c||'x2'}`]);
 (c.parts||[]).forEach(p=>{const av=p.atr?O.attr(s,p.atr):0;ba+=num(p.ba)+av;if(p.cena){pmc+=num(p.pm);cena.push(p.n)}else pm+=num(p.pm);if(p.bd)dmg.push(String(p.bd).replace(/^\+/,''));
  lines.push([p.k==='mg'?'✨':p.k==='it'?'🧪':'✦',p.n,[num(p.pm)?num(p.pm)+' PM'+(p.cena?' (1× por cena)':''):'',num(p.ba)?'ataque '+sgn(num(p.ba)):'',p.atr?`+${ATRN[p.atr]} (${sgn(av)}) no ataque`:'',p.bd?'dano '+(String(p.bd).startsWith('+')?p.bd:'+'+p.bd):'',p.obs?'⚠ '+p.obs:''].filter(Boolean).join(' · ')||'efeito especial (veja a regra)'])});
 if(num(c.ba)){ba+=num(c.ba);lines.push(['➕','Bônus extra','ataque '+sgn(num(c.ba))])}
 if(c.bd){dmg.push(String(c.bd).replace(/^\+/,''));lines.push(['➕','Dano extra',c.bd])}
 return {a,ba,pm,pmc,cena,dmg:fmtDmg(dmg.join('+')),crit:a?(a.c||'x2'):'',lines,hasAtk:!!a}}
function skillLine(id,a){if(!a)return '';const s=O.sheet(id),sk=/arco|besta|funda|pistola|mosquete|azagaia|dardo|rede|zarabatana/i.test(a.n||'')?'Pontaria':'Luta';const p=O.skillParts(id,sk);if(!p)return '';
 return `${sk} ${sgn(p.tot)} = metade do nível ${sgn(p.lv)} + ${ATRN[p.attr]} ${sgn(p.am)}${p.rm?` (a raça dá ${sgn(p.rm)})`:''}${p.tr?` + treinado ${sgn(p.tr)}`:''}${p.out?` + outros ${sgn(p.out)}`:''}${p.extra?` + ${p.extra}`:''}${a.b&&toInt(a.b)!==p.tot?` · na arma está ${a.b}: a diferença vem do item (melhorias, mágico) ou de algo que você anotou`:''}`}
function summary(id,c){const t=totals(id,c);return `<div class="cbsum"><div><small>Custa</small><b>${t.pm} PM</b>${t.pmc?`<small>+${t.pmc} PM na 1ª vez da cena</small>`:''}</div><div><small>Ataque</small><b>${t.hasAtk?'d20 '+sgn(t.ba):'—'}</b></div><div><small>Dano</small><b>${esc(t.dmg||'—')}</b></div>${t.crit?`<div><small>Crítico</small><b>${esc(t.crit)}</b></div>`:''}</div>
 <ul class="cblines">${t.lines.map(([i,n,d])=>`<li><span>${i}</span><div><b>${esc(n)}</b><small>${esc(d)}</small></div></li>`).join('')}</ul>`}
/* lista compacta (ficha, infos da carta, batalha) */
function listHTML(id,mode){const s=O.sheet(id),L=combos(s);
 const items=L.map((c,i)=>{const t=totals(id,c);return `<button class="cbitem" data-cbo="${i}"><b>⚡ ${esc(c.n||'Combo')}</b><small>${t.pm||t.pmc?t.pm+' PM'+(t.pmc?' (+'+t.pmc+' na cena)':'')+' · ':''}${t.hasAtk?'d20 '+sgn(t.ba)+' · ':''}${esc(t.dmg||'')}</small><em>${esc((c.parts||[]).map(p=>p.n).concat(t.a?[t.a.n]:[]).join(' + '))}</em></button>`}).join('');
 return `<div class="cblist">${items||`<p class="calc" style="margin:0">${mode==='batalha'?'Nenhum combo salvo. Monte na ficha, em Ataques.':'Junte um ataque com poderes ou magias, dê um nome e o app soma tudo para você.'}</p>`}${mode!=='batalha'?'<button class="btn gold" data-cbnew>+ Montar combo</button>':''}</div>`}
/* diálogo: ver / montar */
function dlg(){let d=$('cbD');if(!d){d=document.createElement('dialog');d.id='cbD';d.className='ivd';document.body.appendChild(d)}return d}
let E=null;
function openBuilder(id,i){need(()=>{const s=O.sheet(id);E={id,i,c:i!=null?JSON.parse(JSON.stringify(combos(s)[i])):{id:rid(),n:'',atk:(s.ataques||[]).length?0:-1,parts:[],ba:0,bd:'',nota:''}};paintB()})}
function paintB(){const d=dlg(),s=O.sheet(E.id),c=E.c,a=atkOf(s,c);
 d.innerHTML=`<h3>${E.i!=null?'Editar combo':'Montar combo'}</h3>
 <label>Nome do combo<input id="cbN" value="${esc(c.n)}" maxlength="40" placeholder="Ex.: Fúria do Peregrino"></label>
 <label>Ataque base<select id="cbA"><option value="-1"${c.atk<0?' selected':''}>Nenhum (só poder ou magia)</option>${(s.ataques||[]).map((x,i)=>`<option value="${i}"${c.atk===i?' selected':''}>${esc(x.n||'Ataque '+(i+1))} (${esc(x.b||'+0')}, ${esc(x.d||'?')})</option>`).join('')}</select></label>
 ${a?`<p class="cbhow">${esc(skillLine(E.id,a))}</p>`:''}
 <p class="olab">Poderes e magias do combo</p>
 <div class="cbparts">${(c.parts||[]).map((p,j)=>{const dd=p.k==='mg'?mgData(p.n):pwData(p);return `<div class="cbpart"><div class="cbph"><b>${p.k==='mg'?'✨':p.k==='it'?'🧪':'✦'} ${esc(p.n)}</b><button class="btn ic" data-cbx="${j}" aria-label="Tirar">✕</button></div>
  <div class="g4"><label>PM<input type="number" min="0" data-cbf="${j}:pm" value="${num(p.pm)}"></label><label>+Ataque<input type="number" data-cbf="${j}:ba" value="${num(p.ba)}"></label><label>Atributo no ataque<select data-cbf="${j}:atr"><option value="">—</option>${Object.entries(ATRN).map(([k,n])=>`<option value="${k}"${p.atr===k?' selected':''}>${n} (${sgn(O.attr(s,k))})</option>`).join('')}</select></label><label>+Dano<input data-cbf="${j}:bd" value="${esc(p.bd||'')}" placeholder="+1d8"></label></div>
  <label class="tg"><input type="checkbox" data-cbf="${j}:cena" ${p.cena?'checked':''}> Gasta só 1× por cena (ex.: marcar alvo)</label><label>Condição / lembrete<input data-cbf="${j}:obs" value="${esc(p.obs||'')}" placeholder="Ex.: só corpo a corpo"></label>
  ${dd.r?`<details><summary>O que faz</summary><p>${esc(dd.r)}</p>${dd.e?`<p class="ez">${esc(dd.e)}</p>`:''}</details>`:''}</div>`}).join('')||'<p class="calc">Nenhum ainda. Adicione abaixo.</p>'}</div>
 <div class="g2"><label>Adicionar poder<select id="cbAddP"><option value="">Escolha…</option>${(s.pw||[]).map((p,i)=>`<option value="${i}">${esc(p.n)}</option>`).join('')}</select></label><label>Adicionar magia<select id="cbAddM"><option value="">Escolha…</option>${(s.mg||[]).map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')}</select></label></div>
 <p class="calc">O app lê a regra e já preenche PM e bônus quando encontra. Confira: nem todo poder diz isso de um jeito que dá para ler sozinho.</p>
 <div class="g2"><label>Bônus extra no ataque<input id="cbBa" type="number" value="${num(c.ba)}"></label><label>Dano extra<input id="cbBd" value="${esc(c.bd||'')}" placeholder="+2 ou +1d6"></label></div>
 <label>Anotação<textarea id="cbNo" placeholder="Ex.: usar só contra mortos-vivos; precisa estar a 9m">${esc(c.nota||'')}</textarea></label>
 <p class="olab">Resumo</p><div id="cbSumBox">${summary(E.id,c)}</div>
 <div class="row"><button class="btn gold" data-cbsave>Salvar combo</button><button class="btn" data-cbclose>Cancelar</button>${E.i!=null?'<button class="btn ghost" data-cbdel>Apagar</button>':''}</div>`;
 const rd=()=>{c.n=$('cbN').value;c.atk=+$('cbA').value;c.ba=num($('cbBa').value);c.bd=$('cbBd').value;c.nota=$('cbNo').value;d.querySelectorAll('[data-cbf]').forEach(el=>{const [j,k]=el.dataset.cbf.split(':');c.parts[j][k]=k==='cena'?el.checked:k==='pm'||k==='ba'?num(el.value):el.value})};
 d.oninput=()=>{rd();const b=$('cbSumBox');if(b)b.innerHTML=summary(E.id,c)};
 d.onchange=e=>{rd();const t=e.target;
  if(t.id==='cbA'){paintB();return}
  if(t.id==='cbAddP'&&t.value!==''){const p=s.pw[+t.value],g=suggest('pw',p.n,s,p);c.parts.push({k:'pw',n:p.n,c:p.c,custom:p.custom,r:p.r,e:p.e,pm:g.pm,ba:g.ba,atr:g.atr,bd:g.bd});paintB();return}
  if(t.id==='cbAddM'&&t.value!==''){const n=s.mg[+t.value],g=suggest('mg',n,s);c.parts.push({k:'mg',n,pm:g.pm,ba:0,atr:'',bd:g.bd});paintB();return}
  if(t.dataset.cbf&&(t.tagName==='SELECT'||t.type==='checkbox'))paintB()};
 d.onclick=e=>{if(e.target===d)return d.close();const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cbx!==undefined){rd();c.parts.splice(+b.dataset.cbx,1);paintB();return}
  if('cbclose' in b.dataset){d.close();return}
  if('cbsave' in b.dataset){rd();if(!c.n.trim()){toast('Dê um nome ao combo');$('cbN').focus();return}if(c.atk<0&&!c.parts.length){toast('Escolha um ataque ou adicione um poder/magia');return}
   const L=combos(s);if(E.i!=null)L[E.i]=c;else L.push(c);O.persist();O.syncNow();d.close();toast('Combo salvo: '+c.n);refreshAll(E.id);return}
  if('cbdel' in b.dataset){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo para apagar';return}combos(s).splice(E.i,1);O.persist();O.syncNow();d.close();refreshAll(E.id)}};
 if(!d.open)d.showModal()}
function openView(id,i){need(()=>{const s=O.sheet(id),c=combos(s)[i];if(!c)return;const d=dlg();
 d.innerHTML=`<h3>⚡ ${esc(c.n)}</h3>${c.nota?`<p class="calc">${esc(c.nota)}</p>`:''}${summary(id,c)}
 ${(c.parts||[]).map(p=>{const dd=p.k==='mg'?mgData(p.n):pwData(p);return dd.r?`<details class="ivrule"><summary><b>${esc(p.n)}</b><i>?</i></summary><p><b>Regra:</b> ${esc(dd.r)}</p>${dd.e?`<p class="ez"><b>Pra entender fácil:</b> ${esc(dd.e)}</p>`:''}</details>`:''}).join('')}
 <div class="row"><button class="btn" data-cbedit>Editar</button><button class="btn gold" data-cbclose>Fechar</button></div>`;
 d.oninput=null;d.onchange=null;d.onclick=e=>{if(e.target===d)return d.close();const b=e.target.closest('button');if(!b)return;if('cbclose' in b.dataset)d.close();if('cbedit' in b.dataset)openBuilder(id,i)};if(!d.open)d.showModal()})}
function refreshAll(id){const el=$('cbBox');if(el)el.innerHTML=listHTML(id);if(window.OKJ_hudCombos)window.OKJ_hudCombos();if(window.OKJ_mesaPaint2)window.OKJ_mesaPaint2()}
/* liga nos containers da ficha e das infos */
document.addEventListener('click',e=>{const b=e.target.closest('[data-cbo],[data-cbnew]');if(!b)return;const box=b.closest('[data-cbid]');if(!box)return;const id=box.dataset.cbid;
 if(b.dataset.cbo!==undefined){openView(id,+b.dataset.cbo);return}if('cbnew' in b.dataset)openBuilder(id,null)});
window.OKJ_COMBO={listHTML,openBuilder,openView,totals,combos,need};
})();
