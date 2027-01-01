/* All in One Calculator: the page. The maths lives in engine.js. */
{
'use strict';
const {OPT,ENV,esc,clean,plain,add,groupInt,fmt,fmtTyped,fmtPlain,compile,evalExpr,OPSYM,stdNew,stdSet,stdPress,BASES,progEval,hx,ones,par,ARCH,exec,
 DAY,utc,todayU,iso,fromIso,dim,dfmt,dshort,monthName,addYMD,addBiz,plural,ymdText,diffInfo,CATS,CURN,BUILTIN,setRates,tempD,uget,conv,tempFormula,breakdown,SMALLER,smart}=Calc;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const fine=()=>matchMedia('(pointer:fine)').matches;
const focusIfFine=el=>{if(fine())setTimeout(()=>el.focus({preventScroll:true}),60)};
/* restart a one-shot CSS animation */
const replay=(el,cls)=>{if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)};
/* after the next picture is drawn, so a transition starts from what is on screen now */
const painted=f=>requestAnimationFrame(()=>requestAnimationFrame(f));
/* a keypad: [label, key, style], and what a press on it does */
const keysHtml=keys=>keys.map(([l,k,c])=>`<button class="k ${c||''}" data-k="${k}">${l}</button>`).join('');
const onKeys=(sel,press)=>$$(sel).forEach(p=>p.onclick=e=>{const b=e.target.closest('[data-k]');if(b)press(b.dataset.k)});
/* the line under a sum that can't be worked out yet */
const badSum=(pv,e)=>{pv.className='preview err';pv.textContent=e.message==='Incomplete'?'…':e.message};
const segOn=(sel,test)=>$$(sel).forEach(x=>x.classList.toggle('on',test(x)));
const CACHE=new Map(),DIRTY=new Set();let wT=0,LS=null;
try{LS=window.localStorage;LS.setItem('glowcalc:_t','1');LS.removeItem('glowcalc:_t')}catch(e){LS=null}
const flush=()=>{clearTimeout(wT);if(!LS){DIRTY.clear();return}DIRTY.forEach(k=>{try{LS.setItem('glowcalc:'+k,JSON.stringify(CACHE.get(k)))}catch(e){}});DIRTY.clear()};
const store={
 get(k,d){if(CACHE.has(k))return CACHE.get(k);let v=d;if(LS)try{const r=LS.getItem('glowcalc:'+k);if(r!=null)v=JSON.parse(r)}catch(e){}CACHE.set(k,v);return v},
 set(k,v){CACHE.set(k,v);DIRTY.add(k);clearTimeout(wT);wT=setTimeout(flush,250)},
 ok:()=>!!LS,
 size(){if(!LS)return 0;let n=0;try{for(let i=0;i<LS.length;i++){const k=LS.key(i);if(k&&k.startsWith('glowcalc:'))n+=k.length+(LS.getItem(k)||'').length}}catch(e){}return n*2},
 clear(){CACHE.clear();DIRTY.clear();if(LS)try{Object.keys(LS).filter(k=>k.startsWith('glowcalc:')).forEach(k=>LS.removeItem(k))}catch(e){}}
};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
const DEF={accent:'aurora',theme:'auto',glow:70,bg:true,motion:true,sound:false,haptic:true,v:2,...OPT};
/* settings saved before version 2 hold the old number defaults, which were never picked by hand */
const saved=store.get('settings',{});if(!saved.v){if(saved.group==='intl')delete saved.group;if(saved.dec==='auto')delete saved.dec}
let set={...DEF,...saved,v:2};
const saveSet=()=>store.set('settings',set);
const ACC={aurora:['#2ef2d0','#ff5d8f'],neon:['#22d3ee','#e879f9'],ember:['#ffb547','#ff4d6d'],lime:['#a3e635','#22d3ee'],royal:['#8b7bff','#ffd166'],ice:['#7dd3fc','#c4b5fd']};

/* ---------- toast / feedback ---------- */
let tT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('on'),1800)}
let actx;function feedback(){
 if(set.haptic&&navigator.vibrate)try{navigator.vibrate(8)}catch(e){}
 if(set.sound){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=660+Math.random()*60;g.gain.setValueAtTime(.07,actx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+.07);o.connect(g).connect(actx.destination);o.start();o.stop(actx.currentTime+.08)}catch(e){}}
}
function ripple(b,cx,cy){const r=b.getBoundingClientRect(),s=Math.max(r.width,r.height)||60,sp=document.createElement('span');sp.className='rp';const x=cx==null?r.width/2:cx-r.left,y=cy==null?r.height/2:cy-r.top;sp.style.cssText=`width:${s}px;height:${s}px;left:${x-s/2}px;top:${y-s/2}px`;b.appendChild(sp);setTimeout(()=>sp.remove(),650);feedback()}
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.k');if(b)ripple(b,e.clientX,e.clientY)});
function flash(sel){const b=typeof sel==='string'?document.querySelector(sel):sel;if(!b||b.disabled||!b.offsetParent&&b.closest('[hidden]'))return;replay(b,'press');ripple(b);clearTimeout(b._pt);b._pt=setTimeout(()=>b.classList.remove('press'),170)}
const tick=el=>replay(el,'tick'),pop=el=>replay(el,'pop'),pflash=el=>replay(el,'flash');
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Copied '+t)}catch(e){toast('Copy not allowed here')}}
/* shrinks the text until all of it fits its box; the box keeps its height */
function fitText(el){const s=el.style;s.fontSize=s.lineHeight='';const w=el.clientWidth,need=el.scrollWidth;if(!w||need<=w)return;
 const c=getComputedStyle(el),px=k=>parseFloat(c[k]),pad=px('paddingLeft')+px('paddingRight'),min=el===document.activeElement||el.classList.contains('sciin')?16:11;
 s.lineHeight=c.lineHeight;s.fontSize=Math.max(min,Math.floor(px('fontSize')*(w-pad)/(need-pad)*10)/10)+'px'}
/* fits these boxes now, when the fonts arrive, and whenever the row beside them changes size (screen turned, view opened) */
const keepFit=(row,boxes)=>{const f=()=>$$(boxes).forEach(fitText);new ResizeObserver(()=>requestAnimationFrame(f)).observe($(row));document.fonts?.ready.then(f);return f};
/* ---------- modes & nav ---------- */
const LINKS=$$('#navList a');LINKS.forEach(a=>{if(!a.hash)a.href=a.href});/* absolute, so they still work after the address changes; #settings stays on the current page */
const NAME=Object.fromEntries(LINKS.map(a=>[a.dataset.mode,a.querySelector('span').textContent]));
const ROOT=new URL(document.documentElement.dataset.root,location.href);
const here=()=>location.href.split('#')[0];
let cur='standard';
const nav=$('#nav'),scrim=$('#scrim');
const setX=on=>{const m=$('#menuBtn'),c=$('#navClose');m.setAttribute('aria-expanded',on);m.setAttribute('aria-label',on?'Close menu':'Open menu');m.classList.toggle('x',on);if(on){c.classList.remove('x');painted(()=>c.classList.add('x'))}else c.classList.remove('x')};
/* page lock while an overlay is open */
const LOCKS=new Set();let lockY=0;
const PAGE_KEYS=new Set(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ']);
function lockPage(who){if(LOCKS.has(who))return;if(!LOCKS.size){lockY=scrollY;const b=document.body;b.style.top=-lockY+'px';b.classList.add('locked')}LOCKS.add(who)}
function unlockPage(who){if(!LOCKS.delete(who)||LOCKS.size)return;const b=document.body;b.classList.remove('locked');b.style.top='';scrollTo(0,lockY)}
const inScroller=(t,sel)=>!!(t&&t.closest&&t.closest(sel));
const OVERLAY_SCROLL='nav .list, .aboutin';
['wheel','touchmove'].forEach(t=>addEventListener(t,e=>{if(LOCKS.size&&!inScroller(e.target,OVERLAY_SCROLL))e.preventDefault()},{passive:false}));
addEventListener('keydown',e=>{if(LOCKS.size&&PAGE_KEYS.has(e.key)&&!inScroller(e.target,OVERLAY_SCROLL)&&!typing(e.target)&&!(e.target.closest&&e.target.closest('button,a,input,select,textarea')))e.preventDefault()},true);
const openNav=()=>{nav.classList.add('on');scrim.classList.add('on');setX(true);lockPage('nav');setTimeout(()=>{const a=$('nav a.on')||$('nav a');a&&a.focus()},50)};
const closeNav=()=>{nav.classList.remove('on');scrim.classList.remove('on');setX(false);unlockPage('nav')};
$('#navGear').onclick=()=>go('settings');
$('#menuBtn').onclick=()=>nav.classList.contains('on')?closeNav():openNav();$('#navClose').onclick=closeNav;scrim.onclick=closeNav;
/* open a mode and move to its own page address, without reloading */
function go(m){
 setMode(m);closeNav();scrollTo(0,0);
 const to=LINKS.find(a=>a.dataset.mode===m).href,from=here();
 if(to===location.href||!location.protocol.startsWith('http'))return;
 history.pushState({mode:m},'',to);if(here()!==from)swapGuide();
}
/* bring in the title and the guide text of the page we are now on */
async function swapGuide(){const url=here();
 try{const r=await fetch(url);if(!r.ok)return;const d=new DOMParser().parseFromString(await r.text(),'text/html');if(url!==here())return;
  ['title','meta[name="description"]','link[rel="canonical"]','#guide'].forEach(q=>$(q).replaceWith(d.querySelector(q)))}catch(e){}}
addEventListener('popstate',e=>{if(!e.state)return;setMode(e.state.mode);swapGuide()});
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const to=LINKS.find(l=>l.href===a.href);if(to){e.preventDefault();go(to.dataset.mode)}});
function setMode(m){
 if(!NAME[m])m='standard';cur=m;if(infoOpen())setInfo(false);
 $('#title').innerHTML=`<span>${NAME[m]}</span>`;
 LINKS.forEach(a=>{const on=a.dataset.mode===m;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const isConv=!!CATS[m];
 const id='v-'+(isConv?'conv':m);segOn('.view',v=>v.id===id);
 $('#histBtn').style.visibility=(m==='standard'||m==='scientific')?'visible':'hidden';
 if(isConv)convOpen(m);
 if(m==='graphing')requestAnimationFrame(()=>gAnimate());
 const box={scientific:xIn,programmer:pIn,smart:smIn}[m];if(box)focusIfFine(box);
 if(m==='date')dateRun();
 if(m==='settings')storeUI();
}
$('#histBtn').onclick=()=>{const s=cur==='standard'?$('#sSide'):$('#xSide');s.classList.toggle('open');if(s.classList.contains('open'))s.scrollIntoView({behavior:'smooth',block:'start'})};

/* ---------- history & memory ---------- */
let HIST=store.get('hist',[]),MEM=store.get('mem',[]);
function addHist(mode,{ex,v,run},res=fmt(v)){HIST.unshift({mode,ex,res,v,run});HIST=HIST.slice(0,60);store.set('hist',HIST);renderHist()}
let sTab='h';
function renderHist(){
 const list=m=>HIST.filter(h=>h.mode===m);
 const tpl=arr=>arr.length?arr.map(h=>`<button data-i="${HIST.indexOf(h)}"><small>${esc(h.ex)}</small><strong>${esc(h.res)}</strong></button>`).join(''):`<div class="empty">There's no history yet</div>`;
 $('#xHist').innerHTML=tpl(list('sci'));
 if(sTab==='h')$('#sHist').innerHTML=tpl(list('std'));
 else $('#sHist').innerHTML=MEM.length?MEM.map((v,i)=>`<button data-mi="${i}"><strong>${fmt(v)}</strong><small>Click to recall</small></button>`).join(''):`<div class="empty">There's nothing saved in memory</div>`;
 $$('#sMem [data-m="MC"],#sMem [data-m="MR"]').forEach(b=>b.disabled=!MEM.length);
}
$('#sSide .tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;sTab=b.dataset.ht;segOn('#sSide .tabs button',x=>x===b);renderHist()};
$('#sHist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const h=HIST[+b.dataset.i];stdSet(S,h?h.v??parseFloat(h.res.replace(/,/g,'').replace(/−/g,'-')):MEM[+b.dataset.mi]);sRender()};
$('#xHist').onclick=e=>{const b=e.target.closest('button');if(!b)return;const h=HIST[+b.dataset.i];xIn.value=h.run||h.ex.replace(/ =$/,'');xLive()};
const setHist=l=>{HIST=l;store.set('hist',l);renderHist()},setMem=l=>{MEM=l;store.set('mem',l);renderHist()};
$('#sClr').onclick=()=>sTab==='h'?setHist(HIST.filter(h=>h.mode!=='std')):setMem([]);
$('#xClr').onclick=()=>setHist(HIST.filter(h=>h.mode!=='sci'));

/* ---------- STANDARD ---------- */
const S=stdNew();
const sKeys=[['%','pct'],['CE','ce'],['C','c'],['⌫','bs'],['¹/ₓ','inv'],['x²','sq'],['²√x','sqrt'],['÷','/'],['7','7','n'],['8','8','n'],['9','9','n'],['×','*'],['4','4','n'],['5','5','n'],['6','6','n'],['−','-'],['1','1','n'],['2','2','n'],['3','3','n'],['+','+'],['±','neg','n'],['0','0','n'],['.','.','n'],['=','=','eq']];
$('#sPad').innerHTML=keysHtml(sKeys);
function sPress(k){const r=stdPress(S,k);if(r){addHist('std',r);pop($('#sMain'))}
 sRender();if(/^([\d.]|bs|neg|ce)$/.test(k))tick($('#sMain'))}
const sFit=keepFit('#sMem','#sMain,#sEx');
function sRender(){const m=$('#sMain');m.textContent=S.err?S.entry:(S.fresh?fmt(parseFloat(S.entry)):fmtTyped(S.entry));$('#sEx').textContent=S.expr||'\u00a0';sFit();$$('#sMem button:not([data-m="MC"]):not([data-m="MR"])').forEach(b=>b.disabled=S.err)}
onKeys('#sPad',sPress);
$('#sMain').ondblclick=()=>copy($('#sMain').textContent);
$('#sMem').onclick=e=>{const b=e.target.closest('[data-m]');if(!b||b.disabled)return;const v=S.err?0:parseFloat(S.entry),m=b.dataset.m;
 if(m==='MR'){stdSet(S,MEM[0]);return sRender()}
 S.fresh=true;const top=MEM.length?MEM[0]:0,rest=MEM.slice(1);
 setMem(m==='MC'?[]:m==='MS'?[v,...MEM]:[clean(add(top,m==='M+'?v:-v)),...rest]);toast(m==='MC'?'Memory cleared':'Memory: '+fmt(MEM[0]))};

/* ---------- SCIENTIFIC ---------- */
const xIn=$('#xIn');let X2=false,XH=false,XFE=false,XDone=false;ENV.ang=store.get('ang','deg');
const xMain=[['x²','x2'],['π','pi'],['e','e'],['C','c'],['⌫','bs'],['¹/ₓ','inv'],['|x|','abs'],['exp','exp'],['mod','mod'],['n!','fact'],['²√x','sqrt'],['(','('],[')',')'],[',',','],['÷','/'],['xʸ','pow'],['7','7','n'],['8','8','n'],['9','9','n'],['×','*'],['10ˣ','10x'],['4','4','n'],['5','5','n'],['6','6','n'],['−','-'],['log','log'],['1','1','n'],['2','2','n'],['3','3','n'],['+','+'],['ln','ln'],['±','neg','n'],['0','0','n'],['.','.','n'],['=','=','eq']];
const ALT={x2:['x³','x3'],sqrt:['³√x','cbrt'],pow:['ʸ√x','yroot'],'10x':['2ˣ','2x'],log:['log₂','log2'],ln:['eˣ','ex'],inv:['⌊x⌋','floor'],abs:['⌈x⌉','ceil'],exp:['rand','rand'],fact:['nCr','ncr']};
function xBuild(){
 $('#xPad').innerHTML=xMain.map(([l,k,c])=>{if(X2&&ALT[k])[l,k]=ALT[k];return `<button class="k s ${c||''}" data-k="${k}" ${c?'style="font-size:18px"':''}>${l}</button>`}).join('');
 const tr6=['sin','cos','tan','sec','csc','cot'].map(f=>{let n=(X2?'a':'')+f+(XH?'h':'');let l=X2?f+'⁻¹':f;if(XH)l=f+'h'+(X2?'⁻¹':'');return `<button class="k s" data-fn="${n}">${l}</button>`});
 $('#xTrig').innerHTML=tr6.join('');
 $('#x2nd').classList.toggle('on',X2);$('#xHyp').classList.toggle('on',XH);$('#xFE').classList.toggle('on',XFE);$('#xAng').textContent=ENV.ang.toUpperCase();
}
function xIns(t){
 const op=/^[+\-*/^%),!]|^ mod /.test(t);
 if(XDone){if(!op){xIn.value=''}XDone=false}
 const s=xIn.selectionStart??xIn.value.length,e=xIn.selectionEnd??xIn.value.length;
 xIn.value=xIn.value.slice(0,s)+t+xIn.value.slice(e);const p=s+t.length;xIn.setSelectionRange(p,p);xLive();
}
const xFmt=v=>fmt(v,{sci:XFE});
/* answers and memory go into the box rounded. XNUM remembers the exact value behind each one until its digits are changed */
const XNUM=new Map();
const xNum=v=>{const a=Math.abs(v),t=fmtPlain(a);if(+t!==a)XNUM.set(t,a);return(v<0?'-':'')+t};
const xSrc=()=>{let s=xIn.value.trim();for(const[t,a]of XNUM){const n=s.replace(new RegExp('(?<![\\d.])'+t.replace(/[.+]/g,'\\$&')+'(?![\\d.])','g'),()=>`(${a})`);if(n===s)XNUM.delete(t);else s=n}return s};
/* ± on a whole expression: wrap it in −( ) or take that wrapper off again */
function flipSign(s){if(!s)return '-';let d=0;const whole=s.startsWith('-(')&&s.endsWith(')')&&[...s.slice(1,-1)].every(c=>(d+=c==='('?1:c===')'?-1:0)>0);return whole?s.slice(2,-1):`-(${s})`}
const xFit=keepFit('#xPad','#xIn');
function xLive(){xFit();const s=xSrc(),pv=$('#xPrev');if(!s){pv.innerHTML='&nbsp;';pv.className='preview';return}
 try{const v=evalExpr(s);pv.className='preview';pv.textContent='= '+xFmt(v)}catch(e){badSum(pv,e)}}
function xEq(){const s=xSrc();if(!s)return;try{const v=evalExpr(s),ex=xIn.value.trim();ENV.ans=v;addHist('sci',{ex:ex+' =',v,run:s===ex?undefined:s},xFmt(v));XNUM.clear();xIn.value=isFinite(v)?xNum(clean(v)):'';xFit();$('#xPrev').textContent=xFmt(v);XDone=true;pop($('#xPrev'));pop(xIn)}catch(e){$('#xPrev').className='preview err';$('#xPrev').textContent=e.message;pop($('#xPrev'))}}
function xKey(k){
 const map={'+':'+','-':'-','*':'×','/':'÷','(':'(',')':')',',':',','.':'.',pi:'π',e:'ℯ',pow:'^',mod:' mod ',fact:'!',x2:'^2',x3:'^3',sqrt:'√(',cbrt:'∛(',yroot:'^(1/',abs:'abs(',floor:'floor(',ceil:'ceil(',log:'log(',log2:'log2(',ln:'ln(',ex:'ℯ^(','10x':'10^(','2x':'2^(',exp:'E',rand:'rand',ncr:'ncr(',inv:'1/('};
 if(/^\d$/.test(k))return xIns(k);
 if(k==='=')return xEq();
 if(k==='c'){xIn.value='';XDone=false;return xLive()}
 if(k==='bs'){if(XDone){xIn.value='';XDone=false;return xLive()}const s=xIn.selectionStart??xIn.value.length,e=xIn.selectionEnd??s;if(s!==e){xIn.value=xIn.value.slice(0,s)+xIn.value.slice(e);xIn.setSelectionRange(s,s)}else if(s>0){xIn.value=xIn.value.slice(0,s-1)+xIn.value.slice(s);xIn.setSelectionRange(s-1,s-1)}return xLive()}
 if(k==='neg'){XDone=false;xIn.value=flipSign(xIn.value);return xLive()}
 if(k==='exp'){return xIns('×10^(')}
 if(k==='inv'&&XDone){xIn.value='1/('+xIn.value+')';XDone=false;return xLive()}
 if(map[k]){if(['x2','x3','fact'].includes(k)||['+','-','*','/','pow','mod'].includes(k))XDone=false;xIns(map[k]);if(X2&&ALT[Object.keys(ALT).find(a=>ALT[a][1]===k)]){X2=false;xBuild()}}
}
onKeys('#xPad',k=>{xKey(k);if(fine())xIn.focus()});
$('#xTrig').onclick=e=>{const b=e.target.closest('[data-fn]');if(b){xIns(b.dataset.fn+'(');if(X2){X2=false;xBuild()}}};
$('#x2nd').onclick=()=>{X2=!X2;xBuild()};$('#xHyp').onclick=()=>{XH=!XH;xBuild()};
$('#xFE').onclick=()=>{XFE=!XFE;xBuild();xLive()};
$('#xAng').onclick=()=>{ENV.ang={deg:'rad',rad:'grad',grad:'deg'}[ENV.ang];store.set('ang',ENV.ang);xBuild();xLive()};
$('#xMem').onclick=()=>{try{const v=evalExpr(xSrc()||'0');setMem([v,...MEM]);toast('Saved '+fmt(v)+' to memory')}catch(e){toast('Nothing to save')}};
$('#xMR').onclick=()=>{if(MEM.length)xIns(xNum(MEM[0]));else toast('Memory is empty')};
xIn.addEventListener('input',()=>{XDone=false;xLive()});
xIn.addEventListener('keydown',e=>{if(e.key==='Enter'||(e.key==='='&&!e.shiftKey)){e.preventDefault();xEq()}else if(e.key==='Escape'){xKey('c')}else if(XDone&&e.key.length===1&&!/[+\-*/^%)!]/.test(e.key)&&!e.ctrlKey&&!e.metaKey){xIn.value='';XDone=false}else if(XDone)XDone=false});
xBuild();

/* ---------- GRAPHING ---------- */
const gCv=$('#gcv'),gW=$('#gWrap');
/* line colours: half as bright in the light theme, so lines and labels stand out on white */
const GCOL=()=>{const c=[...(ACC[set.accent]||ACC.aurora),'#ffd166','#7aa2ff','#b4f461','#ff9f68'];
 return document.body.classList.contains('light')?c.map(h=>'#'+h.slice(1).replace(/../g,x=>(parseInt(x,16)>>1).toString(16).padStart(2,'0'))):c};
const G={cx:0,cy:0,sc:40,fns:store.get('gfns',[{e:'sin(x)',on:true},{e:'x^2/4 - 2',on:true}]),hover:null};
function gComp(){G.fns.forEach(f=>{try{f.fn=compile(f.e,['x']);f.err=null}catch(e){f.fn=null;f.err=e.message}})}
function gList(){const c=GCOL();$('#gFns').innerHTML=G.fns.map((f,i)=>`<div class="fn"><i style="color:${c[i%6]}" class="${f.on?'':'off'}" data-t="${i}" title="Show or hide"></i><span>y =</span><input class="in" data-f="${i}" value="${esc(f.e)}" spellcheck="false" aria-label="Function ${i+1}"><button data-d="${i}" aria-label="Remove">✕</button></div>`).join('')}
const nice=r=>{const p=Math.pow(10,Math.floor(Math.log10(r))),n=r/p;return (n<=1?1:n<=2?2:n<=5?5:10)*p};
const gl=v=>{const s=+v.toPrecision(10);return Math.abs(s)>=1e5||(s!==0&&Math.abs(s)<1e-3)?s.toExponential(1):String(s)};
let gKeyT;
function gDraw(prog=1){
 const w=gCv.clientWidth,h=gCv.clientHeight;if(!w||!h)return;const dpr=devicePixelRatio||1;
 if(gCv.width!==Math.round(w*dpr)||gCv.height!==Math.round(h*dpr)){gCv.width=Math.round(w*dpr);gCv.height=Math.round(h*dpr)}
 const x=gCv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
 const cs=getComputedStyle(document.body),sc=G.sc,X=v=>w/2+(v-G.cx)*sc,Y=v=>h/2-(v-G.cy)*sc;
 const x0=G.cx-w/2/sc,x1=G.cx+w/2/sc,y0=G.cy-h/2/sc,y1=G.cy+h/2/sc,st=nice(90/sc),mst=st/5;
 x.lineWidth=1;x.strokeStyle=cs.getPropertyValue('--grid');x.globalAlpha=.5;x.beginPath();
 for(let g=Math.ceil(x0/mst)*mst;g<=x1;g+=mst){const p=Math.round(X(g))+.5;x.moveTo(p,0);x.lineTo(p,h)}
 for(let g=Math.ceil(y0/mst)*mst;g<=y1;g+=mst){const p=Math.round(Y(g))+.5;x.moveTo(0,p);x.lineTo(w,p)}x.stroke();x.globalAlpha=1;
 x.beginPath();x.lineWidth=1;
 for(let g=Math.ceil(x0/st)*st;g<=x1;g+=st){const p=Math.round(X(g))+.5;x.moveTo(p,0);x.lineTo(p,h)}
 for(let g=Math.ceil(y0/st)*st;g<=y1;g+=st){const p=Math.round(Y(g))+.5;x.moveTo(0,p);x.lineTo(w,p)}
 x.strokeStyle=cs.getPropertyValue('--grid');x.lineWidth=1.4;x.stroke();
 x.strokeStyle=cs.getPropertyValue('--axis');x.lineWidth=1.3;x.beginPath();const ax=Math.round(X(0))+.5,ay=Math.round(Y(0))+.5;x.moveTo(ax,0);x.lineTo(ax,h);x.moveTo(0,ay);x.lineTo(w,ay);x.stroke();
 x.fillStyle=cs.getPropertyValue('--dim');x.font='11px Inter,sans-serif';
 const ly=Math.min(h-6,Math.max(14,ay+14)),lx=Math.min(w-8,Math.max(8,ax-6));
 x.textAlign='center';for(let g=Math.ceil(x0/st)*st;g<=x1;g+=st){if(Math.abs(g)<st/2)continue;x.fillText(gl(g),X(g),ly)}
 x.textAlign=ax-6<30?'left':'right';for(let g=Math.ceil(y0/st)*st;g<=y1;g+=st){if(Math.abs(g)<st/2)continue;x.fillText(gl(g),ax-6<30?lx+4:lx,Y(g)+4)}
 const col=GCOL(),glow=set.glow/100,old=ENV.ang;ENV.ang='rad';
 const cols=Math.floor(w*prog);
 G.fns.forEach((f,i)=>{if(!f.on||!f.fn)return;x.beginPath();let pen=false,py0=0;
  for(let i2=0;i2<=cols;i2+=.5){const xv=x0+i2/sc;let yv;try{yv=f.fn({x:xv})}catch(e){yv=NaN}
   if(!isFinite(yv)){pen=false;continue}const py=Y(yv);if(py<-h*4||py>h*5){pen=false;continue}
   if(pen&&Math.abs(py-py0)>h*1.2){pen=false}
   if(!pen){x.moveTo(i2,py);pen=true}else x.lineTo(i2,py);py0=py}
  x.strokeStyle=col[i%6];x.lineWidth=2.6;x.shadowColor=col[i%6];x.shadowBlur=14*glow;x.lineJoin='round';x.stroke();x.shadowBlur=0});
 if(prog===1){
  const keys=gKeys(x0,x1);
  keys.forEach(k=>{if(k.pts)k.pts.forEach(([px,py])=>{x.beginPath();x.arc(X(px),Y(py),3.5,0,7);x.fillStyle=col[k.i%6];x.fill()})});
  if(G.hover!=null){const hx=G.hover,xv=x0+hx/sc;x.strokeStyle=cs.getPropertyValue('--axis');x.setLineDash([4,4]);x.beginPath();x.moveTo(hx+.5,0);x.lineTo(hx+.5,h);x.stroke();x.setLineDash([]);
   const lines=[`x = ${gl(xv)}`];G.fns.forEach((f,i)=>{if(!f.on||!f.fn)return;let yv;try{yv=f.fn({x:xv})}catch(e){yv=NaN}if(isFinite(yv)){x.beginPath();x.arc(hx,Y(yv),5,0,7);x.fillStyle=col[i%6];x.shadowColor=col[i%6];x.shadowBlur=12;x.fill();x.shadowBlur=0}lines.push(`<span style="color:${col[i%6]}">●</span> y = ${isFinite(yv)?gl(yv):'undefined'}`)});
   const tip=$('#gTip');tip.innerHTML=lines.join('<br>');tip.style.display='block';tip.style.left=Math.min(hx+12,w-tip.offsetWidth-8)+'px';tip.style.top='10px'}
  else $('#gTip').style.display='none';
 }
 ENV.ang=old;
}
function gKeys(x0,x1){
 const out=[];
 G.fns.forEach((f,i)=>{if(!f.on||!f.fn)return;const pts=[],roots=[];const N=600,dx=(x1-x0)/N;let px=x0,pv;try{pv=f.fn({x:px})}catch(e){pv=NaN}
  for(let k=1;k<=N;k++){const cx=x0+k*dx;let cv;try{cv=f.fn({x:cx})}catch(e){cv=NaN}
   if(isFinite(pv)&&isFinite(cv)){if(cv===0){roots.push(cx)}else if(pv*cv<0&&Math.abs(pv-cv)<(Math.abs(pv)+Math.abs(cv))*1.01+1){let a=px,b=cx,fa=pv;for(let j=0;j<50;j++){const m=(a+b)/2,fm=f.fn({x:m});if(fa*fm<=0)b=m;else{a=m;fa=fm}}const r=(a+b)/2;if(Math.abs(f.fn({x:r}))<1e-6)roots.push(r)}}
   px=cx;pv=cv}
  roots.forEach(r=>pts.push([r,0]));let yi;try{yi=f.fn({x:0})}catch(e){}if(isFinite(yi))pts.push([0,yi]);
  out.push({i,roots,yi,pts})});
 clearTimeout(gKeyT);gKeyT=setTimeout(()=>{const col=GCOL();$('#gKey').innerHTML=out.length?out.map(k=>`<li><b style="color:${col[k.i%6]}">y${k.i+1}</b>: ${isFinite(k.yi)?'crosses y at '+gl(clean(k.yi)):'no y-crossing'}${k.roots.length?', crosses x at '+k.roots.slice(0,6).map(r=>gl(clean(+r.toFixed(6)))).join(', ')+(k.roots.length>6?' …':''):', no x-crossing in view'}</li>`).join(''):'<li>Add a function to see where it crosses the axes.</li>';
  G.fns.forEach((f,i)=>{const inp=$(`[data-f="${i}"]`);if(inp)inp.style.borderColor=f.err?'#ff5d5d':''})},120);
 return out;
}
let gAnim;function gAnimate(){cancelAnimationFrame(gAnim);if(!set.motion){gDraw(1);return}const t0=performance.now();const step=t=>{const p=Math.min(1,(t-t0)/700);gDraw(1-Math.pow(1-p,3));if(p<1)gAnim=requestAnimationFrame(step)};gAnim=requestAnimationFrame(step)}
const gSave=()=>store.set('gfns',G.fns.map(f=>({e:f.e,on:f.on})));
$('#gFns').addEventListener('input',e=>{const i=e.target.dataset.f;if(i==null)return;G.fns[i].e=e.target.value;gComp();gSave();clearTimeout(G.t);G.t=setTimeout(gAnimate,250)});
$('#gFns').addEventListener('click',e=>{const t=e.target.dataset.t,d=e.target.closest('[data-d]');if(t!=null){G.fns[t].on=!G.fns[t].on;gList();gSave();gAnimate()}else if(d){G.fns.splice(+d.dataset.d,1);gList();gComp();gSave();gAnimate()}});
$('#gAdd').onclick=()=>{if(G.fns.length>=6)return toast('Up to 6 functions');const ex=['x^3/10 - x','cos(2x)','abs(x) - 3','sqrt(x)','ln(x)','1/x'];G.fns.push({e:ex[G.fns.length%6],on:true});gComp();gList();gSave();gAnimate()};
const gZoom=(f,cx,cy)=>{const w=gCv.clientWidth,h=gCv.clientHeight;cx=cx??w/2;cy=cy??h/2;const wx=G.cx+(cx-w/2)/G.sc,wy=G.cy-(cy-h/2)/G.sc;G.sc=Math.min(5e5,Math.max(.002,G.sc*f));G.cx=wx-(cx-w/2)/G.sc;G.cy=wy+(cy-h/2)/G.sc;gDraw()};
$('#gIn').onclick=()=>gZoom(1.5);$('#gOut').onclick=()=>gZoom(1/1.5);$('#gHome').onclick=()=>{G.cx=0;G.cy=0;G.sc=40;gAnimate()};
gW.addEventListener('wheel',e=>{e.preventDefault();const r=gCv.getBoundingClientRect();gZoom(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top)},{passive:false});
const ptr=new Map();let pinch=null;
gW.addEventListener('pointerdown',e=>{if(e.target.closest('.gtools'))return;gW.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptr.size===2){const[a,b]=[...ptr.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
gW.addEventListener('pointermove',e=>{const r=gCv.getBoundingClientRect();
 if(ptr.has(e.pointerId)){const p=ptr.get(e.pointerId);
  if(ptr.size===2&&pinch){ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});const[a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);gZoom(d/pinch,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);pinch=d;return}
  G.cx-=(e.clientX-p.x)/G.sc;G.cy+=(e.clientY-p.y)/G.sc;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});G.hover=e.pointerType==='mouse'?null:e.clientX-r.left;gDraw();return}
 if(e.pointerType==='mouse'){G.hover=e.clientX-r.left;gDraw()}});
const gUp=e=>{ptr.delete(e.pointerId);if(ptr.size<2)pinch=null};gW.addEventListener('pointerup',gUp);gW.addEventListener('pointercancel',gUp);
gW.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){G.hover=null;gDraw()}});
const gRO=new ResizeObserver(()=>{if(cur==='graphing')gDraw()});gRO.observe(gW);
gComp();gList();

/* ---------- PROGRAMMER ---------- */
const pIn=$('#pIn');const P={base:10,bits:64,val:0n,ok:true};
const WORD={64:'QWORD',32:'DWORD',16:'WORD',8:'BYTE'};
const wrap=v=>BigInt.asIntN(P.bits,v);
const uns=v=>BigInt.asUintN(P.bits,v);
function grp(s,n,sep=' '){let o='';for(let i=s.length;i>0;i-=n)o=s.slice(Math.max(0,i-n),i)+(o?sep+o:'');return o}
function repr(v,b=P.base){return b===10?wrap(v).toString():uns(v).toString(b).toUpperCase()}
function show(v,b){if(b===10)return fmtTyped(wrap(v).toString());let s=uns(v).toString(b).toUpperCase();if(b===2)s=s.padStart(Math.ceil(s.length/4)*4,'0');return grp(s,b===8?3:4)}
const pFit=keepFit('#pKeys','#pIn');
function pLive(){pFit();const pv=$('#pPrev');try{P.val=progEval(pIn.value,P.base,P.bits);P.ok=true;pv.className='preview';pv.textContent=pIn.value.trim()?'= '+show(P.val,P.base):'\u00a0'}catch(e){P.ok=false;badSum(pv,e)}pBases();pBitsDraw();pInfo()}
function pBases(){$('#pBases').innerHTML=[16,10,8,2].map(b=>`<button data-b="${b}" class="${b===P.base?'on':''}"><b>${BASES[b]}</b><span>${show(P.val,b)}</span></button>`).join('')}
function pInfo(){const u=uns(P.val),ones=u.toString(2).split('').filter(c=>c==='1').length;const s=wrap(P.val);$('#pInfo').innerHTML=`<li><b>Word size:</b> ${P.bits} bits, range ${show(1n<<BigInt(P.bits-1),10)} to ${show((1n<<BigInt(P.bits-1))-1n,10)}</li><li><b>Bits set to 1:</b> ${ones}</li><li><b>Unsigned value:</b> ${groupInt(u.toString())}</li><li><b>As ASCII:</b> ${s>=32n&&s<127n?'"'+esc(String.fromCharCode(Number(s)))+'"':'not a printable character'}</li>`}
const pk=[['A','A','n'],['<<',' << '],['>>',' >> '],['AC','c'],['⌫','bs'],['B','B','n'],['(','('],[')',')'],['%',' % '],['÷',' ÷ '],['C','C','n'],['7','7','n'],['8','8','n'],['9','9','n'],['×',' × '],['D','D','n'],['4','4','n'],['5','5','n'],['6','6','n'],['−',' − '],['E','E','n'],['1','1','n'],['2','2','n'],['3','3','n'],['+',' + '],['F','F','n'],['±','neg','n'],['0','0','n'],['NOT','~'],['=','=','eq']];
$('#pPad').innerHTML=keysHtml(pk);
$('#pBit').innerHTML=[['AND',' AND '],['OR',' OR '],['XOR',' XOR '],['NAND',' NAND '],['NOR',' NOR ']].map(([l,k])=>`<button class="k s" data-k="${k}">${l}</button>`).join('');
function pDigits(){$$('#pPad [data-k]').forEach(b=>{const k=b.dataset.k;if(/^[0-9A-F]$/.test(k))b.disabled=parseInt(k,16)>=P.base})}
let pDone=false;
function pKey(k){
 if(k==='='){if(P.ok){pIn.value=repr(P.val);pDone=true;pop($('#pPrev'))}return pLive()}
 if(k==='c'){pIn.value='';return pLive()}
 if(k==='bs'){pIn.value=pIn.value.replace(/\s+$/,'').slice(0,-1).replace(/\s+$/,'');pDone=false;return pLive()}
 if(k==='neg'){pDone=false;pIn.value=flipSign(pIn.value);return pLive()}
 if(pDone&&/^[0-9A-F~(]$/.test(k)){pIn.value=''}pDone=false;
 pIn.value+=k;pLive()}
onKeys('#pPad,#pBit',pKey);
$('#pBases').onclick=e=>{const b=e.target.closest('[data-b]');if(!b)return;const v=P.ok?P.val:0n;P.base=+b.dataset.b;pIn.value=pIn.value.trim()?repr(v):'';pDigits();pLive()};
$('#pWord').onclick=()=>{P.bits={64:32,32:16,16:8,8:64}[P.bits];$('#pWord').textContent=WORD[P.bits];P.val=wrap(P.val);if(pIn.value.trim()&&P.ok)pIn.value=repr(P.val);pLive()};
$('#pView').onclick=()=>{const on=$('#pBits').hidden;$('#pBits').hidden=!on;$('#pKeys').hidden=on;$('#pView').classList.toggle('on',on);pBitsDraw()};
function pBitsDraw(){if($('#pBits').hidden)return;const u=uns(P.val).toString(2).padStart(P.bits,'0');let h='';for(let n=P.bits/4-1;n>=0;n--){let row='';for(let b=3;b>=0;b--){const i=n*4+b;row+=`<button data-bit="${i}" class="${u[P.bits-1-i]==='1'?'one':''}">${u[P.bits-1-i]}</button>`}h+=`<div class="nib"><div>${row}</div><small>${n*4}</small></div>`}$('#pBitGrid').innerHTML=h}
$('#pBitGrid').onclick=e=>{const b=e.target.closest('[data-bit]');if(!b)return;const v=wrap((P.ok?P.val:0n)^(1n<<BigInt(b.dataset.bit)));pIn.value=repr(v);pLive()};
pIn.addEventListener('input',()=>{pDone=false;pLive()});
pIn.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='='){e.preventDefault();pKey('=')}else if(e.key==='Escape')pKey('c')});
pDigits();pLive();

/* ---------- FAVOURITES (pins) ---------- */
const PINS=Object.assign({only:false},store.get('pins',{}));
const pinList=k=>Array.isArray(PINS[k])?PINS[k]:[];
const isPin=(k,id)=>pinList(k).includes(id);
function togglePin(k,id){const l=pinList(k).slice(),i=l.indexOf(id);if(i<0)l.push(id);else l.splice(i,1);PINS[k]=l;store.set('pins',PINS)}
function pinSort(k,arr,key){const l=pinList(k);return [...arr].sort((a,b)=>{const x=l.indexOf(key(a)),y=l.indexOf(key(b));return (x<0?1e9:x)-(y<0?1e9:y)})}
const starBtn=(attr,id,on,name)=>`<button class="star" ${attr}="${esc(id)}" aria-pressed="${on}" aria-label="${on?'Remove':'Keep'} ${esc(name)} ${on?'from':'at'} the top" title="${on?'Remove from your choice':'Keep at the top'}">${on?'★':'☆'}</button>`;

/* ---------- PROCESSOR TOOLKIT ---------- */
let NW=8,NU=null;
const parseHex=t=>{const m=/^\s*(?:0x)?([0-9a-f]+)h?\s*$/i.exec(t);return m?parseInt(m[1],16):NaN};
const nib=s=>s.replace(/(.{4})(?=.)/g,'$1 ');
function markCopied(w){replay(w,'copied');clearTimeout(w._t);w._t=setTimeout(()=>w.classList.remove('copied'),1200)}
const BADCH={hex:/[^0-9a-fxh ]/gi,decu:/[^0-9 ]/g,decs:/[^0-9\- ]/g,bin:/[^01 ]/g,oct:/[^0-7q ]/gi,bcd:/[^0-9 ]/g,ascii:/[^\x20-\x7e]/g};
const BADMSG={hex:'Only 0 to 9 and A to F work in HEX',decu:'Only 0 to 9 work in DEC',decs:'Only 0 to 9 and a minus sign work in signed DEC',bin:'Only 0 and 1 work in BIN',oct:'Only 0 to 7 work in OCT',bcd:'Only 0 to 9 work in BCD',ascii:'Only plain keyboard characters work in ASCII'};
const FNAME={hex:'HEX',decu:'DEC (unsigned)',decs:'DEC (signed)',bin:'BIN',oct:'OCT',bcd:'Packed BCD',ones:"1's complement",twos:"2's complement",ascii:'ASCII',bits:'Bits and parity'};
const INF=['hex','decu','decs','bin','oct','bcd','ascii'];
const hintT={};
function hint(id,msg){const el=$('#'+id);el.textContent=msg;el.classList.add('on');clearTimeout(hintT[id]);hintT[id]=setTimeout(()=>el.classList.remove('on'),1900)}
function cleanIn(inp,re,hid,msg){const v=inp.value,c=v.replace(re,'');if(c===v)return;const p=Math.max(0,(inp.selectionStart||c.length)-(v.length-c.length));inp.value=c;try{inp.setSelectionRange(p,p)}catch(e){}hint(hid,msg)}
function stepKeys(inp,fn){inp.addEventListener('keydown',e=>{if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;e.preventDefault();e.stopPropagation();fn(e.key==='ArrowUp'?1:-1,e.shiftKey)})}
const nMax=()=>NW===8?255:65535;
function setNW(n){NW=n;segOn('#nW button',x=>+x.dataset.w===n)}
const sgnN=u=>u>nMax()/2?u-(nMax()+1):u;
const isBcd=u=>/^[0-9]+$/.test(u.toString(16));
const prt=c=>c>=32&&c<127;
function fmtIn(u,f){const d=NW/4;switch(f){case'hex':return hx(u,d);case'decu':return String(u);case'decs':return String(sgnN(u));case'bin':return nib(u.toString(2).padStart(NW,'0'));case'oct':return u.toString(8);case'bcd':return u.toString(16);case'ascii':return NW===8?String.fromCharCode(u):String.fromCharCode(u>>8)+String.fromCharCode(u&255)}}
function canIn(u,f){if(f==='bcd')return isBcd(u);if(f==='ascii')return NW===8?prt(u):prt(u>>8)&&prt(u&255);return true}
function setNU(u){const M=nMax();u=((u%(M+1))+(M+1))%(M+1);let f=$('#nInF').value;
 if(!canIn(u,f)){hint('nHint',f==='bcd'?`${hx(u,NW/4)}H is not valid BCD, so the input now shows HEX`:`${hx(u,NW/4)}H has no plain character, so the input now shows HEX`);f='hex';$('#nInF').value='hex'}
 $('#nVal').value=fmtIn(u,f);nConv();saveMpu()}
function parseIn(){const raw=$('#nVal').value,f=$('#nInF').value,max=nMax();let v=NaN,warn='',over=false;
 if(f==='ascii'){if(raw==='')return{v:NaN};const cs=[...raw].slice(0,NW/8);v=cs.reduce((s,c)=>s*256+c.charCodeAt(0),0);if([...raw].length>NW/8)warn=`ASCII in ${NW}-bit holds ${NW/8} character${NW===8?'':'s'}, so only the first ${NW===8?'one':'two'} are used.`;return{v,warn,over:false}}
 const t=raw.replace(/\s/g,'').replace(/^0x/i,'').replace(/[hq]$/i,'');if(t==='')return{v:NaN};
 const re={hex:/^[0-9a-f]+$/i,decu:/^\d+$/,decs:/^-?\d+$/,bin:/^[01]+$/,oct:/^[0-7]+$/,bcd:/^\d+$/}[f];
 if(!re.test(t))return{v:NaN,warn:`That isn't a valid ${FNAME[f]} value.`};
 if(f==='bcd'){const n=parseInt(t,10),lim=NW===8?99:9999;if(n>lim){over=true;warn=`${n} is too large for ${NW}-bit BCD, the largest is ${lim}.`}v=parseInt(String(n%(lim+1)),16);return{v,warn,over}}
 const big=t[0]==='-'?-BigInt(t.slice(1)):BigInt(({hex:'0x',bin:'0b',oct:'0o'}[f]||'')+t);v=Number(BigInt.asUintN(NW,big));
 if(f==='decs'){const lo=-(max+1)/2,hi=max>>1;if(big<lo||big>hi){over=true;warn=`Signed ${NW}-bit goes from ${lo} to ${hi}, so only the low ${NW} bits are kept.`}}
 else if(big>max){over=true;warn=`That is more than ${NW} bits, so only the low ${NW} bits are kept.`}
 return{v,warn,over}}
function bitStrip(u){let h='';for(let by=NW/8-1;by>=0;by--){h+='<div class="bbyte">';for(let n=1;n>=0;n--){h+='<div class="bnib">';for(let k=3;k>=0;k--){const i=by*8+n*4+k,on=u!=null&&((u>>i)&1);h+=`<button class="bit${on?' on':''}" data-bit="${i}" aria-pressed="${on?'true':'false'}" aria-label="Bit D${i} is ${on?1:0}"><b>${on?1:0}</b><i>${i}</i></button>`}h+='</div>'}h+='</div>'}$('#nBits').innerHTML=h}
function outView(u,f){const d=NW/4,max=nMax(),lim=NW===8?99:9999,ch=c=>prt(c)?`'${String.fromCharCode(c)}'`:`Non-printable (0x${hx(c,2)})`;
 switch(f){
  case'hex':return{m:hx(u,d)+'H',c:hx(u,d),s:`${u} unsigned · ${sgnN(u)} signed`};
  case'decu':return{m:String(u),c:String(u),s:`${hx(u,d)}H`};
  case'decs':return{m:String(sgnN(u)),c:String(sgnN(u)),s:`${hx(u,d)}H read as a signed ${NW}-bit number`};
  case'bin':return{m:nib(u.toString(2).padStart(NW,'0')),c:u.toString(2).padStart(NW,'0'),s:`${hx(u,d)}H · ${ones(u)} bits set`};
  case'oct':return{m:u.toString(8)+'Q',c:u.toString(8),s:`${hx(u,d)}H`};
  case'bcd':{if(u>lim)return{m:'Too large',c:'',bdg:['bad',`over ${lim}`],s:`${u} does not fit in ${NW}-bit BCD`};const b=hx(parseInt(String(u),16),d);return{m:b+'H',c:b,bdg:['ok','valid BCD'],s:`Decimal ${u} written in packed BCD. ${isBcd(u)?`The byte ${hx(u,d)}H read as BCD is ${u.toString(16)}.`:`The byte ${hx(u,d)}H is not valid BCD itself.`}`}}
  case'ones':return{m:hx((~u)&max,d)+'H',c:hx((~u)&max,d),s:`Every bit of ${hx(u,d)}H flipped · ${sgnN((~u)&max)} signed`};
  case'twos':return{m:hx((-u)&max,d)+'H',c:hx((-u)&max,d),s:`0 − ${hx(u,d)}H · ${sgnN((-u)&max)} signed`};
  case'ascii':{const t=NW===8?ch(u):`${ch(u>>8)} ${ch(u&255)}`;return{m:t,c:NW===8?(prt(u)?String.fromCharCode(u):''):[u>>8,u&255].filter(prt).map(c=>String.fromCharCode(c)).join(''),s:NW===8?`Character code ${u}`:`High byte ${hx(u>>8,2)}H, low byte ${hx(u&255,2)}H`}}
  case'bits':{const k=ones(u);return{m:`${k} of ${NW} set · ${k%2?'Odd':'Even'} parity`,c:`${k} of ${NW} set, ${k%2?'odd':'even'} parity`,s:NW===8?`The 8085 P flag would be ${par(u)}`:`Low byte has ${ones(u&255)} ones`}}}}
function nOutput(){const f=$('#nOutF').value,el=$('#nRes');segOn('#nPick button',b=>b.dataset.o===f);
 if(NU==null){el.textContent='0';$('#nSub').textContent='Type a value in the input box';el._c='';return}
 const o=outView(NU,f);el.innerHTML=esc(o.m)+(o.bdg?`<span class="bdg ${o.bdg[0]}">${esc(o.bdg[1])}</span>`:'');el._c=o.c;$('#nSub').textContent=o.s;truncBadge()}
function truncBadge(){$('#nTrunc').hidden=!(NU>255&&opInfo().w===8)}
function nAll(){if(!$('#nAllD').open||NU==null){if(NU==null)$('#nOut').innerHTML='';return}
 const u=NU,max=nMax(),d=NW/4;
 const rows=[['HEX',hx(u,d)+'H'],['DEC (unsigned)',String(u)],['DEC (signed)',String(sgnN(u))],['BIN',nib(u.toString(2).padStart(NW,'0'))],['OCT',u.toString(8)+'Q'],
  ['As packed BCD',u<=(NW===8?99:9999)?`decimal ${u} is ${hx(parseInt(String(u),16),d)}H in BCD`:`${u} is too large for ${NW}-bit BCD`],
  ["1's complement",hx((~u)&max,d)+'H'],["2's complement",hx((-u)&max,d)+'H'],['ASCII',outView(u,'ascii').m],['Bits and parity',outView(u,'bits').m]];
 if(NW===16)rows.push(['High / low byte',`H = ${hx(u>>8,2)}H, L = ${hx(u&255,2)}H`],['In memory',`${hx(u&255,2)} ${hx(u>>8,2)} (low byte first)`]);
 const row=([k,v2])=>{const on=isPin('i8085',k);return `<div class="nrw${on?' pin':''}"><button class="nr" data-cp="${esc(v2)}"><span>${esc(k)}</span><b>${esc(v2)}</b></button>${starBtn('data-pin8',k,on,k)}</div>`};
 const mine=rows.filter(r=>isPin('i8085',r[0])),rest=rows.filter(r=>!isPin('i8085',r[0]));
 $('#nOut').innerHTML=(mine.length?`<div class="grp">Your rows</div>`+pinSort('i8085',mine,r=>r[0]).map(row).join('')+`<div class="grp">Suggestions</div>`:'')+rest.map(row).join('')}
function nConv(){const p=parseIn();$('#nOvf').hidden=!p.over;$('#nOvf').textContent=`Over ${NW} bits`;$('#nSwapQ').innerHTML=`Swap<span class="sx"> ${NW===16?'bytes':'nibbles'}</span>`;$('#nSwapQ').setAttribute('aria-label',NW===16?'Swap bytes':'Swap nibbles');
 if(p.warn)hint('nHint',p.warn);
 if(isNaN(p.v)){NU=null;bitStrip(null)}else{NU=p.v;bitStrip(NU)}
 nOutput();nAll()}
$('#nOut').onclick=e=>{const s=e.target.closest('[data-pin8]');if(s){togglePin('i8085',s.dataset.pin8);nAll();return}const b=e.target.closest('[data-cp]');if(!b)return;copy(b.dataset.cp);const w=b.closest('.nrw');markCopied(w)};
$('#nVal').addEventListener('input',()=>{const f=$('#nInF').value;cleanIn($('#nVal'),BADCH[f],'nHint',BADMSG[f]);nConv();saveMpu()});
$('#nInF').onchange=()=>{const f=$('#nInF').value;if(NU==null){nConv();saveMpu();return}
 if(f==='bcd'&&!isBcd(NU)&&NU<=(NW===8?99:9999)){$('#nVal').value=String(NU);hint('nHint',`${NU} written in BCD is the byte ${hx(parseInt(String(NU),16),NW/4)}H`);nConv()}
 else if(!canIn(NU,f)){hint('nHint',`${hx(NU,NW/4)}H can't be shown as ${FNAME[f]}, so the box was cleared`);$('#nVal').value='';nConv()}
 else{$('#nVal').value=fmtIn(NU,f);nConv()}saveMpu()};
$('#nOutF').onchange=()=>{nOutput();saveMpu()};
$('#nPick').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;$('#nOutF').value=b.dataset.o;nOutput();pflash($('#nRes'));saveMpu()};
$('#nW').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;const old=NU;setNW(+b.dataset.w);if(old!=null)setNU(old&nMax());else nConv();saveMpu()};
$('#nClr').onclick=()=>{$('#nVal').value='';nConv();saveMpu();$('#nVal').focus()};
$('#nBits').onclick=e=>{const b=e.target.closest('[data-bit]');if(!b)return;setNU((NU??0)^(1<<+b.dataset.bit));const nb=$(`#nBits [data-bit="${b.dataset.bit}"]`);nb&&nb.focus()};
$('#nQuick').onclick=e=>{const q=e.target.closest('[data-q]');if(!q)return;const u=NU??0,M=nMax();setNU(({inc:u+1,dec:u-1,shl:u<<1,shr:u>>>1,not:~u,neg:-u,swap:NW===16?((u&255)<<8)|(u>>8):((u&15)<<4)|(u>>4)})[q.dataset.q]&M);pflash($('#nVal'))};
$('#nSwap').onclick=()=>{const fi=$('#nInF').value,fo=$('#nOutF').value,b=$('#nSwap');replay(b,'spin');
 if(NU==null){if(INF.includes(fo))$('#nInF').value=fo;$('#nOutF').value=fi;nConv();saveMpu();return}
 const M=nMax(),u=fo==='ones'?(~NU)&M:fo==='twos'?(-NU)&M:NU,ni=INF.includes(fo)?fo:fi;
 $('#nInF').value=ni;$('#nOutF').value=fi;
 if(!canIn(u,ni)){$('#nInF').value='hex';hint('nHint',`${hx(u,NW/4)}H can't be typed as ${FNAME[ni]}, so the input shows HEX`)}
 else if(!INF.includes(fo))hint('nHint',`The ${FNAME[fo]} result ${hx(u,NW/4)}H is now the input`);
 $('#nVal').value=fmtIn(u,$('#nInF').value);nConv();pflash($('#nInBox'));pflash($('#nOutBox'));saveMpu()};
$('#nCopy').onclick=()=>{const c=$('#nRes')._c;if(!c){hint('nHint','Nothing to copy yet');return}copy(c);const b=$('#nCopy'),s=b.querySelector('span');b.classList.add('ok');s.textContent='✓ Copied';clearTimeout(b._t);b._t=setTimeout(()=>{b.classList.remove('ok');s.textContent='Copy'},1200)};
$('#nOutBox').addEventListener('click',e=>{const s=e.target.closest('[data-send]');if(!s)return;if(NU==null){hint('nHint','Type a value first');return}const w=opInfo().w;let v=NU;if(w===8&&v>255){v&=255;toast(`Sent the low byte ${hx(v,2)}H`)}const t=$(s.dataset.send==='A'?'#fA':'#fB');t.value=hx(v,w/4);if(s.dataset.send==='B'&&opInfo().n===1)toast('This instruction only uses A, so r is kept for later');pflash(t);alu()});
$('#nAllD').addEventListener('toggle',()=>{nAll();saveMpu()});
stepKeys($('#nVal'),(d,s)=>setNU((NU??0)+d*(s?16:1)));

/* processors */
let ARC='8085',prevF=null,selF=null;const OPSEL={};
const opInfo=()=>{const o=ARCH[ARC].ops.find(x=>x[0]===$('#fOp').value)||ARCH[ARC].ops[0];return{id:o[0],label:o[1],k:o[2],w:o[3],n:o[4]}};
function buildOps(){$('#fOp').innerHTML=ARCH[ARC].ops.map(o=>`<option value="${o[0]}">${esc(o[1])}</option>`).join('');$('#fOp').value=OPSEL[ARC]||ARCH[ARC].ops[0][0];
 const A=ARCH[ARC];$('#fCYL').textContent=A.cy+' before';$('#fACW').hidden=!A.ac;if(A.ac)$('#fACL').textContent=A.ac+' before';$('#fNW').hidden=ARC!=='Z80';
 $('[data-pre="daa"]').hidden=!A.ops.some(o=>o[2]==='daa');segOn('#fArch button',b=>b.dataset.a===ARC)}
const sgn=(v,w)=>v>=(1<<(w-1))?v-(1<<w):v;
const ROLE={S:'sign',SF:'sign',Z:'zero',ZF:'zero',AC:'aux',AF:'aux',H:'aux',P:'parity',PF:'parity',CY:'carry',CF:'carry',C:'carry',OF:'overflow',V:'overflow','P/V':'overflow'};
function why(n,f,x){const{k,w,a,b,r,c,op}=x,d=w/4,msb=w-1,nm=n==='N'&&ARC==='Generic'?'sign':n==='N'?'subflag':ROLE[n],H=v=>hx(v,d)+'H';
 if(f.st==='keep')return`<b>${n}</b> keeps its old value: ${op} does not change it.`;
 if(f.st==='undef')return`<b>${n}</b> is undefined after ${op}, so a program should not test it.`;
 const v=f.v,t=f.txt||nm,B=`<b>${n} = ${v}</b>: `;
 switch(t){
  case'sign':return B+(v?`bit D${msb} of the result is 1, so as a signed number it is ${sgn(r,w)}.`:`bit D${msb} of the result is 0, so the signed value ${sgn(r,w)} is not negative.`);
  case'zero':return B+(k==='cmp'?(v?`A − r is 0, so A equals r.`:`A − r is not 0, so A and r are different.`):(v?`the result is ${H(0)}.`:`the result ${H(r)} is not zero.`));
  case'parity':return B+`the result has ${ones(r&255)} ones in its low byte, ${ones(r&255)%2?'an odd':'an even'} count${n==='P/V'?', so P/V works as parity here':''}.`;
  case'aux':{const hb=c.hb,lm=(1<<(hb+1))-1,from=`D${hb}`,to=`D${hb+1}`,la=hx(a&lm,(hb+1)/4),lb=hx((k==='inc'||k==='dec')?1:(k==='neg'?a:b)&lm,(hb+1)/4);
   if(k==='neg')return B+(v?`0H − ${hx(a&15,1)}H needs a borrow from D4.`:`the low nibble of A is 0, so 0 − A needs no borrow from D4.`);
   if(c.sub)return B+`${la}H − ${lb}H${c.bi?' − 1':''} ${v?`needs a borrow from ${to}`:`needs no borrow from ${to}`}.`;
   const s=(a&lm)+((k==='inc')?1:(b&lm))+c.ci;return B+`${la}H + ${lb}H${c.ci?' + 1':''} = ${hx(s,(hb+1)/4+(s>lm?1:0))}H, ${v?`so the low part carries from ${from} into ${to}`:`so nothing carries from ${from} into ${to}`}.`}
  case'aux85':{const lb=(k==='neg'?a:b)&15;return B+(k==='dec'?`the 8085 adds FFH to do DCR and ${hx(a&15,1)}H + FH ${v?'carries':'does not carry'} from D3 into D4.`:`the 8085 subtracts by adding the two's complement: ${hx(k==='neg'?0:a&15,1)}H + ${hx((~lb)&15,1)}H + ${k==='sbb'&&x.cy?'0':'1'} ${v?'carries':'does not carry'} from D3 into D4.`)}
  case'ana85':return B+`the 8085 always sets AC after ANA and ANI. Only the older 8080 worked it out from bit D3.`;
  case'clr-logic':return B+`logic instructions always ${v?'set':'clear'} ${n}.`;
  case'h-and':return B+`the Z80 always sets H after AND.`;case'h-or':return B+`the Z80 always clears H after OR and XOR.`;
  case'h-cpl':return B+`CPL always sets H on the Z80.`;case'n-cpl':return B+`CPL always sets N on the Z80.`;case'h-rot':return B+`rotates always clear H on the Z80.`;
  case'n0':return B+`this was not a subtraction. DAA reads N to know how to fix a result.`;case'n1':return B+`this was a subtraction. DAA reads N to know how to fix a result.`;
  case'subflag':return B+(v?`this was a subtraction.`:`this was not a subtraction.`);
  case'carry':{if(['shl','rol','rcl'].includes(k))return B+`bit D${msb} of A (${a>>msb&1}) moved out into ${n}.`;
   if(['shr','sar','ror','rcr'].includes(k))return B+`bit D0 of A (${a&1}) moved out into ${n}.`;
   if(k==='neg')return B+(v?`A was not zero, so 0 − A needed a borrow.`:`A was zero, so 0 − A needed no borrow.`);
   if(c.sub)return B+(v?`r (${H(b)})${c.bi?' plus the borrow':''} is bigger than A (${H(a)}), so a borrow was needed.`:`A (${H(a)}) is at least r (${H(b)})${c.bi?' plus the borrow':''}, so no borrow was needed.`);
   return B+`${H(a)} + ${H(b)}${c.ci?' + 1':''} = ${hx(c.t,d+(c.t>c.M?1:0))}H, ${v?`more than ${H(c.M)}, so a carry goes out of D${msb}`:`which fits in ${w} bits`}.`}
  case'd-carry':return B+(v?`the high digit needed a fix or there was a carry before, so a decimal carry goes out.`:`no decimal carry goes out of the high digit.`);
  case'd-aux':return B+(v?`the low digit was above 9 or ${ARCH[ARC].ac} was set, so 6 was ${k==='das'||(ARC==='Z80'&&x.nIn)?'taken away':'added'}.`:`the low digit needed no fix.`);
  case'overflow':{const lo=-(1<<msb),hi=(1<<msb)-1;if(k==='inc'||k==='dec')return B+(v?`A was ${H(a)}, so ${k==='inc'?'adding':'taking away'} 1 jumped past the signed range.`:`the signed value stays inside ${lo} to ${hi}.`);
   if(k==='neg')return B+(v?`A was ${H(a)}, the most negative value, so 0 − A does not fit.`:`0 − A fits in the signed range.`);
   const sa=sgn(a,w),sb=sgn(b,w),ex=c.sub?sa-sb-c.bi:sa+sb+c.ci;return B+`${sa} ${c.sub?'−':'+'} ${sb}${c.ci||c.bi?(c.sub?' − 1':' + 1'):''} = ${ex} as signed numbers, ${v?`which does not fit in ${lo} to ${hi}`:`which fits in ${lo} to ${hi}`}.`}
  case'of-shift':return B+(v?`the sign bit changed, so the signed value is no longer right.`:`the sign bit did not change.`);
 }
 return B+'set by this instruction.'}
function bitsView(x){const{k,w,a,b,r,c}=x,ac=c.hb+1;
 const row=(lab,arr,cls='')=>`<tr class="${cls}"><td>${lab}</td>${arr.map((v,j)=>{const i=w-j;return`<td class="${cc(i)}${v==='1'||v===1?' one':''}">${v===''?'':v}</td>`}).join('')}</tr>`;
 const cc=i=>(i===ac&&ac<w?'ac ':'')+(i===w?'co ':'')+(i%4===3&&i<w-1?'nb':'');
 const bitsOf=(v,pre='')=>[pre,...v.toString(2).padStart(w,'0').split('')];
 let head=`<tr><th></th>${Array.from({length:w+1},(_,j)=>{const i=w-j;return`<th class="${cc(i)}">${i===w?'out':i}</th>`}).join('')}</tr>`,body='',txt='';
 const addish=['add','adc','add16','inc'].includes(k),subish=['sub','sbb','cmp','dec','neg'].includes(k);
 if(addish||subish){const A0=k==='neg'?0:a,B0=k==='neg'?a:(k==='inc'||k==='dec')?1:b,cin=addish?c.ci:c.bi,ch=[cin];
  for(let i=0;i<w;i++){const ai=A0>>i&1,bi=B0>>i&1;ch.push(addish?((ai+bi+ch[i])>>1):((ai-bi-ch[i])<0?1:0))}
  const crow=[ch[w],...Array.from({length:w},(_,j)=>ch[w-1-j])];
  body=row(addish?'Carry in':'Borrow in',crow)+row('A',bitsOf(A0))+row(addish?'+ r':'− r',bitsOf(B0))+row('Result',[ch[w],...r.toString(2).padStart(w,'0').split('')],'res');
  txt=`Each number in the top row is the ${addish?'carry':'borrow'} going into that bit. The tinted D${ac} column is the ${addish?'carry':'borrow'} out of D${ac-1}, which sets ${ARCH[ARC].ac||'the half carry'}. The out column is the ${addish?'carry':'borrow'} out of D${w-1}, which sets ${ARCH[ARC].cy}.`}
 else{body=row('A',bitsOf(a))+(['and','or','xor','test'].includes(k)?row('r',bitsOf(b)):'')+row('Result',bitsOf(r,['shl','rol','rcl','shr','sar','ror','rcr'].includes(k)&&c.C!=null?String(c.C):''),'res');
  txt=['and','or','xor','test'].includes(k)?`Each result bit comes from the two bits above it, so nothing carries between bits.`:c.C!=null?`The out column shows the bit that moved into ${ARCH[ARC].cy}.`:`Each bit is worked out on its own.`}
 return`<div class="bwrap"><table class="btab"><thead>${head}</thead><tbody>${body}</tbody></table></div><p class="bnote">${txt}</p>`}
const shownR=o=>o.k==='cmp'||o.k==='test'?parseHex($('#fA').value):LAST.r;
let MHIST=store.get('mpuHist',[]);if(!Array.isArray(MHIST))MHIST=[];let hT=0,LAST=null;
function mHistR(){const el=$('#fHist');$('#fHistB').textContent=`History${MHIST.length?' ('+MHIST.length+')':''}`;
 el.innerHTML=MHIST.length?MHIST.map((h,i)=>`<button class="he" data-h="${i}"><b>${esc(h.arch)} ${esc(h.op)}</b> <span>${esc(h.inp)} → </span><b>${esc(h.res)}</b> <span>${esc(h.fl)}</span></button>`).join('')+`<button class="hclr" data-h="clear">Clear history</button>`:'<p class="muted" style="margin:6px 9px">Your last 8 operations show up here.</p>'}
function pushHist(e){clearTimeout(hT);hT=setTimeout(()=>{if(MHIST[0]&&MHIST[0].key===e.key)return;MHIST.unshift(e);MHIST=MHIST.slice(0,8);store.set('mpuHist',MHIST);mHistR()},700)}
function saveMpu(){store.set('mpu',{arch:ARC,ops:OPSEL,a:$('#fA').value,b:$('#fB').value,cy:$('#fCY').checked,ac:$('#fAC').checked,n:$('#fN').checked,nv:$('#nVal').value,nf:$('#nInF').value,no:$('#nOutF').value,nw:NW,all:$('#nAllD').open,bits:$('#fBitsD').open})}
function alu(noHist){const o=opInfo(),A=ARCH[ARC],{k,w,n}=o,max=w===16?65535:255,d=w/4;OPSEL[ARC]=o.id;
 $('#fAL').textContent=k==='add16'?'HL (hex)':(k==='inx'||k==='dcx')?'Register pair rp (hex)':w===16?'AX (hex)':ARC==='8086'?'AL (hex)':'Accumulator A (hex)';
 $('#fBL').textContent=k==='add16'?(ARC==='Z80'?'Register pair rr (hex)':'Register pair rp (hex)'):'Operand r (hex)';$('#fBW').style.display=n===1?'none':'';
 const a=parseHex($('#fA').value),b=n===1?0:parseHex($('#fB').value),cy=$('#fCY').checked?1:0,ac=$('#fAC').checked&&A.ac?1:0,nIn=$('#fN').checked?1:0,out=$('#fOut');
 if(isNaN(a)||isNaN(b)){out.innerHTML='<p class="muted">Type hex values like 3A or 3AH.</p>';$('#fBitsOut').innerHTML='';LAST=null;return}
 if(a>max||b>max){out.innerHTML=`<p class="muted">Use ${w===16?'16-bit values up to FFFFH':'8-bit values up to FFH'}.</p>`;$('#fBitsOut').innerHTML='';LAST=null;return}
 const X=exec(ARC,k,w,a,b,cy,ac,nIn),r=X.r,show=k==='cmp'||k==='test'?a:r,ctx={k,w,a,b,r,c:X.c,op:o.id,cy,nIn};
 const names=A.flags;out.style.setProperty('--fc',names.length);
 const reg=Array.from({length:A.rw},(_,i)=>A.fixed[i]!=null?A.fixed[i]:0),unk=[];
 names.forEach(nm=>{const f=X.F[nm],bit=A.reg[nm];let v=f.v;if(f.st==='keep')v=nm===A.cy?cy:nm===A.ac?ac:nm==='N'&&ARC==='Z80'?nIn:null;if(v==null){unk.push(bit);v=0}reg[bit]=v});
 const rv=reg.reduce((s,x,i)=>s+(x<<i),0),rb=reg.slice().reverse().map((x,j)=>unk.includes(A.rw-1-j)?'x':x).join('');
 const tiles=names.map(nm=>{const f=X.F[nm],shown=f.st==='set'?f.v:f.st==='undef'?'?':'·',chg=prevF&&prevF[nm]!==undefined&&prevF[nm]!==shown,cls=f.st==='set'?(f.v?'on':''):'same';
  return`<button class="flag ${cls}${chg?' chg':''}${selF===nm?' sel':''}" data-f="${esc(nm)}" aria-label="${esc(nm)} is ${shown}"><b>${esc(nm)}</b><span>${shown}</span></button>`}).join('');
 const cur={};names.forEach(nm=>{const f=X.F[nm];cur[nm]=f.st==='set'?f.v:f.st==='undef'?'?':'·'});prevF=cur;
 const sel=names.includes(selF)?selF:null,exp=sel?why(sel,X.F[sel],ctx):'Tap or point at a flag to see why it has that value.';
 const fcount=names.filter(nm=>X.F[nm].st==='set').length;
 out.innerHTML=`<div class="fres"><div class="big" id="fRes">${hx(show,d)}H</div><div class="muted">${w===16?'':nib(show.toString(2).padStart(8,'0'))+' · '}${show} unsigned · ${sgn(show,w)} signed</div></div>
 <div class="flags" style="--fc:${names.length}">${tiles}</div>
 <p class="fexp" id="fExp" aria-live="polite">${exp}</p>
 <p class="muted" style="margin:0">${fcount===0?'This instruction changes no flags. ':''}${A.rn} register: ${hx(rv,A.rw===16?4:A.rw===4?1:2)}H (${A.rw>4?nib(rb):rb})${unk.length?', x means unknown':''}${ARC==='8086'?'. Other FLAGS bits shown as 0, bit 1 is always 1':''}.</p>
 ${X.note?`<p class="muted" style="margin:6px 0 0">${esc(X.note)}</p>`:''}`;
 out._x={X,ctx};pop($('#fRes'));if($('#fBitsD').open)$('#fBitsOut').innerHTML=bitsView({k,w,a,b,r,c:X.c});
 LAST={r,w,X};saveMpu();truncBadge();
 if(!noHist){const fl=names.map(nm=>cur[nm]==='·'?'':`${nm}${cur[nm]}`).filter(Boolean).join(' ');pushHist({key:[ARC,o.id,a,b,cy,ac,nIn].join('|'),arch:ARC,op:o.id,a:$('#fA').value,b:$('#fB').value,cy:!!cy,ac:!!ac,n:!!nIn,inp:n===1?hx(a,d)+'H':`${hx(a,d)}H, ${hx(b,d)}H`,res:hx(show,d)+'H',fl})}}
const showWhy=f=>{const s=$('#fOut')._x;if(s)$('#fExp').innerHTML=f&&s.X.F[f]?why(f,s.X.F[f],s.ctx):'Tap or point at a flag to see why it has that value.'};
$('#fOut').addEventListener('click',e=>{const t=e.target.closest('[data-f]');if(!t)return;selF=t.dataset.f;$$('#fOut .flag').forEach(x=>x.classList.toggle('sel',x===t));showWhy(selF)});
$('#fOut').addEventListener('pointerover',e=>{const t=e.target.closest('[data-f]');if(!t||e.pointerType==='touch')return;showWhy(t.dataset.f)});
$('#fOut').addEventListener('pointerout',e=>{const t=e.target.closest('[data-f]');if(!t||e.pointerType==='touch'||t.contains(e.relatedTarget))return;showWhy(selF)});
$('#fArch').onclick=e=>{const b=e.target.closest('[data-a]');if(!b||b.dataset.a===ARC)return;ARC=b.dataset.a;prevF=null;selF=null;buildOps();alu()};
['fA','fB'].forEach(id=>{const el=$('#'+id);el.addEventListener('input',()=>{cleanIn(el,/[^0-9a-fxh ]/gi,'fHint','Only 0 to 9 and A to F work here, the boxes take hex');alu()});
 stepKeys(el,(dv,s)=>{const w=opInfo().w,M=w===16?65535:255,v=parseHex(el.value);el.value=hx((((isNaN(v)?0:v)+dv*(s?16:1))%(M+1)+M+1)%(M+1),w/4);alu()})});
['fOp','fCY','fAC','fN'].forEach(id=>$('#'+id).addEventListener('change',()=>alu()));
$('#fAct').onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const act=b.dataset.act,o=opInfo();
 if(act==='sw'){const t=$('#fA').value;$('#fA').value=$('#fB').value;$('#fB').value=t;pflash($('#fA'));if(o.n===2)pflash($('#fB'));alu();return}
 if(!LAST){hint('fHint','Fix the inputs first');return}
 if(act==='ra'){const A=ARCH[ARC],F=LAST.X.F,show=shownR(o);$('#fA').value=hx(show,LAST.w/4);
  if(F[A.cy]&&F[A.cy].st==='set')$('#fCY').checked=!!F[A.cy].v;if(A.ac&&F[A.ac]&&F[A.ac].st==='set')$('#fAC').checked=!!F[A.ac].v;if(ARC==='Z80'&&F.N&&F.N.st==='set')$('#fN').checked=!!F.N.v;
  pflash($('#fA'));alu();toast(`A is now ${hx(show,LAST.w/4)}H. Pick the next instruction`);return}
 if(act==='tc'){const v=shownR(o);setNW(LAST.w);$('#nInF').value='hex';$('#nVal').value=hx(v,NW/4);nConv();saveMpu();pflash($('#nCard'));if(innerWidth<860)$('#nCard').scrollIntoView({behavior:'smooth',block:'start'})}};
$('#fPre').onclick=e=>{const p=e.target.closest('[data-pre]');if(!p)return;const A=ARCH[ARC],pick=kind=>(A.ops.find(o=>o[2]===kind&&o[3]===8)||A.ops[0])[0];
 const P={zc:['add','3A','C6'],ac:['add','0A','06'],daa:['daa','7D','00'],wrap:['add','7F','01']}[p.dataset.pre];
 $('#fOp').value=pick(P[0]);$('#fA').value=P[1];$('#fB').value=P[2];$('#fCY').checked=false;$('#fAC').checked=false;$('#fN').checked=false;
 selF=p.dataset.pre==='zc'?A.flags.find(f=>ROLE[f]==='zero'):p.dataset.pre==='ac'||p.dataset.pre==='daa'?(A.ac||A.cy):A.flags.find(f=>ROLE[f]==='overflow'||(ARC==='8085'&&f==='S'));
 alu();pflash($('#fA'));if(p.dataset.pre==='daa')toast('38H + 45H gives 7DH. DAA turns it into the BCD answer 83H')};
$('#fBitsD').addEventListener('toggle',()=>{if($('#fBitsD').open&&$('#fOut')._x){const{X,ctx}=$('#fOut')._x;$('#fBitsOut').innerHTML=bitsView({k:ctx.k,w:ctx.w,a:ctx.a,b:ctx.b,r:X.r,c:X.c})}saveMpu()});
$('#fHistB').onclick=()=>{const el=$('#fHist'),open=el.hidden;el.hidden=!open;$('#fHistB').setAttribute('aria-expanded',open);if(open)mHistR()};
$('#fHist').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;if(b.dataset.h==='clear'){MHIST=[];store.set('mpuHist',MHIST);mHistR();return}
 const h=MHIST[+b.dataset.h];if(!h)return;ARC=h.arch;OPSEL[ARC]=h.op;prevF=null;buildOps();$('#fA').value=h.a;$('#fB').value=h.b;$('#fCY').checked=h.cy;$('#fAC').checked=h.ac;$('#fN').checked=h.n;alu(true);pflash($('#fRes'))};
(()=>{const m=store.get('mpu',null);if(m){if(ARCH[m.arch])ARC=m.arch;Object.assign(OPSEL,m.ops||{});if(m.a!=null)$('#fA').value=m.a;if(m.b!=null)$('#fB').value=m.b;$('#fCY').checked=!!m.cy;$('#fAC').checked=!!m.ac;$('#fN').checked=!!m.n;
 if(m.nw===16)setNW(16);if(m.nf&&BADCH[m.nf])$('#nInF').value=m.nf;if(m.no&&FNAME[m.no])$('#nOutF').value=m.no;if(m.all)$('#nAllD').open=true;if(m.nv!=null)$('#nVal').value=m.nv;if(m.bits)$('#fBitsD').open=true}})();
buildOps();nConv();alu(true);mHistR();

/* ---------- DATES ---------- */
let dTab='diff';
$('#dTabs').onclick=e=>{const b=e.target.closest('[data-dt]');if(!b)return;dTab=b.dataset.dt;segOn('#dTabs button',x=>x===b);$('#dDiff').hidden=dTab!=='diff';$('#dAdd').hidden=dTab!=='add';dateRun()};
function countUp(el,to){if(!set.motion||to>1e7){el.textContent=fmt(to);return}const t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/800),e=1-Math.pow(1-p,3);el.textContent=fmt(Math.round(to*e));if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
const dFit=keepFit('#dTabs','#dOut .tile b');
function dateRun(){
 const t=todayU();
 if(dTab==='diff'){
  const a=fromIso($('#dA').value),b=fromIso($('#dB').value);if(a==null||b==null){$('#dOut').innerHTML='<p class="muted">Pick two dates.</p>';return}
  const I=diffInfo(a,b,$('#dInc').checked);
  const tot=I.days,tiles=[[tot,'days in total'],[+(tot/7).toFixed(2),'weeks'],[I.r.y*12+I.r.m+ +(I.r.d/30.4375).toFixed(2),'months (about)'],[+(tot/365.2425).toFixed(3),'years (about)'],[tot*24,'hours'],[tot*1440,'minutes'],[tot*86400,'seconds'],[I.biz,'working days (Mon to Fri)'],[tot-I.biz,'weekend days']];
  const prog=t<=I.A?0:t>=I.B?100:(t-I.A)/(I.B-I.A)*100;
  $('#dOut').innerHTML=`<div class="big" style="margin-top:8px">${esc(ymdText(I.r))}</div><div class="muted">${I.neg?'The "To" date is before the "From" date. ':''}<b id="dCount" style="color:var(--at)">0</b> ${tot===1?'day':'days'}${tot>=7?' · '+plural(Math.floor(tot/7),'week')+(tot%7?' and '+plural(tot%7,'day'):''):''}</div>
  <div class="tl"><i style="width:0"></i></div><div class="tlx"><span>${dshort(I.A)}</span><span>${t>I.A&&t<I.B?'today is '+fmt(Math.round(prog))+'% of the way':t===I.B?'ends today':t>I.B?'both dates have passed':(I.A===t?'starts today':'starts in '+plural(Math.round((I.A-t)/DAY),'day'))}</span><span>${dshort(I.B)}</span></div>
  <div class="tiles">${tiles.map(([v,l],i)=>`<div class="tile" style="animation-delay:${i*40}ms"><b>${fmt(v)}</b><span>${l}</span></div>`).join('')}</div>`;
  dFit();countUp($('#dCount'),tot);painted(()=>{const i=$('#dOut .tl i');if(i)i.style.width=prog+'%'});
  calSnap([a,b]);
 }else{
  const s=fromIso($('#dS').value);if(s==null){$('#dAddOut').innerHTML='<p class="muted">Pick a start date.</p>';return}
  const sg=+$('#dOp .on').dataset.op,Y=+$('#dY').value||0,M=+$('#dM').value||0,W=+$('#dW').value||0,D=+$('#dD').value||0;
  let r;if($('#dBiz').checked){r=addYMD(s,sg*Y,sg*M,0);r=addBiz(r,sg*(W*5+D))}else r=addYMD(s,sg*Y,sg*M,sg*(W*7+D));
  const fromT=Math.round((r-t)/DAY);
  $('#dAddOut').innerHTML=`<div class="big">${dfmt(r)}</div><div class="muted">${iso(r)} · ${fromT===0?'that is today':fromT>0?plural(fromT,'day')+' from today':plural(-fromT,'day')+' ago'} · ${plural(Math.abs(Math.round((r-s)/DAY)),'calendar day')} ${sg>0?'after':'before'} the start</div>`;
  pop($('#dAddOut .big'));calSnap([s,r]);
 }
}
function calSnap(ds){const t=todayU();$('#dCal').innerHTML=ds.map((d,j)=>{const D=new Date(d),y=D.getUTCFullYear(),m=D.getUTCMonth(),first=new Date(utc(y,m,1)).getUTCDay(),n=dim(y,m),off=(first+6)%7;let cells='';for(let i=0;i<off;i++)cells+='<span></span>';for(let i=1;i<=n;i++){const u=utc(y,m,i);const sel=ds.includes(u);cells+=`<span class="${sel?'sel':u===t?'now':''}">${i}</span>`}
 return `<div class="cal"><b>${j?'To':'From'} · ${monthName(d)}</b><div>${'MTWTFSS'.split('').map(c=>`<span class="muted">${c}</span>`).join('')}${cells}</div></div>`}).join('')}
$('#dOp').onclick=e=>{const b=e.target.closest('button');if(!b)return;segOn('#dOp button',x=>x===b);dateRun()};
['dA','dB','dInc','dS','dY','dM','dW','dD','dBiz'].forEach(id=>$('#'+id).addEventListener('input',dateRun));
$('#dSwap').onclick=()=>{const a=$('#dA').value;$('#dA').value=$('#dB').value;$('#dB').value=a;dateRun()};
$$('[data-dq]').forEach(b=>b.onclick=()=>{const t=todayU(),a=fromIso($('#dA').value)??t,y=new Date(t).getUTCFullYear(),q=b.dataset.dq;let v;
 if(q==='today'){v=t}else if(q==='ny'){v=utc(y+1,0,1);$('#dA').value=iso(t)}else if(q==='xmas'){v=utc(y,11,25);if(v<t)v=utc(y+1,11,25);$('#dA').value=iso(t)}else if(q==='m1'){v=addYMD(a,0,1,0)}else{v=addYMD(a,1,0,0)}
 $('#dB').value=iso(v);dateRun()});
$('#dA').value=iso(todayU());$('#dB').value=iso(utc(new Date().getFullYear(),11,31));$('#dS').value=iso(todayU());

let RATES=Object.assign({},BUILTIN,store.get('rates',{})),RATE_T=store.get('ratesT',0),RATE_SRC=store.get('ratesSrc','built-in');
setRates(RATES);

/* ---------- CONVERTER UI ---------- */
let CC=null,cAct='A',cTab='conv',cAllCC=null;
const CST=store.get('conv',{});
function cState(){return CST[CC]||(CST[CC]={a:CATS[CC].def[0],b:CATS[CC].def[1],v:'1',rows:null,to:null})}
function convOpen(cat){CC=cat;const st=cState(),us=CATS[cat].u;
 if(!uget(cat,st.a))st.a=CATS[cat].def[0];if(!uget(cat,st.b))st.b=CATS[cat].def[1];
 const opts=us.map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');
 $('#cuA').innerHTML=$('#cuB').innerHTML=$('#aUnit').innerHTML=opts;$('#cuA').value=st.a;$('#cuB').value=st.b;
 if(!st.rows)st.rows=CATS[cat].temp?[{o:1,v:'20',u:'c'},{o:1,v:'9',u:'f'}]:cat==='length'?[{o:1,v:'5',u:'ft'},{o:1,v:'30',u:'cm'},{o:1,v:'2',u:'in'}]:cat==='currency'?[{o:1,v:'500',u:'INR'},{o:1,v:'20',u:'USD'}]:cat==='time'?[{o:1,v:'3',u:'h'},{o:1,v:'45',u:'min'}]:[{o:1,v:'1',u:st.a},{o:1,v:'1',u:st.b}];
 if(!st.to||!uget(cat,st.to))st.to=st.rows[0].u;$('#aUnit').value=st.to;
 cAct=cWay()[0];$('#cv'+cAct).value=st.v;cCalc();aAct=st.rows.length-1;$('#aLast').innerHTML='&nbsp;';aRender();
 $('#cNote').innerHTML=cat==='currency'?rateNote():CATS[cat].temp?'Adding temperatures: the first value is a reading and each one after it is a change.':cat==='area'?'Assam land units: 1 bigha = 5 katha = 14,400 sq ft; 1 katha = 20 lessa.':cat==='weight'?'1 tola = 11.6638 g. 1 quintal = 100 kg.':'';
}
function rateNote(){return RATE_SRC==='live'?`Live rates from ExchangeRate-API, updated ${new Date(RATE_T).toLocaleString()}.`:RATE_SRC==='custom'?'Using your own rates from Settings.':'Using built-in approximate rates. Connect to the internet and open Settings to update them.'}
/* [box typed in last, box with the answer]. The answer is rounded, so sums always start from the typed box, even while the other one is selected */
const cWay=()=>cState().s==='B'?['B','A']:['A','B'];
/* commas are for reading: they go while a box is being edited and come back if nothing was typed */
let cAns='';const bare=el=>{if(/^-?[\d,.]+$/.test(el.value))el.value=el.value.replace(/,/g,'')};
const cFit=keepFit('#cPad','#cvA,#cvB');
function cCalc(){const st=cState(),[from,to]=cWay();st.a=$('#cuA').value;st.b=$('#cuB').value;
 const src=$('#cv'+from),dst=$('#cv'+to),fu=$('#cu'+from).value,tu=$('#cu'+to).value;
 let v;try{v=evalExpr(src.value)}catch(e){v=NaN}
 const ans=conv(v,CC,fu,tu);dst.value=cAns=isFinite(ans)?fmt(ans).replace(/−/g,'-'):'';st.v=src.value;store.set('conv',CST);
 cSide();cFit();
 const one=conv(1,CC,st.a,st.b),U1=uget(CC,st.a),U2=uget(CC,st.b);
 $('#cForm').textContent=CATS[CC].temp?tempFormula(st.a,st.b):`1 ${U1.sym} = ${fmt(one)} ${U2.sym}`+(Math.abs(one)<.01?` · 1 ${U2.sym} = ${fmt(1/one)} ${U1.sym}`:'');
 const base=isFinite(v)?v:1;
 $('#cAllT').textContent=`${fmt(base)} ${uget(CC,fu).sym} in every unit`;
 const cd=$('#cAllD');if(cAllCC!==CC){cAllCC=CC;if(CC==='currency'){cd.classList.add('nosum');cd.open=true}else{cd.classList.remove('nosum');cd.open=!!store.get('convAll',false)}}
  const item=u=>{const on=isPin(CC,u.id),val=conv(base,CC,fu,u.id);return `<div class="ui${on?' pin':''}"><button class="uv" data-u="${esc(u.id)}"><b>${fmt(val,{sig:10})} ${esc(u.sym)}</b><span>${esc(u.name)}</span></button><button class="ucp" data-cpu="${esc(isFinite(val)?String(+val.toPrecision(12)):'')}" aria-label="Copy the value in ${esc(u.name)}" title="Copy"><svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></svg></button>${starBtn('data-pin',u.id,on,u.name)}</div>`};
 const mine=pinSort(CC,CATS[CC].u.filter(u=>isPin(CC,u.id)),u=>u.id),rest=CATS[CC].u.filter(u=>!isPin(CC,u.id));
 $('#cAll').innerHTML=mine.length?`<div class="grp"><span>Your units</span><button class="onlyb" id="cOnly" aria-pressed="${PINS.only}">Only my units</button></div>`+mine.map(item).join('')+(PINS.only?'':`<div class="grp"><span>Suggestions</span></div>`+rest.map(item).join('')):rest.map(item).join('');
}
const cSide=()=>['A','B'].forEach(x=>$('#cf'+x).classList.toggle('act',x===cAct));
['A','B'].forEach(x=>{const el=$('#cv'+x);el.addEventListener('focus',()=>{bare(el);cAct=x;cSide();cFit()});el.addEventListener('blur',()=>{if(x===cWay()[1])el.value=cAns;cFit()});el.addEventListener('input',()=>{cState().s=cAct=x;cCalc()})});
$('#cuA').onchange=$('#cuB').onchange=()=>cCalc();
$('#cSwap').onclick=()=>{const b=$('#cSwap');b.classList.toggle('spin');const a=$('#cuA').value;$('#cuA').value=$('#cuB').value;$('#cuB').value=a;cCalc();cPop()};
const cPop=()=>pop($('#cv'+cWay()[1]));
$('#cAllD').addEventListener('toggle',()=>{if(CC!=='currency')store.set('convAll',$('#cAllD').open)});
$('#cAll').onclick=e=>{const cp=e.target.closest('[data-cpu]');if(cp){if(cp.dataset.cpu)copy(cp.dataset.cpu);const w=cp.closest('.ui');markCopied(w);return}if(e.target.closest('#cOnly')){PINS.only=!PINS.only;store.set('pins',PINS);cCalc();return}const s=e.target.closest('[data-pin]');if(s){togglePin(CC,s.dataset.pin);cCalc();return}const b=e.target.closest('[data-u]');if(!b)return;$('#cu'+cWay()[1]).value=b.dataset.u;cCalc();cPop()};
/* add a keypad key to typed digits without piling up leading zeros */
const padAdd=(v,k)=>v==='0'&&k!=='.'?(+k?k:'0'):v===''&&k==='00'?'0':v+k;
$('#cPad').innerHTML=[['7'],['8'],['9'],['⌫','bs'],['4'],['5'],['6'],['CE','ce'],['1'],['2'],['3'],['±','neg'],['0'],['.'],['00'],['Copy','copy']].map(([l,k])=>`<button class="k ${k?'':'n'}" data-k="${k||l}">${l}</button>`).join('');
/* the number after a key; null when the key changes nothing */
const padEdit=(v,k)=>k==='bs'?v.slice(0,-1):k==='ce'?'':k==='neg'?(v.startsWith('-')?v.slice(1):'-'+v):k==='.'&&v.includes('.')?null:padAdd(v,k);
onKeys('#cPad',k=>{const el=$('#cv'+cAct),to=cWay()[1];
 if(k==='copy')return copy($('#cv'+to).value.replace(/,/g,'')+' '+uget(CC,$('#cu'+to).value).sym);
 bare(el);const v=padEdit(el.value,k);if(v===null)return;el.value=v;
 cState().s=cAct;cCalc()});
$('#cTabs').onclick=e=>{const b=e.target.closest('[data-ct]');if(!b)return;cTab=b.dataset.ct;segOn('#cTabs button',x=>x===b);$('#cConv').hidden=cTab!=='conv';$('#cAdd').hidden=cTab!=='add'};
let aAct=0;
/* rows is a flat list of value and unit; a row with j belongs to the line above it, so 4 ft 5 in is one line */
const aLines=rows=>rows.reduce((L,r,at)=>{if(r.j&&L.length)L.at(-1).parts.push(r);else L.push({p:r.p,at,parts:[r]});return L},[]);
const lineOf=(rows,i)=>aLines(rows).findLast(l=>l.at<=i);
const blank=r=>/^-?$/.test(r.v.trim()),isEmpty=l=>l.parts.every(blank);
const lastUnits=(st,rows=st.rows)=>aLines(rows).findLast(l=>l.parts[0].u!=='#')?.parts.map(r=>r.u)||[st.to];
const freshLine=(op,units)=>op==='*'||op==='/'?[{p:op,v:'',u:'#'}]:units.map((u,i)=>i?{p:'+',v:'',u,j:true}:{p:op,v:'',u});
const aFit=keepFit('#aPad','#aRows input');
function aRender(focus){const st=cState();st.rows.forEach(r=>{if(!r.p)r.p=r.o<0?'-':'+';delete r.o});if(aAct>=st.rows.length)aAct=st.rows.length-1;
 const opts=CATS[CC].u.map(u=>`<option value="${esc(u.id)}">${esc(u.sym)} · ${esc(u.name)}</option>`).join('');
 $('#aRows').innerHTML=aLines(st.rows).map((l,n)=>{const next=uget(CC,SMALLER[l.parts.at(-1).u]);
  return `<div class="arow${l.parts.length>1?' multi':''}"><button class="aop" data-ao="${l.at}" ${n?'':'disabled'} aria-label="Change operation">${n?OPSYM[l.p]:'·'}</button><div class="aparts">${l.parts.map((r,k)=>{const i=l.at+k;return `<div class="apart${i===aAct?' act':''}"><input class="in" data-av="${i}" value="${esc(r.v)}" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="Value ${n+1}${k?', part '+(k+1):''}"><select class="in" data-au="${i}" aria-label="Unit ${n+1}${k?', part '+(k+1):''}">${k?'':'<option value="#">Number (no unit)</option>'}${opts}</select></div>`}).join('')}${next?`<button class="ajoin" data-aj="${l.at+l.parts.length-1}" aria-label="Add ${esc(next.name.toLowerCase())} to this field" title="Add ${esc(next.name.toLowerCase())} to this field">+ ${esc(next.sym)}</button>`:''}</div><button data-ad="${l.at}" aria-label="Remove field">✕</button></div>`}).join('');
 st.rows.forEach((r,i)=>$(`[data-au="${i}"]`).value=r.u);aCalc();aFit();
 const part=$$('#aRows .apart')[aAct];if(part&&part.scrollIntoView)part.scrollIntoView({block:'nearest'});
 if(focus&&fine()){const el=$(`[data-av="${aAct}"]`);if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length)}}}
/* one line as numbers with units. A box also takes a typed amount such as 4ft5in; a minus on the first part covers the whole line */
function aRead(l){let sg=1;
 const ps=l.parts.filter(r=>!blank(r)).map((r,i)=>{let v,u=r.u,lab;const raw=r.v.trim();
  try{v=r.x&&r.x[0]===raw?r.x[1]:evalExpr(raw)}catch(e){const s=smart(raw);if(s.cat!==CC)throw e;v=s.val;u=s.to;lab=raw}
  const x={u,v:v*sg,lab:lab||fmt(v)+(u==='#'?'':' '+uget(CC,u).sym)};if(!i&&v<0)sg=-1;return x});
 return ps.length?{u:ps[0].u,lab:ps.map(p=>p.lab).join(' '),plain:ps.length===1,total:f=>ps.reduce((a,p)=>add(a,f(p)),0)}:null}
function aRun(){const st=cState(),cat=CC,to=$('#aUnit').value,tu=uget(cat,to).sym,temp=CATS[cat].temp,lines=aLines(st.rows);
 let acc=null,err=null,used=false;const steps=[],expr=[];const show=a=>a.q?`${fmt(a.v)} ${tu}`:fmt(a.v);
 const inTo=p=>conv(p.v,cat,p.u,to),change=p=>p.v*tempD[p.u]/tempD[to],bare=p=>p.v;
 lines.forEach((l,i)=>{if(err)return;const op=l.p;let x;
  try{x=aRead(l)}catch(e){err=`Field ${i+1} isn't a number yet`;return}
  if(!x){if(i>0&&i===lines.length-1&&acc)steps.push(`${OPSYM[op]} …`);return}
  const nu=x.u==='#';if(!nu)used=true;expr.push((acc?OPSYM[op]+' ':'')+x.lab);
  if(!acc){acc={v:x.total(nu?bare:inTo),q:!nu};steps.push(`<b>${esc(x.lab)}</b>${!nu&&(x.u!==to||!x.plain)?' = '+esc(show(acc)):''}`);return}
  const v=x.total(nu?bare:temp&&(op==='+'||op==='-')?change:inTo);let note='';
  if(op==='+'||op==='-'){if(nu&&acc.q)note=` (taken as ${tu})`;if(temp&&!nu)note=' (change)';if(!nu)acc.q=true;acc.v=add(acc.v,op==='+'?v:-v)}
  else if(op==='*'){if(!nu&&acc.q){err=`Multiply by a plain number: set field ${i+1}'s unit to "Number".`;return}acc.v*=v;acc.q=acc.q||!nu}
  else{if(!nu&&!acc.q){err="A plain number can't be divided by a unit.";return}if(v===0){err='Cannot divide by zero';return}acc.v/=v;if(!nu){acc.q=false;note=' (a ratio, no unit)'}}
  acc.v=clean(acc.v);steps.push(`${OPSYM[op]} <b>${esc(x.lab)}</b>${esc(note)} → ${esc(show(acc))}`)});
 return{acc,err,steps,show,used,expr:expr.join(' '),units:lines.find(l=>l.parts.length>1)?.parts.map(r=>r.u)}}
function aCalc(){const st=cState(),cat=CC,to=$('#aUnit').value;st.to=to;store.set('conv',CST);
 const R=aRun();
 $('#aOut').textContent=R.err?R.err:R.acc?R.show(R.acc):'0';$('#aOut').style.fontSize=R.err?'20px':'';
 $('#aBreak').innerHTML=R.acc&&!R.err&&R.acc.q?esc(breakdown(R.acc.v,cat,to,R.units))||'&nbsp;':R.acc&&!R.acc.q&&R.used?'No unit: the units cancelled out':'&nbsp;';
 $('#aSteps').innerHTML=R.steps.length>1?R.steps.map(s=>`<li>${s}</li>`).join(''):'';return R}
function aOp(op){const st=cState(),rows=st.rows,l=lineOf(rows,aAct),empty=isEmpty(l);if(empty&&!l.at)return;
 /* an empty line is replaced, so pressing + and then × just changes the sign */
 const at=empty?l.at:l.at+l.parts.length,old=empty?l:rows[at]&&lineOf(rows,at);
 rows.splice(at,old&&isEmpty(old)?old.parts.length:0,...freshLine(op,lastUnits(st,rows.slice(0,at))));aAct=at;aRender(true)}
/* the answer goes back into the box rounded; x keeps its exact value for as long as that text is left alone */
function aEq(){const st=cState(),R=aRun();if(!R.acc||R.err){pop($('#aOut'));return}const v=fmtPlain(R.acc.v);
 $('#aLast').textContent=R.expr+' =';st.rows=[{p:'+',v,x:[v,R.acc.v],u:R.acc.q?$('#aUnit').value:'#'}];aAct=0;aRender(true);pop($('#aOut'))}
/* Backspace in an empty box takes away that box, and its line once every box in it is empty */
function aBack(){const st=cState(),r=st.rows[aAct],l=lineOf(st.rows,aAct);if(!aAct)return;
 if(r.j)st.rows.splice(aAct,1);else if(isEmpty(l))st.rows.splice(l.at,l.parts.length);aAct--;aRender(true)}
$('#aRows').addEventListener('input',e=>{const st=cState(),i=e.target.dataset.av;if(i!=null){st.rows[i].v=e.target.value;fitText(e.target);aCalc()}});
['focusin','focusout'].forEach(t=>$('#aRows').addEventListener(t,e=>{if(e.target.dataset.av)fitText(e.target)}));
$('#aRows').addEventListener('change',e=>{const st=cState(),i=e.target.dataset.au;if(i==null)return;st.rows[i].u=e.target.value;
 if(e.target.value==='#')st.rows.splice(+i+1,lineOf(st.rows,+i).parts.length-1);aAct=+i;aRender();$(`[data-au="${i}"]`).focus({preventScroll:true})});
$('#aRows').addEventListener('focusin',e=>{const i=e.target.dataset.av??e.target.dataset.au;if(i==null)return;aAct=+i;$$('#aRows .apart').forEach((r,j)=>r.classList.toggle('act',j===aAct))});
$('#aRows').addEventListener('keydown',e=>{const i=e.target.dataset.av;if(i==null)return;aAct=+i;const k=e.key,m=OPK[k];
 if(m&&!(k==='-'&&e.target.value.trim()==='')){e.preventDefault();aOp(m)}
 else if(k==='Enter'||k==='='){e.preventDefault();aEq()}
 else if(k==='Escape'){e.preventDefault();$('#aPad [data-k="c"]').click()}
 else if(k==='Backspace'&&e.target.value===''){e.preventDefault();aBack()}});
$('#aRows').addEventListener('click',e=>{const st=cState(),o=e.target.closest('[data-ao]'),d=e.target.closest('[data-ad]'),j=e.target.closest('[data-aj]');
 if(o){const r=st.rows[o.dataset.ao],order=['+','-','*','/'];r.p=order[(order.indexOf(r.p)+1)%4];if((r.p==='*'||r.p==='/')&&lineOf(st.rows,+o.dataset.ao).parts.length===1)r.u='#';else if(r.p==='+'&&r.u==='#')r.u=lastUnits(st)[0];aAct=+o.dataset.ao;aRender()}
 else if(j){const i=+j.dataset.aj;aAct=i+1;st.rows.splice(aAct,0,{p:'+',v:'',u:SMALLER[st.rows[i].u],j:true});aRender(true)}
 else if(d){const l=lineOf(st.rows,+d.dataset.ad);st.rows.splice(l.at,l.parts.length);if(!st.rows.length)st.rows.push({p:'+',v:'',u:st.to});aAct=Math.min(aAct,st.rows.length-1);aRender()}});
$('#aPad').innerHTML=[['7'],['8'],['9'],['÷','/','o'],['4'],['5'],['6'],['×','*','o'],['1'],['2'],['3'],['−','-','o'],['±','neg'],['0'],['.'],['+','+','o'],['C','c'],['CE','ce'],['⌫','bs'],['=','=','eq']].map(([l,k,c])=>`<button class="k ${c==='eq'?'eq':c==='o'?'':(/^[\d.]$/.test(l)?'n':'')}" data-k="${k||l}">${l}</button>`).join('');
onKeys('#aPad',k=>{const st=cState();
 if(['+','-','*','/'].includes(k))return aOp(k);if(k==='=')return aEq();
 if(k==='c'){st.rows=freshLine('+',lastUnits(st));aAct=0;$('#aLast').innerHTML='&nbsp;';return aRender(true)}
 const r=st.rows[aAct];if(!r)return;if(k==='bs'&&r.v==='')return aBack();
 const v=padEdit(r.v,k);if(v===null)return;r.v=v;
 const el=$(`[data-av="${aAct}"]`);if(el)el.value=v;aCalc()});
$('#aUnit').onchange=aCalc;

/* ---------- SMART ADD ---------- */
const smIn=$('#smIn');
function smartRun(){const t=smIn.value.trim(),o=$('#smOut');store.set('smart',smIn.value);
 if(!t){o.innerHTML='<p class="muted">Type a sum above. The answer shows here as you type.</p>';return}
 const r=smart(t),units=r.cat?CATS[r.cat].u.filter(u=>u.id!==r.to):[];
 if(r.err){o.innerHTML=`<span class="kind">${esc(r.kind)}</span><p class="muted" style="font-size:16px">${esc(r.err)}</p>`;return}
 o.innerHTML=`<span class="kind">${esc(r.kind)}</span><div class="big" id="smMain">${esc(r.main)}</div>${r.sub?`<div class="muted">${esc(r.sub)}</div>`:''}<ul class="steps">${r.steps.map((s,i)=>`<li style="animation-delay:${i*40}ms">${s}</li>`).join('')}</ul>${units.length?`<div class="muted small">Show the answer in</div><div class="opts">${pinSort(r.cat,units,u=>u.id).slice(0,Math.max(14,pinList(r.cat).length)).map(u=>{const on=isPin(r.cat,u.id);return `<button class="chip${on?' on':''}" data-su="${esc(u.id)}" title="${esc(u.name)}">${on?'★ ':''}${fmt(conv(r.val,r.cat,r.to,u.id),{sig:10})} ${esc(u.sym)}</button>`}).join('')}</div>`:''}`;
 o._r=r;
}
$('#smOut').onclick=e=>{const b=e.target.closest('[data-su]');if(!b)return;const{cat,body}=$('#smOut')._r,u=uget(cat,b.dataset.su);smIn.value=body+' in '+(u.al.find(a=>/^[a-z0-9²³°$₹€£¥\/µ]{1,6}$/i.test(a))||u.id);smartRun()};
document.addEventListener('dblclick',e=>{if(e.target.id==='smMain')copy(e.target.textContent)});
$('#smEx').onclick=e=>{const b=e.target.closest('button');if(b){smIn.value=b.textContent;smartRun();smIn.focus()}};
smIn.addEventListener('input',smartRun);smIn.value=store.get('smart','5 ft + 30 cm + 2 in');

/* ---------- SETTINGS ---------- */
const SEGS=[['#stTheme','theme'],['#stGrp','group'],['#stDo','dateOrder']],CHECKS=[['#stBg','bg'],['#stMo','motion'],['#stSnd','sound'],['#stHap','haptic']];
function applySet(){const[a1,a2]=ACC[set.accent]||ACC.aurora;const r=document.body.style;r.setProperty('--a1',a1);r.setProperty('--a2',a2);r.setProperty('--glow',set.glow/100);
 Object.assign(OPT,{group:set.group,dec:set.dec,dateOrder:set.dateOrder});
 const light=isLight(set.theme);$('meta[name="theme-color"]').content=light?'#edf1f8':'#070a14';
 document.body.classList.toggle('light',light);document.body.classList.toggle('nobg',!set.bg);document.body.classList.toggle('nomo',!set.motion);
 $('#stAcc').innerHTML=Object.entries(ACC).map(([k,[x,y]])=>`<button data-acc="${k}" class="${k===set.accent?'on':''}" style="background:linear-gradient(135deg,${x},${y});box-shadow:0 0 16px ${x}" aria-label="${k} colours"></button>`).join('');
 SEGS.forEach(([s,k])=>segOn(s+' button',b=>b.dataset.v===set[k]));
 $('#stGlow').value=set.glow;$('#stDec').value=set.dec;CHECKS.forEach(([s,k])=>$(s).checked=set[k]);
 gList();if(cur==='graphing')gDraw();
}
/* every number on the page follows the settings */
function showAll(){applySet();sRender();renderHist();xLive();pLive();if(CC){cCalc();aCalc()}smartRun();if(cur==='date')dateRun()}
function setS(k,v){set[k]=v;saveSet();showAll()}
$('#stAcc').onclick=e=>{const b=e.target.closest('[data-acc]');if(b)setS('accent',b.dataset.acc)};
SEGS.forEach(([s,k])=>$(s).onclick=e=>{const b=e.target.closest('[data-v]');if(b)setS(k,b.dataset.v)});
$('#stGlow').oninput=e=>{set.glow=+e.target.value;saveSet();applySet()};
CHECKS.forEach(([s,k])=>$(s).onchange=e=>setS(k,e.target.checked));
$('#stDec').onchange=e=>setS('dec',e.target.value);
$('#stClrH').onclick=()=>{setHist([]);toast('History cleared')};
$('#stClrM').onclick=()=>{setMem([]);toast('Memory cleared')};
$('#stReset').onclick=()=>{set={...DEF};saveSet();showAll();toast('Settings reset')};
matchMedia('(prefers-color-scheme: light)').addEventListener('change',applySet);
function useRates(rates,src,time){RATES=rates;RATE_SRC=src;RATE_T=time;store.set('rates',rates);store.set('ratesSrc',src);store.set('ratesT',time);setRates(rates);rateUI();if(CC==='currency')convOpen('currency');smartRun()}
function rateUI(){$('#stRateS').textContent=rateNote();$('#stRates').innerHTML=Object.keys(CURN).filter(c=>c!=='USD').map(c=>`<label>${c}<input class="in" data-rc="${c}" value="${+(+RATES[c]).toPrecision(8)}" inputmode="decimal" aria-label="${esc(CURN[c])} per US dollar"></label>`).join('')}
$('#stRates').addEventListener('change',e=>{const c=e.target.dataset.rc,v=parseFloat(e.target.value);if(!c)return;if(v>0){useRates({...RATES,[c]:v},'custom',RATE_T);toast(c+' rate saved')}else e.target.value=RATES[c]});
$('#stRateR').onclick=()=>{useRates({...BUILTIN},'built-in',0);toast('Built-in rates restored')};
async function fetchRates(manual){$('#stRateS').textContent='Updating…';
 try{const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),7000);const r=await fetch('https://open.er-api.com/v6/latest/USD',{signal:ctl.signal});clearTimeout(to);const j=await r.json();if(j.result!=='success'||!j.rates)throw 0;
  useRates(Object.fromEntries(Object.keys(CURN).map(c=>[c,j.rates[c]||RATES[c]])),'live',Date.now());if(manual)toast('Live rates updated')}
 catch(e){rateUI();if(manual)toast("Couldn't reach the rates service, using saved rates")}}
$('#stRateU').onclick=()=>fetchRates(true);

/* ---------- info dialog ---------- */
const info=$('#info'),infoX=$('.infox');let infoFrom=null;
const infoOpen=()=>info.classList.contains('on');
function setInfo(on){info.classList.toggle('on',on);['header','#views','footer'].forEach(q=>$(q).inert=on);(on?lockPage:unlockPage)('info')}
function openInfo(){replay($('#infoBtn'),'spin');infoFrom=document.activeElement;setInfo(true);infoX.classList.remove('x');painted(()=>infoX.classList.add('x'));setTimeout(()=>infoX.focus(),30)}
function closeInfo(){if(info.classList.contains('closing'))return;infoX.classList.remove('x');info.classList.add('closing');
 setTimeout(()=>{info.classList.remove('closing');setInfo(false);(infoFrom||$('#infoBtn')).focus()},matchMedia('(prefers-reduced-motion: reduce)').matches?0:260)}
$('#infoBtn').onclick=openInfo;info.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeInfo()});
/* ---------- keyboard ---------- */
const typing=t=>t&&(t.tagName==='INPUT'&&!['checkbox','range'].includes(t.type)||t.tagName==='SELECT'||t.tagName==='TEXTAREA');
const OPK={'+':'+','-':'-','*':'*','x':'*','X':'*','/':'/'};
const STDK={'Enter':'=','=':'=','Backspace':'bs','Escape':'c','Delete':'ce','%':'pct','r':'inv','R':'inv','q':'sq','Q':'sq','@':'sqrt','F9':'neg',...OPK};
const SCIK={Enter:'=','=':'=',Backspace:'bs',Escape:'c','^':'pow','!':'fact','+':'+','-':'-','*':'*','/':'/','(':'(',')':')','.':'.',',':','};
const PRGK={Enter:'=','=':'=',Backspace:'bs',Escape:'c','+':' + ','-':' − ','*':' × ','/':' ÷ ','%':' % ','(':'(',')':')','~':'~','<':' << ','>':' >> '};
const PRGB={'&':' AND ','|':' OR ','^':' XOR '};
const CALK={Enter:'=','=':'=',Backspace:'bs',Escape:'c',Delete:'ce',...OPK};
const q=(box,k)=>`${box} [data-k="${k.replace(/"/g,'\\"')}"]`;
function keyButton(e){const k=e.key,t=e.target;
 if(cur==='standard'){if(typing(t))return null;const c=/^[\d.]$/.test(k)?k:STDK[k];return c?q('#sPad',c):null}
 if(cur==='scientific'){if(typing(t)&&t!==xIn)return null;const c=/^\d$/.test(k)?k:SCIK[k];return c?q('#xPad',c):null}
 if(cur==='programmer'){if(typing(t)&&t!==pIn)return null;if(/^[0-9a-f]$/i.test(k))return q('#pPad',k.toUpperCase());if(PRGB[k])return q('#pBit',PRGB[k]);return PRGK[k]?q('#pPad',PRGK[k]):null}
 if(CATS[cur]){if(cTab==='conv'){if(typing(t)&&t.id!=='cvA'&&t.id!=='cvB')return null;const c=/^[\d.]$/.test(k)?k:{Backspace:'bs',Delete:'ce'}[k];return c?q('#cPad',c):null}
  if(typing(t)&&t.dataset.av==null)return null;const c=/^[\d.]$/.test(k)?k:CALK[k];return c?q('#aPad',c):null}
 return null}
addEventListener('keydown',e=>{
 if(infoOpen()){if(e.key==='Escape'){e.preventDefault();closeInfo()}return}
 if(e.altKey&&/^[1-7]$/.test(e.key)){e.preventDefault();setMode(['smart','standard','scientific','graphing','programmer','i8085','date'][e.key-1]);return}
 if(e.key==='Escape'&&nav.classList.contains('on')){closeNav();$('#menuBtn').focus();return}
 if(e.ctrlKey||e.metaKey||e.altKey||nav.classList.contains('on'))return;
 /* Enter on a focused link or button (other than a keypad key) presses that, not = */
 const on=e.target.closest?.('a,button,summary');if(e.key==='Enter'&&on&&!on.classList.contains('k'))return;
 const sel=keyButton(e),btn=sel&&document.querySelector(sel);if(btn)flash(btn);
 if(typing(e.target))return;
 if(cur==='standard'){const c=/^[\d.]$/.test(e.key)?e.key:STDK[e.key];if(c){e.preventDefault();sPress(c)}}
 else if(cur==='scientific'&&(e.key.length===1||e.key==='Backspace')){xIn.focus()}
 else if(cur==='programmer'&&(e.key.length===1||e.key==='Backspace')){pIn.focus()}
 else if(cur==='smart'&&e.key.length===1){smIn.focus()}
 else if(CATS[cur]&&btn){e.preventDefault();btn.click()}
 else if(CATS[cur]&&e.key.length===1&&cTab==='conv')$('#cv'+cAct).focus()
});
// typing directly in a field: show it on the display with a small tick
$('#aRows').addEventListener('keydown',e=>{if(e.target.dataset.av!=null&&(/^[\d.]$/.test(e.key)||e.key==='Backspace'))setTimeout(()=>tick(e.target),0)});
[[xIn,'#xPrev'],[pIn,'#pPrev'],[$('#cvA'),'#cvA'],[$('#cvB'),'#cvB']].forEach(([inp,sel])=>inp.addEventListener('keydown',e=>{if(e.key.length===1||e.key==='Backspace')setTimeout(()=>tick($(sel)),0)}));

/* ---------- boot ---------- */
const DATE_IDS=['dA','dB','dS','dY','dM','dW','dD'];
function snapState(){return{mode:cur,std:{...S},x:xIn.value,p:pIn.value,pb:P.base,pw:P.bits,pv:!$('#pBits').hidden,sm:smIn.value,dates:DATE_IDS.map(id=>$('#'+id).value),dt:dTab,dinc:$('#dInc').checked,dbiz:$('#dBiz').checked,dop:$('#dOp .on').dataset.op,ct:cTab,g:{cx:G.cx,cy:G.cy,sc:G.sc},fe:XFE}}
let sT=0;const saveState=()=>{clearTimeout(sT);sT=setTimeout(()=>store.set('state',snapState()),300)};
['input','change','click','keyup','pointerup','wheel'].forEach(t=>addEventListener(t,saveState,{capture:true,passive:true}));
addEventListener('pagehide',()=>{store.set('state',snapState());flush()});
function storeUI(){$('#stStore').textContent=store.ok()?`Saved automatically in this browser (${Math.max(1,Math.round(store.size()/1024))} KB). It all loads back next time: settings, last mode, your work, history, memory and currency rates.`:"This browser isn't letting the page save data, so settings reset when you close it."}
$('#stWipe').onclick=()=>{store.clear();store.set=()=>{};toast('All saved data deleted');setTimeout(()=>location.reload(),900)};
function start(){const d=store.get('state',{}),page=document.documentElement.dataset.mode;
 if(d.pb&&BASES[d.pb])P.base=d.pb;if(d.pw&&[8,16,32,64].includes(d.pw)){P.bits=d.pw;$('#pWord').textContent=WORD[P.bits]}pDigits();
 if(d.pv){$('#pBits').hidden=false;$('#pKeys').hidden=true;$('#pView').classList.add('on')}
 if(d.fe){XFE=true;xBuild()}
 if(d.dt==='add'){dTab='add';segOn('#dTabs button',x=>x.dataset.dt==='add');$('#dDiff').hidden=true;$('#dAdd').hidden=false}
 if(d.dinc!=null)$('#dInc').checked=d.dinc;if(d.dbiz!=null)$('#dBiz').checked=d.dbiz;
 if(d.dop)segOn('#dOp button',x=>x.dataset.op===String(d.dop));
 if(d.ct==='add'){cTab='add';segOn('#cTabs button',x=>x.dataset.ct==='add');$('#cConv').hidden=true;$('#cAdd').hidden=false}
 if(d.g&&isFinite(d.g.sc))Object.assign(G,{cx:+d.g.cx||0,cy:+d.g.cy||0,sc:Math.min(5e5,Math.max(.002,+d.g.sc))});
 if(d.std)Object.assign(S,d.std);
 if(d.x!=null)xIn.value=d.x;if(d.p!=null)pIn.value=d.p;if(d.sm!=null)smIn.value=d.sm;
 if(d.dates)DATE_IDS.forEach((id,i)=>{if(d.dates[i]!=null)$('#'+id).value=d.dates[i]});
 showAll();rateUI();
 const first=!store.get('visited',false);store.set('visited',true);
 setMode(location.hash==='#settings'?'settings':page||d.mode||'standard');history.replaceState({mode:cur},'');
 if(first&&!page)setTimeout(openNav,350);
 if(navigator.onLine!==false&&Date.now()-RATE_T>6*3600e3&&RATE_SRC!=='custom')fetchRates(false);
}
start();
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>{navigator.serviceWorker.register(new URL('sw.js',ROOT)).catch(()=>{})});
}
