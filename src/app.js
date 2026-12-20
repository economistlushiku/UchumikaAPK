// Uchumika Family App — standalone version (Firebase Authentication + Cloud Firestore)
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where,
  onSnapshot, setDoc, updateDoc, deleteDoc, getDoc, writeBatch } from 'firebase/firestore';
import { firebaseConfig } from './firebase-config.js';

/* ================= basics ================= */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const sum=(a,f)=>a.reduce((s,x)=>s+(Number(f(x))||0),0);
const minS=(a,b)=>a<b?a:b,maxS=(a,b)=>a>b?a:b;
const clean=o=>JSON.parse(JSON.stringify(o));

const WORDS=['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth','Thirteenth','Fourteenth','Fifteenth','Sixteenth','Seventeenth','Eighteenth','Nineteenth','Twentieth'];
const POS=['Father','Mother',...WORDS.map(w=>w+' child'),'Grandparent','Other relative','Family friend','Neighbor','House help / Cook'];
const SECS=[['budget','Budget & spending'],['goals','Goals & achievements'],['meals','Meal plan'],['reports','Reports']];
const defAccess=p=>p==='House help / Cook'?{meals:true}:(p==='Family friend'||p==='Neighbor')?{goals:true,meals:true}:{budget:true,goals:true,meals:true,reports:true};
const OUTC=[['Food & groceries','Need'],['Rent & housing','Need'],['Transport','Need'],['Utilities (power, water, gas)','Need'],['Airtime & internet','Need'],['School fees & education','Need'],['Health','Need'],['House help wages','Need'],['Debt repayment','Need'],['Clothing','Want'],['Family support & contributions','Want'],['Leisure & eating out','Want'],['Gifts & celebrations','Want'],['Savings','Saving'],['Emergency fund','Saving'],['Investment','Saving'],['Other','Want']];
const PRI=Object.fromEntries(OUTC);
const INC=['Salary','Business income','Consulting','Rent income','Farm income','Gifts & support','Other income'];
const SLOTS=['Breakfast','Lunch','Dinner','Snack'];
const DOWS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const PERS=[['day','Daily'],['week','Weekly'],['month','Monthly'],['quarter','Quarterly'],['year','Yearly']];
const PERNAME=Object.fromEntries(PERS);
const CURS=['TZS','KES','UGX','RWF','USD','EUR','GBP'];

/* ================= periods ================= */
function isoWeek(s){const d=pd(s);const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const k=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-k);const y=t.getUTCFullYear();const w=Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7);return y+'-W'+pad(w)}
function weekStart(key){const y=+key.slice(0,4),w=+key.slice(6);const j4=new Date(y,0,4);const k=j4.getDay()||7;return ymd(new Date(y,0,4-k+1+(w-1)*7))}
function keyOf(per,s){return per==='day'?s:per==='week'?isoWeek(s):per==='month'?s.slice(0,7):per==='quarter'?s.slice(0,4)+'-Q'+(Math.floor((+s.slice(5,7)-1)/3)+1):s.slice(0,4)}
function range(per,key){
  if(per==='day')return[key,key];
  if(per==='week'){const a=weekStart(key);return[a,addDays(a,6)]}
  if(per==='month'){const[y,m]=key.split('-').map(Number);return[key+'-01',ymd(new Date(y,m,0))]}
  if(per==='quarter'){const y=+key.slice(0,4),q=+key.slice(6);return[y+'-'+pad(q*3-2)+'-01',ymd(new Date(y,q*3,0))]}
  return[key+'-01-01',key+'-12-31']}
const inter=(a,b)=>a[0]<=b[1]&&b[0]<=a[1];
const within=(a,b)=>a[0]>=b[0]&&a[1]<=b[1];
const fmtD=(s,o)=>pd(s).toLocaleDateString('en-GB',o||{day:'numeric',month:'short'});
const monLabel=m=>pd(m+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
function perLabel(per,key){
  if(per==='day')return fmtD(key,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  if(per==='week'){const[a,b]=range('week',key);return'Week '+(+key.slice(6))+' · '+fmtD(a)+' – '+fmtD(b)}
  if(per==='month')return monLabel(key);
  if(per==='quarter')return'Q'+key.slice(6)+' '+key.slice(0,4);
  return key}
const gRange=g=>g.rep?range('month',g.key):range(g.per,g.key);
const gLabel=g=>g.rep?(g.per==='day'?'Every day':'Every week')+' · '+monLabel(g.key):perLabel(g.per,g.key);
const dowIdx=s=>(pd(s).getDay()+6)%7;
function shiftPeriod(per,s,n){const d=pd(s);if(per==='day')d.setDate(d.getDate()+n);else if(per==='week')d.setDate(d.getDate()+7*n);else if(per==='month')d.setMonth(d.getMonth()+n,1);else if(per==='quarter')d.setMonth(d.getMonth()+3*n,1);else d.setFullYear(d.getFullYear()+n,0,1);return ymd(d)}

/* ================= Firebase ================= */
const configured=!String(firebaseConfig.apiKey).startsWith('PASTE');
let app,auth,db;
if(configured){
  app=initializeApp(firebaseConfig);
  auth=getAuth(app);setPersistence(auth,browserLocalPersistence).catch(()=>{});
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(e){db=initializeFirestore(app,{})}
}

/* ================= state ================= */
const COLS=['members','items','phases','spend','ticks','cook','reviews'];
const READ_GUARDED=['items','spend','ticks','cook','reviews'];
const D={};COLS.forEach(c=>D[c]={});
let user=null,link=null,fam=null,fid=null,myMid=null,actId=null,ready=false,failMsg='',unsubs=[];
let authView='signin';
const VIEWS=['home','budget','goals','meals','achievements','reports','family'];
let tab=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home';
let month=today().slice(0,7);
let ui={gf:'all',achPer:'week',achDate:today(),mealWeek:null};
const cur=()=>fam?.currency||'TZS';
const money=n=>{const c=cur(),dd=['TZS','UGX','KES','RWF'].includes(c)?0:2;return c+' '+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:dd,maximumFractionDigits:dd})};
const fref=(...p)=>doc(db,'families',fid,...p);

/* ================= identity & permissions ================= */
const members=()=>Object.values(D.members).sort((a,b)=>POS.indexOf(a.pos)-POS.indexOf(b.pos)||String(a.name).localeCompare(b.name));
const amHeadUser=()=>!!(user&&fam&&fam.headUid===user.uid);
function resolveAct(){const ov=amHeadUser()?lsGet('uch-as'):null;actId=(ov&&D.members[ov])?ov:myMid}
const A=()=>D.members[actId];
const isHead=()=>amHeadUser()&&actId===fam.headMid;
const acc=s=>isHead()||!!A()?.access?.[s];
const nm=id=>D.members[id]?.name||'Someone';
const st=i=>i.status||'pending';
const audOf=i=>i.aud||'all';
const secOf=i=>({budget:'budget',goal:'goals',meal:'meals'})[i.kind];
function canSee(i){if(isHead())return true;const a=A();if(!a)return false;if(i.by===a.id)return true;if(!acc(secOf(i)))return false;if(st(i)==='rejected')return false;const au=audOf(i);return au==='all'||(Array.isArray(au)&&au.includes(a.id))}
const items=k=>Object.values(D.items).filter(i=>i.kind===k&&canSee(i));
const phase=m=>D.phases[m]?.state==='execution'?'execution':'planning';
const inMonth=(i,m)=>i.kind==='budget'?i.month===m:i.kind==='goal'?inter(gRange(i),range('month',m)):inter(range(i.per,i.key),range('month',m));
const canEdit=i=>isHead()||(i.by===actId&&st(i)!=='approved');
function spendVisible(){const a=A();return Object.values(D.spend).filter(s=>{if(isHead()||s.by===a?.id)return true;if(s.line){const l=D.items[s.line];return l?canSee(l):false}return acc('budget')})}

/* Who may read each record. The security rules enforce this list on the server. */
const secMembers=sec=>members().filter(m=>m.id===fam.headMid||m.access?.[sec]).map(m=>m.id);
function readersFor(col,o){
  const R=new Set([fam.headMid,o.by].filter(Boolean));const add=a=>a.forEach(x=>R.add(x));
  if(col==='items'){if(st(o)!=='rejected'){const sm=secMembers(secOf(o)),au=audOf(o);add(au==='all'?sm:sm.filter(x=>au.includes(x)))}}
  else if(col==='spend'){const l=o.line&&D.items[o.line];add(l?readersFor('items',l):secMembers('budget'))}
  else if(col==='ticks'){const g=D.items[o.goal];if(g)add(readersFor('items',g))}
  else if(col==='cook')add(secMembers('meals'));
  else if(col==='reviews')add(secMembers('reports'));
  return[...R].sort()}
const put=(col,id,o)=>{o=clean(o);if(READ_GUARDED.includes(col))o.readers=readersFor(col,o);return setDoc(fref(col,id),o)};
const del=(col,id)=>deleteDoc(fref(col,id));
async function recomputeAll(){ // head only: refresh read lists after access or visibility changes
  if(!amHeadUser())return;let b=writeBatch(db),n=0;
  for(const c of READ_GUARDED)for(const o of Object.values(D[c])){const r=readersFor(c,o);if(JSON.stringify(r)!==JSON.stringify(o.readers||[])){b.update(fref(c,o.id),{readers:r});if(++n%450===0){await b.commit();b=writeBatch(db)}}}
  if(n%450)await b.commit()}

/* ================= auth & loading ================= */
function stopSubs(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];COLS.forEach(c=>D[c]={});fam=null;fid=null;myMid=null;ready=false}
let gen=0;
async function onUser(u){
  const my=++gen;stopSubs();user=u;link=null;
  if(!u){render();return}
  render();
  let l=null;try{const s=await getDoc(doc(db,'users',u.uid));l=s.exists()?s.data():null}catch(e){failMsg='Could not reach your family data: '+e.message}
  if(my!==gen)return;link=l;
  if(!link){ready=true;render();return}
  fid=link.fid;myMid=link.mid;
  const got=new Set(),need=COLS.length+1;
  const t=setTimeout(()=>{if(!ready){failMsg='Still connecting… check your internet connection.';render()}},12000);
  const mark=k=>{got.add(k);if(!ready&&got.size>=need){ready=true;failMsg='';clearTimeout(t)}if(ready)sched()};
  let famDone;const famFirst=new Promise(r=>famDone=r);
  unsubs.push(onSnapshot(doc(db,'families',fid),s=>{fam=s.exists()?{...s.data(),id:s.id}:null;if(!fam){failMsg='Your family could not be found.';ready=true;render()}mark('fam');famDone()},e=>{failMsg='Access to this family was refused. Ask the household head to check your membership.';ready=true;render();famDone()}));
  await famFirst;if(my!==gen||!fam)return;
  const head=fam.headUid===u.uid;
  for(const c of COLS){
    const base=collection(db,'families',fid,c);
    const q=(!head&&READ_GUARDED.includes(c))?query(base,where('readers','array-contains',myMid)):base;
    unsubs.push(onSnapshot(q,s=>{const o={};s.docs.forEach(d=>o[d.id]={...d.data(),id:d.id});D[c]=o;mark(c)},e=>{toast('Could not load '+c+': '+e.message);mark(c)}));
  }
}
if(configured)onAuthStateChanged(auth,onUser);

/* ================= render loop ================= */
let rq=false,held=false;
function sched(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render()})}
function render(){
  const ae=document.activeElement;
  if(ae&&ae.closest&&ae.closest('#view')&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)){held=true;return}
  held=false;const v=$('#view');
  if(!configured){hdr(false);v.innerHTML=`<div class="card auth"><h2>Almost ready</h2><p>This copy of Uchumika is not connected to a Firebase project yet. Follow step 4 of the setup guide (README.md) to paste your Firebase settings into <b>src/firebase-config.js</b>.</p></div>`;return}
  if(!user){hdr(false);v.innerHTML=vAuth();return}
  if(!ready){hdr(false);v.innerHTML='<p class="mut">'+esc(failMsg||'Loading your family…')+'</p>';return}
  if(!link){hdr(false);v.innerHTML=vNoFamily();return}
  if(!fam){hdr(false);v.innerHTML='<p class="mut">'+esc(failMsg||'Loading…')+'</p>';return}
  resolveAct();
  $('#famName').textContent=fam.name?fam.name+' family':'Family App';
  if(!A()){hdr(false);v.innerHTML=`<div class="card auth"><h2>Not linked</h2><p>Your account is no longer on this family’s member list. Ask the household head.</p><button data-act="signout">Sign out</button></div>`;return}
  const tabs=[['home','Home',1],['budget','Budget',acc('budget')],['goals','Goals',acc('goals')],['meals','Meal plan',acc('meals')],['achievements','Achievements',acc('goals')],['reports','Reports',acc('reports')],['family','Family',isHead()]].filter(t=>t[2]);
  if(!tabs.some(t=>t[0]===tab))tab='home';
  hdr(true);
  $('#tabs').innerHTML=tabs.map(([k,l])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}>${l}</a>`).join('');
  v.innerHTML=({home:vHome,budget:vBudget,goals:vGoals,meals:vMeals,achievements:vAch,reports:vReports,family:vFamily})[tab]();
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(held)sched()},0));
function hdr(full){
  $('#monBox').hidden=!full;$('#monLbl').textContent=monLabel(month);
  if(!full)$('#tabs').innerHTML='';
  const a=full?A():null;
  $('#whoBox').innerHTML=a?`<span>${esc(a.name)} · <span style="opacity:.8">${esc(a.pos)}${a.id===fam.headMid?' · Head':''}</span></span><button class="sm" data-act="account">Account</button>`:(user?`<button class="sm" data-act="signout">Sign out</button>`:'');
  $('#asbar').innerHTML=(full&&amHeadUser()&&actId!==fam.headMid)?`<div class="asbar">You are acting as ${esc(A()?.name)}. Entries you add are recorded for them. <button data-act="unswitch">Back to Head</button></div>`:'';
}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(VIEWS.includes(h)){tab=h;render();scrollTo(0,0)}});
$('#prevM').onclick=()=>{month=keyOf('month',shiftPeriod('month',month+'-01',-1));ui.mealWeek=null;render()};
$('#nextM').onclick=()=>{month=keyOf('month',shiftPeriod('month',month+'-01',1));ui.mealWeek=null;render()};

/* ================= sign-in screens ================= */
function vAuth(){
  if(authView==='create')return`<div class="card auth"><h2>Create your family</h2><p class="mut">For the household head only. Other members are invited by the head and receive an email to set their own password.</p>
  <form id="createF">
  <label>Family name<input name="family" required placeholder="e.g. Lushiku"></label>
  <label>Your name<input name="name" required></label>
  <label>Your position<select name="pos">${POS.map(p=>opt(p,p,p==='Father')).join('')}</select></label>
  <label>Currency<select name="currency">${CURS.map(c=>opt(c)).join('')}</select></label>
  <label>Your email (this is your username)<input type="email" name="email" required autocomplete="username"></label>
  <label>Choose a password (at least 8 characters)<input type="password" name="pw" required minlength="8" autocomplete="new-password"></label>
  <div class="err" id="authE"></div><button class="pri" type="submit">Create family</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="signin">I already have an account</button></div></div>`;
  if(authView==='reset')return`<div class="card auth"><h2>Reset password</h2><p class="mut">We will email you a link to choose a new password.</p>
  <form id="resetF"><label>Email<input type="email" name="email" required autocomplete="username"></label><div class="err" id="authE"></div><button class="pri" type="submit">Send reset link</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="signin">Back to sign in</button></div></div>`;
  return`<div class="card auth"><h2>Karibu Uchumika</h2><p class="mut">Sign in with the email your household head invited and the password you set from the invitation email.</p>
  <form id="signinF"><label>Email<input type="email" name="email" required autocomplete="username"></label>
  <label>Password<input type="password" name="pw" required autocomplete="current-password"></label>
  <div class="err" id="authE"></div><button class="pri" type="submit">Sign in</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="reset">Forgot password?</button><button class="link" data-act="authview" data-v="create">New household head? Create a family</button></div></div>`;
}
function vNoFamily(){return`<div class="card auth"><h2>No family linked</h2><p>You are signed in as <b>${esc(user.email)}</b>, but this account is not part of a family. If you were invited, make sure you signed in with the same email the head used. A household head can create a new family instead.</p><div class="row"><button data-act="authview2" data-v="create">Create a family</button><button data-act="signout">Sign out</button></div></div>`}
const authErr=e=>({'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'No account with that email.','auth/email-already-in-use':'An account with this email already exists. Sign in instead.','auth/weak-password':'Choose a stronger password (at least 8 characters).','auth/too-many-requests':'Too many attempts. Wait a few minutes and try again.','auth/network-request-failed':'No internet connection.'})[e.code]||e.message;

async function createFamily(f){
  const email=f.get('email').trim().toLowerCase();
  let u=auth.currentUser;
  if(!u||u.email!==email)u=(await createUserWithEmailAndPassword(auth,email,f.get('pw'))).user;
  const id=doc(collection(db,'families')).id,mid=uid();
  await setDoc(doc(db,'families',id),{name:f.get('family').trim(),currency:f.get('currency'),headUid:u.uid,headMid:mid,review:{freq:'weekly',dow:'6',dom:28,time:'19:00'},createdAt:Date.now()});
  await setDoc(doc(db,'users',u.uid),{fid:id,mid});
  await setDoc(doc(db,'families',id,'members',mid),{id:mid,name:f.get('name').trim(),pos:f.get('pos'),email,uid:u.uid,head:true,access:{budget:true,goals:true,meals:true,reports:true},ts:Date.now()});
  authView='signin';await onUser(u);location.hash='family';
}

/* Invitation: creates the member's sign-in in a separate, temporary Firebase session
   (so the head stays signed in), then sends Firebase's "set your password" email. */
async function invite(m){
  if(!m.email)throw new Error('Add an email address first.');
  let newUid=m.uid;
  if(!newUid){
    const tmp=initializeApp(firebaseConfig,'invite-'+uid());
    try{const a2=getAuth(tmp);const rnd=crypto.getRandomValues(new Uint32Array(4)).join('-')+'Aa1!';
      const cred=await createUserWithEmailAndPassword(a2,m.email,rnd);newUid=cred.user.uid;await signOut(a2)}
    catch(e){if(e.code==='auth/email-already-in-use')throw new Error('This email already has an Uchumika account that is not linked to your family. Ask the person to use another email, or remove the old account in the Firebase console (Authentication › Users) and invite again.');throw e}
    finally{deleteApp(tmp).catch(()=>{})}
    await setDoc(doc(db,'users',newUid),{fid,mid:m.id});
  }
  await updateDoc(fref('members',m.id),{uid:newUid,invitedAt:Date.now()});
  await sendPasswordResetEmail(auth,m.email);
}

/* ================= small html helpers ================= */
const chip=s=>`<span class="chip ${s}">${({pending:'Awaiting approval',approved:'Approved',rejected:'Not approved'})[s]||esc(s)}</span>`;
const yn=b=>b?'<span class="chip yes">Followed plan</span>':'<span class="chip no">Deviated</span>';
const empty=t=>`<div class="empty">${t}</div>`;
const opt=(v,l,sel)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(l??v)}</option>`;
function audTxt(i){const a=audOf(i);if(a==='all')return'Everyone with access';return a.length?a.map(nm).map(esc).join(', '):'Only the head'}
function itemActs(i){
  const b=[];const s=st(i);
  if(isHead()){if(s!=='approved')b.push(`<button class="sm pri" data-act="approve" data-id="${i.id}">Approve</button>`);if(s!=='rejected')b.push(`<button class="sm" data-act="reject" data-id="${i.id}">Reject</button>`);b.push(`<button class="sm" data-act="aud" data-id="${i.id}">Who can see</button>`)}
  if(canEdit(i))b.push(`<button class="sm" data-act="edit" data-id="${i.id}">Edit</button>`,`<button class="sm" data-act="delitem" data-id="${i.id}">Delete</button>`);
  return b.length?`<div class="acts">${b.join('')}</div>`:'';
}
function phaseBanner(){
  const p=phase(month),pend=Object.values(D.items).filter(i=>inMonth(i,month)&&st(i)==='pending').length;
  if(p==='execution')return`<div class="banner exec"><div><b>Execution phase · ${monLabel(month)}</b><div class="mut">The plan is approved. ${[acc('budget')&&'log spending',acc('goals')&&'tick achievements',acc('meals')&&'record meals'].filter(Boolean).join(', ').replace(/^./,c=>'Now '+c)}.${pend?' '+pend+' new suggestion'+(pend>1?'s':'')+' awaiting approval.':''}</div></div>${isHead()?`<button class="sm" data-act="reopen">Reopen planning</button>`:''}</div>`;
  return`<div class="banner plan"><div><b>Planning phase · ${monLabel(month)}</b><div class="mut">Members suggest budget lines, goals and meals. ${pend} suggestion${pend===1?'':'s'} awaiting the head’s approval.</div></div>${isHead()?`<button class="sm pri" data-act="execute">Approve plan &amp; start execution</button>`:''}</div>`;
}

/* ================= HOME ================= */
function vHome(){
  const a=A(),t=today(),out=[];
  out.push(`<div class="sec"><h2>Habari, ${esc(a.name)}</h2><p class="mut" style="margin:4px 0 14px">${esc(a.pos)}${a.id===fam.headMid?' · Household head':''} · ${fmtD(t,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>${phaseBanner()}</div>`);
  const nr=nextReview();
  out.push(`<div class="sec grid">`+
    `<div class="card"><h3>Next family review</h3><p style="margin:8px 0 0;font:600 20px 'Inter Tight'">${nr?esc(nr):'Not scheduled yet'}</p><p class="mut">${nr?'Sit together and compare the plan with what happened.':isHead()?'Set the review schedule under Family.':'The head will set the schedule.'}</p></div>`+
    `<div class="card"><h3>Quick actions</h3><div class="row" style="margin-top:10px">${[
      acc('budget')&&`<button class="pri" data-act="form" data-f="spend">Log spending</button>`,
      acc('goals')&&`<button data-act="form" data-f="tick">Tick an achievement</button>`,
      acc('meals')&&`<button ${a.pos==='House help / Cook'?'class="pri"':''} data-act="form" data-f="cook">Log today’s cooking</button>`,
      acc('budget')&&`<button data-act="form" data-f="budget">Suggest budget line</button>`,
      acc('goals')&&`<button data-act="form" data-f="goal">Suggest a goal</button>`,
      acc('meals')&&`<button data-act="form" data-f="meal">Suggest a meal</button>`].filter(Boolean).join('')}</div></div>`+
    (isHead()?`<div class="card"><h3>Waiting for your approval</h3>${pendingSummary()}</div>`:'')+`</div>`);
  if(acc('budget')){const s=budgetStats(month);out.push(`<div class="sec"><h3 style="margin-bottom:10px">This month’s money</h3><div class="figs">
    <div class="fig"><span class="mut">Planned income</span><b>${money(s.pin)}</b></div>
    <div class="fig"><span class="mut">Planned spending</span><b>${money(s.pout)}</b></div>
    <div class="fig"><span class="mut">Spent so far</span><b>${money(s.aout)}</b></div>
    <div class="fig"><span class="mut">Left in budget</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div></div></div>`)}
  if(acc('meals'))out.push(`<div class="sec"><h3 style="margin-bottom:10px">Today’s menu</h3>${menuCard(t)}</div>`);
  if(acc('goals')){const gs=items('goal').filter(g=>st(g)==='approved'&&g.per==='day'&&inter(gRange(g),[t,t]));
    out.push(`<div class="sec"><h3 style="margin-bottom:10px">Today’s goals</h3>${gs.length?`<div class="list">${gs.map(g=>goalCard(g,true)).join('')}</div>`:empty('No daily goals for today.')}</div>`)}
  return out.join('');
}
function pendingSummary(){
  const p=Object.values(D.items).filter(i=>st(i)==='pending');
  if(!p.length)return'<p class="mut">Nothing pending.</p>';
  const c=k=>p.filter(i=>i.kind===k).length;
  return`<p style="margin:8px 0">${c('budget')} budget · ${c('goal')} goals · ${c('meal')} meals</p><div class="row"><a href="#budget">Budget</a><a href="#goals">Goals</a><a href="#meals">Meals</a></div>`;
}

/* ================= BUDGET ================= */
function budgetStats(m){
  const lines=items('budget').filter(i=>i.month===m&&st(i)==='approved');
  const sp=spendVisible().filter(s=>s.date.slice(0,7)===m);
  const pin=sum(lines.filter(l=>l.dir==='in'),l=>l.amt),pout=sum(lines.filter(l=>l.dir!=='in'),l=>l.amt);
  const aout=sum(sp.filter(s=>s.dir!=='in'),s=>s.amt),ain=sum(sp.filter(s=>s.dir==='in'),s=>s.amt);
  const pri={Need:0,Want:0,Saving:0};lines.filter(l=>l.dir!=='in').forEach(l=>pri[l.pri||PRI[l.cat]||'Want']+=Number(l.amt)||0);
  return{lines,sp,pin,pout,aout,ain,pri};
}
function vBudget(){
  const m=month,ph=phase(m),all=items('budget').filter(i=>i.month===m),s=budgetStats(m);
  const actual=id=>sum(s.sp.filter(x=>x.line===id),x=>x.amt);
  const bal=s.pin-s.pout,sr=s.pin?(s.pri.Saving+Math.max(0,bal))/s.pin:0;
  const tot=s.pri.Need+s.pri.Want+s.pri.Saving||1;
  const checks=[];
  if(s.pin&&bal<0)checks.push(`Planned spending is ${money(-bal)} more than planned income. A deficit must be covered by savings or debt — trim wants first.`);
  if(s.pin&&bal>=0)checks.push(`Balanced plan: ${money(bal)} left unallocated. Consider moving it to savings or the emergency fund.`);
  if(s.pin&&sr<.1)checks.push('Savings are below 10% of income. Pay yourself first: set the savings line before the wants.');
  if(s.pout&&!s.lines.some(l=>l.cat==='Emergency fund'))checks.push('No emergency fund line yet. Families usually aim for 3–6 months of essential spending.');
  if(s.pout&&s.pri.Want/tot>.3)checks.push('Wants take more than 30% of planned spending. Weigh each against its opportunity cost.');
  const line=l=>{const a=actual(l.id),over=l.dir!=='in'&&a>l.amt,p=l.amt?Math.min(100,a/l.amt*100):0;
    return`<div class="item ${st(l)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(l.desc||l.cat)}</b><div class="mut">${esc(l.cat)}${l.dir!=='in'?' · '+esc(l.pri||PRI[l.cat]||'Want'):''} · suggested by ${esc(nm(l.by))}${l.resp?' · responsible: '+esc(nm(l.resp)):''}</div></div><div style="text-align:right"><div class="amt">${money(l.amt)}</div>${chip(st(l))}</div></div>
    ${st(l)==='approved'&&ph==='execution'?`<div class="bar"><i class="${over?'over':''}" style="width:${p}%"></i></div><div class="mut">${l.dir==='in'?'Received':'Spent'} ${money(a)}${l.dir!=='in'?(over?' · '+money(a-l.amt)+' over':' · '+money(l.amt-a)+' left'):''}</div>`:''}
    ${l.hnote?`<div class="mut">Head’s note: ${esc(l.hnote)}</div>`:''}
    ${isHead()?`<div class="mut">Visible to: ${audTxt(l)}</div>`:''}${itemActs(l)}</div>`};
  const inc=all.filter(l=>l.dir==='in'),exp=all.filter(l=>l.dir!=='in');
  const myS=s.sp.slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>Budget · ${monLabel(m)}</h2><div class="row"><button data-act="form" data-f="budget">Suggest budget line</button><button class="pri" data-act="form" data-f="spend">Log spending</button></div></div>
  <div class="sec figs" style="margin-top:14px">
    <div class="fig"><span class="mut">Planned income</span><b>${money(s.pin)}</b></div>
    <div class="fig"><span class="mut">Planned spending</span><b>${money(s.pout)}</b></div>
    <div class="fig"><span class="mut">Planned balance</span><b class="${bal<0?'neg':'pos'}">${bal<0?'−':''}${money(Math.abs(bal))}</b></div>
    <div class="fig"><span class="mut">Savings rate</span><b>${Math.round(sr*100)}%</b></div>
    ${ph==='execution'?`<div class="fig"><span class="mut">Spent so far</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">Left to spend</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div>`:''}
  </div>
  ${s.pout?`<div class="sec card"><h3>Needs, wants and savings</h3><div class="split"><i style="width:${s.pri.Need/tot*100}%;background:var(--teal)"></i><i style="width:${s.pri.Want/tot*100}%;background:var(--amb)"></i><i style="width:${s.pri.Saving/tot*100}%;background:var(--ok)"></i></div>
   <div class="mut">Needs ${Math.round(s.pri.Need/tot*100)}% · Wants ${Math.round(s.pri.Want/tot*100)}% · Savings ${Math.round(s.pri.Saving/tot*100)}% — a common guide is 50 / 30 / 20.</div>
   ${checks.length?`<ul class="steps">${checks.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:''}</div>`:''}
  <div class="sec"><h3 style="margin-bottom:10px">Income</h3><div class="list">${inc.length?inc.map(line).join(''):empty('No income lines for this month.')}</div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Spending plan</h3><div class="list">${exp.length?exp.map(line).join(''):empty('No spending lines yet. Suggest the first one.')}</div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Spending log</h3>${myS.length?spendTable(myS):empty('Nothing logged this month.')}</div>`;
}
function spendTable(rows){
  return`<table class="stack"><thead><tr><th>Date</th><th>Member</th><th>Item</th><th class="n">Amount</th><th>Plan</th><th>Reason / note</th><th></th></tr></thead><tbody>${rows.map(s=>`<tr><td>${fmtD(s.date)}</td><td>${esc(nm(s.by))}</td><td>${esc(s.line?(D.items[s.line]?.desc||D.items[s.line]?.cat||'Budget line'):(s.cat||'Not in the plan'))}</td><td class="n">${s.dir==='in'?'+':''}${money(s.amt)}</td><td>${yn(s.followed)}</td><td>${esc([s.reason,s.note].filter(Boolean).join(' · '))}</td><td>${(isHead()||s.by===actId)?`<button class="sm link" data-act="delrec" data-c="spend" data-id="${s.id}">Delete</button>`:''}</td></tr>`).join('')}</tbody></table>`;
}

/* ================= GOALS ================= */
function gProg(g,R){
  const tk=Object.values(D.ticks).filter(t=>t.goal===g.id&&t.done);
  const gr=gRange(g),r=R?[maxS(gr[0],R[0]),minS(gr[1],R[1])]:gr;
  if(g.rep){const end=minS(r[1],today());const units=[];
    for(let d=r[0];d<=end;d=addDays(d,1)){const u=g.per==='day'?d:isoWeek(d);if(!units.includes(u))units.push(u)}
    const done=units.filter(u=>tk.some(t=>(g.per==='day'?t.date:isoWeek(t.date))===u)).length;
    return{units:units.length,done,label:done+' of '+units.length+(g.per==='day'?' days':' weeks')}}
  if(g.target>0){const v=sum(tk,t=>t.val);return{units:1,done:v>=g.target?1:0,frac:Math.min(1,v/g.target),label:(g.fin?money(v):v)+' of '+(g.fin?money(g.target):g.target+' '+(g.unit||''))}}
  return{units:1,done:tk.length?1:0,label:tk.length?'Achieved':'Not yet achieved'}}
function goalCard(g,compact){
  const p=gProg(g),pct=p.frac!=null?p.frac*100:p.units?p.done/p.units*100:0;
  const canTick=st(g)==='approved'&&(isHead()||!g.who?.length||g.who.includes(actId));
  const last=Object.values(D.ticks).filter(t=>t.goal===g.id).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
  return`<div class="item ${st(g)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(g.title)}</b><div class="mut">${g.fin?'Financial':'Non-financial'} · ${esc(gLabel(g))}${g.who?.length?' · '+g.who.map(nm).map(esc).join(', '):''}</div></div>${chip(st(g))}</div>
  ${st(g)==='approved'?`<div class="bar"><i style="width:${pct}%"></i></div><div class="mut">${esc(p.label)}${last?' · last update by '+esc(nm(last.by))+(last.done?'':' (not achieved: '+esc(last.note||'no reason')+')'):''}</div>`:''}
  ${!compact&&g.note?`<div class="mut">${esc(g.note)}</div>`:''}${!compact&&g.hnote?`<div class="mut">Head’s note: ${esc(g.hnote)}</div>`:''}
  <div class="acts">${canTick?`<button class="sm pri" data-act="form" data-f="tick" data-id="${g.id}">Tick</button>`:''}${compact?'':itemActs(g).replace(/^<div class="acts">|<\/div>$/g,'')}</div></div>`;
}
function vGoals(){
  const R=range('month',month);
  let gs=items('goal').filter(g=>inter(gRange(g),R));
  if(ui.gf!=='all')gs=gs.filter(g=>g.per===ui.gf);
  const by=k=>gs.filter(g=>g.per===k);
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>Goals · ${monLabel(month)}</h2><button class="pri" data-act="form" data-f="goal">Suggest a goal</button></div>
  <div class="sec" style="margin-top:12px"><div class="seg">${[['all','All'],...PERS.slice().reverse()].map(([k,l])=>`<button data-act="gf" data-k="${k}" aria-pressed="${ui.gf===k}">${l}</button>`).join('')}</div></div>
  ${gs.length?PERS.slice().reverse().filter(([k])=>by(k).length).map(([k,l])=>`<div class="sec"><h3 style="margin-bottom:10px">${l} goals</h3><div class="list">${by(k).map(g=>goalCard(g)).join('')}</div></div>`).join(''):`<div class="sec">${empty('No goals for this month yet. Goals can be yearly, quarterly, monthly, weekly or daily, financial or not.')}</div>`}`;
}

/* ================= ACHIEVEMENTS ================= */
function vAch(){
  const per=ui.achPer,key=keyOf(per,ui.achDate),R=range(per,key);
  const gs=items('goal').filter(g=>st(g)==='approved'&&(g.rep?inter(gRange(g),R):within(gRange(g),R)));
  const ev=gs.map(g=>({g,p:gProg(g,R)})).filter(x=>x.p.units>0);
  const units=sum(ev,x=>x.p.units),done=sum(ev,x=>x.p.done),pct=units?Math.round(done/units*100):0;
  const tk=Object.values(D.ticks).filter(t=>t.date>=R[0]&&t.date<=R[1]&&D.items[t.goal]&&canSee(D.items[t.goal]));
  const byM={};tk.filter(t=>t.done).forEach(t=>byM[t.by]=(byM[t.by]||0)+1);
  const mx=Math.max(1,...Object.values(byM));
  const misses=tk.filter(t=>!t.done);
  return`<div class="sec row sp"><h2>Achievements</h2><div class="seg">${PERS.map(([k,l])=>`<button data-act="achper" data-k="${k}" aria-pressed="${per===k}">${l}</button>`).join('')}</div></div>
  <div class="sec row" style="margin-top:12px"><button class="sm" data-act="achnav" data-n="-1" aria-label="Previous">‹</button><b style="min-width:12em;text-align:center">${esc(perLabel(per,key))}</b><button class="sm" data-act="achnav" data-n="1" aria-label="Next">›</button><button class="sm" data-act="achnav" data-n="0">Today</button></div>
  <div class="sec figs" style="margin-top:14px"><div class="fig"><span class="mut">Goals tracked</span><b>${ev.length}</b></div><div class="fig"><span class="mut">Targets reached</span><b>${done} / ${units}</b></div><div class="fig"><span class="mut">Achievement rate</span><b class="${pct>=70?'pos':pct<40&&units?'neg':''}">${pct}%</b></div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Goals in this period</h3>${ev.length?`<table class="stack"><thead><tr><th>Goal</th><th>Type</th><th>Period</th><th>Progress</th><th class="n">Score</th></tr></thead><tbody>${ev.map(({g,p})=>`<tr><td>${esc(g.title)}</td><td>${g.fin?'Financial':'Non-financial'}</td><td>${esc(gLabel(g))}</td><td>${esc(p.label)}</td><td class="n">${p.units?Math.round(p.done/p.units*100):0}%</td></tr>`).join('')}</tbody></table>`:empty('No approved goals fall inside this period.')}</div>
  <div class="sec"><h3 style="margin-bottom:10px">Ticks by member</h3>${Object.keys(byM).length?Object.entries(byM).sort((a,b)=>b[1]-a[1]).map(([id,n])=>`<div class="hbar"><span>${esc(nm(id))}</span><div class="tr"><i style="width:${n/mx*100}%;background:var(--teal)"></i></div><span>${n}</span></div>`).join(''):empty('No achievements ticked in this period.')}</div>
  ${misses.length?`<div class="sec"><h3 style="margin-bottom:10px">Missed, with reasons</h3><table class="stack"><thead><tr><th>Date</th><th>Member</th><th>Goal</th><th>Reason</th></tr></thead><tbody>${misses.map(t=>`<tr><td>${fmtD(t.date)}</td><td>${esc(nm(t.by))}</td><td>${esc(D.items[t.goal]?.title)}</td><td>${esc(t.note)}</td></tr>`).join('')}</tbody></table></div>`:''}`;
}

/* ================= MEALS ================= */
function planFor(d){
  const ms=items('meal').filter(i=>st(i)==='approved');const o={};
  ms.forEach(i=>{let hit=false;if(i.per==='day')hit=i.key===d;else if(i.per==='week')hit=i.key===isoWeek(d)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));else hit=i.key===d.slice(0,7)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));if(hit)(o[i.slot]||(o[i.slot]=[])).push(i)});
  return o;
}
function menuCard(d){const p=planFor(d);const logs=Object.values(D.cook).filter(c=>c.date===d);
  const rows=SLOTS.filter(s=>p[s]||logs.some(l=>l.slot===s));
  return`<div class="card">${rows.length?rows.map(s=>{const l=logs.find(x=>x.slot===s);return`<p style="margin:6px 0"><b>${s}:</b> ${(p[s]||[]).map(i=>esc(i.dish)).join(' or ')||'<span class="mut">no plan</span>'} ${l?' · cooked '+esc(l.cooked)+' '+yn(l.followed):''}</p>`}).join(''):'<p class="mut">No approved menu for this day.</p>'}<button class="sm" style="margin-top:8px" data-act="form" data-f="cook" data-d="${d}">Log cooking</button></div>`}
function vMeals(){
  const R=range('month',month);
  const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));
  const ws=weekStart(wk),days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const sug=items('meal').filter(i=>inter(range(i.per,i.key),R)).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const logs=Object.values(D.cook).filter(c=>c.date.slice(0,7)===month).sort((a,b)=>b.date.localeCompare(a.date));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>Meal plan</h2><div class="row"><button data-act="form" data-f="meal">Suggest a meal</button><button class="pri" data-act="form" data-f="cook">Log cooking</button></div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Today</h3>${menuCard(today())}</div>
  <div class="sec"><div class="row sp" style="margin-bottom:10px"><h3>${esc(perLabel('week',wk))}</h3><div class="row"><button class="sm" data-act="mweek" data-n="-1" aria-label="Previous week">‹</button><button class="sm" data-act="mweek" data-n="1" aria-label="Next week">›</button></div></div>
  <div class="days">${days.map(d=>{const p=planFor(d);return`<div class="card day ${d===today()?'today':''}"><h3>${fmtD(d,{weekday:'long',day:'numeric',month:'short'})}</h3>${SLOTS.map(s=>p[s]?`<p><span class="mut">${s}:</span> ${p[s].map(i=>esc(i.dish)).join(' or ')}</p>`:'').join('')||'<p class="mut">No plan</p>'}</div>`}).join('')}</div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Suggestions this month</h3><div class="list">${sug.length?sug.map(i=>`<div class="item ${st(i)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(i.slot)}: ${esc(i.dish)}</b><div class="mut">${PERNAME[i.per]} · ${esc(perLabel(i.per,i.key))}${i.dow!==''&&i.dow!=null?' · '+DOWS[+i.dow]+'s':''} · by ${esc(nm(i.by))}</div></div>${chip(st(i))}</div>${i.note?`<div class="mut">${esc(i.note)}</div>`:''}${isHead()?`<div class="mut">Visible to: ${audTxt(i)}</div>`:''}${itemActs(i)}</div>`).join(''):empty('No meal suggestions yet.')}</div></div>
  <div class="sec"><h3 style="margin-bottom:10px">Cooking log</h3>${logs.length?`<table class="stack"><thead><tr><th>Date</th><th>Meal</th><th>Cooked</th><th>Plan</th><th>Reason</th><th>By</th><th></th></tr></thead><tbody>${logs.map(c=>`<tr><td>${fmtD(c.date)}</td><td>${esc(c.slot)}</td><td>${esc(c.cooked)}</td><td>${yn(c.followed)}</td><td>${esc(c.reason)}</td><td>${esc(nm(c.by))}</td><td>${(isHead()||c.by===actId)?`<button class="sm link" data-act="delrec" data-c="cook" data-id="${c.id}">Delete</button>`:''}</td></tr>`).join('')}</tbody></table>`:empty('No cooking logged this month.')}</div>`;
}

/* ================= REPORTS ================= */
function bars(rows,fmt,color){const mx=Math.max(1,...rows.map(r=>Math.max(r[1],r[2]||0)));
  return rows.map(([l,v,v2])=>`<div class="hbar"><span>${esc(l)}</span><div class="tr" style="flex-direction:column;height:${v2!=null?18:12}px;gap:2px;background:none">${v2!=null?`<i style="width:${v2/mx*100}%;background:var(--line);height:8px;border-radius:4px"></i>`:''}<i style="width:${v/mx*100}%;background:${color||'var(--teal)'};height:${v2!=null?8:12}px;border-radius:4px"></i></div><span>${fmt(v)}${v2!=null?' / '+fmt(v2):''}</span></div>`).join('')}
function vReports(){
  const out=[`<div class="sec row sp"><h2>Reports · ${monLabel(month)}</h2>${isHead()?`<button class="pri" data-act="form" data-f="review">Record a family review</button>`:''}</div>`];
  if(acc('budget')){const s=budgetStats(month);
    const lines=s.lines.filter(l=>l.dir!=='in');
    const rows=lines.map(l=>[l.desc||l.cat,sum(s.sp.filter(x=>x.line===l.id),x=>x.amt),l.amt]);
    const un=sum(s.sp.filter(x=>!x.line&&x.dir!=='in'),x=>x.amt);if(un)rows.push(['Not in the plan',un,0]);
    const byM={};s.sp.filter(x=>x.dir!=='in').forEach(x=>byM[x.by]=(byM[x.by]||0)+x.amt);
    const fol=s.sp.filter(x=>x.followed).length,dev=s.sp.filter(x=>!x.followed);
    out.push(`<div class="sec figs"><div class="fig"><span class="mut">Budget used</span><b class="${s.aout>s.pout?'neg':''}">${s.pout?Math.round(s.aout/s.pout*100):0}%</b></div><div class="fig"><span class="mut">Spent</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">Income received</span><b>${money(s.ain)}</b></div><div class="fig"><span class="mut">Entries that followed plan</span><b>${s.sp.length?Math.round(fol/s.sp.length*100):0}%</b></div></div>
    <div class="sec card"><h3 style="margin-bottom:8px">Budget vs actual</h3><p class="mut" style="margin:0 0 6px">Teal is spent; grey is the budget.</p>${rows.length?bars(rows,money):'<p class="mut">No approved spending lines.</p>'}</div>
    <div class="sec card"><h3 style="margin-bottom:8px">Spending by member</h3>${Object.keys(byM).length?bars(Object.entries(byM).map(([k,v])=>[nm(k),v]),money):'<p class="mut">No spending logged.</p>'}</div>
    <div class="sec"><h3 style="margin-bottom:10px">Budget deviations</h3>${dev.length?spendTable(dev):empty('All logged spending followed the plan.')}</div>`)}
  if(acc('goals')){const R=range('month',month);const gs=items('goal').filter(g=>st(g)==='approved'&&inter(gRange(g),R));
    const rows=PERS.map(([k,l])=>{const e=gs.filter(g=>g.per===k).map(g=>gProg(g,g.rep?R:null));const u=sum(e,x=>x.units),d=sum(e,x=>x.done);return[l,u?Math.round(d/u*100):0,u]}).filter(r=>r[2]);
    out.push(`<div class="sec card"><h3 style="margin-bottom:8px">Goal achievement by level</h3>${rows.length?rows.map(([l,p])=>`<div class="hbar"><span>${l}</span><div class="tr"><i style="width:${p}%;background:var(--ok)"></i></div><span>${p}%</span></div>`).join(''):'<p class="mut">No approved goals this month.</p>'}<p class="mut" style="margin:8px 0 0">More detail in <a href="#achievements">Achievements</a>.</p></div>`)}
  if(acc('meals')){const logs=Object.values(D.cook).filter(c=>c.date.slice(0,7)===month);const f=logs.filter(c=>c.followed).length;
    out.push(`<div class="sec card"><h3>Meal plan adherence</h3><p style="font:600 28px 'Inter Tight';margin:6px 0">${logs.length?Math.round(f/logs.length*100):0}%</p><p class="mut" style="margin:0">${f} of ${logs.length} meals cooked as planned this month.</p>${logs.filter(c=>!c.followed).length?`<ul class="steps">${logs.filter(c=>!c.followed).map(c=>`<li>${fmtD(c.date)} ${esc(c.slot)}: ${esc(c.cooked)} — ${esc(c.reason)}</li>`).join('')}</ul>`:''}</div>`)}
  const rv=Object.values(D.reviews).sort((a,b)=>b.date.localeCompare(a.date));
  out.push(`<div class="sec"><h3 style="margin-bottom:10px">Family reviews</h3><p class="mut" style="margin:-4px 0 10px">Next review: ${esc(nextReview()||'not scheduled')}</p>${rv.length?`<div class="list">${rv.map(r=>`<div class="item"><div class="t"><b>${fmtD(r.date,{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</b>${isHead()?`<button class="sm link" data-act="delrec" data-c="reviews" data-id="${r.id}">Delete</button>`:''}</div>${r.notes?`<div><span class="mut">Discussion:</span> ${esc(r.notes)}</div>`:''}${r.actions?`<div><span class="mut">Agreed actions:</span> ${esc(r.actions)}</div>`:''}</div>`).join('')}</div>`:empty('No reviews recorded yet.')}</div>`);
  return out.join('');
}

/* ================= FAMILY (head) ================= */
function nextReview(){const r=fam?.review;if(!r?.freq)return'';const t=new Date(),tm=r.time||'19:00';
  let d=new Date(t.getFullYear(),t.getMonth(),t.getDate());const[hh,mm]=tm.split(':').map(Number);const at=x=>{const y=new Date(x);y.setHours(hh,mm,0,0);return y};
  if(r.freq==='daily'){if(at(d)<t)d.setDate(d.getDate()+1)}
  else if(r.freq==='weekly'){const want=+r.dow;let k=0;while(k<8&&(((d.getDay()+6)%7)!==want||at(d)<t)){d.setDate(d.getDate()+1);k++}}
  else{const dom=Math.min(+r.dom||1,28);d=new Date(t.getFullYear(),t.getMonth(),dom);if(at(d)<t)d=new Date(t.getFullYear(),t.getMonth()+1,dom)}
  return d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})+' at '+tm}
function vFamily(){
  const ms=members(),r=fam.review||{};
  const rv=!r.freq?'Not set':r.freq==='daily'?'Every day at '+(r.time||'19:00'):r.freq==='weekly'?'Every '+DOWS[+r.dow]+' at '+(r.time||'19:00'):'Every month on day '+r.dom+' at '+(r.time||'19:00');
  const status=m=>m.head?'Head':!m.email?'No sign-in (head logs for them)':m.invitedAt?'Invited '+fmtD(ymd(new Date(m.invitedAt))):'Not invited yet';
  return`<div class="sec row sp"><h2>Family members</h2><button class="pri" data-act="form" data-f="member">Add member</button></div>
  <div class="sec" style="margin-top:12px"><table class="stack"><thead><tr><th>Name</th><th>Position</th><th>Email (username)</th><th>Sign-in</th><th>Can open</th><th></th></tr></thead><tbody>${ms.map(m=>`<tr><td>${esc(m.name)}${m.head?' <span class="chip">Head</span>':''}</td><td>${esc(m.pos)}</td><td>${esc(m.email||'—')}</td><td>${esc(status(m))}</td><td>${m.head?'Everything':SECS.filter(([k])=>m.access?.[k]).map(x=>x[1]).join(', ')||'Home only'}</td><td><div class="row"><button class="sm" data-act="form" data-f="member" data-id="${m.id}">Edit</button>${m.head?'':`${m.email?`<button class="sm" data-act="invite" data-id="${m.id}">${m.invitedAt?'Resend invitation':'Send invitation'}</button>`:''}<button class="sm" data-act="viewas" data-id="${m.id}">Act as</button><button class="sm" data-act="delmember" data-id="${m.id}">Remove</button>`}</div></td></tr>`).join('')}</tbody></table></div>
  <div class="sec grid">
   <div class="card"><h3>Family review schedule</h3><p style="margin:8px 0">${esc(rv)}</p><p class="mut">Next: ${esc(nextReview()||'—')}</p><button class="sm" data-act="form" data-f="settings">Change schedule &amp; settings</button></div>
   <div class="card"><h3>${monLabel(month)} plan</h3><p style="margin:8px 0">${phase(month)==='execution'?'Execution phase':'Planning phase'}</p>${phase(month)==='execution'?'<button class="sm" data-act="reopen">Reopen planning</button>':'<button class="sm pri" data-act="execute">Approve plan &amp; start execution</button>'}</div>
  </div>
  <div class="sec note"><h3>How members join</h3><ol class="steps">
   <li>Add the member with their email address and choose what they can open. Tick <b>Send invitation email</b>.</li>
   <li>They receive an email from <b>noreply@uchumika-1b714.firebaseapp.com</b> titled <b>“Reset your password for Uchumika”</b> (check spam). That is the invitation: the link lets them choose their password. Their email is their username.</li>
   <li>They install the app (Android APK, or the web version on iPhone and computers) and sign in.</li>
   <li>Young children without email can be added without one. Use <b>Act as</b> to record their spending or ticks for them.</li>
   <li><b>Remove</b> takes a person’s access away immediately. <b>Who can see</b> on any budget line, goal or meal limits it to chosen members; the server enforces this.</li></ol></div>`;
}

/* ================= forms ================= */
let curForm=null;
const memberOpts=(sel,blank)=>(blank?opt('',blank):'')+members().map(m=>opt(m.id,m.name+' · '+m.pos,m.id===sel)).join('');
const checks=(name,list,selected)=>`<div class="checks">${list.map(([v,l])=>`<label><input type="checkbox" name="${name}" value="${esc(v)}" ${selected.includes(v)?'checked':''}> ${esc(l)}</label>`).join('')}</div>`;
const newItem=(i,kind)=>({...(i||{}),kind,id:i?.id||uid(),by:i?.by||actId,ts:i?.ts||Date.now(),status:i?.status||'pending',aud:i?.aud||'all'});
const FORMS={
 budget:{t:i=>i?'Edit budget line':'Suggest a budget line',h:i=>{const v=i||{dir:'out',month,cat:'Food & groceries'};return`
  <div class="two"><label>Type<select name="dir">${opt('out','Spending',v.dir!=='in')}${opt('in','Income',v.dir==='in')}</select></label><label>Month<input type="month" name="month" value="${esc(v.month)}" required></label></div>
  <label>Category<select name="cat">${OUTC.map(([c])=>opt(c,c,c===v.cat)).join('')}<option disabled>── Income ──</option>${INC.map(c=>opt(c,c,c===v.cat)).join('')}</select></label>
  <label>Description<input name="desc" maxlength="80" value="${esc(v.desc)}" placeholder="e.g. Monthly groceries at the market"></label>
  <div class="two"><label>Amount (${cur()})<input type="number" name="amt" min="0" step="any" inputmode="decimal" required value="${v.amt??''}"></label><label>Priority<select name="pri">${['','Need','Want','Saving'].map(p=>opt(p,p||'Automatic',p===(v.pri||''))).join('')}</select></label></div>
  <label>Responsible member<select name="resp">${memberOpts(v.resp,'Nobody in particular')}</select></label>
  <label>Why is this needed?<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const o={...newItem(i,'budget'),dir:f.get('dir'),month:f.get('month'),cat:f.get('cat'),desc:f.get('desc').trim(),amt:+f.get('amt'),pri:f.get('pri'),resp:f.get('resp'),note:f.get('note').trim()};
   if(o.dir==='in'&&!INC.includes(o.cat))o.cat='Other income';if(o.dir!=='in'&&INC.includes(o.cat))o.cat='Other';await put('items',o.id,o)}},
 goal:{t:i=>i?'Edit goal':'Suggest a goal',h:i=>{const v=i||{per:'month',fin:false,who:[actId]};const anchor=v.key?(v.rep?v.key+'-01':range(v.per,v.key)[0]):month+'-01';return`
  <label>Goal<input name="title" required maxlength="100" value="${esc(v.title)}" placeholder="e.g. Save for school fees, read 20 pages a day"></label>
  <div class="two"><label>Kind<select name="fin">${opt('0','Non-financial',!v.fin)}${opt('1','Financial',v.fin)}</select></label><label>Level<select name="per">${PERS.map(([k,l])=>opt(k,l,k===v.per)).join('')}</select></label></div>
  <div class="two"><label>For the period containing<input type="date" name="anchor" required value="${esc(anchor)}"></label><label>Repeat<select name="rep">${opt('0','Once',!v.rep)}${opt('1','Every day / week of that month',!!v.rep)}</select></label></div>
  <div class="two"><label>Target (optional)<input type="number" name="target" min="0" step="any" value="${v.target||''}" placeholder="${cur()} or a number"></label><label>Unit (non-financial)<input name="unit" maxlength="20" value="${esc(v.unit)}" placeholder="e.g. books, km"></label></div>
  <label>Who is responsible</label>${checks('who',members().map(m=>[m.id,m.name]),v.who||[])}
  <label>Notes<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const per=f.get('per'),rep=f.get('rep')==='1'&&(per==='day'||per==='week'),a=f.get('anchor');
   const o={...newItem(i,'goal'),title:f.get('title').trim(),fin:f.get('fin')==='1',per,rep,key:rep?a.slice(0,7):keyOf(per,a),target:+f.get('target')||0,unit:f.get('unit').trim(),who:f.getAll('who'),note:f.get('note').trim()};await put('items',o.id,o)}},
 meal:{t:i=>i?'Edit meal suggestion':'Suggest a meal',h:i=>{const v=i||{per:'day',slot:'Dinner',dow:''};const anchor=v.key?range(v.per,v.key)[0]:(today().slice(0,7)===month?today():month+'-01');return`
  <div class="two"><label>Plan for<select name="per">${opt('day','One day',v.per==='day')}${opt('week','A week',v.per==='week')}${opt('month','The whole month',v.per==='month')}</select></label><label>Date (or any day in the week / month)<input type="date" name="anchor" required value="${esc(anchor)}"></label></div>
  <div class="two"><label>Meal<select name="slot">${SLOTS.map(s=>opt(s,s,s===v.slot)).join('')}</select></label><label>On which day (week / month plans)<select name="dow">${opt('','Every day',v.dow===''||v.dow==null)}${DOWS.map((d,k)=>opt(String(k),d+'s',String(v.dow)===String(k))).join('')}</select></label></div>
  <label>Dish<input name="dish" required maxlength="80" value="${esc(v.dish)}" placeholder="e.g. Ugali, samaki and mchicha"></label>
  <label>Notes for the cook<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const per=f.get('per');const o={...newItem(i,'meal'),per,key:keyOf(per,f.get('anchor')),slot:f.get('slot'),dow:per==='day'?'':f.get('dow'),dish:f.get('dish').trim(),note:f.get('note').trim()};await put('items',o.id,o)}},
 spend:{t:()=>'Log spending',h:()=>{const d=today().slice(0,7)===month?today():month+'-01';const ls=items('budget').filter(l=>l.month===month&&st(l)==='approved');return`
  <div class="two"><label>Type<select name="dir">${opt('out','Money spent')}${opt('in','Money received')}</select></label><label>Date<input type="date" name="date" required value="${d}"></label></div>
  <label>Amount (${cur()})<input type="number" name="amt" min="0" step="any" inputmode="decimal" required></label>
  <label>Budget line<select name="line">${ls.map(l=>opt(l.id,(l.desc||l.cat)+' · '+money(l.amt))).join('')}${opt('','Not in the plan')}</select></label>
  <label>Category (if not in the plan)<select name="cat">${[...OUTC.map(x=>x[0]),...INC].map(c=>opt(c)).join('')}</select></label>
  <label>Did this follow the plan?<select name="followed">${opt('1','Yes')}${opt('0','No')}</select></label>
  <label>Why not? (required if it did not follow the plan)<input name="reason" maxlength="200"></label>
  <label>Note<input name="note" maxlength="120" placeholder="e.g. paid by mobile money"></label>
  ${ls.length?'':'<p class="mut">No approved budget lines for '+monLabel(month)+' yet, so this will be recorded as outside the plan.</p>'}`},
  check:f=>{if((f.get('followed')==='0'||!f.get('line'))&&!f.get('reason').trim())return'Please write why this spending did not follow the plan.'},
  save:async f=>{const line=f.get('line');const o={id:uid(),by:actId,ts:Date.now(),dir:f.get('dir'),date:f.get('date'),amt:+f.get('amt'),line,cat:line?D.items[line]?.cat:f.get('cat'),followed:!!line&&f.get('followed')==='1',reason:f.get('reason').trim(),note:f.get('note').trim()};await put('spend',o.id,o)}},
 tick:{t:()=>'Tick an achievement',h:id=>{const gs=items('goal').filter(g=>st(g)==='approved'&&inter(gRange(g),[addDays(today(),-62),addDays(today(),62)])&&(isHead()||!g.who?.length||g.who.includes(actId)));
  if(!gs.length)return'<p class="mut">There are no approved goals assigned to you right now.</p>';return`
  <label>Goal<select name="goal">${gs.map(g=>opt(g.id,g.title+' · '+gLabel(g),g.id===id)).join('')}</select></label>
  <div class="two"><label>Date<input type="date" name="date" required value="${today()}"></label><label>Achieved?<select name="done">${opt('1','Yes, achieved')}${opt('0','No, not achieved')}</select></label></div>
  <label>Amount or quantity achieved (for goals with a target)<input type="number" name="val" min="0" step="any"></label>
  <label>Note — and the reason if not achieved<textarea name="note" maxlength="300"></textarea></label>`},
  check:f=>{if(!f.get('goal'))return'No goal selected.';if(f.get('done')==='0'&&!f.get('note').trim())return'Please write why it was not achieved.'},
  save:async f=>{const o={id:uid(),goal:f.get('goal'),by:actId,ts:Date.now(),date:f.get('date'),done:f.get('done')==='1',val:+f.get('val')||0,note:f.get('note').trim()};await put('ticks',o.id,o)}},
 cook:{t:()=>'Log cooking',h:d=>{d=d||today();const p=planFor(d);return`
  <div class="two"><label>Date<input type="date" name="date" required value="${d}"></label><label>Meal<select name="slot">${SLOTS.map(s=>opt(s,s,s==='Lunch')).join('')}</select></label></div>
  <div class="note">${SLOTS.map(s=>p[s]?`<div><b>${s} plan:</b> ${p[s].map(i=>esc(i.dish)).join(' or ')}</div>`:'').join('')||'No approved plan for this date.'}</div>
  <label>What was cooked<input name="cooked" required maxlength="100"></label>
  <label>Did you follow the plan?<select name="followed">${opt('1','Yes')}${opt('0','No')}</select></label>
  <label>Reason for not following the plan<textarea name="reason" maxlength="300" placeholder="e.g. no fish at the market"></textarea></label>`},
  check:f=>{if(f.get('followed')==='0'&&!f.get('reason').trim())return'Please write why the plan was not followed.'},
  save:async f=>{const o={id:uid(),by:actId,ts:Date.now(),date:f.get('date'),slot:f.get('slot'),cooked:f.get('cooked').trim(),followed:f.get('followed')==='1',reason:f.get('reason').trim()};await put('cook',o.id,o)}},
 member:{t:id=>id?'Edit member':'Add family member',h:id=>{const v=D.members[id]||{pos:'Mother',access:defAccess('Mother')};return`
  <label>Name<input name="name" required maxlength="60" value="${esc(v.name)}"></label>
  <label>Position<select name="pos" id="fPos">${POS.map(p=>opt(p,p,p===v.pos)).join('')}</select></label>
  <label>Email — this becomes their username<input type="email" name="email" maxlength="120" value="${esc(v.email)}" placeholder="name@example.com" ${v.uid&&!v.head?'readonly':''}></label>
  ${v.uid&&!v.head?'<p class="mut">The email cannot be changed after an invitation. Remove the member and add them again to use a different email.</p>':''}
  ${v.head?'<p class="mut">As household head you can see and approve everything.</p>':`<label>Sections this person can open</label>${checks('access',SECS,SECS.map(x=>x[0]).filter(k=>v.access?.[k]))}
  ${v.uid?'':`<div class="checks"><label><input type="checkbox" name="send" value="1" checked> Send invitation email now</label></div>`}`}`},
  save:async(f,id)=>{const old=D.members[id]||{};const o={...old,id:id||uid(),name:f.get('name').trim(),pos:f.get('pos'),email:(old.uid&&!old.head)?old.email:f.get('email').trim().toLowerCase(),ts:old.ts||Date.now()};
   if(!old.head){o.access={};f.getAll('access').forEach(k=>o.access[k]=true)}
   if(o.email&&members().some(m=>m.id!==o.id&&m.email===o.email))throw new Error('Another member already uses this email.');
   await setDoc(fref('members',o.id),clean(o));D.members[o.id]=o;await recomputeAll();
   if(f.get('send')&&o.email&&!old.uid){await invite(o);toast('Invitation sent to '+o.email)}}},
 settings:{t:()=>'Review schedule & settings',h:()=>{const r=fam.review||{};return`
  <label>Family name<input name="family" required value="${esc(fam.name)}"></label>
  <label>Currency<select name="currency">${CURS.map(c=>opt(c,c,c===cur())).join('')}</select></label>
  <label>Family review<select name="freq">${opt('daily','Daily',r.freq==='daily')}${opt('weekly','Weekly',r.freq==='weekly'||!r.freq)}${opt('monthly','Monthly',r.freq==='monthly')}</select></label>
  <div class="two"><label>Day of the week (weekly)<select name="dow">${DOWS.map((d,k)=>opt(String(k),d,String(r.dow??6)===String(k))).join('')}</select></label><label>Date of the month (monthly)<input type="number" name="dom" min="1" max="28" value="${r.dom||28}"></label></div>
  <label>Time<input type="time" name="time" value="${esc(r.time||'19:00')}"></label>`},
  save:async f=>{await updateDoc(doc(db,'families',fid),{name:f.get('family').trim(),currency:f.get('currency'),review:{freq:f.get('freq'),dow:f.get('dow'),dom:+f.get('dom')||28,time:f.get('time')||'19:00'}})}},
 review:{t:()=>'Record a family review',h:()=>`<label>Date<input type="date" name="date" required value="${today()}"></label>
  <label>What did we discuss? Deviations and their reasons<textarea name="notes" maxlength="1500"></textarea></label>
  <label>Agreed actions<textarea name="actions" maxlength="1000"></textarea></label>`,
  save:async f=>{const o={id:uid(),date:f.get('date'),notes:f.get('notes').trim(),actions:f.get('actions').trim(),by:actId,ts:Date.now()};await put('reviews',o.id,o)}},
 aud:{t:()=>'Who can see this?',h:id=>{const a=D.items[id]?.aud||'all';const others=members().filter(m=>!m.head);return`
  <label><select name="mode">${opt('all','Everyone who can open this section',a==='all')}${opt('some','Only the members I choose',a!=='all')}</select></label>
  ${checks('ids',others.map(m=>[m.id,m.name+' · '+m.pos]),a==='all'?[]:a)}
  <p class="mut">You always see everything. The person who suggested it can also always see it.</p>`},
  save:async(f,id)=>{const i={...D.items[id],aud:f.get('mode')==='all'?'all':f.getAll('ids')};await put('items',id,i);D.items[id]=i;await recomputeAll()}},
 reject:{t:()=>'Reject suggestion',h:id=>{const i=D.items[id];return`<p>${esc(i?.title||i?.desc||i?.dish||i?.cat)}</p><label>Reason (the member will see it)<textarea name="note" maxlength="300"></textarea></label>`},
  save:async(f,id)=>{const i={...D.items[id],status:'rejected',hnote:f.get('note').trim()};await put('items',id,i);D.items[id]=i;await recomputeAll()}},
 account:{t:()=>'Your account',h:()=>`<p>Signed in as <b>${esc(user.email)}</b>.</p><div class="row"><button type="button" data-act="pwreset">Email me a password change link</button><button type="button" data-act="signout">Sign out</button></div>`,noSave:1},
 confirm:{t:a=>a.t,h:a=>`<p>${esc(a.msg)}</p>`,save:async(f,a)=>a.run(),ok:a=>a.ok||'Confirm'}
};
function openForm(kind,arg){
  const F=FORMS[kind];const it=(kind==='budget'||kind==='goal'||kind==='meal')&&arg?D.items[arg]:arg;
  curForm={kind,arg};
  $('#dlg').innerHTML=`<h2 id="dlgT">${esc(F.t(it))}</h2><form id="dlgF" novalidate>${F.h(it)}<div class="err" id="dlgE"></div><div class="foot"><button type="button" data-act="close">${F.noSave?'Close':'Cancel'}</button>${F.noSave?'':`<button class="pri" type="submit">${esc(F.ok?F.ok(it):'Save')}</button>`}</div></form>`;
  $('#ov').hidden=false;setTimeout(()=>$('#dlgF')?.querySelector('input:not([readonly]),select,textarea')?.focus(),30);
  $('#dlgF').onsubmit=async e=>{e.preventDefault();const fm=e.target;
    if(!fm.checkValidity()){fm.reportValidity();return}
    const fd=new FormData(fm),err=F.check?.(fd);if(err){$('#dlgE').textContent=err;return}
    const b=fm.querySelector('[type=submit]');b.disabled=true;b.textContent='Saving…';
    try{await F.save(fd,it);closeForm();toast('Saved')}catch(x){$('#dlgE').textContent=authErr(x)||'Could not save.';b.disabled=false;b.textContent='Save'}};
}
function closeForm(){$('#ov').hidden=true;$('#dlg').innerHTML='';curForm=null}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeForm()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ov').hidden)closeForm()});
let tT;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tT);tT=setTimeout(()=>t.hidden=true,3200)}
const confirmDo=(t,msg,run,ok)=>openForm('confirm',{t,msg,run,ok});

/* ================= actions ================= */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  try{switch(a){
  case'close':closeForm();break;
  case'authview':authView=b.dataset.v;render();break;
  case'authview2':authView=b.dataset.v;await signOut(auth);break;
  case'signout':closeForm();lsSet('uch-as',null);authView='signin';await signOut(auth);break;
  case'account':openForm('account');break;
  case'pwreset':await sendPasswordResetEmail(auth,user.email);closeForm();toast('Check your email for a password change link.');break;
  case'form':openForm(b.dataset.f,b.dataset.f==='cook'?(b.dataset.d||null):id||null);break;
  case'edit':openForm(D.items[id].kind,id);break;
  case'approve':await put('items',id,{...D.items[id],status:'approved',hnote:''});toast('Approved');break;
  case'reject':openForm('reject',id);break;
  case'aud':openForm('aud',id);break;
  case'invite':b.disabled=true;await invite(D.members[id]);toast('Invitation sent to '+D.members[id].email);break;
  case'delitem':confirmDo('Delete this suggestion?','It will be removed for everyone.',()=>del('items',id),'Delete');break;
  case'delrec':confirmDo('Delete this entry?','This cannot be undone.',()=>del(b.dataset.c,id),'Delete');break;
  case'delmember':confirmDo('Remove '+nm(id)+'?','Their access ends immediately. Their past entries stay in the records.',async()=>{const m=D.members[id];if(m?.uid)await deleteDoc(doc(db,'users',m.uid));await del('members',id);delete D.members[id];await recomputeAll()},'Remove');break;
  case'execute':{const p=Object.values(D.items).filter(i=>inMonth(i,month)&&st(i)==='pending');
    confirmDo('Approve the '+monLabel(month)+' plan?',p.length+' pending suggestion'+(p.length===1?'':'s')+' will be approved, and the execution phase opens for everyone. You can still reject single items afterwards.',async()=>{let bt=writeBatch(db);p.forEach(i=>{const o={...i,status:'approved'};bt.update(fref('items',i.id),{status:'approved',readers:readersFor('items',o)})});bt.set(fref('phases',month),{state:'execution',at:Date.now()});await bt.commit()},'Approve & start');break}
  case'reopen':confirmDo('Reopen planning for '+monLabel(month)+'?','Members can suggest changes again. Approved items stay approved.',()=>setDoc(fref('phases',month),{state:'planning',at:Date.now()}),'Reopen');break;
  case'viewas':lsSet('uch-as',id);location.hash='home';render();break;
  case'unswitch':lsSet('uch-as',null);render();break;
  case'gf':ui.gf=b.dataset.k;render();break;
  case'achper':ui.achPer=b.dataset.k;render();break;
  case'achnav':ui.achDate=+b.dataset.n?shiftPeriod(ui.achPer,ui.achDate,+b.dataset.n):today();render();break;
  case'mweek':{const R=range('month',month);const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));ui.mealWeek=isoWeek(addDays(weekStart(wk),7*+b.dataset.n));render();break}
  }}catch(x){b.disabled=false;toast(authErr(x)||'Something went wrong')}
});
document.addEventListener('submit',async e=>{
  const id=e.target.id;if(!['signinF','createF','resetF'].includes(id))return;e.preventDefault();
  const f=new FormData(e.target),btn=e.target.querySelector('button[type=submit]'),err=$('#authE');btn.disabled=true;err.textContent='';
  try{
    if(id==='signinF')await signInWithEmailAndPassword(auth,f.get('email').trim(),f.get('pw'));
    else if(id==='resetF'){await sendPasswordResetEmail(auth,f.get('email').trim());err.textContent='If that email has an account, a reset link is on its way.';}
    else await createFamily(f);
  }catch(x){err.textContent=authErr(x)}finally{btn.disabled=false}
});
document.addEventListener('change',e=>{if(e.target.id==='fPos'){const ac=defAccess(e.target.value);document.querySelectorAll('#dlgF [name=access]').forEach(c=>c.checked=!!ac[c.value])}});

if('serviceWorker' in navigator&&location.protocol==='https:'&&!/localhost/.test(location.hostname))navigator.serviceWorker.register('sw.js').catch(()=>{});
render();
