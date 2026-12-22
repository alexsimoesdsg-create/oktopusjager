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
/* ----- perfis de poderes de combate: escolhas e escala por nível (regras do livro) ----- */
const NUMW={dois:2,'três':3,tres:3,quatro:4,cinco:5,seis:6};
function clsLv(s,cls){const L=Array.isArray(cls)?cls:[cls];if(s.multi&&Array.isArray(s.classes)&&s.classes.length){const f=s.classes.find(c=>L.some(x=>String(c.c||'').toLowerCase()===x.toLowerCase()));return f?num(f.n):0}return L.some(x=>String(s.classe||'').toLowerCase()===x.toLowerCase())?num(s.nivel):num(s.nivel)}
function tormentaOthers(s,self){const o=(s.pw||[]).filter(p=>p.c==='Tormenta'&&p.n!==self).length;return o+((s.pw||[]).some(p=>p.n==='Deformidade')?2:0)}
const PROF={
 'Golpe Divino':{cls:'Paladino',pm:2,atr:'CAR',die:8,n:1,steps:l=>Math.floor((l-1)/4),stepTxt:'+1 PM: +1 dado de dano',sag:1},
 'Ataque Especial':{cls:'Guerreiro',pm:1,units:l=>1+Math.floor((l-1)/4),val:4},
 'Julgamento Divino: Vindicação':{cls:'Paladino',pm:2,ba:1,die:8,n:1,cena:1,steps:l=>Math.floor(l/5),stepTxt:'+1 PM: +1 no ataque e +1d8',stepBa:1},
 'Fúria':{cls:'Bárbaro',pm:2,ba:2,bdk:2,cena:1,steps:l=>Math.floor(l/5),stepTxt:'+1 PM: +1 no ataque e dano',stepBa:1,stepBd:1},
 'Duelo':{cls:['Cavaleiro','Duelista'],pm:2,ba:2,bdk:2,cena:1,steps:l=>Math.floor(l/5),stepTxt:'+1 PM: +1 no ataque e dano',stepBa:1,stepBd:1},
 'Golpe Elemental':{cls:'Bardo',pm:1,die:6,n:1,steps:l=>Math.floor(l/4),stepTxt:'+1 PM: +1d6',elem:1},
 'Marca da Presa':{cls:'Caçador',pm:1,cena:1,dieUp:[4,6,8,10,12],steps:l=>Math.floor(l/4),stepTxt:'+1 PM: dado maior'},
 'Empunhadura Rubra':{pm:1,cena:1,tormenta:1},
 'Ataque Furtivo':{cls:['Ladino'],pm:0,furtivo:1},
 'Assassinar':{cls:['Ladino'],pm:3,furtivo:2}
};
function profOf(p){if(p.k!=='pw')return null;if(PROF[p.n])return PROF[p.n];
 const t=(pwData(p).r||'').toLowerCase(),m=/a cada (dois|três|tres|quatro|cinco|seis) níveis,? (?:pode gastar )?\+1 pm (?:para|dá|aumenta)[^+]*\+(\d+d\d+|\d+)/.exec(t);
 if(m){const N=NUMW[m[1]],g=m[2],dice=/d/.test(g);return {gen:1,pm:null,steps:l=>Math.floor(l/N),stepTxt:'+1 PM: +'+g,genG:g,genDice:dice,genAtk:/ataque/.test(t.slice(m.index,m.index+80))}}return null}
function addonsOf(s,p){const n=String(p.n).toLowerCase();return (s.pw||[]).filter(q=>{const r=(pwData(q).r||'').toLowerCase();return (r.startsWith('no '+n)||r.startsWith(n+' com '))&&/\+?\d+\s*pm/.test(r)})}
function applyProf(s,p){const P=profOf(p);if(!P)return;const lv=clsLv(s,P.cls||[]);
 if(P.steps){p.mx=Math.max(0,P.steps(lv));p.lv=Math.min(num(p.lv),p.mx)}
 if(P.units){p.un=Math.max(1,P.units(lv));p.ua=Math.min(num(p.ua),p.un)}
 if(P.gen){p.pm=(p.pmBase!=null?p.pmBase:num(p.pm)-num(p.lvOld||0))+num(p.lv);p.lvOld=p.lv;if(p.pmBase==null)p.pmBase=p.pm-num(p.lv);
  const g=P.genG;if(P.genDice){const [a,d]=g.split('d');p.bd=num(p.lv)?'+'+(num(a)*num(p.lv))+'d'+d:''}else{const v=num(g)*num(p.lv);if(P.genAtk)p.ba=v;else p.bd=v?'+'+v:''}return}
 let pm=P.pm,ba=num(P.ba),bd=[],ob=[];
 if(P.steps){pm+=num(p.lv);if(P.stepBa)ba+=num(p.lv)*P.stepBa}
 if(P.die){let die=P.die;if(P.sag&&p.sag)die=12;bd.push((P.n+num(p.lv))+'d'+die)}
 if(P.dieUp){bd.push('1d'+P.dieUp[Math.min(num(p.lv),P.dieUp.length-1)])}
 if(P.bdk)bd.push(String(P.bdk+num(p.lv)*(P.stepBd||0)));
 if(P.units){pm=P.pm+(p.un-1);ba+=num(p.ua)*P.val;const dm=(p.un-num(p.ua))*P.val;if(dm)bd.push(String(dm))}
 if(P.tormenta){const o=tormentaOthers(s,p.n);ba=1+Math.floor(o/2);ob.push(`+1 em Luta, +1 a cada dois outros poderes da Tormenta (você tem ${o}): +${ba} até o fim da cena`)}
 if(P.furtivo){const fd=Math.ceil(clsLv(s,P.cls)/2);bd.push((fd*P.furtivo)+'d6');if(P.furtivo===2)ob.push(`O furtivo dobra: ${fd}d6 viram ${fd*2}d6.`)}
 if(P.elem&&p.el)ob.push('Dano de '+p.el);
 addonsOf(s,p).forEach(q=>{if((p.ad||[]).includes(q.n)){const m=/(\d+)\s*pm/.exec((pwData(q).r||'').toLowerCase());pm+=m?num(m[1]):1;ob.push(q.n+': '+pwData(q).r)}});
 if(P.cena)p.cena=true;if(P.atr)p.atr=P.atr;p.pm=pm;p.ba=ba;p.bd=bd.length?'+'+bd.join('+'):'';
 const mods=(s.pw||[]).filter(q=>(pwData(q).r||'').toLowerCase().startsWith('quando usa '+String(p.n).toLowerCase())&&!(P.sag&&q.n==='Arma Sagrada'));mods.forEach(q=>ob.push(q.n+': '+pwData(q).r));
 p.obs=ob.join(' ')}
function profUI(s,p,j){const P=profOf(p);if(!P)return '';const lv=clsLv(s,P.cls||[]);let h='';
 if(P.steps){const mx=Math.max(0,P.steps(lv));h+=mx?`<div class="cbopt"><span>Mais forte <small>${esc(P.stepTxt)} · até ${mx}× no seu nível</small></span><div class="stp"><button type="button" data-cbs="${j}:-1">−</button><b>${num(p.lv)}</b><button type="button" data-cbs="${j}:1">+</button></div></div>`:`<p class="cbopt0">Mais forte (${esc(P.stepTxt)}): libera em níveis maiores.</p>`}
 if(P.units){const U=Math.max(1,P.units(lv));h+=`<div class="cbopt"><span>Onde vai o +${P.val}${U>1?` (você tem ${U}× +${P.val})`:''}</span><div class="seg">${U===1?`<button type="button" data-cbu="${j}:1" aria-pressed="${num(p.ua)===1}">No ataque</button><button type="button" data-cbu="${j}:0" aria-pressed="${num(p.ua)===0}">No dano</button>`:Array.from({length:U+1},(_,a)=>`<button type="button" data-cbu="${j}:${a}" aria-pressed="${num(p.ua)===a}">${a}× ataque · ${U-a}× dano</button>`).join('')}</div></div>`}
 if(P.sag&&(s.pw||[]).some(q=>q.n==='Arma Sagrada'))h+=`<label class="tg"><input type="checkbox" data-cbk="${j}:sag" ${p.sag?'checked':''}> Usando a arma do seu deus (Arma Sagrada: d8 vira d12)</label>`;
 if(P.elem)h+=`<label>Tipo de dano<select data-cbk="${j}:el"><option value="">Escolha…</option>${['ácido','eletricidade','fogo','frio'].map(e=>`<option${p.el===e?' selected':''}>${e}</option>`).join('')}</select></label>`;
 addonsOf(s,p).forEach(q=>{h+=`<label class="tg"><input type="checkbox" data-cbad="${j}:${esc(q.n)}" ${(p.ad||[]).includes(q.n)?'checked':''}> Somar ${esc(q.n)} <small>${esc(pwData(q).r)}</small></label>`});
 return h?`<div class="cbprof">${h}</div>`:''}
/* dano: mínimo, médio e máximo */
function dmgStats(x){const t=String(x||'').replace(/\s/g,'').match(/[+-]?[^+-]+/g)||[];let mn=0,mx=0,av=0;t.forEach(v=>{const m=/^([+-]?)(\d*)d(\d+)$/i.exec(v);if(m){const sg=m[1]==='-'?-1:1,n=num(m[2]||1),d=num(m[3]);mn+=sg*n;mx+=sg*n*d;av+=sg*n*(d+1)/2}else{const k=parseInt(v)||0;mn+=k;mx+=k;av+=k}});return {mn,mx,av:Math.round(av*10)/10}}
/* ativo = algo que você usa no momento e muda o ataque/ação; passivo = já soma na ficha sozinho */
function kindOf(p){const t=(pwData(p).r||'').toLowerCase();if(/^quando usa /.test(t)||/^no (golpe divino|ataque especial|julgamento)/.test(t)||/^golpe divino com /.test(t)||/^na forma selvagem/.test(t))return 'mod';if(/\d+\s*pm/.test(t))return 'ativo';if(/(ataque|dano|acert)/.test(t)&&/(ao (fazer|atacar|acertar)|quando (acerta|ataca|faz um ataque)|uma vez por rodada|ação (padrão|de movimento|completa))/.test(t))return 'ativo';return 'passivo'}
const isActive=p=>kindOf(p)==='ativo';
/* lê o texto da regra e sugere PM, bônus de ataque e dano (o jogador pode corrigir) */
function suggest(kind,n,s,p){const d=kind==='mg'?mgData(n):pwData(p||{n});const t=(d.r||'').toLowerCase();const o={pm:0,ba:0,bd:'',atr:''};
 if(kind==='mg')o.pm=PMC[d.c]||0;else{const m=/(\d+)\s*pm/.exec(t);if(m)o.pm=+m[1]}
 const ma=/\+(\d+)\s+(?:no|nos|em)\s+(?:teste|testes)\s+de\s+ataque/.exec(t);if(ma)o.ba=+ma[1];
 const mattr=/som[ae]\s+(?:seu |sua )?(força|forca|destreza|constituição|constituicao|inteligência|inteligencia|sabedoria|carisma)\s+(?:no|nos|em)\s+(?:teste|testes)\s+de\s+ataque/.exec(t);if(mattr)o.atr=ATR[mattr[1]];
 const md=/\+(\d+d\d+)\s*(?:pontos\s+)?(?:de\s+)?(?:no\s+)?dano/.exec(t)||/\+(\d+)\s+(?:na|nas)\s+rolage(?:m|ns)\s+de\s+dano/.exec(t);if(md)o.bd='+'+md[1];
 if(kind==='mg'&&!o.bd){const m=/(\d+d\d+)/.exec(t);if(m)o.bd=m[1]}
 const msk=/\+(\d+)\s+em\s+(?:luta|pontaria)/.exec(t);if(msk&&!o.ba)o.ba=+msk[1];
 if(/fim da cena|uma vez por cena|por cena|nesta cena/.test(t))o.cena=true;
 if(kind!=='mg'&&s){const mods=(s.pw||[]).filter(q=>{const r=(pwData(q).r||'').toLowerCase();return r.startsWith('quando usa '+String(n).toLowerCase())});if(mods.length)o.obs=mods.map(q=>q.n+': '+pwData(q).r).join(' ')}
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
 return `${sk} ${sgn(p.tot)} = metade do nível ${sgn(p.lv)} + ${ATRN[p.attr]} ${sgn(p.am)}${p.rm?` (a raça dá ${sgn(p.rm)})`:''}${p.tr?` + treinado ${sgn(p.tr)}`:''}${p.out?` + outros ${sgn(p.out)}`:''}${p.extra?` + ${p.extra}`:''}${sk==='Luta'&&(s.pw||[]).some(q=>q.n==='Acuidade com Arma')?` · com Acuidade com Arma (arma leve ou ágil) use Destreza: ${sgn(p.tot-p.am+O.attr(s,'DES'))}`:''}${a.b&&toInt(a.b)!==p.tot?` · na arma está ${a.b}: a diferença vem do item (melhorias, mágico) ou de algo que você anotou`:''}`}
function critAvg(d,c){let x=2;String(c||'').split('/').forEach(p=>{p=p.trim();if(/^x\d/i.test(p))x=+p.slice(1)});const st=dmgStats(d);const m=/(\d+)d(\d+)/.exec(d);if(!m)return st.av;return st.av+(x-1)*num(m[1])*(num(m[2])+1)/2}
function summary(id,c){const t=totals(id,c);return `<div class="cbsum"><div><small>Custa</small><b>${t.pm} PM</b>${t.pmc?`<small>+${t.pmc} PM na 1ª vez da cena</small>`:''}</div><div><small>Ataque</small><b>${t.hasAtk?'d20 '+sgn(t.ba):'—'}</b></div><div><small>Dano</small><b>${esc(t.dmg||'—')}</b>${t.dmg?(st=>`<small>média ${st.av} · mín ${st.mn} · máx ${st.mx}${t.crit?' · crítico ~'+Math.round(critAvg(t.dmg,t.crit)):''}</small>`)(dmgStats(t.dmg)):''}</div>${t.crit?`<div><small>Crítico</small><b>${esc(t.crit)}</b></div>`:''}</div>
 <ul class="cblines">${t.lines.map(([i,n,d])=>`<li><span>${i}</span><div><b>${esc(n)}</b><small>${esc(d)}</small></div></li>`).join('')}</ul>`}
/* lista compacta (ficha, infos da carta, batalha) */
function listHTML(id,mode){const s=O.sheet(id),L=combos(s);
 const items=L.map((c,i)=>{const t=totals(id,c);return `<button class="cbitem" data-cbo="${i}"><b>⚡ ${esc(c.n||'Combo')}</b><small>${t.pm||t.pmc?t.pm+' PM'+(t.pmc?' (+'+t.pmc+' na cena)':'')+' · ':''}${t.hasAtk?'d20 '+sgn(t.ba)+' · ':''}${esc(t.dmg||'')}${t.dmg?' (~'+Math.round(dmgStats(t.dmg).av)+')':''}</small><em>${esc((c.parts||[]).map(p=>p.n).concat(t.a?[t.a.n]:[]).join(' + '))}</em></button>`}).join('');
 return `<div class="cblist">${items||`<p class="calc" style="margin:0">${mode==='batalha'?'Nenhum combo salvo. Monte na ficha, em Ataques.':'Junte um ataque com poderes ou magias, dê um nome e o app soma tudo para você.'}</p>`}${mode!=='batalha'?'<button class="btn gold" data-cbnew>+ Montar combo</button>':''}</div>`}
/* diálogo: ver / montar */
function dlg(){let d=$('cbD');if(!d){d=document.createElement('dialog');d.id='cbD';d.className='ivd';document.body.appendChild(d)}return d}
let E=null;
function openBuilder(id,i){need(()=>{const s=O.sheet(id);E={id,i,c:i!=null?JSON.parse(JSON.stringify(combos(s)[i])):{id:rid(),n:'',atk:(s.ataques||[]).length?0:-1,parts:[],ba:0,bd:'',nota:''}};
 (E.c.parts||[]).forEach(p=>{const P=profOf(p);if(!P)return;if(P.units&&p.ua==null)p.ua=num(p.ba)>=P.val?1:0;if(P.sag&&p.sag==null)p.sag=/d12/.test(p.bd||'');if(p.lv==null)p.lv=0});paintB()})}
function paintB(){const d=dlg(),s=O.sheet(E.id),c=E.c,a=atkOf(s,c);
 d.innerHTML=`<h3>${E.i!=null?'Editar combo':'Montar combo'}</h3>
 <label>Nome do combo<input id="cbN" value="${esc(c.n)}" maxlength="40" placeholder="Ex.: Fúria do Peregrino"></label>
 <label>Ataque base<select id="cbA"><option value="-1"${c.atk<0?' selected':''}>Nenhum (só poder ou magia)</option>${(s.ataques||[]).map((x,i)=>`<option value="${i}"${c.atk===i?' selected':''}>${esc(x.n||'Ataque '+(i+1))} (${esc(x.b||'+0')}, ${esc(x.d||'?')})</option>`).join('')}</select></label>
 ${a?`<p class="cbhow">${esc(skillLine(E.id,a))}</p>`:''}
 <p class="olab">Poderes e magias do combo</p>
 <div class="cbparts">${(c.parts||[]).map((p,j)=>{const dd=p.k==='mg'?mgData(p.n):pwData(p);return `<div class="cbpart"><div class="cbph"><b>${p.k==='mg'?'✨':p.k==='it'?'🧪':'✦'} ${esc(p.n)}</b><button class="btn ic" data-cbx="${j}" aria-label="Tirar">✕</button></div>
  ${profUI(s,p,j)}${profOf(p)?`<p class="cbval">${num(p.pm)} PM${p.cena?' (1× por cena)':''}${num(p.ba)?' · ataque '+sgn(num(p.ba)):''}${p.atr?' · +'+ATRN[p.atr]+' no ataque':''}${p.bd?' · dano '+esc(p.bd):''}</p>${p.obs?`<p class="cbobs">⚠ ${esc(p.obs)}</p>`:''}<details class="cbman"><summary>Ajustar números à mão</summary>`:''}<div class="g4"><label>PM<input type="number" min="0" data-cbf="${j}:pm" value="${num(p.pm)}"></label><label>+Ataque<input type="number" data-cbf="${j}:ba" value="${num(p.ba)}"></label><label>Atributo no ataque<select data-cbf="${j}:atr"><option value="">—</option>${Object.entries(ATRN).map(([k,n])=>`<option value="${k}"${p.atr===k?' selected':''}>${n} (${sgn(O.attr(s,k))})</option>`).join('')}</select></label><label>+Dano<input data-cbf="${j}:bd" value="${esc(p.bd||'')}" placeholder="+1d8"></label></div>
  <label class="tg"><input type="checkbox" data-cbf="${j}:cena" ${p.cena?'checked':''}> Gasta só 1× por cena (ex.: marcar alvo)</label><label>Condição / lembrete<textarea data-cbf="${j}:obs" rows="2" placeholder="Ex.: só corpo a corpo">${esc(p.obs||'')}</textarea></label>${profOf(p)?'</details>':''}
  ${dd.r?`<details><summary>O que faz</summary><p>${esc(dd.r)}</p>${dd.e?`<p class="ez">${esc(dd.e)}</p>`:''}</details>`:''}</div>`}).join('')||'<p class="calc">Nenhum ainda. Adicione abaixo.</p>'}</div>
 <div class="g2"><label>Adicionar poder <small>só os que você ativa</small><select id="cbAddP"><option value="">Escolha…</option>${(s.pw||[]).map((p,i)=>[p,i]).filter(([p])=>isActive(p)&&!(c.parts||[]).some(q=>q.n===p.n)).map(([p,i])=>`<option value="${i}">${esc(p.n)}</option>`).join('')}</select></label><label>Adicionar magia<select id="cbAddM"><option value="">Escolha…</option>${(s.mg||[]).map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')}</select></label></div>
 ${(()=>{const pas=(s.pw||[]).filter(p=>kindOf(p)==='passivo'),mod=(s.pw||[]).filter(p=>kindOf(p)==='mod');return pas.length||mod.length?`<details class="cbpas"><summary>Por que alguns poderes não aparecem aqui?</summary>${mod.length?`<p><b>Mudam outro poder</b> (o app avisa quando você adiciona o poder principal): ${esc(mod.map(p=>p.n).join(', '))}.</p>`:''}${pas.length?`<p><b>Passivos</b> (sempre valem e já devem estar somados na ficha: perícias, Defesa, PM): ${esc(pas.map(p=>p.n).join(', '))}.</p>`:''}</details>`:''})()}
 <p class="calc">O app lê a regra e já preenche PM e bônus quando encontra. Confira: nem todo poder diz isso de um jeito que dá para ler sozinho.</p>
 <div class="g2"><label>Bônus extra no ataque<input id="cbBa" type="number" value="${num(c.ba)}"></label><label>Dano extra<input id="cbBd" value="${esc(c.bd||'')}" placeholder="+2 ou +1d6"></label></div>
 <label>Anotação<textarea id="cbNo" placeholder="Ex.: usar só contra mortos-vivos; precisa estar a 9m">${esc(c.nota||'')}</textarea></label>
 <p class="olab">Resumo</p><div id="cbSumBox">${summary(E.id,c)}</div>
 <div class="row"><button class="btn gold" data-cbsave>Salvar combo</button><button class="btn" data-cbclose>Cancelar</button>${E.i!=null?'<button class="btn ghost" data-cbdel>Apagar</button>':''}</div>`;
 const rd=()=>{c.n=$('cbN').value;c.atk=+$('cbA').value;c.ba=num($('cbBa').value);c.bd=$('cbBd').value;c.nota=$('cbNo').value;d.querySelectorAll('[data-cbf]').forEach(el=>{const [j,k]=el.dataset.cbf.split(':');c.parts[j][k]=k==='cena'?el.checked:k==='pm'||k==='ba'?num(el.value):el.value})};
 d.oninput=()=>{rd();const b=$('cbSumBox');if(b)b.innerHTML=summary(E.id,c)};
 d.onchange=e=>{rd();const t=e.target;
  if(t.id==='cbA'){paintB();return}
  if(t.id==='cbAddP'&&t.value!==''){const p=s.pw[+t.value],g=suggest('pw',p.n,s,p);const np={k:'pw',n:p.n,c:p.c,custom:p.custom,r:p.r,e:p.e,pm:g.pm,ba:g.ba,atr:g.atr,bd:g.bd,cena:!!g.cena,obs:g.obs||'',lv:0,ua:0,sag:(s.pw||[]).some(q=>q.n==='Arma Sagrada')};if(profOf(np))applyProf(s,np);c.parts.push(np);paintB();return}
  if(t.id==='cbAddM'&&t.value!==''){const n=s.mg[+t.value],g=suggest('mg',n,s);c.parts.push({k:'mg',n,pm:g.pm,ba:0,atr:'',bd:g.bd});paintB();return}
  if(t.dataset.cbk){const [j,k]=t.dataset.cbk.split(':');c.parts[j][k]=t.type==='checkbox'?t.checked:t.value;applyProf(s,c.parts[j]);paintB();return}
  if(t.dataset.cbad){const [j,n]=t.dataset.cbad.split(/:(.+)/);const q=c.parts[j];q.ad=q.ad||[];q.ad=t.checked?[...q.ad,n]:q.ad.filter(x=>x!==n);applyProf(s,q);paintB();return}
  if(t.dataset.cbf&&(t.tagName==='SELECT'||t.type==='checkbox'))paintB()};
 d.onclick=e=>{if(e.target===d)return d.close();const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cbx!==undefined){rd();c.parts.splice(+b.dataset.cbx,1);paintB();return}
  if(b.dataset.cbs){rd();const [j,dl]=b.dataset.cbs.split(':');const q=c.parts[j];q.lv=Math.max(0,Math.min(num(q.mx),num(q.lv)+num(dl)));applyProf(s,q);paintB();return}
  if(b.dataset.cbu){rd();const [j,a]=b.dataset.cbu.split(':');c.parts[j].ua=num(a);applyProf(s,c.parts[j]);paintB();return}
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
function partFor(s,i){const p=s.pw[i];if(!p)return null;const g=suggest('pw',p.n,s,p);const np={k:'pw',n:p.n,c:p.c,custom:p.custom,r:p.r,e:p.e,pm:g.pm,ba:g.ba,atr:g.atr,bd:g.bd,cena:!!g.cena,obs:g.obs||'',lv:0,ua:0,sag:(s.pw||[]).some(q=>q.n==='Arma Sagrada')};if(profOf(np))applyProf(s,np);return np}
function affectsAttack(p){const P=profOf(p);if(P&&(P.atr||P.ba||P.die||P.units||P.furtivo||P.bdk||P.tormenta||P.dieUp))return true;const t=(pwData(p).r||'').toLowerCase();return /(teste de ataque|no ataque|no dano|de dano)/.test(t)&&/(ao (fazer|atacar|acertar)|quando (acerta|ataca))/.test(t)}
window.OKJ_COMBO={partFor,affectsAttack,profOf,applyProf,dmgStats,isActive,kindOf,pwData,listHTML,openBuilder,openView,totals,combos,need};
})();
