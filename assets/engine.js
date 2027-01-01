/* All in One Calculator: calculation engine.
   Pure logic with no access to the page. The app, the build script and the tests all use this one copy. */
const Calc=(()=>{
'use strict';
/* shared state: OPT follows Settings and starts with the site's defaults, ENV follows the scientific calculator */
const OPT={group:'indian',dec:'6',dateOrder:'dmy'};
const ENV={ang:'deg',ans:0};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- number formatting ---------- */
const clean=n=>n===0?0:Number.isSafeInteger(n)?n:+n.toPrecision(15);
const num=s=>parseFloat(s);
const plain=n=>String(n);
/* sums that differ only by rounding noise (0.1 + 0.2 − 0.3) come out as exactly 0 */
const add=(a,b)=>{const r=a+b;return Number.isInteger(a)&&Number.isInteger(b)||Math.abs(r)>=Math.max(Math.abs(a),Math.abs(b))*9e-16||!isFinite(r)?r:0};
function groupInt(s){if(OPT.group==='none'||s.length<=3)return s;return OPT.group==='indian'?s.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+s.slice(-3):s.replace(/\B(?=(\d{3})+(?!\d))/g,',')}
function fmt(n,o={}){
 if(typeof n!=='number')return String(n);
 if(Number.isNaN(n))return 'Result is undefined';
 if(!isFinite(n))return n>0?'∞':'−∞';
 n=clean(o.sig?+n.toPrecision(o.sig):n);
 const a=Math.abs(n),limit=o.dec||OPT.dec,dec=limit==='auto'?null:+limit;
 /* below this a fixed number of decimals would lose most of the answer or show it as 0, so 1 nm in metres is 1e−9 */
 const tiny=dec==null?1e-9:Math.max(.5*10**-dec,Math.min(10**(2-dec),1e-4));
 if(o.sci||(a!==0&&(a>=1e16||a<tiny)))return n.toExponential(dec??10).replace(/\.?0+e/,'e').replace(/-/g,'−');
 /* toFixed would add rounding noise to a big number: 12345678912345.6 as …345.599609 */
 const p=String(n);
 let s=dec==null?(a<1e-6?n.toFixed(20):p):a>=1&&(p.split('.')[1]||'').length<=dec?p:n.toFixed(dec);
 if(s.includes('.'))s=s.replace(/\.?0+$/,'');
 const neg=n<0&&/[1-9]/.test(s),[i,f]=s.replace('-','').split('.');
 return (neg?'−':'')+groupInt(i)+(f?'.'+f:'');
}
/* a number while it is being typed: keeps a trailing point and zeros */
function fmtTyped(s){const neg=s[0]==='-'?'−':'';if(neg)s=s.slice(1);if(/e/i.test(s))return neg+s;const[i,f]=s.split('.');return neg+groupInt(i)+(f==null?'':'.'+f)}
/* a number that goes back into an input box */
const fmtPlain=n=>isFinite(n)?fmt(n).replace(/,/g,'').replace(/−/g,'-'):'';

/* ---------- expression engine ---------- */
const HALF={deg:180,grad:200};
const tr=x=>{const h=HALF[ENV.ang];return h?(x%(2*h))*Math.PI/h:x};
const itr=x=>{const h=HALF[ENV.ang];return h?x*h/Math.PI:x};
function gamma(z){if(Number.isInteger(z)&&z<=0)return NaN;if(z<.5)return Math.PI/(Math.sin(Math.PI*z)*gamma(1-z));z-=1;const g=7,c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];let x=c[0];for(let i=1;i<g+2;i++)x+=c[i]/(z+i);const t=z+g+.5;return Math.sqrt(2*Math.PI)*Math.pow(t,z+.5)*Math.exp(-t)*x}
function fact(n){if(!Number.isInteger(n))return gamma(n+1);if(n<0)return NaN;if(n>170)return Infinity;let r=1;for(let i=2;i<=n;i++)r*=i;return r}
const counts=(n,r)=>Number.isInteger(n)&&Number.isInteger(r);
function npr(n,r){if(!counts(n,r))return fact(n)/fact(n-r);if(n<0||r<0)return NaN;if(r>n)return 0;let p=1;for(let i=0;i<r&&isFinite(p);i++)p*=n-i;return p}
function ncr(n,r){if(!counts(n,r))return fact(n)/(fact(r)*fact(n-r));if(n<0||r<0)return NaN;if(r>n)return 0;r=Math.min(r,n-r);let c=1;for(let i=1;i<=r&&isFinite(c);i++)c=c*(n-r+i)/i;return Math.round(c)}
const snap=(v,r)=>Math.abs(v)<=Math.abs(r)*2.3e-16?0:v;
const inv=v=>v===0?NaN:1/v;
const FN={
 sin:x=>{const r=tr(x);return snap(Math.sin(r),r)},cos:x=>{const r=tr(x);return snap(Math.cos(r),r)},tan:x=>{const r=tr(x);return FN.cos(x)===0?NaN:snap(Math.tan(r),r)},
 sec:x=>inv(FN.cos(x)),csc:x=>inv(FN.sin(x)),cot:x=>FN.cos(x)*inv(FN.sin(x)),
 asin:x=>itr(Math.asin(x)),acos:x=>itr(Math.acos(x)),atan:x=>itr(Math.atan(x)),asec:x=>itr(Math.acos(1/x)),acsc:x=>itr(Math.asin(1/x)),acot:x=>itr(Math.atan(1/x)),
 sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,sech:x=>1/Math.cosh(x),csch:x=>inv(Math.sinh(x)),coth:x=>inv(Math.tanh(x)),
 asinh:Math.asinh,acosh:Math.acosh,atanh:Math.atanh,asech:x=>Math.acosh(1/x),acsch:x=>Math.asinh(inv(x)),acoth:x=>Math.atanh(1/x),
 ln:Math.log,log:(x,b)=>b===undefined?Math.log10(x):Math.log(x)/Math.log(b),log2:Math.log2,log10:Math.log10,
 sqrt:Math.sqrt,cbrt:Math.cbrt,root:(x,n)=>x<0&&n%2===1?-Math.pow(-x,1/n):Math.pow(x,1/n),
 abs:Math.abs,floor:Math.floor,ceil:Math.ceil,round:Math.round,trunc:Math.trunc,sign:Math.sign,exp:Math.exp,
 fact,gamma,min:Math.min,max:Math.max,rand:()=>Math.random(),ncr,npr,mod:(a,b)=>a%b
};
const MULTI=new Set(['log','root','min','max','ncr','npr','mod']);
const CONST={pi:Math.PI,e:Math.E,tau:2*Math.PI,phi:(1+Math.sqrt(5))/2};
const NAMES=[...Object.keys(FN),...Object.keys(CONST),'ans','x'].sort((a,b)=>b.length-a.length);
function splitId(id,vars){const out=[];let s=id;while(s){const n=NAMES.find(k=>s.startsWith(k)&&(k!=='x'||vars.includes('x')))||vars.find(v=>s.startsWith(v));if(!n)return null;out.push(n);s=s.slice(n.length)}return out}
function tokenize(src,vars){
 const s=src.replace(/\*\*/g,'^').replace(/[×✕·]/g,'*').replace(/÷/g,'/').replace(/[−–]/g,'-').replace(/π/g,' pi ').replace(/τ/g,' tau ').replace(/ℯ/g,' e ').replace(/√/g,' sqrt ').replace(/∛/g,' cbrt ').replace(/²/g,'^2').replace(/³/g,'^3');
 const t=[],par=[];let i=0;/* par: for each open bracket, true when commas separate values, as in max(1,200) */
 while(i<s.length){const c=s[i];if(/\s/.test(c)){i++;continue}
  const rest=s.slice(i);let m;
  if(!par.at(-1)&&(m=/^\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)(?:\.\d*)?/.exec(rest))){t.push({t:'n',v:num(m[0].replace(/,/g,''))});i+=m[0].length;continue}
  if(m=/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest)){t.push({t:'n',v:num(m[0])});i+=m[0].length;continue}
  if(m=/^[a-z_][a-z0-9_]*/i.exec(rest)){const id=m[0].toLowerCase();i+=id.length;
   if(id in FN||id in CONST||id==='ans'||vars.includes(id)){t.push({t:'id',v:id});continue}
   const sp=splitId(id,vars);if(!sp)throw Error('Unknown name "'+m[0]+'"');sp.forEach(v=>t.push({t:'id',v}));continue}
  if('+-*/^%!(),|'.includes(c)){if(c==='(')par.push(t.length>0&&MULTI.has(t.at(-1).v));if(c===')')par.pop();t.push({t:'op',v:c});i++;continue}
  throw Error('Unexpected "'+c+'"')}
 return t;
}
function compile(src,vars=[]){
 const T=tokenize(src,vars);let p=0;if(!T.length)throw Error('Empty');
 const isOp=v=>T[p]&&T[p].t==='op'&&T[p].v===v;
 const startsPrim=(k=T[p])=>k&&(k.t==='n'||(k.t==='id'&&k.v!=='mod')||(k.t==='op'&&k.v==='('));
 function expr(){let a=term();while(isOp('+')||isOp('-')){const o=T[p++].v,b=term(),A=a;a=o==='+'?e=>add(A(e),b(e)):e=>add(A(e),-b(e))}return a}
 function term(){let a=unary();for(;;){const A=a;
  if(isOp('*')){p++;const b=unary();a=e=>A(e)*b(e)}
  else if(isOp('/')){p++;const b=unary();a=e=>A(e)/b(e)}
  else if(isOp('%')||(T[p]&&T[p].t==='id'&&T[p].v==='mod')){p++;const b=unary();a=e=>A(e)%b(e)}
  else if(startsPrim()){const b=power();a=e=>A(e)*b(e)}
  else break}return a}
 function unary(){if(isOp('-')){p++;const a=unary();return e=>-a(e)}if(isOp('+')){p++;return unary()}return power()}
 function power(){const a=postfix();if(isOp('^')){p++;const b=unary();return e=>Math.pow(a(e),b(e))}return a}
 function postfix(){let a=primary();for(;;){const A=a;
  if(isOp('!')){p++;a=e=>fact(A(e))}
  else if(isOp('%')&&!startsPrim(T[p+1])){p++;a=e=>A(e)/100}
  else break}return a}
 function primary(){const k=T[p++];if(!k)throw Error('Incomplete');
  if(k.t==='n'){const v=k.v;return()=>v}
  if(k.t==='op'&&k.v==='('){const a=expr();if(isOp(')'))p++;return a}
  if(k.t==='op'&&k.v==='|'){const a=expr();if(!isOp('|'))throw Error('Missing |');p++;return e=>Math.abs(a(e))}
  if(k.t==='id'){
   if(vars.includes(k.v)){const n=k.v;return e=>e[n]}
   if(k.v in CONST){const v=CONST[k.v];return()=>v}
   if(k.v==='ans')return()=>ENV.ans;
   if(k.v in FN){const f=FN[k.v];let args=[];
    if(isOp('(')){p++;if(!isOp(')')){args.push(expr());while(isOp(',')){p++;args.push(expr())}}if(isOp(')'))p++}
    else if(k.v!=='rand'){args=[power()]}
    if(!args.length&&k.v!=='rand')throw Error('Incomplete');
    if(args.length>1&&!MULTI.has(k.v))throw Error(k.v+' takes one value');
    return e=>f(...args.map(g=>g(e)))}
  }
  throw Error('Syntax error')}
 const r=expr();if(p<T.length)throw Error('Syntax error near "'+(T[p].v)+'"');return r;
}
const evalExpr=s=>compile(s)({});

/* ---------- standard calculator ----------
   entry: what the display shows · fresh: the next digit starts a new number
   wait: an operator was just pressed, so another operator replaces it · done: = was pressed */
const OPS={'+':add,'-':(a,b)=>add(a,-b),'*':(a,b)=>a*b,'/':(a,b)=>a/b};
const OPSYM={'+':'+','-':'−','*':'×','/':'÷'};
const stdNew=()=>({acc:null,op:null,entry:'0',expr:'',fresh:true,wait:false,done:false,lastOp:null,lastB:null,err:false});
const stdPending=S=>S.op?fmt(S.acc)+' '+OPSYM[S.op]:'';
function stdCalc(a,op,b){if(op==='/'&&b===0)throw Error(a===0?'Result is undefined':'Cannot divide by zero');return OPS[op](a,b)}
/* put a value from memory or history on the display */
function stdSet(S,v){if(S.err||S.done)Object.assign(S,stdNew());Object.assign(S,{entry:plain(v),fresh:true,wait:false,expr:stdPending(S)})}
const UNARY={
 sq:v=>[v*v,`sqr(${fmt(v)})`],
 sqrt:v=>{if(v<0)throw Error('Invalid input');return[Math.sqrt(v),`√(${fmt(v)})`]},
 inv:v=>{if(v===0)throw Error('Cannot divide by zero');return[1/v,`1/(${fmt(v)})`]},
 pct:(v,S)=>{const r=S.op==='+'||S.op==='-'?S.acc*v/100:v/100;return[r,fmt(r)]}
};
/* press one key; gives back {ex,v} when = finishes a sum */
function stdPress(S,k){
 if(S.err)Object.assign(S,stdNew());
 try{
  const v=num(S.entry);
  if(/^[\d.]$/.test(k)){
   if(S.fresh){if(S.done)Object.assign(S,{done:false,expr:''});else S.expr=stdPending(S);S.entry=k==='.'?'0.':k;S.fresh=false;S.wait=false}
   else if(k==='.'?S.entry.includes('.'):S.entry.replace(/[-.]/g,'').length>=15)return null;
   else S.entry=S.entry==='0'&&k!=='.'?k:S.entry+k;
  }else if(OPS[k]){
   if(!S.op)S.acc=v;else if(!S.wait)S.acc=stdCalc(S.acc,S.op,v);
   Object.assign(S,{op:k,done:false,fresh:true,wait:true,entry:plain(S.acc)});S.expr=stdPending(S);
  }else if(k==='='){
   const again=!S.op&&S.done&&S.lastOp;
   if(!S.op&&!again){S.expr=fmtTyped(S.entry)+' =';S.done=S.fresh=true;return null}
   const[a,op,b]=again?[v,S.lastOp,S.lastB]:[S.acc,S.op,v],r=stdCalc(a,op,b);
   Object.assign(S,stdNew(),{entry:plain(r),expr:`${fmt(a)} ${OPSYM[op]} ${fmt(b)} =`,done:true,lastOp:op,lastB:b});
   return{ex:S.expr,v:r};
  }else if(k==='c')Object.assign(S,stdNew());
  else if(k==='ce'){Object.assign(S,{entry:'0',fresh:true,wait:!!S.op});if(S.done)S.expr=''}
  else if(k==='bs'){if(S.done)S.expr='';else if(!S.fresh){S.entry=S.entry.slice(0,-1);if(!S.entry||S.entry==='-')S.entry='0'}}
  else if(k==='neg'){if(v!==0||S.entry!=='0')S.entry=S.entry[0]==='-'?S.entry.slice(1):'-'+S.entry;S.wait=false;if(S.done)S.expr=`negate(${fmt(v)})`}
  else{const[r,label]=UNARY[k](v,S);Object.assign(S,{entry:plain(r),fresh:true,wait:false,done:false,expr:(stdPending(S)+' '+label).trim()})}
 }catch(e){Object.assign(S,stdNew(),{err:true,entry:e.message})}
 return null;
}

/* ---------- programmer calculator ---------- */
const BASES={16:'HEX',10:'DEC',8:'OCT',2:'BIN'};
const PREC={'|':1,nor:1,'^':2,'&':3,nand:3,'<<':4,'>>':4,'+':5,'-':5,'*':6,'/':6,'%':6};
function progTokens(src,base){const s=src.replace(/×/g,'*').replace(/÷/g,'/').replace(/[−–]/g,'-');const t=[];let i=0;
 const dig={16:/^[0-9a-f]+/i,10:/^\d+/,8:/^[0-7]+/,2:/^[01]+/}[base];const pre={16:'0x',10:'',8:'0o',2:'0b'}[base];
 while(i<s.length){if(/\s/.test(s[i])){i++;continue}const r=s.slice(i);let m;
  if(m=/^(nand|nor|and|or|xor|not|mod|lsh|rsh)(?![a-z0-9])/i.exec(r)){const w=m[1].toLowerCase();t.push({o:{and:'&',or:'|',xor:'^',not:'~',mod:'%',lsh:'<<',rsh:'>>'}[w]||w});i+=w.length;continue}
  if(m=/^(<<|>>)/.exec(r)){t.push({o:m[1]});i+=2;continue}
  if('&|^~+-*/%()'.includes(s[i])){t.push({o:s[i]});i++;continue}
  if(m=dig.exec(r)){t.push({n:BigInt(pre+m[0])});i+=m[0].length;continue}
  throw Error(/[0-9a-f]/i.test(s[i])?`"${s[i]}" isn't a ${BASES[base]} digit`:`Unexpected "${s[i]}"`)}
 return t}
function progApply(o,a,b,mask){switch(o){case'&':return a&b;case'|':return a|b;case'^':return a^b;case'nand':return ~(a&b);case'nor':return ~(a|b);case'+':return a+b;case'-':return a-b;case'*':return a*b;case'/':if(b===0n)throw Error('Cannot divide by zero');return a/b;case'%':if(b===0n)throw Error('Cannot divide by zero');return a%b;case'<<':return a<<(b&mask);case'>>':return a>>(b&mask)}}
function progEval(src,base,bits){const T=progTokens(src,base),wrap=v=>BigInt.asIntN(bits,v);let p=0;if(!T.length)return 0n;
 const un=()=>{const k=T[p++];if(!k)throw Error('Incomplete');if(k.n!=null)return wrap(k.n);
  if(k.o==='-')return wrap(-un());if(k.o==='~')return wrap(~un());if(k.o==='+')return un();
  if(k.o==='('){const v=bin(0);if(T[p]&&T[p].o===')')p++;return v}throw Error('Syntax error')};
 const bin=min=>{let a=un();for(;;){const k=T[p];if(!k||!(k.o in PREC)||PREC[k.o]<min)break;p++;const b=bin(PREC[k.o]+1);a=wrap(progApply(k.o,a,b,BigInt(bits*2-1)))}return a};
 const v=bin(0);if(p<T.length)throw Error('Syntax error');return v}

/* ---------- processors ---------- */
const hx=(v,d)=>v.toString(16).toUpperCase().padStart(d,'0');
const ones=v=>{let c=0;while(v){c+=v&1;v>>>=1}return c};
const par=v=>ones(v&255)%2===0?1:0;
const ARCH={
 '8085':{flags:['S','Z','AC','P','CY'],reg:{S:7,Z:6,AC:4,P:2,CY:0},rw:8,fixed:{},cy:'CY',ac:'AC',rn:'F',ops:[
  ['ADD','ADD r: A = A + r','add',8,2],['ADC','ADC r: A = A + r + CY','adc',8,2],['SUB','SUB r: A = A − r','sub',8,2],['SBB','SBB r: A = A − r − CY','sbb',8,2],['ANA','ANA r: A = A AND r','and',8,2],['ORA','ORA r: A = A OR r','or',8,2],['XRA','XRA r: A = A XOR r','xor',8,2],['CMP','CMP r: compare A with r','cmp',8,2],['INR','INR A: A = A + 1','inc',8,1],['DCR','DCR A: A = A − 1','dec',8,1],['CMA','CMA: A = NOT A','not',8,1],['RLC','RLC: rotate A left','rol',8,1],['RRC','RRC: rotate A right','ror',8,1],['RAL','RAL: rotate A left through CY','rcl',8,1],['RAR','RAR: rotate A right through CY','rcr',8,1],['DAA','DAA: decimal adjust A','daa',8,1],['DAD','DAD rp: HL = HL + rp (16-bit)','add16',16,2],['INX','INX rp: rp = rp + 1 (16-bit)','inx',16,1],['DCX','DCX rp: rp = rp − 1 (16-bit)','dcx',16,1]]},
 '8086':{flags:['OF','SF','ZF','AF','PF','CF'],reg:{OF:11,SF:7,ZF:6,AF:4,PF:2,CF:0},rw:16,fixed:{1:1},cy:'CF',ac:'AF',rn:'FLAGS',ops:[
  ['ADD','ADD AL, r','add',8,2],['ADC','ADC AL, r','adc',8,2],['SUB','SUB AL, r','sub',8,2],['SBB','SBB AL, r','sbb',8,2],['CMP','CMP AL, r','cmp',8,2],['AND','AND AL, r','and',8,2],['OR','OR AL, r','or',8,2],['XOR','XOR AL, r','xor',8,2],['TEST','TEST AL, r','test',8,2],['INC','INC AL','inc',8,1],['DEC','DEC AL','dec',8,1],['NEG','NEG AL','neg',8,1],['NOT','NOT AL','not',8,1],['SHL','SHL AL, 1','shl',8,1],['SHR','SHR AL, 1','shr',8,1],['SAR','SAR AL, 1','sar',8,1],['ROL','ROL AL, 1','rol',8,1],['ROR','ROR AL, 1','ror',8,1],['RCL','RCL AL, 1','rcl',8,1],['RCR','RCR AL, 1','rcr',8,1],['DAA','DAA: decimal adjust AL after add','daa',8,1],['DAS','DAS: decimal adjust AL after subtract','das',8,1],['ADDW','ADD AX, r (16-bit)','add',16,2],['SUBW','SUB AX, r (16-bit)','sub',16,2]]},
 'Z80':{flags:['S','Z','H','P/V','N','C'],reg:{S:7,Z:6,H:4,'P/V':2,N:1,C:0},rw:8,fixed:{},cy:'C',ac:'H',rn:'F',ops:[
  ['ADD','ADD A, r','add',8,2],['ADC','ADC A, r','adc',8,2],['SUB','SUB r','sub',8,2],['SBC','SBC A, r','sbb',8,2],['AND','AND r','and',8,2],['OR','OR r','or',8,2],['XOR','XOR r','xor',8,2],['CP','CP r: compare A with r','cmp',8,2],['INC','INC A','inc',8,1],['DEC','DEC A','dec',8,1],['NEG','NEG: A = 0 − A','neg',8,1],['CPL','CPL: A = NOT A','not',8,1],['DAA','DAA: decimal adjust A','daa',8,1],['RLCA','RLCA: rotate A left','rol',8,1],['RRCA','RRCA: rotate A right','ror',8,1],['RLA','RLA: rotate A left through C','rcl',8,1],['RRA','RRA: rotate A right through C','rcr',8,1],['ADDHL','ADD HL, rr (16-bit)','add16',16,2]]},
 'Generic':{flags:['N','Z','C','V'],reg:{N:3,Z:2,C:1,V:0},rw:4,fixed:{},cy:'C',ac:null,rn:'NZCV',ops:[
  ['ADD','ADD: A + r','add',8,2],['ADC','ADC: A + r + C','adc',8,2],['SUB','SUB: A − r','sub',8,2],['CMP','CMP: compare A with r','cmp',8,2],['AND','AND: A AND r','and',8,2],['OR','OR: A OR r','or',8,2],['XOR','XOR: A XOR r','xor',8,2],['NOT','NOT A','not',8,1],['NEG','NEG: A = 0 − A','neg',8,1],['INC','INC A','inc',8,1],['DEC','DEC A','dec',8,1],['SHL','SHL: shift A left','shl',8,1],['SHR','SHR: shift A right','shr',8,1],['ROL','ROL: rotate A left','rol',8,1],['ROR','ROR: rotate A right','ror',8,1],['ADD16','ADD 16-bit','add',16,2],['SUB16','SUB 16-bit','sub',16,2]]}};
function core(k,w,a,b,cin){const M=w===16?65535:255,msb=w-1,hb=k==='add16'?11:3,lm=(1<<(hb+1))-1;let r=a,C=null,H=null,V=null,sub=false,t=null,ci=0,bi=0;
 switch(k){
  case'add':case'adc':case'add16':ci=k==='adc'?cin:0;t=a+b+ci;r=t&M;C=t>M?1:0;H=((a&lm)+(b&lm)+ci)>lm?1:0;V=((~(a^b))&(a^r))>>msb&1;break;
  case'sub':case'sbb':case'cmp':bi=k==='sbb'?cin:0;t=a-b-bi;r=t&M;C=t<0?1:0;H=((a&lm)-(b&lm)-bi)<0?1:0;V=((a^b)&(a^r))>>msb&1;sub=true;break;
  case'inc':b=1;t=a+1;r=t&M;H=(a&15)===15?1:0;V=a===(M>>1)?1:0;break;
  case'dec':b=1;t=a-1;r=t&M;H=(a&15)===0?1:0;V=a===((M>>1)+1)?1:0;sub=true;break;
  case'neg':t=-a;r=t&M;C=a?1:0;H=(a&15)?1:0;V=a===((M>>1)+1)?1:0;sub=true;break;
  case'and':case'test':r=a&b;break;case'or':r=a|b;break;case'xor':r=a^b;break;case'not':r=(~a)&M;break;
  case'shl':C=a>>msb&1;r=(a<<1)&M;break;case'shr':C=a&1;r=a>>>1;break;case'sar':C=a&1;r=(a>>1)|(a&(1<<msb));break;
  case'rol':C=a>>msb&1;r=((a<<1)|C)&M;break;case'ror':C=a&1;r=(a>>>1)|(C<<msb);break;
  case'rcl':C=a>>msb&1;r=((a<<1)|cin)&M;break;case'rcr':C=a&1;r=(a>>>1)|(cin<<msb);break;
  case'inx':r=(a+1)&M;break;case'dcx':r=(a-1)&M;break}
 return{r,C,H,V,sub,b,t,ci,bi,M,msb,hb}}
function exec(ARC,k,w,a,b,cy=0,ac=0,nIn=0){const c=core(k,w,a,b,cy),A=ARCH[ARC],F={},msb=w-1;let r=c.r,note='';
 const set=(n,v,txt,st='set')=>{F[n]={v,st,txt}};const keep=(...ns)=>ns.forEach(n=>{if(!F[n])F[n]={v:null,st:'keep'}});const undef=(...ns)=>ns.forEach(n=>F[n]={v:null,st:'undef'});
 const S=()=>r>>msb&1,Z=()=>r===0?1:0,P=()=>par(r);
 const arith=['add','adc','add16','sub','sbb','cmp','inc','dec','neg'].includes(k),logic=['and','or','xor','test'].includes(k),rot=['rol','ror','rcl','rcr'].includes(k),sh=['shl','shr','sar'].includes(k);
 if(k==='daa'||k==='das'){
  if(ARC==='8085'){let t=a,H=0,C=cy;if((t&15)>9||ac){H=((t&15)+6)>15?1:0;t+=6}if(((t>>4)&15)>9||cy||t>255){t+=0x60;C=1}r=t&255;set('S',S());set('Z',Z());set('AC',H,'d-aux');set('P',P());set('CY',C,'d-carry');note='Use DAA right after ADD or ADC on BCD numbers.'}
  else if(ARC==='8086'){let t=a,AF=0,CF=0;if(k==='daa'){if((a&15)>9||ac){t+=6;AF=1}if(a>0x99||cy){t+=0x60;CF=1}}else{if((a&15)>9||ac){t-=6;AF=1;if(t<0)CF=1}if(a>0x99||cy){t-=0x60;CF=1}}r=t&255;set('SF',S());set('ZF',Z());set('AF',AF,'d-aux');set('PF',P());set('CF',CF,'d-carry');undef('OF');note=k==='daa'?'Use DAA right after ADD or ADC on packed BCD in AL.':'Use DAS right after SUB or SBB on packed BCD in AL.'}
  else{let corr=0,C=cy;if(ac||(a&15)>9)corr|=6;if(cy||a>0x99){corr|=0x60;C=1}r=(nIn?a-corr:a+corr)&255;const H=nIn?(ac&&(a&15)<6?1:0):((a&15)>9?1:0);set('S',S());set('Z',Z());set('H',H,'d-aux');set('P/V',P(),'parity');keep('N');set('C',C,'d-carry');note='The Z80 DAA reads N, so it fixes the result after an add or a subtract.'}
  return{r,F,note,c}}
 if(ARC==='8085'){
  if(arith&&k!=='add16'){let AC=c.H;if(c.sub&&k!=='dec'){const nb=(~(k==='neg'?a:b))&15,aa=k==='neg'?0:a&15;AC=(aa+nb+(1-(k==='sbb'?cy:0)))>15?1:0}if(k==='dec')AC=(a&15)!==0?1:0;
   set('S',S());set('Z',Z());set('AC',AC,c.sub?'aux85':'');set('P',P());if(k==='inc'||k==='dec')keep('CY');else set('CY',c.C)}
  else if(logic){set('S',S());set('Z',Z());set('AC',k==='and'?1:0,k==='and'?'ana85':'clr-logic');set('P',P());set('CY',0,'clr-logic')}
  else if(rot||k==='add16'){set('CY',c.C);keep('S','Z','AC','P')}
  else keep('S','Z','AC','P','CY')}
 else if(ARC==='8086'){
  if(arith){set('OF',c.V);set('SF',S());set('ZF',Z());set('AF',c.H);set('PF',P());if(k==='inc'||k==='dec')keep('CF');else set('CF',c.C)}
  else if(logic){set('OF',0,'clr-logic');set('SF',S());set('ZF',Z());undef('AF');set('PF',P());set('CF',0,'clr-logic')}
  else if(sh){set('CF',c.C);set('OF',k==='shl'?(S()^c.C):k==='shr'?(a>>msb&1):0,'of-shift');set('SF',S());set('ZF',Z());set('PF',P());undef('AF')}
  else if(rot){set('CF',c.C);const m=r>>msb&1,m2=r>>(msb-1)&1;set('OF',(k==='rol'||k==='rcl')?(m^c.C):(m^m2),'of-shift');keep('SF','ZF','AF','PF')}
  else keep('OF','SF','ZF','AF','PF','CF')}
 else if(ARC==='Z80'){
  if(k==='add16'){set('C',c.C);set('H',c.H);set('N',0,'n0');keep('S','Z','P/V')}
  else if(arith){set('S',S());set('Z',Z());set('H',c.H);set('P/V',c.V,'overflow');set('N',c.sub?1:0,c.sub?'n1':'n0');if(k==='inc'||k==='dec')keep('C');else set('C',c.C)}
  else if(logic){set('S',S());set('Z',Z());set('H',k==='and'?1:0,k==='and'?'h-and':'h-or');set('P/V',P(),'parity');set('N',0,'n0');set('C',0,'clr-logic')}
  else if(k==='not'){set('H',1,'h-cpl');set('N',1,'n-cpl');keep('S','Z','P/V','C')}
  else if(rot){set('C',c.C);set('H',0,'h-rot');set('N',0,'n0');keep('S','Z','P/V')}
  else keep('S','Z','H','P/V','N','C')}
 else{
  if(arith){set('N',S());set('Z',Z());if(k==='inc'||k==='dec')keep('C');else set('C',c.C);set('V',c.V)}
  else if(logic||k==='not'){set('N',S());set('Z',Z());if(logic){set('C',0,'clr-logic');set('V',0,'clr-logic')}else keep('C','V')}
  else if(sh||rot){set('N',S());set('Z',Z());set('C',c.C);keep('V')}
  else keep('N','Z','C','V')}
 if(k==='cmp')note='Only the flags change. A keeps its value.';if(k==='test')note='TEST works like AND but keeps AL. Only the flags change.';
 return{r,F,note,c}}

/* ---------- dates (UTC timestamps) ---------- */
const DAY=864e5;
const utc=(y,m,d)=>new Date(0).setUTCFullYear(y,m,d);
const dim=(y,m)=>new Date(utc(y,m+1,0)).getUTCDate();
const todayU=()=>{const n=new Date();return utc(n.getFullYear(),n.getMonth(),n.getDate())};
const iso=t=>new Date(t).toISOString().slice(0,10);
const realDate=(y,m,d)=>m>=0&&m<12&&d>=1&&d<=dim(y,m)?utc(y,m,d):NaN;
const fromIso=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);return m?utc(+m[1],m[2]-1,+m[3]):null};
const dateText=(t,len,o={weekday:len,day:'numeric',month:len,year:'numeric'})=>new Date(t).toLocaleDateString('en-GB',{...o,timeZone:'UTC'});
const dfmt=t=>dateText(t,'long'),dshort=t=>dateText(t,'short'),monthName=t=>dateText(t,'',{month:'long',year:'numeric'});
function addYMD(t,y,m,d){const D=new Date(t),n=D.getUTCFullYear()*12+D.getUTCMonth()+y*12+m,Y=Math.floor(n/12),M=n-Y*12;return utc(Y,M,Math.min(D.getUTCDate(),dim(Y,M)))+d*DAY}
/* whole years and months that fit between a and b, then the days left over */
function ymd(a,b){const A=new Date(a),B=new Date(b);let n=(B.getUTCFullYear()-A.getUTCFullYear())*12+B.getUTCMonth()-A.getUTCMonth();if(addYMD(a,0,n,0)>b)n--;return{y:Math.floor(n/12),m:n%12,d:Math.round((b-addYMD(a,0,n,0))/DAY)}}
const isWork=t=>{const w=new Date(t).getUTCDay();return w!==0&&w!==6};
function addBiz(t,n){const s=Math.sign(n);n=Math.abs(Math.round(n));while(n>0){t+=s*DAY;if(isWork(t))n--}return t}
function bizBetween(a,b,inc){const end=inc?b+DAY:b,full=Math.floor((end-a)/DAY/7);let c=full*5;for(let t=a+full*7*DAY;t<end;t+=DAY)if(isWork(t))c++;return c}
const plural=(n,w)=>`${fmt(n)} ${w}${n===1?'':'s'}`;
function ymdText(r){const p=[[r.y,'year'],[r.m,'month'],[Math.floor(r.d/7),'week'],[r.d%7,'day']].filter(([n])=>n).map(([n,w])=>plural(n,w));return p.join(', ')||'Same dates'}
function diffInfo(a,b,inc){const A=Math.min(a,b),B=Math.max(a,b),end=inc?B+DAY:B;return{neg:b<a,A,B,days:Math.round((end-A)/DAY),r:ymd(A,end),biz:bizBetween(A,B,inc)}}

/* ---------- units ---------- */
const U=(...rows)=>rows.map(r=>{const[id,name,sym,f,al]=r.split('|');return{id,name,sym,f:+f,al:(al?al.split(','):[]).concat([id,sym])}});
const CATS={
 length:{name:'Length',base:'m',def:['cm','in'],u:U('nm|Nanometres|nm|1e-9|nanometer,nanometers,nanometre,nanometres','um|Microns|µm|1e-6|um,micron,microns,micrometre,micrometer','mm|Millimetres|mm|1e-3|millimeter,millimeters,millimetre,millimetres','cm|Centimetres|cm|1e-2|centimeter,centimeters,centimetre,centimetres','m|Metres|m|1|meter,meters,metre,metres,mtr','km|Kilometres|km|1e3|kilometer,kilometers,kilometre,kilometres,kms','in|Inches|in|0.0254|inch,inches,"','ft|Feet|ft|0.3048|foot,feet,\'','yd|Yards|yd|0.9144|yard,yards,yds','mi|Miles|mi|1609.344|mile,miles','nmi|Nautical miles|nmi|1852|nautical mile,nautical miles','ly|Light years|ly|9.4607304725808e15|light year,light years,lightyear,lightyears','au|Astronomical units|AU|149597870700|astronomical unit')},
 volume:{name:'Volume',base:'L',def:['l','galus'],u:U('ml|Millilitres|mL|1e-3|milliliter,milliliters,millilitre,millilitres','cm3|Cubic centimetres|cm³|1e-3|cc,cm3,cubic centimeter,cubic centimeters','l|Litres|L|1|liter,liters,litre,litres,ltr','m3|Cubic metres|m³|1000|m3,cubic meter,cubic meters,cubic metre','tspus|Teaspoons (US)|tsp|0.00492892159375|teaspoon,teaspoons','tbspus|Tablespoons (US)|tbsp|0.01478676478125|tablespoon,tablespoons','flozus|Fluid ounces (US)|fl oz|0.0295735295625|floz,fluid ounce,fluid ounces','cupus|Cups (US)|cup|0.2365882365|cups','ptus|Pints (US)|pt|0.473176473|pint,pints','qtus|Quarts (US)|qt|0.946352946|quart,quarts','galus|Gallons (US)|gal|3.785411784|gallon,gallons','in3|Cubic inches|in³|0.016387064|in3,cubic inch,cubic inches','ft3|Cubic feet|ft³|28.316846592|ft3,cu ft,cubic foot,cubic feet','yd3|Cubic yards|yd³|764.554857984|yd3,cubic yard,cubic yards','galuk|Gallons (UK)|gal UK|4.54609|uk gallon,imperial gallon','ptuk|Pints (UK)|pt UK|0.56826125|uk pint,imperial pint','flozuk|Fluid ounces (UK)|fl oz UK|0.0284130625|uk fl oz')},
 weight:{name:'Weight and mass',base:'kg',def:['kg','lb'],u:U('mg|Milligrams|mg|1e-6|milligram,milligrams','cg|Centigrams|cg|1e-5|centigram','g|Grams|g|1e-3|gram,grams,gm,gms','kg|Kilograms|kg|1|kilogram,kilograms,kilo,kilos,kgs','q|Quintals|q|100|quintal,quintals','t|Metric tonnes|t|1000|tonne,tonnes,metric ton','ct|Carats|ct|2e-4|carat,carats','tola|Tolas|tola|0.0116638038|tolas','oz|Ounces|oz|0.028349523125|ounce,ounces','lb|Pounds|lb|0.45359237|lbs,pound,pounds','st|Stone|st|6.35029318|stone,stones','tonus|Short tons (US)|ton US|907.18474|short ton,short tons,ton,tons','tonuk|Long tons (UK)|ton UK|1016.0469088|long ton,long tons')},
 temperature:{name:'Temperature',base:'K',def:['c','f'],temp:true,u:U('c|Celsius|°C|1|°c,celsius,degc,deg c,centigrade','f|Fahrenheit|°F|1|°f,fahrenheit,degf,deg f','k|Kelvin|K|1|kelvin','r|Rankine|°R|1|°r,rankine')},
 energy:{name:'Energy',base:'J',def:['kcal','kj'],u:U('ev|Electron volts|eV|1.602176634e-19|electron volt,electron volts','j|Joules|J|1|joule,joules','kj|Kilojoules|kJ|1000|kilojoule,kilojoules','cal|Thermal calories|cal|4.184|calorie,calories','kcal|Food calories|kcal|4184|food calorie,food calories,kilocalorie,kilocalories','ftlb|Foot-pounds|ft·lb|1.3558179483314004|ft-lb,ftlb,foot-pound,foot-pounds','btu|British thermal units|BTU|1055.05585262|btus','wh|Watt-hours|Wh|3600|watt hour,watt hours','kwh|Kilowatt-hours|kWh|3.6e6|kilowatt hour,kilowatt hours,unit,units','erg|Ergs|erg|1e-7|ergs')},
 area:{name:'Area',base:'m²',def:['sqft','m2'],u:U('mm2|Square millimetres|mm²|1e-6|mm2,sq mm','cm2|Square centimetres|cm²|1e-4|cm2,sq cm','m2|Square metres|m²|1|m2,sq m,sqm,square meter,square meters,square metre,square metres','ha|Hectares|ha|1e4|hectare,hectares','km2|Square kilometres|km²|1e6|km2,sq km,square kilometer,square kilometers','in2|Square inches|in²|0.00064516|in2,sq in,square inch,square inches','sqft|Square feet|ft²|0.09290304|ft2,sq ft,sqft,square foot,square feet','yd2|Square yards|yd²|0.83612736|yd2,sq yd,square yard,square yards,gaj','ac|Acres|ac|4046.8564224|acre,acres','mi2|Square miles|mi²|2589988.110336|mi2,sq mi,square mile,square miles','bigha|Bigha (Assam)|bigha|1337.803776|bighas','katha|Katha (Assam)|katha|267.5607552|kathas,kottah','lessa|Lessa (Assam)|lessa|13.37803776|lessas,lecha')},
 speed:{name:'Speed',base:'m/s',def:['kmh','mph'],u:U('cms|Centimetres per second|cm/s|0.01|','ms|Metres per second|m/s|1|mps','kmh|Kilometres per hour|km/h|0.2777777777777778|kmh,kph,kmph,km/hr','fts|Feet per second|ft/s|0.3048|fps','mph|Miles per hour|mph|0.44704|mi/h','kn|Knots|kn|0.5144444444444445|knot,knots,kt','mach|Mach (sea level)|Mach|340.29|','c|Speed of light|c|299792458|speed of light')},
 time:{name:'Time',base:'s',def:['h','min'],u:U('us|Microseconds|µs|1e-6|us,microsecond,microseconds','msec|Milliseconds|ms|1e-3|ms,millisecond,milliseconds','s|Seconds|s|1|sec,secs,second,seconds','min|Minutes|min|60|mins,minute,minutes','h|Hours|h|3600|hr,hrs,hour,hours','d|Days|d|86400|day,days','wk|Weeks|wk|604800|week,weeks','mo|Months (average)|mo|2628000|month,months,mos','yr|Years (365 days)|yr|31536000|yrs,year,years','dec|Decades|decade|315360000|decade,decades','cen|Centuries|century|3153600000|century,centuries')},
 power:{name:'Power',base:'W',def:['kw','hp'],u:U('w|Watts|W|1|watt,watts','kw|Kilowatts|kW|1000|kilowatt,kilowatts','mw|Megawatts|MW|1e6|megawatt,megawatts','hp|Horsepower (mechanical)|hp|745.6998715822702|horsepower,bhp','ps|Horsepower (metric)|PS|735.49875|metric horsepower','ftlbmin|Foot-pounds per minute|ft·lb/min|0.0225969658055233|','btumin|BTU per minute|BTU/min|17.584264210333|','kcalh|Kilocalories per hour|kcal/h|1.163|')},
 data:{name:'Data',base:'bit',def:['MB','GB'],cs:true,u:U('bit|Bits|bit|1|b,bits','nibble|Nibbles|nibble|4|nibbles','B|Bytes|B|8|byte,bytes','kb|Kilobits|kb|1e3|Kb,kbit,kilobit,kilobits','Kib|Kibibits|Kib|1024|kibit','kB|Kilobytes|KB|8e3|kB,kilobyte,kilobytes','KiB|Kibibytes|KiB|8192|kibibyte','Mb|Megabits|Mb|1e6|Mbit,megabit,megabits','Mib|Mebibits|Mib|1048576|','MB|Megabytes|MB|8e6|megabyte,megabytes,mb','MiB|Mebibytes|MiB|8388608|mebibyte','Gb|Gigabits|Gb|1e9|gigabit,gigabits','GB|Gigabytes|GB|8e9|gigabyte,gigabytes,gb','GiB|Gibibytes|GiB|8589934592|gibibyte','Tb|Terabits|Tb|1e12|terabit','TB|Terabytes|TB|8e12|terabyte,terabytes,tb','TiB|Tebibytes|TiB|8796093022208|tebibyte','PB|Petabytes|PB|8e15|petabyte,petabytes,pb')},
 pressure:{name:'Pressure',base:'Pa',def:['bar','psi'],u:U('pa|Pascals|Pa|1|pascal,pascals','hpa|Hectopascals|hPa|100|hectopascal','kpa|Kilopascals|kPa|1000|kilopascal','mpa|Megapascals|MPa|1e6|megapascal','bar|Bars|bar|1e5|bars','mbar|Millibars|mbar|100|millibar,millibars','atm|Atmospheres|atm|101325|atmosphere,atmospheres','mmhg|Millimetres of mercury|mmHg|133.322387415|','inhg|Inches of mercury|inHg|3386.38864034|','psi|Pounds per square inch|psi|6894.757293168|','torr|Torr|torr|133.32236842105263|')},
 angle:{name:'Angle',base:'°',def:['deg','rad'],u:U('deg|Degrees|°|1|degree,degrees','rad|Radians|rad|57.29577951308232|radian,radians','grad|Gradians|grad|0.9|gradian,gradians,gon','arcmin|Arcminutes|′|0.016666666666666666|arcminute,arcminutes','arcsec|Arcseconds|″|0.0002777777777777778|arcsecond,arcseconds','turn|Turns|turn|360|turns,rev,revolution,revolutions')},
 currency:{name:'Currency',base:'USD',def:['USD','INR'],cur:true,u:[]}
};
const CURN={USD:'US dollar',INR:'Indian rupee',EUR:'Euro',GBP:'British pound',JPY:'Japanese yen',CNY:'Chinese yuan',AUD:'Australian dollar',CAD:'Canadian dollar',CHF:'Swiss franc',SGD:'Singapore dollar',AED:'UAE dirham',SAR:'Saudi riyal',QAR:'Qatari riyal',KWD:'Kuwaiti dinar',OMR:'Omani rial',BHD:'Bahraini dinar',BDT:'Bangladeshi taka',NPR:'Nepalese rupee',PKR:'Pakistani rupee',LKR:'Sri Lankan rupee',BTN:'Bhutanese ngultrum',MMK:'Myanmar kyat',HKD:'Hong Kong dollar',KRW:'South Korean won',THB:'Thai baht',MYR:'Malaysian ringgit',IDR:'Indonesian rupiah',PHP:'Philippine peso',VND:'Vietnamese dong',RUB:'Russian ruble',TRY:'Turkish lira',BRL:'Brazilian real',MXN:'Mexican peso',ZAR:'South African rand',NGN:'Nigerian naira',KES:'Kenyan shilling',EGP:'Egyptian pound',NZD:'New Zealand dollar',SEK:'Swedish krona',NOK:'Norwegian krone',DKK:'Danish krone',PLN:'Polish zloty'};
const BUILTIN={USD:1,INR:88.5,EUR:0.86,GBP:0.75,JPY:152,CNY:7.12,AUD:1.53,CAD:1.38,CHF:0.80,SGD:1.30,AED:3.6725,SAR:3.75,QAR:3.64,KWD:0.306,OMR:0.3845,BHD:0.376,BDT:122,NPR:141.6,PKR:281,LKR:300,BTN:88.5,MMK:2100,HKD:7.78,KRW:1400,THB:32.5,MYR:4.2,IDR:16500,PHP:58,VND:26300,RUB:80,TRY:42,BRL:5.4,MXN:18.4,ZAR:17.6,NGN:1470,KES:129,EGP:48,NZD:1.72,SEK:9.5,NOK:10.1,DKK:6.4,PLN:3.65};
const CURAL={USD:'$,us$,dollar,dollars,usd',INR:'₹,rs,rs.,rupee,rupees,inr',EUR:'€,euro,euros',GBP:'£,quid,sterling',JPY:'¥,yen',CNY:'yuan,rmb',AED:'dirham,dirhams',BDT:'taka',KRW:'won',RUB:'ruble,rubles,rouble'};
const tempTo={c:v=>v+273.15,f:v=>(v-32)*5/9+273.15,k:v=>v,r:v=>v*5/9},tempFrom={c:v=>v-273.15,f:v=>(v-273.15)*9/5+32,k:v=>v,r:v=>v*9/5},tempD={c:1,f:5/9,k:1,r:5/9};
const uget=(cat,id)=>CATS[cat].u.find(u=>u.id===id);
function conv(v,cat,a,b){if(CATS[cat].temp)return tempFrom[b](tempTo[a](v));return v*uget(cat,a).f/uget(cat,b).f}
/* rates are units of each currency per 1 US dollar */
function setRates(rates){CATS.currency.u=Object.keys(CURN).map(c=>({id:c,name:CURN[c]+' ('+c+')',sym:c,f:1/(rates[c]||BUILTIN[c]),al:[c,...(CURAL[c]||'').split(',')]}));buildAlias()}
let ALIAS=[];
function buildAlias(){ALIAS=[];for(const cat in CATS)for(const u of CATS[cat].u)for(const a of new Set(u.al))if(a)ALIAS.push({a,cat,u:u.id,cs:!!CATS[cat].cs});ALIAS.sort((x,y)=>y.a.length-x.a.length)}
/* in 5ft3in or 5m25cm the digit starts the next number, but 5 ft3 on its own is cubic feet */
const NEXT_NUMBER=/^(?:[\d.]|\s*(?!(?:and|plus|minus|x|times|divided)(?![a-z]))[a-z])/i;
function matchUnit(s,pos,catHint){
 const rest=s.slice(pos),low=rest.toLowerCase();let best=null;
 for(const e of ALIAS){const L=e.a.length;if(best&&L<best.a.length)break;
  const ok=e.cs?rest.startsWith(e.a)||(L>3&&low.startsWith(e.a.toLowerCase())):low.startsWith(e.a.toLowerCase());
  if(!ok||/\d$/.test(e.a)&&NEXT_NUMBER.test(rest.slice(L)))continue;const nx=rest[L];if(nx&&/[a-z\u00c0-\u024f]/i.test(nx)&&/[a-z]$/i.test(e.a))continue;
  if(!best)best=e;else if(catHint&&e.cat===catHint&&best.cat!==catHint)best=e;}
 return best}
setRates(BUILTIN);
function tempFormula(a,b){const F={'c>f':'°F = °C × 9/5 + 32','f>c':'°C = (°F − 32) × 5/9','c>k':'K = °C + 273.15','k>c':'°C = K − 273.15','f>k':'K = (°F − 32) × 5/9 + 273.15','k>f':'°F = (K − 273.15) × 9/5 + 32','r>k':'K = °R × 5/9','k>r':'°R = K × 9/5','c>r':'°R = (°C + 273.15) × 9/5','r>c':'°C = °R × 5/9 − 273.15','f>r':'°R = °F + 459.67','r>f':'°F = °R − 459.67'};return F[a+'>'+b]||'Same unit'}
/* the unit people usually write after each one: ft then in, h then min */
const SMALLER={km:'m',m:'cm',cm:'mm',mi:'yd',yd:'ft',ft:'in',m3:'l',l:'ml',galus:'qtus',qtus:'ptus',ptus:'flozus',cupus:'tbspus',tbspus:'tspus',galuk:'ptuk',ptuk:'flozuk',t:'kg',q:'kg',kg:'g',g:'mg',tonus:'lb',tonuk:'st',st:'lb',lb:'oz',
 ha:'m2',m2:'cm2',ac:'sqft',sqft:'in2',bigha:'katha',katha:'lessa',cen:'yr',dec:'yr',yr:'mo',mo:'d',wk:'d',d:'h',h:'min',min:'s',s:'msec',PB:'TB',TB:'GB',GB:'MB',MB:'kB',kB:'B',turn:'deg',deg:'arcmin',arcmin:'arcsec'};
/* one amount written in several units, largest first: 5.75 ft in ft and in is 5 ft 9 in */
function splitInto(v,cat,from,ids){const size=u=>uget(cat,u).f;ids=[...ids].sort((a,b)=>size(b)-size(a));const last=ids.at(-1);let left=+conv(Math.abs(v),cat,from,last).toFixed(2);if(v&&!left)return '';// too small to show this way
 return (v<0?'−':'')+ids.map(u=>{const per=size(u)/size(last),n=u===last?left:Math.floor(left/per+1e-9);left=Math.max(0,+(left-n*per).toFixed(2));return `${fmt(n)} ${uget(cat,u).sym}`}).join(' ')}
/* the same amount in everyday parts, for example 6 ft 1.81 in, starting with the units the person used */
function breakdown(v,cat,to,used=[]){if(!isFinite(v))return '';const usual={length:['ft','in','m'],weight:['lb','oz','kg']}[cat];
 const own=used.length>1&&cat!=='time'&&!(usual&&used.every(u=>usual.indexOf(u)<2&&usual.includes(u)))?splitInto(v,cat,to,used):'';
 const rest=usual?[splitInto(v,cat,to,usual.slice(0,2)),`${fmt(conv(v,cat,to,usual[2]))} ${usual[2]}`]:cat==='time'?[hms(conv(v,cat,to,'s'))]:[];
 return[own,...rest].filter(Boolean).join(' · ')}
function hms(v){let s=Math.round(Math.abs(v)*1000)/1000;const p=[];[['d',86400],['h',3600],['min',60]].forEach(([n,k])=>{const q=Math.floor(s/k);if(q){p.push(fmt(q)+' '+n);s-=q*k}});if(s>=.001)p.push(fmt(+s.toFixed(3))+' s');return(v<0?'−':'')+(p.join(' ')||'0 s')}

/* ---------- smart add: sums in plain words ---------- */
const MON='jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const MONTH='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])\\.?';
const DATE_RE=new RegExp(`\\b(\\d{4})-(\\d{1,2})-(\\d{1,2})\\b|\\b(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4})\\b|\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}(?:,?\\s+(\\d{4})\\b)?|\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?|\\b(today|tomorrow|yesterday|now)\\b`,'gi');
const monthNo=s=>MON.split('|').indexOf(s.slice(0,3).toLowerCase());
function litDate(m){const t=todayU(),y=new Date(t).getUTCFullYear();
 if(m[1])return realDate(+m[1],m[2]-1,+m[3]);
 if(m[4]){const[d,mo]=OPT.dateOrder==='mdy'?[m[5],m[4]]:[m[4],m[5]];return realDate(+m[6],mo-1,+d)}
 if(m[7])return realDate(+(m[9]||y),monthNo(m[8]),+m[7]);
 if(m[10])return realDate(+(m[12]||y),monthNo(m[10]),+m[11]);
 return t+({tomorrow:DAY,yesterday:-DAY}[m[13].toLowerCase()]||0)}
const relDay=r=>{const n=Math.round((r-todayU())/DAY);return n===0?'That is <b>today</b>':n>0?`<b>${plural(n,'day')}</b> from today`:`<b>${plural(-n,'day')}</b> ago`};
const RANGE_RE=/^(?:(?:how many )?(?:days?|weeks?|time|working days|business days)\s*)?(?:from|between|since)?\s*§0§\s*(?:to|and|until|till|-|−|→)\s*§1§\s*\??$/i;
const DUR_RE=/([+\-−])?\s*(\d+(?:\.\d+)?)\s*(business days?|working days?|bd|years?|yrs?|y|months?|mos?|weeks?|wks?|w|days?|d)(?![a-z])/gi;
function smartDate(t){
 const ds=[];let bad='';
 const s=t.replace(DATE_RE,(...m)=>{const d=litDate(m);if(isNaN(d))bad=bad||m[0];ds.push(d);return ` §${ds.length-1}§ `}).replace(/\s+/g,' ').trim();
 if(!ds.length)return null;
 if(bad)return{kind:'Date',err:`"${bad}" isn't a real date.`+(/[/.]/.test(bad)?` Dates are read as ${OPT.dateOrder==='mdy'?'MM/DD/YYYY':'DD/MM/YYYY'}, which you can change in Settings.`:'')};
 if(RANGE_RE.test(s)){
  const I=diffInfo(ds[0],ds[1],false);
  return{kind:'Days between dates',main:plural(I.days,'day'),sub:ymdText(I.r)+(I.neg?' (the second date is earlier)':''),steps:[`<b>From</b> ${dfmt(I.A)}`,`<b>To</b> ${dfmt(I.B)}`,`<b>${fmt(Math.floor(I.days/7))}</b> weeks and <b>${I.days%7}</b> days`,`<b>${fmt(I.biz)}</b> working days (Mon to Fri) and <b>${fmt(I.days-I.biz)}</b> weekend days`,`<b>${fmt(I.days*24)}</b> hours · <b>${fmt(I.days*1440)}</b> minutes`]}}
 if(ds.length!==1||!s.startsWith('§0§'))return null;
 const start=ds[0],rest=s.slice(3).trim();if(!rest)return{kind:'Date',main:dfmt(start),sub:iso(start),steps:[relDay(start)]};
 let months=0,days=0,work=0,sg=1;const steps=[`<b>Start</b> ${dfmt(start)}`];
 const left=rest.replace(DUR_RE,(_,sign,n,unit)=>{if(sign)sg=sign==='+'?1:-1;const v=n*sg,u=unit.toLowerCase();
  if(/^(bus|work|bd)/.test(u))work+=v;else if(u[0]==='y')months+=v*12;else if(u[0]==='m')months+=v;else days+=u[0]==='w'?v*7:v;
  steps.push(`${sg>0?'+':'−'} <b>${fmt(+n)} ${esc(unit)}</b>`);return ''});
 if(left.replace(/\band\b|[\s,]/gi,''))return null;
 const whole=Math.trunc(clean(months)),r=addBiz(addYMD(start,0,whole,Math.round(days+clean(months-whole)*365/12)),work);
 return{kind:'Date maths',main:dfmt(r),sub:`${iso(r)} · ${plural(Math.abs(Math.round((r-start)/DAY)),'day')} ${r>=start?'after':'before'} the start`,steps:[...steps,relDay(r)]}}
const sameWord=(cat,m)=>m.cat===cat?m:ALIAS.find(e=>e.cat===cat&&e.a.toLowerCase()===m.a.toLowerCase());
const isSign=u=>/^[$₹€£¥]$/.test(u.a);
const SIGN=/^(?:[+\-−]|(?:and|plus|minus)\b)/i,TIMES=/^(?:[*×·]|x(?![a-z])|times\b|(?=\())/i,OVER=/^(?:[/÷]|divided by\b)/i;
const isMinus=m=>/^(-|−|minus)/i.test(m[0]);
/* every unit used in part of a sum, in the order typed */
const unitsIn=n=>n.q?n.q.map(q=>q.u).filter(Boolean):n.list?n.list.flatMap(x=>unitsIn(x.n)):[...unitsIn(n.a),...unitsIn(n.b)];
/* does this part of a sum come out with a unit? */
const hasUnit=n=>n.q?n.q.some(q=>q.u):n.list?n.list.some(x=>hasUnit(x.n)):n.op==='×'?hasUnit(n.a)||hasUnit(n.b):hasUnit(n.a)&&!hasUnit(n.b);
/* a number typed without a unit takes the one before it, or else the first one */
const fillUnits=n=>{let last=unitsIn(n)[0];const fill=q=>q.forEach(x=>{x.u=last=x.u||last});
 if(n.q)fill(n.q);else n.list.forEach(x=>{if(x.n.q)fill(x.n.q);else last=unitsIn(x.n).at(-1)||last})};
function smartUnits(t){
 let s=t,target=null;
 const tm=/^(.*\S)\s+(?:in|to|into|as|→|=>)\s+(.+)$/i.exec(t),want=tm&&tm[2].trim(),mu=want&&matchUnit(want,0);
 if(mu&&mu.a.length===want.length){target=mu;s=tm[1]}
 let i=0,cat=null;const stop=r=>{throw{answer:r}},fail=(err,kind=CATS[cat].name)=>stop({kind,err});
 const sp=()=>{while(i<s.length&&/\s/.test(s[i]))i++},at=re=>{sp();const m=re.exec(s.slice(i));if(m)i+=m[0].length;return m};
 const lower=c=>CATS[c].name.toLowerCase();
 const amount=()=>{sp();
  let u=matchUnit(s,i,cat);const from=i;if(u&&u.cat==='currency')i+=u.a.length;else u=null;
  const nm=at(/^(\d[\d,]*\.?\d*|\.\d+)(e[+\-−]?\d+)?/i);if(!nm){i=from;return null}
  sp();
  if(!u){u=matchUnit(s,i,cat);if(u&&isSign(u)&&/^\s*\d/.test(s.slice(i+u.a.length)))u=null;if(u)i+=u.a.length}
  if(u){const same=cat?sameWord(cat,u):u;if(!same)fail(`Can't mix ${lower(cat)} with ${lower(u.cat)}. Use units of one kind.`,'Mixed units');u=same;cat=u.cat}
  return{s:1,v:num(nm[0].replace(/,/g,'').replace('−','-')),u:u&&u.u}};
 const value=()=>{const m=at(SIGN),neg=!!m&&isMinus(m);
  if(at(/^\(/)){const n=sum();if(!at(/^\)/)&&i<s.length)stop(null);return neg?{op:'×',a:{q:[{s:-1,v:1}]},b:n}:n}
  /* no sign keeps amounts together, so 10 ft − 5 ft 9 in takes away both parts */
  const q=[];for(let a;(a=amount());at(/^,(?=\s*(?:[\d.]|$))/))q.push(neg?{...a,s:-1}:a);
  if(!q.length)stop(cat&&i>=s.length?{kind:'Not sure yet',err:'Keep typing…'}:null);
  return{q}};
 const product=()=>{let n=value();for(;;){const op=at(OVER)?'÷':at(TIMES)?'×':'';if(!op)return n;n={op,a:n,b:value()}}};
 const sum=()=>{const list=[{s:1,n:product()}];for(let m;(m=at(SIGN));)list.push({s:isMinus(m)?-1:1,n:product()});return list.length>1?{list}:list[0].n};
 try{
  const n=sum();sp();if(i<s.length||!cat)return null;
  if(target){const same=sameWord(cat,target);if(!same)fail(`Can't show ${lower(cat)} in ${target.a}.`,'Mixed units');target=same}
  const to=target?target.u:unitsIn(n)[0],parts=n.q?[{s:1,n}]:n.list;
  let R;
  if(parts&&parts.every(x=>x.n.q)){fillUnits(n);R=sumTerms(parts.flatMap(x=>x.n.q.map(q=>({...q,s:q.s*x.s}))),cat,to)}
  else R=sumTree(n,cat,to,fail);
  if(R.plain){if(target)fail(`The units cancel out here, so the answer is a plain number and can't be shown in ${target.a}.`);
   return{kind:'Ratio',main:fmt(R.val),sub:'A plain number, because the units cancel out',steps:R.steps}}
  return{kind:CATS[cat].name,main:`${fmt(R.val)} ${uget(cat,to).sym}`,sub:breakdown(R.val,cat,to),steps:R.steps,cat,val:R.val,to,body:s}
 }catch(e){if('answer' in e)return e.answer;throw e}}
/* a sum with brackets, × or ÷: works from the inside out and notes each step; only what is shown gets rounded */
function sumTree(root,cat,to,fail){
 const temp=CATS[cat].temp,name=CATS[cat].name.toLowerCase(),steps=[],w=temp?unitsIn(root)[0]:to;
 if(temp&&unitsIn(root).some(u=>u!==w))fail('To multiply or divide temperatures, type them all in one unit.');
 const sym=u=>esc(uget(cat,u).sym),show=x=>fmt(x.v,{sig:10})+(x.unit?' '+sym(w):''),note=(l,x)=>{steps.push(`${l} = <b>${show(x)}</b>`);return x};
 const run=n=>{
  if(n.q){const unit=hasUnit(n);if(unit)fillUnits(n);else if(n.q.length>1)fail("I couldn't read that. Try one of the examples.",'Not sure yet');
   const x={unit,v:n.q.reduce((v,q)=>add(v,q.s*(unit&&q.u!==w?conv(q.v,cat,q.u,w):q.v)),0)};
   return unit&&(n.q.length>1||n.q[0].u!==w)?note((n.q[0].s<0?'−':'')+n.q.map(q=>`${fmt(q.v)} ${sym(q.u)}`).join(' '),x):x}
  if(n.list){const unit=hasUnit(n);if(unit)fillUnits(n);
   const xs=n.list.map(x=>({s:x.s,x:run(x.n)}));if(xs.some(({x})=>x.unit!==unit))fail(`Can't add a plain number to ${name}. Give it a unit too.`);
   return note(xs.map(({s,x})=>s*x.v<0?['−',{...x,v:-s*x.v}]:['+',{...x,v:s*x.v}]).map(([o,x],i)=>(i?` ${o} `:o==='−'?o:'')+show(x)).join(''),{unit,v:xs.reduce((v,{s,x})=>add(v,s*x.v),0)})}
  const a=run(n.a),b=run(n.b);
  if(n.op==='×'){if(a.unit&&b.unit)fail(`Can't multiply ${name} by ${name}. Multiply by a plain number instead.`);
   return note(`${show(a)} × ${show(b)}`,{unit:a.unit||b.unit,v:a.v*b.v})}
  if(b.unit&&!a.unit)fail(`Can't divide a plain number by ${name}.`);
  if(b.unit&&temp)fail("Can't divide one temperature by another. The answer would change with the unit.");
  if(!b.v)fail("Can't divide by zero.");
  return note(`${show(a)} ÷ ${show(b)}`,{unit:a.unit&&!b.unit,v:a.v/b.v})};
 const x=run(root);if(!x.unit)return{plain:true,val:x.v,steps};
 const val=w===to?x.v:conv(x.v,cat,w,to);if(w!==to)steps.push(`${show(x)} = <b>${fmt(val,{sig:10})} ${sym(to)}</b>`);
 return{val,steps}}
/* the first temperature is a reading, the ones after it are changes */
function sumTerms(terms,cat,to){const temp=CATS[cat].temp,sym=u=>esc(uget(cat,u).sym);let val=0;
 const steps=terms.map((t,i)=>{const change=temp&&i>0,c=change?t.s*t.v*tempD[t.u]/tempD[to]:temp?conv(t.s*t.v,cat,t.u,to):t.s*conv(t.v,cat,t.u,to);val=add(val,c);
  return `${i?(t.s>0?'+ ':'− '):t.s<0?'−':''}<b>${fmt(t.v)} ${sym(t.u)}</b>${t.u===to?'':` = ${fmt(i?Math.abs(c):c,{sig:10})} ${sym(to)}${change?' (change)':''}`}`});
 return{val:clean(val),steps}}
/* read anything typed: a date sum, a sum with units or plain maths */
function smart(t){
 const r=smartDate(t)||smartUnits(t);if(r)return r;
 try{return{kind:'Maths',main:fmt(evalExpr(t)),steps:[]}}
 catch(e){return{kind:'Not sure yet',err:e.message==='Incomplete'?'Keep typing…':"I couldn't read that. Try one of the examples."}}}

return{OPT,ENV,esc,clean,plain,add,groupInt,fmt,fmtTyped,fmtPlain,compile,evalExpr,OPSYM,stdNew,stdSet,stdPress,BASES,progEval,hx,ones,par,ARCH,exec,
 DAY,utc,dim,todayU,iso,fromIso,dfmt,dshort,monthName,addYMD,addBiz,plural,ymdText,diffInfo,CATS,CURN,BUILTIN,setRates,tempD,uget,conv,tempFormula,breakdown,SMALLER,smart};
})();
if(typeof module!=='undefined')module.exports=Calc;
