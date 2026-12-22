/* Oktopusjäger · Inventário, catálogo de itens, loja e comércio da mesa.
   Usa window.OKJ (app principal) e window.T20I (itens.js, carregado sob demanda). */
(()=>{
const O=window.OKJ;if(!O)return;
const esc=O.esc,toast=O.toast,num=O.num,$=i=>document.getElementById(i);
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let D=null;
function need(cb){if(window.T20I){D=window.T20I;cb();return}
 if(need.q){need.q.push(cb);return}need.q=[cb];const sc=document.createElement('script');sc.src='itens.js?v=1';
 sc.onload=()=>{D=window.T20I;const q=need.q;need.q=null;q.forEach(f=>f())};sc.onerror=()=>{need.q=null;toast('Não deu para carregar o catálogo')};document.body.appendChild(sc)}
const tib=v=>{v=Math.round(num(v)*100)/100;return 'T$ '+v.toLocaleString('pt-BR')};
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isM=()=>!!O.pref().mestre;

/* ---------- categorias ---------- */
const CATS=[['arma','Armas','⚔️'],['armadura','Armaduras','🛡️'],['escudo','Escudos','🔰'],['geral','Itens gerais','🎒'],['alquimico','Alquímicos','⚗️'],['pocao','Poções','🧪'],['vestuario','Vestuário','🧥'],['esoterico','Esotéricos','🔮'],['comida','Comida','🍖'],['animal','Animais','🐎'],['veiculo','Veículos','🛒'],['custom','Personalizado','✨']];
const CN=Object.fromEntries(CATS.map(c=>[c[0],c]));
const icon=c=>(CN[c]||CN.geral)[2];
const BOOK={JdA:'Jogo do Ano',HdA:'Heróis de Arton',AdA:'Ameaças de Arton'};
const CONSUM=new Set(['alquimico','pocao','comida']);
const isWeap=it=>it.c==='arma'||(it.c==='custom'&&it.ct==='arma');
const isArm=it=>it.c==='armadura'||(it.c==='custom'&&it.ct==='armadura');
const isShield=it=>it.c==='escudo'||(it.c==='custom'&&it.ct==='escudo');
const canEquip=it=>isWeap(it)||isArm(it)||isShield(it)||(it.c==='custom'&&(num(it.bdf)||num(it.bat)||num(it.bdn)))||it.c==='vestuario'||it.c==='esoterico';
const isCons=it=>CONSUM.has(it.c)||(it.c==='custom'&&it.ct==='consumivel');

/* ---------- melhorias e encantos ---------- */
const modsFor=it=>isWeap(it)?D.MW:(isArm(it)||isShield(it))?D.MA:it.c==='esoterico'?D.ME:[];
const encFor=it=>isWeap(it)?D.EW:(isArm(it)||isShield(it))?D.EA:[];
const findMod=(it,n)=>modsFor(it).find(m=>m.n===n);
const findEnc=(it,n)=>encFor(it).find(m=>m.n.replace('*','')===n.replace('*',''));
const melCount=it=>(it.mel||[]).reduce((a,n)=>a+((findMod(it,n)||{}).dbl?2:1),0)+(it.mat?1:0);
const encCount=it=>(it.enc||[]).reduce((a,n)=>a+((findEnc(it,n)||{}).dbl?2:1),0);
const MELP=[0,300,3000,9000,18000],ENCP=[0,18000,36000,72000];
function matKind(it){return isWeap(it)?'weapon':isShield(it)?'shield':isArm(it)?(it.hv?'heavyArmor':'lightArmor'):it.c==='esoterico'?'esoteric':null}
function matInfo(n){return D.MAT.find(m=>m.n===n)}
function priceOf(it){if(it.c==='custom'||it.c==='pocao')return num(it.p);let p=num(it.base!=null?it.base:it.p);
 p+=MELP[Math.min(4,melCount(it))]||0;
 if(it.mat){const k=matKind(it),m=matInfo(it.mat);if(m&&k&&m.p&&m.p[k])p+=m.p[k]}
 p+=ENCP[Math.min(3,encCount(it))]||0;return p}

/* ---------- números efetivos ---------- */
const has=(it,n)=>(it.mel||[]).includes(n)||(it.enc||[]).some(e=>e.replace('*','')===n);
function eff(it){const r={atk:num(it.bat),dmg:num(it.bdn),def:0,pen:0,crit:it.k||'',xdmg:[],notes:[]};
 if(isWeap(it)){r.atk+=has(it,'Pungente')?2:has(it,'Certeira')?1:0;r.dmg+=has(it,'Atroz')?2:has(it,'Cruel')?1:0;
  if(has(it,'Magnífica')){r.atk+=4;r.dmg+=4}else if(has(it,'Formidável')){r.atk+=2;r.dmg+=2}
  if(has(it,'Energética'))r.atk+=4;
  [['Flamejante','1d6 fogo'],['Congelante','1d6 frio'],['Elétrica','1d6 eletricidade'],['Corrosiva','1d6 ácido'],['Tumular','1d8 trevas']].forEach(([n,d])=>{if(has(it,n))r.xdmg.push('+'+d)});
  if(has(it,'Defensora'))r.def+=2;
  let m=20,x=2;String(it.k||'').split('/').forEach(p=>{p=p.trim();if(/^x\d/.test(p))x=+p.slice(1);else if(/^\d+$/.test(p))m=+p});
  if(has(it,'Precisa'))m-=1;if(has(it,'Ameaçadora')){const rg=21-m;m=21-2*rg}if(has(it,'Maciça'))x+=1;
  if(it.k)r.crit=(m<20?m+(x>2?'/x'+x:''):'x'+x)}
 if(isArm(it)||isShield(it)){r.def+=num(it.df);r.pen+=num(it.pn);
  if(has(it,'Reforçada')){r.def+=1;r.pen+=1}if(has(it,'Sob medida'))r.pen-=2;else if(has(it,'Ajustada'))r.pen-=1;
  if(has(it,'Guardião'))r.def+=4;else if(has(it,'Defensor'))r.def+=2;r.pen=Math.max(0,r.pen)}
 r.def+=num(it.bdf);return r}
const spaces=it=>Math.max(0,num(it.s)-((it.mel||[]).some(n=>/^Discret/.test(n))?1:0));
function cargo(s){const A=O.attr(s,'FOR'),cap=A<0?10+A:10+2*A;let used=0,bonus=0;
 iv(s).forEach(it=>{used+=spaces(it)*Math.max(1,num(it.q)||1);if(/Mochila de aventureiro/i.test(it.n))bonus+=2*Math.max(1,num(it.q)||1)});
 return {used:Math.round(used*10)/10,cap:cap+bonus}}
const sgn=v=>(v>=0?'+':'')+v;
function statLine(it){const e=eff(it),p=[];
 if(isWeap(it)){if(it.d)p.push(it.d+(e.dmg?sgn(e.dmg):''));if(e.crit)p.push(e.crit);if(it.t)p.push(it.t);if(it.a)p.push(it.a);if(e.atk)p.push('ataque '+sgn(e.atk));p.push(...e.xdmg)}
 else if(isArm(it)||isShield(it)){p.push('Defesa +'+e.def);if(e.pen)p.push('penalidade –'+e.pen);if(it.hv)p.push('pesada')}
 else{if(num(it.bdf))p.push('Defesa '+sgn(num(it.bdf)));if(num(it.bat))p.push('ataque '+sgn(num(it.bat)));if(num(it.bdn))p.push('dano '+sgn(num(it.bdn)))}
 return p.join(' · ')}

/* ---------- ficha ---------- */
function iv(s){if(!Array.isArray(s.inv))s.inv=[];return s.inv}
const save=()=>{O.persist();clearTimeout(save.t);save.t=setTimeout(()=>O.syncNow(),600)};
function setTib(s,v){s.tibares=String(Math.round(num(v)*100)/100);const e=$('f_tibares');if(e)e.value=s.tibares;const h=$('h_tib');if(h)h.value=s.tibares}
function recalcDef(s){const L=iv(s);const arm=L.filter(i=>i.eq&&isArm(i)),sh=L.filter(i=>i.eq&&isShield(i));
 s.def=s.def||{};s.def.arm=arm.reduce((a,i)=>a+eff(i).def,0)+L.filter(i=>i.eq&&!isArm(i)&&!isShield(i)).reduce((a,i)=>a+eff(i).def,0);
 s.def.esc=sh.reduce((a,i)=>a+eff(i).def,0)}
function giveTo(id,it,silent){const s=O.sheet(id);if(!s)return;const L=iv(s);
 const same=!it.mel?.length&&!it.enc?.length&&!it.mat&&it.c!=='custom'&&L.find(x=>x.n===it.n&&!x.mel?.length&&!x.enc?.length&&!x.mat&&x.c===it.c);
 if(same&&!canEquip(it))same.q=num(same.q||1)+num(it.q||1);else L.push(Object.assign({},it,{id:rid(),eq:false}));
 if(!silent)save()}

let curSheet=null;
function render(id){const box=$('invBox');if(!box)return;curSheet=id;const s=O.sheet(id),L=iv(s),c=cargo(s),over=c.used>c.cap;
 const ofs=(s.ofertas||[]);
 box.innerHTML=`${ofs.map((o,i)=>`<div class="ivof"><span>${icon(o.it.c)}</span><div><b>${esc(o.de||'O mestre')} oferece: ${esc(o.it.n)}${num(o.it.q)>1?' ×'+num(o.it.q):''}</b><small>${o.preco?'Por '+tib(o.preco)+' · você tem '+tib(s.tibares):'De graça'}</small></div><button class="btn gold" data-ofa="${i}">${o.preco?'Comprar':'Aceitar'}</button><button class="btn ghost" data-ofr="${i}">Recusar</button></div>`).join('')}
 <div class="ivcar${over?' over':''}"><div class="track"><i style="width:${Math.min(100,c.cap?c.used/c.cap*100:100)}%"></i></div><small>Carga ${c.used} de ${c.cap} espaços${over?' · <b>Sobrecarregado</b>: +5 na penalidade de armadura e –3m de deslocamento':''}</small><button class="q" data-ivr="espacos" aria-label="Como funciona a carga">?</button></div>
 <div class="ivl">${L.length?L.map((it,i)=>`<div class="ivi${it.eq?' on':''}"><span class="ic">${icon(it.c)}</span><button class="ivn" data-ivo="${i}"><b>${esc(it.n)}${num(it.q)>1?` <em>×${num(it.q)}</em>`:''}</b><small>${esc(statLine(it)||catName(it))}${(it.mel||[]).length||it.mat||(it.enc||[]).length?' · ✦ '+esc([...(it.mel||[]),it.mat,...(it.enc||[])].filter(Boolean).join(', ')):''}</small></button>${canEquip(it)?`<button class="eqb" data-iveq="${i}" aria-pressed="${!!it.eq}">${it.eq?'Usando':'Usar'}</button>`:isCons(it)?`<button class="eqb" data-ivuse="${i}">Gastar</button>`:''}</div>`).join(''):'<p class="ivempty">Mochila vazia. Pegue itens do catálogo ou peça ao mestre.</p>'}</div>
 <div class="row"><button class="btn" data-ivcat="1">+ Pegar do catálogo</button><button class="btn ghost" data-ivcus="1">+ Item personalizado</button></div>`;
 box.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ivr)return need(()=>rule(b.dataset.ivr));
  if(b.dataset.ivo)return need(()=>openItem(id,+b.dataset.ivo));
  if(b.dataset.iveq)return need(()=>{const it=L[+b.dataset.iveq];toggleEq(s,it);render(id)});
  if(b.dataset.ivuse){const it=L[+b.dataset.ivuse];useIt(s,it);render(id);return}
  if(b.dataset.ivcat)return need(()=>openCat({mode:'self',id}));
  if(b.dataset.ivcus)return need(()=>openCat({mode:'self',id,cat:'custom'}));
  if(b.dataset.ofa){const o=s.ofertas[+b.dataset.ofa];if(o.preco&&num(s.tibares)<num(o.preco)){toast('Tibares insuficientes');return}
   if(o.preco)setTib(s,num(s.tibares)-num(o.preco));s.ofertas.splice(+b.dataset.ofa,1);giveTo(id,o.it,true);save();render(id);toast(o.preco?'Comprado: '+o.it.n:'Recebido: '+o.it.n);return}
  if(b.dataset.ofr){s.ofertas.splice(+b.dataset.ofr,1);save();render(id);toast('Oferta recusada')}}}
const catName=it=>it.c==='custom'?'Personalizado':(CN[it.c]||CN.geral)[1].replace(/s$/,'');
function toggleEq(s,it){const L=iv(s);
 if(!it.eq){if(isArm(it))L.forEach(x=>{if(x!==it&&isArm(x)&&x.eq){x.eq=false;toast(x.n+' foi tirada')}});
  if(isShield(it))L.forEach(x=>{if(x!==it&&isShield(x)&&x.eq)x.eq=false});
  if(isShield(it)&&L.some(x=>x.eq&&isWeap(x)&&x.h))toast('Atenção: escudo junto de arma de duas mãos não funciona');
  if(isWeap(it)&&it.h&&L.some(x=>x.eq&&isShield(x)))toast('Atenção: arma de duas mãos não deixa usar escudo')}
 it.eq=!it.eq;if(isArm(it)||isShield(it)||num(it.bdf)||has(it,'Defensora')){recalcDef(s);toast('Defesa agora: '+O.defesa(s))}save()}
function useIt(s,it){const L=iv(s);it.q=Math.max(0,num(it.q||1)-1);if(!it.q){L.splice(L.indexOf(it),1);toast(it.n+' acabou')}else toast(it.n+': restam '+it.q);save()}

/* ---------- regras (diálogo) ---------- */
function dlg(){let d=$('ivD');if(!d){d=document.createElement('dialog');d.id='ivD';d.className='ivd';document.body.appendChild(d);
  d.addEventListener('click',e=>{if(e.target===d)d.close()})}return d}
function ruleBox(k,extra){const r=D.R[k];if(!r)return'';return `<details class="ivrule"><summary><b>${esc(r[0])}</b>${extra?' <span>'+esc(extra)+'</span>':''}<i>?</i></summary><p><b>Regra:</b> ${esc(r[1])}</p><p class="ez"><b>Pra entender fácil:</b> ${esc(r[2])}</p></details>`}
function rule(k){const d=dlg(),r=D.R[k];d.innerHTML=`<h3>${esc(r[0])}</h3><p><b>Regra:</b> ${esc(r[1])}</p><p class="ez"><b>Pra entender fácil:</b> ${esc(r[2])}</p><div class="row"><button class="btn gold" value="x">Entendi</button></div>`;d.querySelector('button').onclick=()=>d.close();d.showModal()}
function easyWeapon(it){const e=eff(it),p=[];
 if(it.d)p.push(`Acertou, role ${it.d}${e.dmg?' e some '+e.dmg:''}${it.a&&!it.ar?'':' + sua Força'} de dano`);
 if(e.crit){const m=/^\d+/.exec(e.crit),x=/x(\d)/.exec(e.crit);p.push(`crítico com ${m?m[0]+' ou mais':'20'} no dado${x&&x[1]!=='2'?`, rolando o dano ${x[1]} vezes`:''}`)}
 if(it.h)p.push('precisa das duas mãos');if(it.a)p.push(`atinge até ${({Curto:'9m',Médio:'30m',Longo:'90m'})[it.a]||it.a}`);
 return p.join('; ')+'.'}
function itemRules(it){const o=[],e=eff(it);
 if(isWeap(it)){if(it.w)o.push(ruleBox(it.w));if(it.d)o.push(ruleBox('dano',it.d+(e.dmg?' '+sgn(e.dmg):'')));if(e.crit)o.push(ruleBox('critico',e.crit));if(it.t)o.push(ruleBox('tipo',it.t));if(it.a)o.push(ruleBox('alcance',it.a));
  (it.g||[]).forEach(g=>o.push(ruleBox(D.R[g]?g:'grupo',D.R[g]?'':({espada:'Espadas',heredrimm:'Heredrimm (anãs)',armaDeMar:'Armas de mar',armaDeFogo:'Armas de fogo',desarmado:'Desarmado'})[g]||g)));
  if(it.h)o.push(ruleBox('h'));if(it.ar)o.push(ruleBox('ar'));if(it.am)o.push(ruleBox('am'))}
 if(isArm(it)){o.push(ruleBox(it.hv?'hv':'leve_arm'));o.push(ruleBox('defesa','+'+e.def));o.push(ruleBox('pen',e.pen?'–'+e.pen:'0'))}
 if(isShield(it)){o.push(ruleBox('escudo'));o.push(ruleBox('defesa','+'+e.def));o.push(ruleBox('pen',e.pen?'–'+e.pen:'0'))}
 if(it.c==='pocao')o.push(ruleBox('pocao'));if(isCons(it))o.push(ruleBox('consumivel'));if(it.c==='custom')o.push(ruleBox('custom'));
 o.push(ruleBox('espacos',spaces(it)+' espaço'+(spaces(it)===1?'':'s')));return o.join('')}
function modList(it){const L=[];(it.mel||[]).forEach(n=>{const m=findMod(it,n)||{};L.push([n,m.e||'',D.EZ[n]||'','Melhoria'+(m.dbl?' dupla':'')])});
 if(it.mat){const m=matInfo(it.mat)||{},k=isWeap(it)?'a':it.c==='esoterico'?'e':'d';L.push([it.mat,m[k]||'','Feito de material raro: ganha esse efeito.','Material especial'])}
 (it.enc||[]).forEach(n=>{const m=findEnc(it,n)||{};L.push([n.replace('*',''),m.e||'',D.EZ[n.replace('*','')]||'','Encanto'+(m.dbl?' duplo':'')])});
 return L.length?`<div class="ivmods">${L.map(([n,e,z,t])=>`<div><b>✦ ${esc(n)}</b> <small>${esc(t)}</small><p>${esc(e)}</p>${z&&z!==e?`<p class="ez">${esc(z)}</p>`:''}</div>`).join('')}</div>`:''}
function itemHTML(it){const desc=it.x||'',ez=it.e||(isWeap(it)?easyWeapon(it):isArm(it)||isShield(it)?`Some ${eff(it).def} na Defesa enquanto estiver usando${eff(it).pen?`; tire ${eff(it).pen} em Acrobacia, Furtividade e Ladinagem`:''}${it.hv?'; sua Destreza não conta na Defesa e você anda 3m a menos':''}.`:it.c==='alquimico'&&!desc?'Preparado ou ingrediente alquímico. O efeito completo está no livro; o mestre pode escrever aqui ao entregar.':it.c==='pocao'?`Lança a magia ${it.n.replace(/\s*\(.*$/,'')}. Toque em "Ver a magia" para o efeito.`:'');
 return `<div class="ivh"><span class="ic big">${icon(it.c)}</span><div><h3>${esc(it.n)}</h3><small>${esc(catName(it))}${it.b?' · '+esc(BOOK[it.b]||it.b):''}${priceOf(it)?' · '+tib(priceOf(it)):''}${it.de?' · veio de '+esc(it.de):''}</small><p class="sl">${esc(statLine(it))}</p></div></div>
 ${desc?`<p class="rule"><b>Regra:</b> ${esc(desc)}</p>`:''}${ez?`<p class="ez"><b>Pra entender fácil:</b> ${esc(ez)}</p>`:''}${modList(it)}<div class="ivrules">${itemRules(it)}</div>`}

/* ---------- item da ficha ---------- */
function openItem(id,i){const s=O.sheet(id),it=iv(s)[i];if(!it)return;const d=dlg(),others=O.heroes().filter(h=>h.id!==id&&h.id!=='mestre');
 d.innerHTML=`${itemHTML(it)}
 <div class="ivqty"><span>Quantidade</span><button class="btn" data-q="-1">–</button><b>${num(it.q)||1}</b><button class="btn" data-q="1">+</button></div>
 <div class="row wrap">${canEquip(it)?`<button class="btn gold" data-a="eq">${it.eq?'Parar de usar':'Usar / vestir'}</button>`:''}${isWeap(it)&&it.d?'<button class="btn" data-a="atk">Pôr nos ataques</button>':''}${isCons(it)?'<button class="btn gold" data-a="use">Gastar 1</button>':''}${it.c==='pocao'?'<button class="btn" data-a="mg">Ver a magia</button>':''}</div>
 <details class="ivmore"><summary>Dar, vender ou apagar</summary>
  <label>Dar para<select id="ivTo"><option value="">Escolha…</option>${others.map(h=>`<option value="${h.id}">${esc(h.nome)}</option>`).join('')}</select></label>
  <div class="row wrap"><button class="btn" data-a="give">Dar</button><button class="btn" data-a="sell">Vender por ${tib(priceOf(it)/2)}</button><button class="btn ghost" data-a="del">Apagar</button></div></details>
 <div class="row"><button class="btn" data-a="x">Fechar</button></div>`;
 d.onclick=e=>{if(e.target===d)return d.close();const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
  if(b.dataset.q){it.q=Math.max(1,(num(it.q)||1)+(+b.dataset.q));save();openItem(id,i);render(id);return}
  if(a==='x')return d.close();
  if(a==='eq'){toggleEq(s,it);d.close();render(id);if(O.refresh)O.refresh(id);return}
  if(a==='use'){useIt(s,it);d.close();render(id);return}
  if(a==='mg'){d.close();O.explainMg&&O.explainMg(it.n.replace(/\s*\(.*$/,''));return}
  if(a==='atk'){const e=eff(it),F=O.attr(s,'FOR'),sk=(it.a&&!it.ar)?'Pontaria':'Luta',b0=O.skill(id,sk);
   s.ataques=s.ataques||[];s.ataques.push({n:it.n,b:sgn(b0+e.atk),d:it.d+((it.a&&!it.ar)?'':F?sgn(F):'')+(e.dmg?sgn(e.dmg):'')+(e.xdmg.length?' '+e.xdmg.join(' '):''),c:e.crit||'x2'});
   save();d.close();O.renderSheet(id);toast(`Ataque criado com ${sk}. Confira os números.`);return}
  if(a==='give'){const to=$('ivTo').value;if(!to){toast('Escolha para quem');return}const L=iv(s);L.splice(L.indexOf(it),1);if(it.eq){it.eq=false;recalcDef(s)}
   giveTo(to,Object.assign({},it,{de:O.H(id).nome}),true);save();d.close();render(id);toast(it.n+' entregue a '+O.H(to).nome);return}
  if(a==='sell'){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo para vender';return}
   const L=iv(s),q=num(it.q)||1,v=priceOf(it)/2;if(q>1)it.q=q-1;else{L.splice(L.indexOf(it),1);if(it.eq)recalcDef(s)}setTib(s,num(s.tibares)+v);save();d.close();render(id);toast('Vendido por '+tib(v));return}
  if(a==='del'){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo para apagar';return}
   const L=iv(s);L.splice(L.indexOf(it),1);if(it.eq)recalcDef(s);save();d.close();render(id)}};
 if(!d.open)d.showModal()}

/* ---------- catálogo ---------- */
const C={mode:'self',id:null,cat:'arma',q:'',sel:null,tg:{},price:null,stock:''};
function catalog(cat){if(cat==='pocao')return D.POT.map(n=>({n,c:'pocao',p:0,s:0.5,b:'JdA'}));return D.I.filter(i=>i.c===cat)}
function openCat(o){Object.assign(C,{mode:o.mode,id:o.id||null,sel:null,q:'',price:null,stock:''},o.cat?{cat:o.cat}:{});if(o.cat==='custom')C.sel=blankCustom();
 const d=dlg();d.innerHTML=`<div class="ivch"><h3>${C.mode==='mestre'?'Dar ou vender itens':C.mode==='loja'?'Pôr itens na loja':'Catálogo de itens'}</h3><input id="ivQ" type="search" placeholder="Buscar: espada, poção, corda…" autocomplete="off"></div><div class="chips" id="ivCats"></div><div id="ivList" class="ivlist"></div><div id="ivSel"></div><div class="row"><button class="btn" id="ivClose">Fechar</button></div>`;
 $('ivClose').onclick=()=>d.close();$('ivQ').oninput=e=>{C.q=e.target.value;C.sel=null;paintCat()};
 d.onclick=catClick;paintCat();if(!d.open)d.showModal()}
function paintCat(){$('ivCats').innerHTML=CATS.map(([k,n])=>`<button data-cc="${k}" aria-pressed="${C.cat===k&&!C.q}">${n}</button>`).join('');
 const L=$('ivList'),q=norm(C.q);
 if(C.cat==='custom'&&!q){L.innerHTML='';L.hidden=true}
 else{L.hidden=false;const list=q?[...D.I,...catalog('pocao')].filter(i=>norm(i.n).includes(q)):catalog(C.cat);
  L.innerHTML=list.slice(0,150).map((it,k)=>`<button class="ivrow${C.sel&&C.sel.n===it.n?' on':''}" data-pick="${esc(it.n)}" data-pcat="${it.c}"><span>${icon(it.c)}</span><b>${esc(it.n)}</b><small>${esc(statLine(it))}</small><em>${it.c==='pocao'?'':tib(it.p)}</em></button>`).join('')||'<p class="ivempty">Nada encontrado. Use "Personalizado" para criar.</p>'}
 paintSel()}
function blankCustom(){return {n:'',c:'custom',ct:'item',p:0,s:1,x:'',e:'',q:1}}
function paintSel(){const B=$('ivSel');const it=C.sel;if(!it){B.innerHTML='';return}
 const isC=it.c==='custom';const heroes=O.heroes().filter(h=>h.id!=='mestre');
 let h=`<div class="ivsel">`;
 if(isC)h+=`<h3>Item personalizado</h3><div class="ivform"><label>Nome<input id="cN" value="${esc(it.n)}" maxlength="50" placeholder="Ex.: Amuleto do Kraken"></label>
  <label>Tipo<select id="cT">${[['item','Item'],['arma','Arma'],['armadura','Armadura'],['escudo','Escudo'],['consumivel','Consumível'],['magico','Item mágico']].map(([v,n])=>`<option value="${v}"${it.ct===v?' selected':''}>${n}</option>`).join('')}</select></label>
  ${it.ct==='arma'?`<label>Dano<input id="cD" value="${esc(it.d||'')}" placeholder="1d8"></label><label>Crítico<input id="cK" value="${esc(it.k||'')}" placeholder="19/x3"></label><label>Tipo de dano<input id="cTd" value="${esc(it.t||'')}" placeholder="Corte"></label><label>Alcance<select id="cA"><option value="">Corpo a corpo</option>${['Curto','Médio','Longo'].map(a=>`<option${it.a===a?' selected':''}>${a}</option>`).join('')}</select></label><label class="tg"><input type="checkbox" id="cH" ${it.h?'checked':''}> Duas mãos</label>`:''}
  ${it.ct==='armadura'||it.ct==='escudo'?`<label>Defesa<input id="cDf" type="number" value="${num(it.df)}"></label><label>Penalidade<input id="cPn" type="number" value="${num(it.pn)}"></label>${it.ct==='armadura'?`<label class="tg"><input type="checkbox" id="cHv" ${it.hv?'checked':''}> Pesada</label>`:''}`:''}
  <label>Bônus no ataque<input id="cBa" type="number" value="${num(it.bat)}"></label><label>Bônus no dano<input id="cBd" type="number" value="${num(it.bdn)}"></label><label>Bônus na Defesa<input id="cBf" type="number" value="${num(it.bdf)}"></label>
  <label class="wide">Efeito (a regra)<textarea id="cX" placeholder="Ex.: uma vez por dia, gaste 2 PM para respirar debaixo d'água por 1 hora.">${esc(it.x)}</textarea></label>
  <label class="wide">Explicação simples<textarea id="cE" placeholder="Ex.: você vira peixe por uma hora, uma vez por dia.">${esc(it.e)}</textarea></label>
  <label>Preço (T$)<input id="cP" type="number" value="${num(it.p)}" min="0"></label><label>Espaços<input id="cS" type="number" value="${num(it.s)}" min="0" step="0.5"></label></div>`;
 else{h+=itemHTML(it);
  const M=modsFor(it),E=encFor(it),k=matKind(it);
  if(M.length||E.length)h+=`<details class="ivmod"${(it.mel||[]).length||(it.enc||[]).length||it.mat?' open':''}><summary>Melhorar o item (superior, material, mágico)</summary>
   ${ruleBox('mel')}<div class="chips sm">${M.filter(m=>m.n!=='Material especial').map(m=>`<button data-mel="${esc(m.n)}" aria-pressed="${(it.mel||[]).includes(m.n)}" title="${esc(m.e)}">${esc(m.n)}${m.dbl?' ²':''}</button>`).join('')}</div>
   ${k?`${ruleBox('mat')}<select id="ivMat"><option value="">Sem material especial</option>${D.MAT.filter(m=>m.p&&m.p[k]!=null&&(isWeap(it)?m.a:it.c==='esoterico'?m.e:m.d)).map(m=>`<option${it.mat===m.n?' selected':''}>${esc(m.n)}</option>`).join('')}</select>`:''}
   ${E.length?`${ruleBox('enc')}<div class="chips sm">${E.map(m=>`<button data-enc="${esc(m.n)}" aria-pressed="${(it.enc||[]).includes(m.n)}" title="${esc(m.e)}">${esc(m.n.replace('*',''))}${m.dbl?' ²':''}</button>`).join('')}</div>`:''}
   <p class="ivwarn" id="ivWarn"></p></details>`}
 h+=`<div class="ivqty"><span>Quantidade</span><button class="btn" data-sq="-1">–</button><b>${num(it.q)||1}</b><button class="btn" data-sq="1">+</button><span class="ivprice">${it.c==='pocao'||isC?'':tib(priceOf(it)*(num(it.q)||1))}</span></div>`;
 if(C.mode==='self'){const s=O.sheet(C.id);h+=`<div class="row wrap">${priceOf(it)?`<button class="btn gold" data-do="buy">Comprar por ${tib(priceOf(it)*(num(it.q)||1))}</button>`:''}<button class="btn${priceOf(it)?'':' gold'}" data-do="add">${priceOf(it)?'Pôr na mochila sem pagar':'Pôr na mochila'}</button></div><p class="ivhint">Você tem ${tib(s.tibares)}. "Sem pagar" é para itens que já são seus (ganhou, achou ou o mestre liberou).</p>`}
 else if(C.mode==='mestre'){h+=`<p class="olab">Para quem</p><div class="chips" id="ivTg">${heroes.map(x=>`<button data-tg="${x.id}" aria-pressed="${!!C.tg[x.id]}">${esc(x.nome)}</button>`).join('')}</div>
  <label class="ivpl">Preço para vender (T$)<input id="ivPr" type="number" min="0" value="${C.price!=null?C.price:priceOf(it)*(num(it.q)||1)}"></label>
  <div class="row wrap"><button class="btn gold" data-do="gift">Dar de graça</button><button class="btn" data-do="offer">Oferecer pelo preço</button><button class="btn ghost" data-do="shop">Pôr na loja</button></div><p class="ivhint">Dar: entra direto na ficha. Oferecer: o jogador aceita e paga com os tibares dele. Loja: todos veem na aba Loja e compram.</p>`}
 B.innerHTML=h+'</div>';
 if(isC){const rd=()=>{const g=i=>$(i);it.n=g('cN').value;const ct=g('cT').value;
   if(g('cD'))it.d=g('cD').value;if(g('cK'))it.k=g('cK').value;if(g('cTd'))it.t=g('cTd').value;if(g('cA'))it.a=g('cA').value;if(g('cH'))it.h=g('cH').checked?1:0;
   if(g('cDf'))it.df=num(g('cDf').value);if(g('cPn'))it.pn=num(g('cPn').value);if(g('cHv'))it.hv=g('cHv').checked?1:0;
   it.bat=num(g('cBa').value);it.bdn=num(g('cBd').value);it.bdf=num(g('cBf').value);it.x=g('cX').value;it.e=g('cE').value;it.p=num(g('cP').value);it.s=num(g('cS').value);
   if(ct!==it.ct){it.ct=ct;paintSel();$('cT').focus()}};
  B.querySelector('.ivform').oninput=rd;B.querySelector('.ivform').onchange=rd}
 const pr=$('ivPr');if(pr)pr.oninput=()=>{C.price=num(pr.value)};
 const mt=$('ivMat');if(mt)mt.onchange=()=>{it.mat=mt.value||'';if(melCount(it)>4){it.mat='';toast('Máximo de 4 melhorias')}C.price=null;paintSel()}}
function catClick(e){const d=dlg();if(e.target===d)return d.close();const b=e.target.closest('button');if(!b)return;const it=C.sel;
 if(b.dataset.ivr)return rule(b.dataset.ivr);
 if(b.dataset.cc){C.cat=b.dataset.cc;C.q='';$('ivQ').value='';C.sel=C.cat==='custom'?blankCustom():null;C.price=null;paintCat();return}
 if(b.dataset.pick){const src=b.dataset.pcat==='pocao'?catalog('pocao'):D.I;const base=src.find(x=>x.n===b.dataset.pick&&x.c===b.dataset.pcat);
  C.sel=Object.assign({},base,{q:1,base:base.p,mel:[],enc:[],mat:''});C.price=null;paintCat();setTimeout(()=>$('ivSel').scrollIntoView({behavior:'smooth',block:'start'}),30);return}
 if(b.dataset.sq&&it){it.q=Math.max(1,(num(it.q)||1)+(+b.dataset.sq));C.price=null;paintSel();return}
 if(b.dataset.mel&&it){const n=b.dataset.mel,m=findMod(it,n);it.mel=it.mel||[];
  if(it.mel.includes(n))it.mel=it.mel.filter(x=>x!==n&&(findMod(it,x)||{}).pre!==n);
  else{if(m.pre&&!it.mel.includes(m.pre)){toast(`${n} precisa de ${m.pre} antes`);return}it.mel.push(n);if(melCount(it)>4){it.mel.pop();toast('Máximo de 4 melhorias (duplas contam 2)');return}}
  C.price=null;paintSel();return}
 if(b.dataset.enc&&it){const n=b.dataset.enc;it.enc=it.enc||[];if(it.enc.includes(n))it.enc=it.enc.filter(x=>x!==n);else{it.enc.push(n);if(encCount(it)>3){it.enc.pop();toast('Máximo de 3 encantos (duplos contam 2)');return}}C.price=null;paintSel();return}
 if(b.dataset.tg){C.tg[b.dataset.tg]=!C.tg[b.dataset.tg];b.setAttribute('aria-pressed',!!C.tg[b.dataset.tg]);return}
 if(b.dataset.do&&it){const item=finalItem(it);if(!item)return;const act=b.dataset.do;
  if(act==='add'||act==='buy'){const s=O.sheet(C.id),cost=priceOf(it)*(num(it.q)||1);
   if(act==='buy'){if(num(s.tibares)<cost){toast(`Faltam ${tib(cost-num(s.tibares))}`);return}setTib(s,num(s.tibares)-cost)}
   giveTo(C.id,item,true);save();render(C.id);toast((act==='buy'?'Comprado: ':'Na mochila: ')+item.n);d.close();return}
  const ids=Object.keys(C.tg).filter(k=>C.tg[k]);
  if(act==='shop'){addShop(item,C.price!=null?C.price:priceOf(it)*(num(it.q)||1));return}
  if(!ids.length){toast('Escolha para quem');return}
  const preco=act==='offer'?(C.price!=null?C.price:priceOf(it)*(num(it.q)||1)):0;
  O.syncNow().finally(()=>{ids.forEach(id=>{const s=O.sheet(id);if(!s)return;item.de='Mestre';
   if(act==='gift')giveTo(id,item,true);else{s.ofertas=s.ofertas||[];s.ofertas.push({id:rid(),it:item,preco,de:'Mestre',em:Date.now()})}});
   save();toast(`${act==='gift'?'Entregue':'Oferecido'}: ${item.n} → ${ids.map(i=>O.H(i).nome).join(', ')}`);if(curSheet&&ids.includes(curSheet))render(curSheet)})}}
function finalItem(it){const x=Object.assign({},it);delete x.base;
 if(x.c==='custom'){if(!x.n.trim()){toast('Dê um nome ao item');return null}x.n=x.n.trim();if(x.ct==='magico'&&!x.e)x.e='Item mágico criado pelo mestre.'}
 else{x.base=it.base;x.p=priceOf(it)}
 ['mel','enc'].forEach(k=>{if(!x[k]||!x[k].length)delete x[k]});if(!x.mat)delete x.mat;x.q=num(x.q)||1;return x}

/* ---------- loja da mesa ---------- */
let LOJA={itens:[]};
const api=(path,opt)=>fetch(O.SBU+'/rest/v1/'+path,Object.assign({headers:{apikey:O.SBK,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},cache:'no-store'},opt||{}));
const saveLoja=()=>api('t_estado?on_conflict=id',{method:'POST',body:JSON.stringify([{id:'loja',data:LOJA,atualizado:new Date().toISOString()}])}).then(r=>{if(!r.ok)throw 0}).catch(()=>toast('Sem conexão: loja não salva'));
function addShop(item,preco){LOJA.itens=LOJA.itens||[];LOJA.itens.push({id:rid(),it:item,preco:num(preco),est:''});saveLoja();toast('Na loja: '+item.n);if(window.OKJ_mesaPaint)window.OKJ_mesaPaint()}
function lojaHTML(){const L=LOJA.itens||[],me=O.me(),s=me&&O.sheet(me);
 return `<div class="mbox"><h3>Loja da mesa ${isM()?'<small>você é o mestre: monte a loja e os jogadores compram</small>':''}</h3>
 ${!isM()?(me?`<p class="ivhint">Comprando como <b>${esc(O.H(me).nome)}</b> · ${tib(s.tibares)}</p>`:`<p class="ivhint">Marque seu herói na ficha ("Este é o meu herói") para comprar.</p>`):''}
 ${L.length?L.map((o,i)=>`<div class="ivi"><span class="ic">${icon(o.it.c)}</span><button class="ivn" data-lview="${i}"><b>${esc(o.it.n)}${num(o.it.q)>1?' <em>×'+num(o.it.q)+'</em>':''}</b><small>${esc(statLine(o.it)||catName(o.it))}${o.est!==''&&o.est!=null?' · '+o.est+' no estoque':''}</small></button><b class="ivp">${tib(o.preco)}</b>${isM()?`<button class="eqb" data-lx="${i}">Tirar</button>`:`<button class="eqb gold" data-lb="${i}"${!me||o.est===0?' disabled':''}>Comprar</button>`}</div>`).join(''):`<div class="empty"><b>Loja vazia</b><p>${isM()?'Toque em "+ Pôr itens na loja" e escolha do catálogo.':'O mestre ainda não abriu a loja.'}</p></div>`}
 ${isM()?`<div class="row"><button class="btn gold" data-lopen="1">+ Pôr itens na loja</button>${L.length?'<button class="btn ghost" data-lclear="1">Esvaziar loja</button>':''}</div>`:''}</div>`}
function lojaClick(e,repaint){const b=e.target.closest('button');if(!b)return false;
 if(b.dataset.lopen){need(()=>openCat({mode:'mestre'}));return true}
 if(b.dataset.lclear){if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Toque de novo para esvaziar';return true}LOJA={itens:[]};saveLoja();repaint();return true}
 if(b.dataset.lx){LOJA.itens.splice(+b.dataset.lx,1);saveLoja();repaint();return true}
 if(b.dataset.lview){need(()=>{const o=LOJA.itens[+b.dataset.lview];const d=dlg();d.innerHTML=itemHTML(o.it)+`<div class="row"><button class="btn">Fechar</button></div>`;d.onclick=ev=>{if(ev.target===d||ev.target.closest('button'))d.close()};d.showModal()});return true}
 if(b.dataset.lb){const o=LOJA.itens[+b.dataset.lb],me=O.me();if(!o||!me)return true;const s=O.sheet(me);
  if(num(s.tibares)<num(o.preco)){toast(`Faltam ${tib(num(o.preco)-num(s.tibares))}`);return true}
  setTib(s,num(s.tibares)-num(o.preco));giveTo(me,Object.assign({},o.it,{de:'Loja'}),true);save();
  if(o.est!==''&&o.est!=null){o.est=Math.max(0,num(o.est)-1);saveLoja()}
  toast('Comprado: '+o.it.n+' · restam '+tib(s.tibares));repaint();return true}
 return false}
function mestreHTML(){return `<div class="mbox"><h3>Itens para a mesa</h3><p class="ivhint">Escolha qualquer item do livro (armas, armaduras, poções…), melhore se quiser, e dê, ofereça ou ponha na loja. Em "Personalizado" você cria um item com efeito próprio.</p>
 <div class="row wrap"><button class="btn gold" data-mopen="arma">⚔️ Catálogo</button><button class="btn" data-mopen="custom">✨ Item personalizado</button></div></div>
 <div class="mbox"><h3>Mochilas da mesa</h3>${O.heroes().filter(h=>h.id!=='mestre').map(h=>{const s=O.sheet(h.id),L=iv(s),c=cargo(s);return `<details class="ivbag"><summary><b>${esc(h.nome)}</b> <small>${L.length} itens · ${tib(s.tibares)} · carga ${c.used}/${c.cap}${(s.ofertas||[]).length?' · '+s.ofertas.length+' oferta(s) esperando':''}</small></summary>${L.map(it=>`<p>${icon(it.c)} ${esc(it.n)}${num(it.q)>1?' ×'+num(it.q):''}${it.eq?' <em>(usando)</em>':''}</p>`).join('')||'<p class="ivempty">Vazia</p>'}</details>`}).join('')}</div>`}
function mestreClick(e){const b=e.target.closest('button');if(!b||!b.dataset.mopen)return false;need(()=>openCat({mode:'mestre',cat:b.dataset.mopen}));return true}

window.OKJ_inv=render;
window.OKJ_INV={lojaHTML,lojaClick,mestreHTML,mestreClick,onLoja:d=>{LOJA=d&&Array.isArray(d.itens)?d:{itens:[]}},hasLoja:()=>(LOJA.itens||[]).length>0};
if(curSheet===null&&$('invBox')&&O.cur&&O.cur())render(O.cur());
})();
