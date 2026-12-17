"use strict";
// Prevent browser translation from changing MAYG labels and command names.
document.documentElement.setAttribute("translate","no");
document.documentElement.classList.add("notranslate");
if(document.body){
 document.body.setAttribute("translate","no");
 document.body.classList.add("notranslate");
}
document.addEventListener("DOMContentLoaded",()=>{
 document.body.setAttribute("translate","no");
 document.body.classList.add("notranslate");
 document.querySelectorAll("#loginView,#app,#loginView *,#app *").forEach(node=>{
  node.setAttribute("translate","no");
  node.classList.add("notranslate");
 });
});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(reg=>reg.update()).catch(()=>{}));
const API_BASE="https://mayg-sms-bridge.mwiseco2025.workers.dev";
const $=id=>document.getElementById(id);let token=localStorage.getItem("mayg_session")||"",role="viewer",profile=null,events=[],commands=[],dashboard=null,isAdmin=false,aiProviders=[],freeModels=[],aiAdminLoaded=false,aiRevealTimer=null;
/* Bind mobile navigation immediately, before optional admin widgets can fail. */
function closeSidebar(){document.body.classList.remove("menu-open");$("mobileOverlay")?.classList.remove("show");$("menuToggle")?.setAttribute("aria-expanded","false");}
function toggleSidebar(){const open=!document.body.classList.contains("menu-open");document.body.classList.toggle("menu-open",open);$("mobileOverlay")?.classList.toggle("show",open);$("menuToggle")?.setAttribute("aria-expanded",String(open));}
$("menuToggle")?.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();toggleSidebar();},true);
$("mobileOverlay")?.addEventListener("click",closeSidebar);
window.addEventListener("keydown",e=>{if(e.key==="Escape")closeSidebar();});

function notice(message,error=false){const n=$("notice");n.textContent=message;n.classList.add("show");n.style.borderLeft=error?"3px solid #e36a78":"3px solid var(--accent)";clearTimeout(notice.timer);notice.timer=setTimeout(()=>n.classList.remove("show"),3600);}
async function api(path,opts={}){const headers={"Content-Type":"application/json",...(opts.headers||{})};if(token)headers.Authorization="Bearer "+token;const r=await fetch(API_BASE+path,{...opts,headers});const data=await r.json().catch(()=>({error:"Jibu la server halisomeki."}));if(!r.ok){const error=new Error(data.error||"Ombi limeshindwa.");error.status=r.status;throw error;}return data;}
function fmt(t){return t?new Date(Number(t)*1000).toLocaleString():"—";}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function empty(target,message){target.replaceChildren(el("div","empty",message));}
function setTheme(mode){const actual=mode==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;document.body.dataset.theme=actual;localStorage.setItem("mayg_theme",mode);document.querySelectorAll("[data-theme]").forEach(b=>b.classList.toggle("active",b.dataset.theme===mode));$("themeToggle").textContent=actual==="dark"?"☼":"☾";}
function showLogin(){$("loginView").hidden=false;$("app").hidden=true;}
function showApp(){$("loginView").hidden=true;$("app").hidden=false;}
function switchPage(page){if(["ai-providers","ai-models","ai-health"].includes(page)&&!isAdmin){notice("Sehemu hii inapatikana kwa Admin pekee.",true);return;}const names={overview:"Dashboard",messages:"SMS Manager",conversations:"Conversations",ai:"AI Assistant","ai-providers":"Provider Manager","ai-models":"Models Explorer","ai-health":"AI Health",commands:"Command Center",devices:"Devices",contacts:"Contacts",users:"Users & Roles",security:"Security",activity:"Activity Logs",settings:"Settings"};document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+page));document.querySelectorAll("[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===page));$("pageCrumb").textContent=names[page]||"Dashboard";document.body.classList.remove("menu-open");$("mobileOverlay").classList.remove("show");if(["ai","ai-providers","ai-models","ai-health"].includes(page)&&isAdmin&&!aiAdminLoaded)loadAiAdminData().catch(e=>notice(e.message,true));}
async function loadMe(){profile=await api("/api/auth/me");role=profile.role;isAdmin=profile.is_admin===true;document.querySelectorAll("[data-admin-only]").forEach(x=>x.hidden=!isAdmin);$("aiAdminNotice").hidden=isAdmin;$("avatar").textContent=(profile.label||"M").slice(0,1).toUpperCase();$("profileAvatar").textContent=$("avatar").textContent;$("profileName").textContent=profile.label||"MAYG user";$("profileRole").textContent=isAdmin?"Admin":role;const manager=role!=="viewer";document.querySelectorAll("[data-command],[data-contact-command],#smsForm input,#smsForm textarea,#smsForm button").forEach(x=>x.disabled=!manager);$("sideStatus").textContent=(profile.label||"Mtumiaji")+" • "+(isAdmin?"Admin":role);}
function renderEventRow(e){const row=el("div","table-row"),main=el("div","row-main"),title=el("b","",(e.number||"Namba haijulikani")+" • "+(e.event_type||"SMS")),sub=el("small","",fmt(e.event_at)+" • "+(e.source||"Bridge")),detail=el("div","row-detail",e.sensitive?"[Ujumbe nyeti umefichwa]":(e.body||""));main.append(title,sub);row.append(main,detail);return row;}
function renderEvents(){const recent=$("recentEvents"),messages=$("messageList"),activity=$("activityList"),ai=$("aiActivity");const q=($("messageSearch")?.value||"").toLowerCase(),filter=$("messageFilter")?.value||"all";const filtered=events.filter(e=>{const hay=((e.number||"")+" "+(e.body||"")+" "+(e.event_type||"")).toLowerCase();const direction=(e.event_type||"").toLowerCase();return (!q||hay.includes(q))&&(filter==="all"||(filter==="in"?/in|received|incoming|pokelewa/.test(direction):/out|sent|outgoing|tumwa/.test(direction)));});empty(recent,"Bado hakuna matukio.");recent.replaceChildren(...events.slice(0,6).map(renderEventRow));empty(messages,"Hakuna SMS zilizosawazishwa.");messages.replaceChildren(...filtered.map(renderEventRow));const aq=($("activitySearch")?.value||"").toLowerCase();const logs=events.filter(e=>!aq||((e.number||"")+" "+(e.body||"")+" "+(e.event_type||"")).toLowerCase().includes(aq));empty(activity,"Hakuna logs.");activity.replaceChildren(...logs.map(renderEventRow));const aiRows=events.filter(e=>/ai|assistant|model|bot/i.test((e.event_type||"")+" "+(e.source||"")));empty(ai,"Hakuna matukio ya AI yaliyopokelewa.");ai.replaceChildren(...aiRows.slice(0,30).map(renderEventRow));}
function renderConversations(){const groups=new Map();for(const e of events){const key=e.number||"Unknown";if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}const target=$("conversationList"),q=($("conversationSearch").value||"").toLowerCase();const rows=[...groups.entries()].filter(([n])=>n.toLowerCase().includes(q));empty(target,"Hakuna mazungumzo yaliyosawazishwa.");target.replaceChildren(...rows.map(([number,list])=>{const latest=list[0],row=el("div","conversation-card"),avatar=el("div","conversation-avatar",number.slice(-2)),meta=el("div","conversation-meta"),name=el("b","",number),sub=el("small","",latest.sensitive?"[Ujumbe nyeti umefichwa]":(latest.body||"Hakuna maudhui")),count=el("span","badge neutral",String(list.length)+" events");meta.append(name,sub);row.append(avatar,meta,count);row.addEventListener("click",()=>{$("conversationNumber").value=number;$("messageSearch")&&($("messageSearch").value=number);switchPage("messages");renderEvents();});return row;}));}
function renderContacts(){const map=new Map();events.forEach(e=>{if(e.number)map.set(e.number,(map.get(e.number)||0)+1);});const q=($("contactSearch").value||"").toLowerCase(),rows=[...map.entries()].filter(([n])=>n.toLowerCase().includes(q)),target=$("contactList");empty(target,"Hakuna contacts zinazoonekana.");target.replaceChildren(...rows.map(([n,c])=>{const r=el("div","table-row"),m=el("div","row-main"),b=el("b","",n),s=el("small","","Namba iliyopatikana kwenye SMS events"),d=el("div","row-detail",c+" matukio");m.append(b,s);r.append(m,d);r.addEventListener("click",()=>{$("conversationNumber").value=n;switchPage("conversations");});return r;}));$("contactCount").textContent=String(map.size);}
function renderCommands(){const target=$("commandList");if(!target)return;empty(target,"Hakuna amri.");target.replaceChildren(...commands.map(c=>{const row=el("div","table-row"),m=el("div","row-main"),b=el("b","",(c.kind||"Amri")+" • "+(c.status||"unknown")),s=el("small","",fmt(c.created_at)),d=el("div","row-detail",c.result||"Inasubiri kifaa kuchukua amri.");m.append(b,s);row.append(m,d);return row;}));}
function renderDevice(){const d=dashboard?.device,online=!!d&&Number(d.last_seen)>Date.now()/1000-90,state=online?"Online":"Offline";if($("deviceState"))$("deviceState").textContent=d?state:"Hakuna kifaa";$("deviceBadge").textContent=d?state:"Unknown";$("deviceBadge").className="badge "+(online?"good":"warn");$("deviceId").textContent=d?.id||"Hakuna kifaa kilichosajiliwa";$("lastSeen").textContent=d?"Heartbeat: "+fmt(d.last_seen):"Heartbeat haijapokelewa";$("ownerVerified").textContent=d?(d.owner_verified?"Imethibitishwa":"Hapana"):"—";$("botState").textContent=d?(d.bot_active?"ON":"OFF"):"Unknown";$("botMini").textContent=d?(d.bot_active?"ON":"OFF"):"—";$("deviceCount").textContent=d?"1":"0";$("deviceSummary").textContent=d?d.id:"Hakuna kifaa";$("aiStatus").textContent=d?(d.bot_active?"Imewashwa":"Imesimamishwa"):"Haijulikani";$("aiDevice").textContent=d?state:"Unknown";$("aiBadge").textContent=d?(d.bot_active?"AI ON":"AI OFF"):"Unknown";$("aiBadge").className="badge "+(d?.bot_active?"good":"neutral");$("pulse")?.classList.toggle("online",online);const cards=$("deviceCards");if(!d){empty(cards,"Hakuna kifaa kilichosajiliwa.");return;}const card=el("article","device-card"),head=el("div","device-line"),icon=el("div","device-icon","▣"),meta=el("div","grow"),name=el("b","",d.id),sub=el("small","",state+" • "+fmt(d.last_seen));meta.append(name,sub);head.append(icon,meta,el("span","badge "+(online?"good":"warn"),state));const details=el("p","", "AI: "+(d.bot_active?"ON":"OFF")+" • Owner verified: "+(d.owner_verified?"Yes":"No"));card.append(head,details);cards.replaceChildren(card);}
async function refresh(){try{const [d,c,e]=await Promise.all([api("/api/dashboard"),api("/api/commands"),api("/api/events")]);dashboard=d;commands=c.commands||[];events=e.events||d.events||[];renderDevice();renderEvents();renderConversations();renderContacts();renderCommands();$("eventCount").textContent=String(d.events_24h||0);$("updatedAt").textContent="Imesasishwa "+new Date().toLocaleTimeString();$("connection").innerHTML='<span class="status-dot online"></span> Online';$("sideStatus").textContent=(profile?.label||"Akaunti")+" • Bridge online";}catch(err){$("connection").innerHTML='<span class="status-dot"></span> Offline';notice(err.message,true);if(err.status===401||err.status===403){localStorage.removeItem("mayg_session");token="";showLogin();}}}
async function sendCommand(kind,payload={}){try{const queued=await api("/api/commands",{method:"POST",body:JSON.stringify({kind,payload})});notice("Amri imewekwa kwenye foleni ya kifaa.");await refresh();return queued;}catch(e){notice(e.message,true);throw e;}}
async function waitCommand(id,output,timeoutMs=45000){const end=Date.now()+timeoutMs;while(Date.now()<end){await new Promise(r=>setTimeout(r,2000));await refresh();const c=commands.find(x=>x.id===id);if(c&&["done","failed"].includes(c.status)){output.textContent=(c.status==="done"?"IMEKAMILIKA\n":"IMESHINDWA\n")+(c.result||"Hakuna maelezo.");return c;} }output.textContent="Bado inasubiri kifaa cha Termux. Hakikisha MAYG inaendelea kufanya kazi kwenye simu.";return null;}
const commandCatalog={
 system:[
  {label:"Hali ya mfumo",command:".hali",description:"Huonyesha kama MAYG imewashwa, uthibitisho wa mmiliki, AI na Bridge."},
  {label:"Muda wa mfumo",command:".muda",description:"Huonyesha muda wa kifaa na toleo la MAYG."},
  {label:"Toleo la MAYG",command:".toleo",description:"Huonyesha toleo la programu."},
  {label:"Angalia log",command:".log",description:"Hukuelekeza mahali pa kuona log za Termux."},
  {label:"Msaada wa amri zote",command:".msaada",description:"Huonyesha makundi ya amri zinazopatikana."},
  {label:"Msaada wa kundi la SMS",command:".msaada sms",description:"Huonyesha amri za SMS."},
  {label:"Msaada wa kundi la AI",command:".msaada ai",description:"Huonyesha amri za AI."}
 ],
 ai:[
  {label:"Hali ya AI",command:".ai hali",description:"Hali ya AI, modeli ya mwisho na hitilafu ya mwisho."},
  {label:"Ripoti ya AI",command:".ai ripoti",description:"Hufanya majaribio ya provider/modeli na kutoa ripoti."},
  {label:"Jaribu modeli zote",command:".ai jaribu zote",description:"Hujaribu modeli za AI zinazopatikana."},
  {label:"Jaribu modeli kuu/akiba",command:".jaribu modeli",description:"Hujaribu provider kuu na ya akiba."},
  {label:"Jaribu akili",command:".jaribu akili",description:"Hujaribu uwezo wa AI."},
  {label:"Ripoti ya majaribio",command:".ripoti ya majaribio",description:"Huonyesha matokeo ya majaribio ya modeli."},
  {label:"Orodha ya modeli",command:".ai modeli",description:"Hugundua na kuonyesha idadi ya modeli za bure."},
  {label:"Modeli inayotumika sasa",command:".ai modeli sasa",description:"Huonyesha modeli ya sasa na hitilafu ya mwisho."},
  {label:"Modeli kuu",command:".ai modeli kuu",description:"Huonyesha provider kuu iliyosanidiwa."},
  {label:"Provider ya akiba",command:".ai modeli akiba",description:"Huonyesha provider ya akiba iliyosanidiwa."},
  {label:"Gundua modeli upya",command:".ai modeli badilisha",description:"Hufuta uchaguzi wa zamani na kugundua modeli upya."},
  {label:"Futa cache ya modeli",command:".ai cache futa",description:"Hufuta cache ya modeli; modeli zitagunduliwa tena."},
  {label:"Washa majibu ya AI",command:".ai washa",description:"Huwasha majibu ya AI baada ya kuthibitisha modeli za bure."},
  {label:"Simamisha majibu ya AI",command:".ai zima",description:"Husimamisha majibu ya AI; Bridge itaendelea kufanya kazi."}
 ],
 sms:[
  {label:"Hali ya SMS",command:".sms hali",description:"Hesabu SMS zilizohifadhiwa na contacts."},
  {label:"SMS zilizopokelewa",command:".sms zilizopokelewa",description:"Huonyesha SMS za mwisho zilizopokelewa."},
  {label:"SMS zilizotumwa",command:".sms zilizotumwa",description:"Huonyesha SMS za mwisho zilizotumwa."},
  {label:"Historia ya SMS",command:".sms historia",description:"Muhtasari wa historia ya SMS kwa namba."},
  {label:"Hesabu za SMS",command:".sms hesabu",description:"Hesabu ujumbe kwa kila namba."},
  {label:"Tafuta SMS kwa namba",command:".sms tafuta {number}",description:"Tafuta ujumbe wa namba maalumu.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua mtu kwenye Contacts au andika namba ya Tanzania, mfano +2557XXXXXXXX."}]},
  {label:"Sawazisha SMS na Contacts",command:".sms sync",description:"Husoma SMS na Contacts kutoka kwenye simu kupitia Termux:API."},
  {label:"Jaribu ruhusa za SMS",command:".sms test",description:"Hujaribu kama Termux:API inaweza kusoma SMS."},
  {label:"Kagua ruhusa za SMS",command:".sms ruhusa",description:"Hukagua upatikanaji wa SMS kupitia Termux:API."}
 ],
 conversations:[
  {label:"Orodha ya mazungumzo ya bot",command:".mazungumzo",description:"Huonyesha mazungumzo ambayo kwa sasa yamekabidhiwa kwa bot."},
  {label:"Mazungumzo yanayoendelea",command:".mazungumzo yanayoendelea",description:"Huonyesha namba ambazo bot inazishughulikia."},
  {label:"Angalia hali ya mazungumzo",command:".mazungumzo hali {number}",description:"Huonyesha hali ya bot/mmiliki, idadi ya SMS na session.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba unayotaka kukagua."}]},
  {label:"Angalia maendeleo ya mazungumzo",command:".maendeleo ya mazungumzo na {number}",description:"Huonyesha maendeleo ya mazungumzo ya namba uliyochagua.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Historia ya mazungumzo",command:".mazungumzo historia {number}",description:"Huonyesha ujumbe wa mwisho wa mazungumzo hayo.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Anzisha mazungumzo ya AI",command:".anzisha mazungumzo na {number}",description:"AI itasoma historia iliyopo na kuanzisha mazungumzo kwa kutuma SMS. Hakikisha namba ni sahihi.",confirm:"Unataka MAYG itume SMS ya kuanzisha mazungumzo kwa namba hii?",params:[{key:"number",kind:"phone",label:"Namba ya mpokeaji",help:"Chagua mtu kwenye Contacts au andika namba mwenyewe."}]},
  {label:"Kabidhi mazungumzo kwa AI",command:".kabidhi {number}",description:"Hukabidhi mazungumzo ya namba hii kwa AI.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Endelea kuchata kwa AI",command:".endelea kuchata na {number}",description:"Huwasha tena usimamizi wa bot kwa mazungumzo ya namba hii.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Rudisha mazungumzo kwa mmiliki",command:".rudisha {number}",description:"Husimamisha AI kwa mazungumzo haya na kurudisha udhibiti kwa mmiliki.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Simamisha kuchata kwa AI",command:".simamisha kuchata na {number}",description:"Husimamisha bot kwa namba hii bila kufuta historia.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Funga session ya mazungumzo",command:".mazungumzo funga {number}",description:"Hufunga session ya sasa ya mazungumzo.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Kabidhi mazungumzo yote kwa AI",command:".kabidhi zote",description:"Hubadilisha mazungumzo yote yaliyopo yawe chini ya bot.",confirm:"Una uhakika unataka kukabidhi mazungumzo yote kwa AI?"},
  {label:"Rudisha mazungumzo yote kwa mmiliki",command:".rudisha zote",description:"Hurejesha mazungumzo yote kwa mmiliki.",confirm:"Una uhakika unataka kurudisha mazungumzo yote kwa mmiliki?"}
 ],
 owner:[
  {label:"Hali ya mmiliki na msaidizi",command:".mmiliki hali",description:"Huonyesha uthibitisho wa mmiliki na kama msaidizi amesajiliwa."}
 ],
 security:[
  {label:"Hali ya usalama",command:".usalama hali",description:"Hukagua uthibitisho, AI, namba zilizozuiwa na SMS nyeti."},
  {label:"Ripoti ya usalama",command:".usalama ripoti",description:"Hutoa muhtasari wa hali ya usalama."},
  {label:"Jaribu ulinzi",command:".jaribu usalama",description:"Hujaribu vichujio vya ujumbe nyeti."},
  {label:"Historia ya SMS nyeti",command:".usalama historia",description:"Huonyesha namba zilizokuwa na ujumbe uliotengwa kama nyeti."},
  {label:"Zuia namba",command:".usalama zuia {number}",description:"Huzuia namba hii kushughulikiwa na AI.",confirm:"Unataka kuzuia namba hii?",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]},
  {label:"Ruhusu namba",command:".usalama ruhusu {number}",description:"Huondoa namba hii kwenye orodha ya waliozuiwa.",params:[{key:"number",kind:"phone",label:"Namba ya simu",help:"Chagua Contact au andika namba mwenyewe."}]}
 ],
 bridge:[
  {label:"Hali ya Bridge",command:".bridge hali",description:"Huonyesha kama Bridge imesanidiwa na Device ID."},
  {label:"Tuma heartbeat",command:".bridge heartbeat",description:"Hutuma heartbeat ya kifaa kwenda Bridge."},
  {label:"Jaribu Bridge",command:".bridge test",description:"Hupima mawasiliano ya HTTPS na Bridge."},
  {label:"Sawazisha Bridge",command:".bridge sync",description:"Husawazisha Contacts na historia ya SMS."},
  {label:"Taarifa za kifaa",command:".bridge kifaa",description:"Huonyesha Device ID na kama token ipo bila kuifichua."},
  {label:"Hali ya Device Token",command:".bridge token",description:"Hukagua uwepo wa token bila kuonyesha thamani yake."},
  {label:"Hitilafu ya Bridge/AI",command:".bridge hitilafu",description:"Huonyesha hitilafu ya mwisho iliyohifadhiwa."}
 ],
 dashboard:[
  {label:"Fungua taarifa za Dashboard",command:".dashboard hali",description:"Huonyesha anwani ya MAYG Dashboard."},
  {label:"Orodha ya watumiaji wa Dashboard",command:".dashboard token orodha",description:"Huonyesha watumiaji, role na hali ya token."},
  {label:"Maelezo ya ruhusa za Dashboard",command:".dashboard ruhusa",description:"Hueleza tofauti ya Manager na Viewer."},
 ],
 diagnostics:[
  {label:"Diagnostics zote",command:".diagnostics",description:"Hukagua AI, Bridge na taarifa za msingi za mfumo."},
  {label:"Diagnostics za AI",command:".diagnostics ai",description:"Hukagua AI, modeli na hitilafu ya mwisho."},
  {label:"Diagnostics za SMS",command:".diagnostics sms",description:"Hukagua idadi ya SMS na Contacts."},
  {label:"Diagnostics za Bridge",command:".diagnostics bridge",description:"Hukagua Bridge na Device ID."},
  {label:"Diagnostics za hifadhi",command:".diagnostics storage",description:"Hukagua SQLite integrity na njia ya database."},
  {label:"Diagnostics za usalama",command:".diagnostics security",description:"Hukagua uthibitisho na idadi ya namba zilizozuiwa."},
  {label:"Tengeneza backup ya database",command:".backup tengeneza",description:"Hutengeneza nakala salama ya SQLite ndani ya Termux.",confirm:"Tengeneza backup mpya ya database?"},
  {label:"Hali ya backup",command:".backup hali",description:"Huonyesha idadi na backup ya mwisho."},
  {label:"Matengenezo ya database",command:".matengenezo",description:"Hukagua integrity ya SQLite database."},
  {label:"Futa cache",command:".cache futa",description:"Hufuta cache ya modeli za AI."}
 ]
};
function populateCommandChoices(){
 const category=$("commandCategory").value,select=$("commandChoice");
 select.replaceChildren(new Option("-- Chagua amri --",""));
 (commandCatalog[category]||[]).forEach((item,index)=>select.add(new Option(item.label,String(index))));
 select.disabled=!category;
 $("commandDescription").textContent=category?"Chagua amri ili kusoma maelezo na taarifa zinazohitajika.":"Chagua kundi la amri kwanza.";
 $("commandParams").hidden=true;$("commandParams").replaceChildren();$("runSelectedCommand").disabled=true;
}
function selectedCommandItem(){
 const list=commandCatalog[$("commandCategory").value]||[];
 const index=Number($("commandChoice").value);
 return $("commandChoice").value!==""?list[index]||null:null;
}
function renderCommandParams(){
 const item=selectedCommandItem(),wrap=$("commandParams"),run=$("runSelectedCommand");
 wrap.replaceChildren();wrap.hidden=!item;
 if(!item){$("commandDescription").textContent="Chagua amri ili kuona maelezo.";run.disabled=true;return;}
 $("commandDescription").textContent=item.description+(item.confirm?"\nUTHIBITISHO: "+item.confirm:"");
 (item.params||[]).forEach(param=>{
  const group=document.createElement("div");group.className="wide";
  const label=document.createElement("label");label.textContent=param.label;
  let control;
  if(param.kind==="choice"){
   control=document.createElement("select");(param.options||[]).forEach(([v,t])=>control.add(new Option(t,v)));
  }else{
   control=document.createElement("input");control.type=param.kind==="phone"?"tel":param.kind==="number"?"number":"text";
   control.placeholder=param.kind==="phone"?"+2557XXXXXXXX":param.kind==="number"?"Mfano: 30":"Andika hapa";
   control.inputMode=param.kind==="phone"?"tel":param.kind==="number"?"numeric":"text";
   if(param.key==="days"){control.min="1";control.max="365";control.value="30";}
   if(param.kind==="phone"){
    control.autocomplete="tel";control.id="commandPhoneInput";
    const row=document.createElement("div");row.className="button-row";
    const pick=document.createElement("button");pick.type="button";pick.className="btn secondary";pick.textContent="Chagua kwenye Contacts";
    pick.addEventListener("click",()=>pickPhoneContact(control));
    row.append(control,pick);group.append(label,row);
   }
  }
  if(param.kind!=="phone")group.append(label,control);
  control.dataset.commandParam=param.key;
  if(param.help){const help=document.createElement("p");help.className="helper";help.textContent=param.help;group.append(help);}
  wrap.append(group);
 });
 wrap.hidden=!(item.params||[]).length;
 run.disabled=false;
}
function buildSelectedCommand(){
 const item=selectedCommandItem();if(!item)return null;
 let command=item.command;
 for(const p of item.params||[]){
  const control=$("commandParams").querySelector('[data-command-param="'+p.key+'"]');
  const value=(control?.value||"").trim();
  if(!value)throw new Error("Jaza sehemu: "+p.label+". "+(p.help||""));
  if(p.kind==="phone"&&!/^(?:\+?[0-9]{7,15}|00[0-9]{7,15})$/.test(value.replace(/[\s()\-]/g,"")))throw new Error("Namba si sahihi. Tumia muundo wa kimataifa, mfano +2557XXXXXXXX.");
  if(p.key==="days"&&(!/^\d+$/.test(value)||Number(value)<1||Number(value)>365))throw new Error("Muda wa token uwe siku 1 hadi 365.");
  if(p.key==="label")command=command.replace("{label}",'"'+value.replace(/["\\]/g,"\\$&")+'"');
  else command=command.replace("{"+p.key+"}",value.replace(/[\s()\-]/g,""));
 }
 return {command,item};
}
async function executeSelectedCommand(){
 const out=$("commandOutput"),state=$("commandRunState");
 try{
  const built=buildSelectedCommand();if(!built)return;
  if(built.item.confirm&&!confirm(built.item.confirm+"\n\nAmri: "+built.command))return;
  await runDashboardCommand(built.command);
 }catch(e){out.textContent=e.message;state.textContent="Taarifa zinahitajika";state.className="badge warn";notice(e.message,true);}
}
async function pickPhoneContact(target){
 try{
  if(!("contacts" in navigator)||typeof navigator.contacts.select!=="function"){
   notice("Kivinjari hiki hakina Contact Picker. Andika namba kwa mkono au fungua Dashboard kwenye Chrome ya Android.",true);return;
  }
  const chosen=await navigator.contacts.select(["name","tel"],{multiple:false});
  const contact=chosen&&chosen[0],numbers=contact?.tel||[];
  const number=Array.isArray(numbers)?numbers[0]:numbers;
  if(!number){notice("Contact uliyochagua haina namba ya simu.",true);return;}
  target.value=String(number).trim();target.dispatchEvent(new Event("input",{bubbles:true}));
  notice("Contact imechaguliwa: "+(contact.name?.[0]||"Mawasiliano"));
 }catch(e){if(e.name!=="AbortError")notice("Imeshindwa kusoma Contact. Ruhusu kivinjari au andika namba kwa mkono.",true);}
}
async function runDashboardCommand(command){const out=$("commandOutput"),state=$("commandRunState");out.textContent="Inatuma amri kwa MAYG…";state.textContent="Inasubiri";state.className="badge warn";try{const q=await sendCommand("command",{command});if(q?.id){const c=await waitCommand(q.id,out);if(c){state.textContent=c.status==="done"?"Imefanikiwa":"Imeshindwa";state.className="badge "+(c.status==="done"?"good":"bad");}else{state.textContent="Inasubiri kifaa";}}else{state.textContent="Imetumwa";}}catch(e){out.textContent=e.message;state.textContent="Imeshindwa";state.className="badge bad";}}
async function runAiTest(prompt){const out=$("aiTestResult"),button=$("aiTestButton");button.disabled=true;out.textContent="AI inafanyiwa jaribio…";try{const q=await sendCommand("ai_test",{prompt});if(q?.id){const c=await waitCommand(q.id,out);if(c?.status==="done"){try{const data=JSON.parse(c.result);out.textContent=data.answer+"\n\nModeli: "+data.model+" • Provider: "+data.provider;}catch{out.textContent=c.result||"AI imejibu.";}}}}catch(e){out.textContent=e.message;}finally{button.disabled=false;}}
function logout(){if(aiRevealTimer)clearTimeout(aiRevealTimer);$("aiApiKey")&&($("aiApiKey").value="");if($("aiProviderApiKey")){$("aiProviderApiKey").value="";$("aiProviderApiKey").type="password";}localStorage.removeItem("mayg_session");token="";profile=null;isAdmin=false;aiAdminLoaded=false;showLogin();}

async function runDeviceOperation(kind,payload,output,timeoutMs=120000){
 const q=await sendCommand(kind,payload||{});
 if(!q?.id)throw new Error("Bridge haikurudisha utambulisho wa amri.");
 const result=await waitCommand(q.id,output,timeoutMs);
 if(!result)throw new Error("Kifaa hakijajibu kwa muda. Hakikisha MAYG inaendelea kwenye Termux.");
 if(result.status!=="done")throw new Error(result.result||"Amri imeshindwa.");
 return result;
}
function providerDefaults(id){
 return {openrouter:"https://openrouter.ai/api/v1",groq:"https://api.groq.com/openai/v1",gemini:"https://generativelanguage.googleapis.com/v1beta",cloudflare:"https://api.cloudflare.com/client/v4",sambanova:"https://api.sambanova.ai/v1",cohere:"https://api.cohere.com"}[id]||"";
}
function renderProviderStatus(){
 const root=$("aiProviderStatusList");
 if(!aiProviders.length){empty(root,"Hakuna provider iliyosajiliwa bado.");return;}
 const rows=aiProviders.map(item=>{
  const row=el("div","table-row"),main=el("div","row-main"),actions=el("div","button-row");
  main.append(el("b","",item.label+" • "+(item.configured?"Imesanidiwa":"Haijawekwa")));
  main.append(el("small","",item.masked_key?"API key: "+item.masked_key:"API key haipo"));
  main.append(el("small","",item.base_url||""));
  if(item.free_tier_enabled)main.append(el("small","", "Free-tier mode imewashwa"));
  row.append(main,el("span","badge "+(item.configured?"good":"neutral"),item.configured?"Ready":"Missing"));
  if(item.configured){
   const del=el("button","btn soft-danger","Futa");
   del.type="button";del.addEventListener("click",()=>deleteProvider(item.id,item.label,del));
   actions.append(del);row.append(actions);
  }
  return row;
 });
 root.replaceChildren(...rows);
}
async function deleteProvider(provider,label,button){
 if(!isAdmin)return;
 if(!window.confirm("Una uhakika unataka kufuta API key na mipangilio ya "+label+"? Providers wengine hawataguswa."))return;
 const output=$("aiProviderSaveOutput");
 button.disabled=true;output.textContent="Inatuma ombi la kufuta "+label+" kupitia Bridge kwenda Termux…";
 try{
  const queued=await sendCommand("ai_provider_delete",{provider});
  const done=await waitCommand(queued.id,output,120000);
  if(!done||done.status!=="done")throw new Error(done?.result||"Termux haijathibitisha kufutwa kwa provider.");
  const result=JSON.parse(done.result);
  if(result.deleted!==true)throw new Error("Termux haikuthibitisha kufutwa kwa key.");
  await refreshProviders();
  output.textContent=label+" imefutwa kwenye Termux. API key na mipangilio yake vimeondolewa; providers wengine wameachwa salama.";
  notice(label+" imefutwa kikamilifu.");
 }catch(e){output.textContent="IMESHINDWA — "+e.message;notice(e.message,true);}
 finally{button.disabled=false;}
}
function renderProviderWizard(){
 const id=$("aiProviderType").value,profile=aiProviders.find(x=>x.id===id);
 $("aiProviderBaseUrl").value=providerDefaults(id);
 $("aiProviderChosen").textContent=$("aiProviderType").selectedOptions[0]?.textContent||id;
 $("aiProviderAccountWrap").hidden=id!=="cloudflare";
 const freeTierSupported=["groq","gemini","cloudflare"].includes(id);
 $("aiProviderFreeTierWrap").hidden=!freeTierSupported;
 $("aiProviderFreeTier").checked=!!profile?.free_tier_enabled;
 if(aiRevealTimer){clearTimeout(aiRevealTimer);aiRevealTimer=null;}
 $("aiProviderApiKey").value="";
 $("aiProviderApiKey").type="password";
 $("aiProviderSave").textContent=profile?.configured?"Thibitisha na Sasisha":"Thibitisha na Hifadhi";
 $("aiProviderReveal").disabled=!profile?.configured;
 $("aiProviderSaveOutput").textContent=profile?.configured?"Provider hii imesanidiwa. Weka key mpya kubadilisha key iliyopo.":"Utaombwa API key kwenye hatua inayofuata.";
 $("aiProviderStepOne").hidden=false;
 $("aiProviderStepTwo").hidden=true;
}
function goProviderCredentials(){
 $("aiProviderChosen").textContent=$("aiProviderType").selectedOptions[0]?.textContent||$("aiProviderType").value;
 $("aiProviderStepOne").hidden=true;
 $("aiProviderStepTwo").hidden=false;
 $("aiProviderApiKey").focus();
}
function backProviderSelection(){
 $("aiProviderStepTwo").hidden=true;
 $("aiProviderStepOne").hidden=false;
}
async function refreshProviders(){
 if(!isAdmin)return;
 const out=$("aiProviderSaveOutput");
 out.textContent="Inasoma orodha ya providers…";
 const result=await runDeviceOperation("ai_providers_get",{},out,120000);
 const data=JSON.parse(result.result);
 aiProviders=data.providers||[];
 renderProviderStatus();
 renderProviderWizard();
}
async function validateSavedProviderOnly(){
 if(!isAdmin)return;
 const provider=$("aiProviderType").value,profile=aiProviders.find(x=>x.id===provider);
 const out=$("aiProviderSaveOutput");
 if(!profile?.configured){out.textContent="Provider hii haina API key iliyohifadhiwa. Weka key kwanza kupitia Thibitisha na Hifadhi.";notice("API key iliyohifadhiwa haipo.",true);return;}
 const account_id=$("aiProviderAccountId").value.trim();
 if(provider==="cloudflare"&&!account_id&&!profile.has_account_id){out.textContent="Cloudflare Account ID haipo. Weka Account ID kisha ujaribu tena.";notice("Cloudflare Account ID inahitajika.",true);return;}
 const button=$("aiProviderValidateOnly");button.disabled=true;
 out.textContent="Inajaribu API key iliyohifadhiwa kwa ombi la kusoma modeli tu. Hakuna prompt, SMS, au mabadiliko ya key.";
 try{
  const check=await runDeviceOperation("ai_provider_validate",{provider,api_key:"",base_url:providerDefaults(provider),account_id,free_tier:!!profile.free_tier_enabled},out,150000);
  const verified=JSON.parse(check.result);
  if(verified.valid!==true)throw new Error("Provider hakuthibitisha API key.");
  out.textContent="IMEPITA — "+verified.label+": API key imekubaliwa. Modeli kwenye katalogi: "+verified.available+". Modeli za bure zilizothibitishwa: "+verified.free_verified+". Key haijabadilishwa wala kuhifadhiwa upya.";
  notice(provider+" API key imethibitishwa.",false);
 }catch(e){out.textContent="IMESHINDWA — "+e.message;notice(e.message,true);}
 finally{button.disabled=false;}
}
async function saveProviderWizard(){
 if(!isAdmin)return;
 const provider=$("aiProviderType").value,api_key=$("aiProviderApiKey").value.trim();
  const savedProfile=aiProviders.find(x=>x.id===provider);
 const base_url=providerDefaults(provider),account_id=$("aiProviderAccountId").value.trim(),free_tier=$("aiProviderFreeTier").checked;
 const out=$("aiProviderSaveOutput");
  if(!api_key&&!savedProfile?.configured){notice("Weka API key ya provider uliyochagua.",true);return;}
  if(provider==="cloudflare"&&!account_id&&!savedProfile?.configured){notice("Cloudflare Account ID inahitajika.",true);return;}
 $("aiProviderSave").disabled=true;
 out.textContent="Inahifadhi provider kupitia Bridge kwenda Termux…";
 try{
  out.textContent="Inathibitisha API key na endpoint ya provider…";
  const check=await runDeviceOperation("ai_provider_validate",{provider,api_key,base_url,account_id,free_tier},out,150000);
  const verified=JSON.parse(check.result);
  if(verified.valid!==true)throw new Error("API key haijathibitishwa na provider.");
  out.textContent="API key imethibitishwa. Inahifadhi provider kwenye Termux…";
  const result=await runDeviceOperation("ai_provider_save",{provider,api_key,base_url,account_id,free_tier},out,150000);
  const data=JSON.parse(result.result);
  $("aiProviderApiKey").value="";
  await refreshProviders();
  $("aiCatalogProvider").value=provider;
  await discoverProviderCatalog();
  await loadFreeModels();
  out.textContent="Provider imehifadhiwa ndani ya Termux. Hakuna API key iliyoachwa kwenye ukurasa huu.";
  notice(data.saved?"Provider imehifadhiwa.":"Provider haikuhifadhiwa.",!data.saved);
 }catch(e){$("aiProviderApiKey").value="";$("aiProviderApiKey").type="password";out.textContent=e.message;notice(e.message,true);}
 finally{$("aiProviderSave").disabled=false;}
}
async function revealProviderKey(){
 if(!isAdmin)return;
 const provider=$("aiProviderType").value,out=$("aiProviderSaveOutput");
 out.textContent="Inaomba API key iliyohifadhiwa kwa muda wa sekunde 20…";
 try{
  const q=await sendCommand("ai_config_reveal",{provider});
  const done=await waitCommand(q.id,out,120000);
  if(!done||done.status!=="done")throw new Error(done?.result||"Imeshindwa kufichua API key.");
  const response=await api("/api/commands/"+encodeURIComponent(q.id)+"/secret-result");
  $("aiProviderApiKey").value=response.secret||"";
  $("aiProviderApiKey").type="text";
  if(aiRevealTimer)clearTimeout(aiRevealTimer);
  out.textContent="API key imeonyeshwa kwa muda mfupi; itafichwa na kufutwa baada ya sekunde 20.";
  aiRevealTimer=setTimeout(()=>{$("aiProviderApiKey").value="";$("aiProviderApiKey").type="password";out.textContent="Sehemu ya API key imefutwa kiotomatiki.";},20000);
 }catch(e){out.textContent=e.message;notice(e.message,true);}
}
async function discoverProviderCatalog(){
 if(!isAdmin)return;
 const provider=$("aiCatalogProvider").value,out=$("aiProviderCatalogOutput");
 out.textContent="Inatafuta modeli za "+provider+"…";
 $("aiProviderDiscover").disabled=true;
 try{
  const result=await runDeviceOperation("ai_provider_models_list",{provider},out,180000);
  const data=JSON.parse(result.result),head=el("p","",data.label+": "+data.available+" modeli. Zilizothibitishwa bure: "+data.free_verified+". Zilizozuiwa kwa kutokuthibitishwa bei: "+data.blocked_unverified+".");
  const list=el("div","table-list");
  (data.models||[]).forEach(item=>{
   const row=el("div","table-row"),main=el("div","row-main");
   main.append(el("b","",item.model));
   main.append(el("small","",item.free_verified?"Bei ya input na output imethibitishwa kuwa sifuri":"Haijathibitishwa kuwa bure • "+item.pricing));
   row.append(main,el("span","badge "+(item.free_verified?"good":"warn"),item.free_verified?"FREE VERIFIED":"BLOCKED"));
   list.append(row);
  });
  out.replaceChildren(head,list,el("p","helper",data.policy||""));
  if(!data.available)out.append(el("p","helper","Provider haikurudisha modeli. Hakiki key, Account ID na ruhusa za API."));
 }catch(e){out.textContent=e.message;notice(e.message,true);}
 finally{$("aiProviderDiscover").disabled=false;}
}
async function loadAiAdminData(){
 if(!isAdmin)return;
 await refreshProviders();
 aiAdminLoaded=true;
 await loadFreeModels();
}
let visibleFreeModels=[];
function selectedModel(){
 const value=$("aiFreeModelSelect").value;
 if(value==="")return null;
 const index=Number(value);
 return Number.isInteger(index)?visibleFreeModels[index]||null:null;
}
function renderFreeModelRoles(){
 const main=freeModels.find(x=>x.selected);
 const fallback=freeModels.filter(x=>!x.selected);
 const tested=fallback.filter(x=>x.tested).length;
 $("aiPrimaryModelStatus").textContent=main?main.model+" • Provider: "+main.provider:"HAIJAWEKWA — chagua modeli moja iliyojaribiwa kisha bonyeza WEKA KUWA MODELI KUU.";
 $("aiFeedbackModelStatus").textContent=fallback.length
  ? fallback.length+" modeli nyingine zitatumika moja baada ya nyingine modeli kuu ikifeli. "+tested+" zimefaulu majaribio; nyingine zitajaribiwa wakati wa fallback."
  : "Hakuna modeli nyingine ya akiba iliyopatikana kwa sasa.";
}
function renderFreeModelOptions(){
 const filter=$("aiModelProviderFilter").value;
 visibleFreeModels=freeModels.filter(x=>filter==="all"||x.provider===filter);
 const select=$("aiFreeModelSelect");
 select.replaceChildren(new Option(visibleFreeModels.length?"-- Chagua modeli --":"Hakuna modeli zilizopatikana",""));
 visibleFreeModels.forEach((x,i)=>select.add(new Option((x.selected?"★ MODELI KUU ":x.tested?"✓ AKIBA ILIYOJARIBIWA ":"↻ AKIBA YA KUPIMA ")+x.model+" • "+x.provider,i)));
 $("aiFreeModelCount").textContent=String(freeModels.length)+" modeli";
 renderFreeModelRoles();
 $("aiChooseModel").disabled=!selectedModel()?.tested;
}
async function loadFreeModels(){
 if(!isAdmin)return;
 const output=$("aiModelsOutput");
 output.textContent="Inatafuta modeli za bure kwenye provider…";
 freeModels=[];
 let offset=0,total=0;
 do{
  const result=await runDeviceOperation("ai_models_list",{offset,limit:40},output,180000);
  const data=JSON.parse(result.result);
  total=data.available||0;
  freeModels.push(...(data.models||[]));
  renderFreeModelOptions();
  offset=data.next_offset;
  output.textContent="Imepatikana "+freeModels.length+" kati ya "+total+" modeli za bure…";
 }while(offset!==null&&offset!==undefined&&freeModels.length<1000);
 output.textContent=freeModels.length?("Zimepatikana modeli "+freeModels.length+" kati ya "+total+". Zote zinaweza kuchujwa kwa provider na kujaribiwa."):("Hakuna free model iliyothibitishwa. Hakikisha URL, API key na endpoint /models ni sahihi.");
}
async function testSelectedFreeModel(){
 const item=selectedModel(),prompt=($("aiModelPrompt").value.trim()||$("aiTestPrompt").value.trim()),output=$("aiModelsOutput");
 if(!item){notice("Chagua modeli kwanza.",true);return;}
 if(!prompt){notice("Andika swali kwenye AI Playground kwanza.",true);return;}
 output.textContent="Inajaribu "+item.model+"…";
 try{
  const result=await runDeviceOperation("ai_model_test",{model:item.model,base:item.base,prompt},output,150000);
  const data=JSON.parse(result.result);
  item.tested=true;renderFreeModelOptions();
  output.textContent="IMEPITA • "+data.model+" • "+data.provider+"\n\n"+data.answer;
 }catch(e){output.textContent="IMESHINDWA • "+e.message;notice(e.message,true);}
}
async function testAllFreeModels(){
 const prompt=($("aiModelPrompt").value.trim()||$("aiTestPrompt").value.trim()),output=$("aiModelsOutput");
 if(!prompt){notice("Andika swali kwenye AI Playground kwanza.",true);return;}
 if(!freeModels.length){notice("Gundua modeli za bure kwanza.",true);return;}
 $("aiTestAllModels").disabled=true;
 const allResults=[];
 let offset=0;
 try{
  while(offset<freeModels.length){
   output.textContent="Inajaribu modeli "+Math.min(offset+1,freeModels.length)+" hadi "+Math.min(offset+25,freeModels.length)+" kati ya "+freeModels.length+"…";
   const result=await runDeviceOperation("ai_models_test_all",{prompt,offset},output,360000);
   const data=JSON.parse(result.result);
   allResults.push(...(data.results||[]));
   (data.results||[]).forEach(row=>{const item=freeModels.find(x=>x.model===row.model&&x.base===row.base);if(item)item.tested=!!row.ok;});
   offset=data.next_offset===null?freeModels.length:data.next_offset;
   renderFreeModelOptions();
  }
  const passed=allResults.filter(x=>x.ok).length;
  const heading=el("p","", "Majaribio yamekamilika: "+passed+" zimepita, "+(allResults.length-passed)+" zimeshindwa kati ya "+allResults.length+" modeli.");
  const list=el("div","table-list");
  for(const row of allResults){
   const line=el("div","table-row"),main=el("div","row-main"),name=el("b","",(row.ok?"✓ ":"✕ ")+row.model),meta=el("small","",row.provider),detail=el("div","row-detail",row.ok?row.answer:(row.error||"Imeshindwa"));
   main.append(name,meta);line.append(main,detail);list.append(line);
  }
  output.replaceChildren(heading,list);
 }catch(e){output.textContent="Jaribio limesimama baada ya "+allResults.length+" modeli: "+e.message;notice(e.message,true);}
 finally{$("aiTestAllModels").disabled=false;}
}
async function chooseFreeModel(){
 const item=selectedModel(),output=$("aiModelsOutput");
 if(!item){notice("Chagua modeli kwanza.",true);return;}
 if(!item.tested){notice("Jaribu modeli hii kwanza kabla ya kuiweka kuwa kuu.",true);return;}
 try{
  const result=await runDeviceOperation("ai_model_select",{model:item.model,base:item.base,role:"primary"},output,120000);
  const data=JSON.parse(result.result);
  output.textContent="MODELI KUU imewekwa: "+data.model+" • "+data.provider+". Modeli nyingine zote za bure sasa ni akiba ya kiotomatiki; MAYG itazijaribu moja baada ya nyingine modeli kuu ikifeli.";
  freeModels.forEach(x=>{x.selected=x.model===item.model&&x.base===item.base;});
  renderFreeModelOptions();notice("Modeli kuu imechaguliwa; modeli nyingine zimewekwa kwenye fallback ya kiotomatiki.");
 }catch(e){output.textContent=e.message;notice(e.message,true);}
}

$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";try{const r=await api("/api/auth/login",{method:"POST",body:JSON.stringify({token:$("token").value.trim(),remember:$("rememberDevice")?.checked===true})});token=r.token;localStorage.setItem("mayg_session",token);await loadMe();showApp();await refresh();switchPage("overview");}catch(x){$("loginError").textContent=x.message;}});
$("logout").addEventListener("click",logout);$("settingsLogout").addEventListener("click",logout);
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.go)));
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>sendCommand(b.dataset.command)));
document.querySelectorAll("[data-contact-command]").forEach(b=>b.addEventListener("click",()=>{const number=$("conversationNumber").value.trim();if(!/^\+?[0-9]{7,15}$/.test(number)){notice("Weka namba sahihi ya simu.",true);return;}sendCommand(b.dataset.contactCommand,{number});}));
$("smsForm").addEventListener("submit",e=>{e.preventDefault();sendCommand("send_sms",{number:$("smsNumber").value.trim(),body:$("smsBody").value.trim()}).then(()=>{$("smsBody").value="";}).catch(()=>{});});
$("commandCategory").addEventListener("change",populateCommandChoices);
$("commandChoice").addEventListener("change",renderCommandParams);
$("runSelectedCommand").addEventListener("click",executeSelectedCommand);
$("pickSmsContact").addEventListener("click",()=>pickPhoneContact($("smsNumber")));
$("pickConversationContact").addEventListener("click",()=>pickPhoneContact($("conversationNumber")));

$("aiTestForm").addEventListener("submit",e=>{e.preventDefault();runAiTest($("aiTestPrompt").value.trim());});


$("aiProviderType").addEventListener("change",renderProviderWizard);
$("aiProviderNext").addEventListener("click",goProviderCredentials);
$("aiProviderBack").addEventListener("click",backProviderSelection);
$("aiProviderSave").addEventListener("click",saveProviderWizard);
$("aiProviderValidateOnly").addEventListener("click",validateSavedProviderOnly);
$("aiProviderReveal").addEventListener("click",revealProviderKey);
$("aiProviderRefresh").addEventListener("click",()=>refreshProviders().catch(e=>notice(e.message,true)));
$("aiProviderDiscover").addEventListener("click",discoverProviderCatalog);




$("aiDiscoverModels").addEventListener("click",()=>loadFreeModels().catch(e=>{$("aiModelsOutput").textContent=e.message;notice(e.message,true);}));
$("aiModelProviderFilter").addEventListener("change",renderFreeModelOptions);
$("aiFreeModelSelect").addEventListener("change",()=>{$("aiChooseModel").disabled=!selectedModel()?.tested;});
$("aiTestSelectedModel").addEventListener("click",testSelectedFreeModel);
$("aiTestAllModels").addEventListener("click",testAllFreeModels);
$("aiChooseModel").addEventListener("click",chooseFreeModel);
async function refreshAiHealth(){const out=$("aiHealthOutput");out.textContent="Inasoma afya ya AI…";try{const r=await runDeviceOperation("ai_health",{},out,120000);const d=JSON.parse(r.result);const rows=(d.performance||[]).map(x=>x.model+" — mafanikio "+x.successes+", makosa "+x.failures+", wastani "+x.avg_latency_ms+" ms");const recent=(d.recent||[]).slice(0,10).map(x=>(x.ok?"✓ ":"✕ ")+x.model+" • "+x.latency_ms+" ms"+(x.error?" • "+x.error:""));out.textContent="Maombi: "+d.total+" | Yamefanikiwa: "+d.successes+" | Yameshindwa: "+d.failures+"\\n\\nUTENDAJI\\n"+(rows.join("\\n")||"Bado hakuna data")+"\\n\\nMATUKIO YA HIVI KARIBUNI\\n"+(recent.join("\\n")||"Hakuna logs");}catch(e){out.textContent=e.message;notice(e.message,true);}}
$("aiRefreshHealth").addEventListener("click",refreshAiHealth);

$("refresh").addEventListener("click",refresh);$("deviceRefresh").addEventListener("click",refresh);
$("messageSearch").addEventListener("input",renderEvents);$("messageFilter").addEventListener("change",renderEvents);$("activitySearch").addEventListener("input",renderEvents);$("conversationSearch").addEventListener("input",renderConversations);$("contactSearch").addEventListener("input",renderContacts);
$("exportCsv").addEventListener("click",()=>{const rows=[["event_type","number","body","event_at","source","sensitive"],...events.map(e=>[e.event_type,e.number,e.sensitive?"[REDACTED]":e.body,e.event_at,e.source,e.sensitive])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download="mayg-activity.csv";a.click();URL.revokeObjectURL(url);notice("CSV imetengenezwa.");});
$("themeToggle").addEventListener("click",()=>setTheme(document.body.dataset.theme==="dark"?"light":"dark"));document.querySelectorAll("[data-theme]").forEach(b=>b.addEventListener("click",()=>setTheme(b.dataset.theme)));
/* Mobile navigation handlers are registered at startup above. */
setTheme(localStorage.getItem("mayg_theme")||"system");
(async()=>{if(token){try{await loadMe();showApp();await refresh();}catch(err){if(err.status===401||err.status===403){localStorage.removeItem("mayg_session");token="";showLogin();}else{showApp();notice("Muunganisho umeshindikana kwa sasa. Session imehifadhiwa; mfumo utajaribu tena.",true);}}}else showLogin();})();
setInterval(()=>{if(token&&!$("app").hidden)refresh();},30000);
