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
const $=id=>document.getElementById(id);let token=localStorage.getItem("mayg_session")||"",role="viewer",profile=null,events=[],commands=[],dashboard=null,isAdmin=false,aiConfigState={},freeModels=[],aiAdminLoaded=false,aiRevealTimer=null;
function notice(message,error=false){const n=$("notice");n.textContent=message;n.classList.add("show");n.style.borderLeft=error?"3px solid #e36a78":"3px solid var(--accent)";clearTimeout(notice.timer);notice.timer=setTimeout(()=>n.classList.remove("show"),3600);}
async function api(path,opts={}){const headers={"Content-Type":"application/json",...(opts.headers||{})};if(token)headers.Authorization="Bearer "+token;const r=await fetch(API_BASE+path,{...opts,headers});const data=await r.json().catch(()=>({error:"Jibu la server halisomeki."}));if(!r.ok)throw new Error(data.error||"Ombi limeshindwa.");return data;}
function fmt(t){return t?new Date(Number(t)*1000).toLocaleString():"—";}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function empty(target,message){target.replaceChildren(el("div","empty",message));}
function setTheme(mode){const actual=mode==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;document.body.dataset.theme=actual;localStorage.setItem("mayg_theme",mode);document.querySelectorAll("[data-theme]").forEach(b=>b.classList.toggle("active",b.dataset.theme===mode));$("themeToggle").textContent=actual==="dark"?"☼":"☾";}
function showLogin(){$("loginView").hidden=false;$("app").hidden=true;}
function showApp(){$("loginView").hidden=true;$("app").hidden=false;}
function switchPage(page){const names={overview:"Dashboard",messages:"SMS Manager",conversations:"Conversations",ai:"AI Assistant",commands:"Command Center",devices:"Devices",contacts:"Contacts",users:"Users & Roles",security:"Security",activity:"Activity Logs",settings:"Settings"};document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+page));document.querySelectorAll("[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===page));$("pageCrumb").textContent=names[page]||"Dashboard";document.body.classList.remove("menu-open");$("mobileOverlay").classList.remove("show");if(page==="ai"&&isAdmin&&!aiAdminLoaded)loadAiAdminData().catch(e=>notice(e.message,true));}
async function loadMe(){profile=await api("/api/auth/me");role=profile.role;isAdmin=profile.is_admin===true;document.querySelectorAll("[data-admin-only]").forEach(x=>x.hidden=!isAdmin);$("aiAdminNotice").hidden=isAdmin;$("avatar").textContent=(profile.label||"M").slice(0,1).toUpperCase();$("profileAvatar").textContent=$("avatar").textContent;$("profileName").textContent=profile.label||"MAYG user";$("profileRole").textContent=isAdmin?"Admin":role;const manager=role!=="viewer";document.querySelectorAll("[data-command],[data-contact-command],#smsForm input,#smsForm textarea,#smsForm button").forEach(x=>x.disabled=!manager);$("sideStatus").textContent=(profile.label||"Mtumiaji")+" • "+(isAdmin?"Admin":role);}
function renderEventRow(e){const row=el("div","table-row"),main=el("div","row-main"),title=el("b","",(e.number||"Namba haijulikani")+" • "+(e.event_type||"SMS")),sub=el("small","",fmt(e.event_at)+" • "+(e.source||"Bridge")),detail=el("div","row-detail",e.sensitive?"[Ujumbe nyeti umefichwa]":(e.body||""));main.append(title,sub);row.append(main,detail);return row;}
function renderEvents(){const recent=$("recentEvents"),messages=$("messageList"),activity=$("activityList"),ai=$("aiActivity");const q=($("messageSearch")?.value||"").toLowerCase(),filter=$("messageFilter")?.value||"all";const filtered=events.filter(e=>{const hay=((e.number||"")+" "+(e.body||"")+" "+(e.event_type||"")).toLowerCase();const direction=(e.event_type||"").toLowerCase();return (!q||hay.includes(q))&&(filter==="all"||(filter==="in"?/in|received|incoming|pokelewa/.test(direction):/out|sent|outgoing|tumwa/.test(direction)));});empty(recent,"Bado hakuna matukio.");recent.replaceChildren(...events.slice(0,6).map(renderEventRow));empty(messages,"Hakuna SMS zilizosawazishwa.");messages.replaceChildren(...filtered.map(renderEventRow));const aq=($("activitySearch")?.value||"").toLowerCase();const logs=events.filter(e=>!aq||((e.number||"")+" "+(e.body||"")+" "+(e.event_type||"")).toLowerCase().includes(aq));empty(activity,"Hakuna logs.");activity.replaceChildren(...logs.map(renderEventRow));const aiRows=events.filter(e=>/ai|assistant|model|bot/i.test((e.event_type||"")+" "+(e.source||"")));empty(ai,"Hakuna matukio ya AI yaliyopokelewa.");ai.replaceChildren(...aiRows.slice(0,30).map(renderEventRow));}
function renderConversations(){const groups=new Map();for(const e of events){const key=e.number||"Unknown";if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}const target=$("conversationList"),q=($("conversationSearch").value||"").toLowerCase();const rows=[...groups.entries()].filter(([n])=>n.toLowerCase().includes(q));empty(target,"Hakuna mazungumzo yaliyosawazishwa.");target.replaceChildren(...rows.map(([number,list])=>{const latest=list[0],row=el("div","conversation-card"),avatar=el("div","conversation-avatar",number.slice(-2)),meta=el("div","conversation-meta"),name=el("b","",number),sub=el("small","",latest.sensitive?"[Ujumbe nyeti umefichwa]":(latest.body||"Hakuna maudhui")),count=el("span","badge neutral",String(list.length)+" events");meta.append(name,sub);row.append(avatar,meta,count);row.addEventListener("click",()=>{$("conversationNumber").value=number;$("messageSearch")&&($("messageSearch").value=number);switchPage("messages");renderEvents();});return row;}));}
function renderContacts(){const map=new Map();events.forEach(e=>{if(e.number)map.set(e.number,(map.get(e.number)||0)+1);});const q=($("contactSearch").value||"").toLowerCase(),rows=[...map.entries()].filter(([n])=>n.toLowerCase().includes(q)),target=$("contactList");empty(target,"Hakuna contacts zinazoonekana.");target.replaceChildren(...rows.map(([n,c])=>{const r=el("div","table-row"),m=el("div","row-main"),b=el("b","",n),s=el("small","","Namba iliyopatikana kwenye SMS events"),d=el("div","row-detail",c+" matukio");m.append(b,s);r.append(m,d);r.addEventListener("click",()=>{$("conversationNumber").value=n;switchPage("conversations");});return r;}));$("contactCount").textContent=String(map.size);}
function renderCommands(){const target=$("commandList");if(!target)return;empty(target,"Hakuna amri.");target.replaceChildren(...commands.map(c=>{const row=el("div","table-row"),m=el("div","row-main"),b=el("b","",(c.kind||"Amri")+" • "+(c.status||"unknown")),s=el("small","",fmt(c.created_at)),d=el("div","row-detail",c.result||"Inasubiri kifaa kuchukua amri.");m.append(b,s);row.append(m,d);return row;}));}
function renderDevice(){const d=dashboard?.device,online=!!d&&Number(d.last_seen)>Date.now()/1000-90,state=online?"Online":"Offline";if($("deviceState"))$("deviceState").textContent=d?state:"Hakuna kifaa";$("deviceBadge").textContent=d?state:"Unknown";$("deviceBadge").className="badge "+(online?"good":"warn");$("deviceId").textContent=d?.id||"Hakuna kifaa kilichosajiliwa";$("lastSeen").textContent=d?"Heartbeat: "+fmt(d.last_seen):"Heartbeat haijapokelewa";$("ownerVerified").textContent=d?(d.owner_verified?"Imethibitishwa":"Hapana"):"—";$("botState").textContent=d?(d.bot_active?"ON":"OFF"):"Unknown";$("botMini").textContent=d?(d.bot_active?"ON":"OFF"):"—";$("deviceCount").textContent=d?"1":"0";$("deviceSummary").textContent=d?d.id:"Hakuna kifaa";$("aiStatus").textContent=d?(d.bot_active?"Imewashwa":"Imesimamishwa"):"Haijulikani";$("aiDevice").textContent=d?state:"Unknown";$("aiBadge").textContent=d?(d.bot_active?"AI ON":"AI OFF"):"Unknown";$("aiBadge").className="badge "+(d?.bot_active?"good":"neutral");$("pulse")?.classList.toggle("online",online);const cards=$("deviceCards");if(!d){empty(cards,"Hakuna kifaa kilichosajiliwa.");return;}const card=el("article","device-card"),head=el("div","device-line"),icon=el("div","device-icon","▣"),meta=el("div","grow"),name=el("b","",d.id),sub=el("small","",state+" • "+fmt(d.last_seen));meta.append(name,sub);head.append(icon,meta,el("span","badge "+(online?"good":"warn"),state));const details=el("p","", "AI: "+(d.bot_active?"ON":"OFF")+" • Owner verified: "+(d.owner_verified?"Yes":"No"));card.append(head,details);cards.replaceChildren(card);}
async function refresh(){try{const [d,c,e]=await Promise.all([api("/api/dashboard"),api("/api/commands"),api("/api/events")]);dashboard=d;commands=c.commands||[];events=e.events||d.events||[];renderDevice();renderEvents();renderConversations();renderContacts();renderCommands();$("eventCount").textContent=String(d.events_24h||0);$("updatedAt").textContent="Imesasishwa "+new Date().toLocaleTimeString();$("connection").innerHTML='<span class="status-dot online"></span> Online';$("sideStatus").textContent=(profile?.label||"Akaunti")+" • Bridge online";}catch(err){$("connection").innerHTML='<span class="status-dot"></span> Offline';notice(err.message,true);if(/ingia|token/i.test(err.message)){localStorage.removeItem("mayg_session");token="";showLogin();}}}
async function sendCommand(kind,payload={}){try{const queued=await api("/api/commands",{method:"POST",body:JSON.stringify({kind,payload})});notice("Amri imewekwa kwenye foleni ya kifaa.");await refresh();return queued;}catch(e){notice(e.message,true);throw e;}}
async function waitCommand(id,output,timeoutMs=45000){const end=Date.now()+timeoutMs;while(Date.now()<end){await new Promise(r=>setTimeout(r,2000));await refresh();const c=commands.find(x=>x.id===id);if(c&&["done","failed"].includes(c.status)){output.textContent=(c.status==="done"?"IMEKAMILIKA\n":"IMESHINDWA\n")+(c.result||"Hakuna maelezo.");return c;} }output.textContent="Bado inasubiri kifaa cha Termux. Hakikisha MAYG inaendelea kufanya kazi kwenye simu.";return null;}
const commandCatalog={
 ai:[["Hali ya AI",".ai hali"],["Ripoti ya AI",".ai ripoti"],["Jaribu modeli zote",".ai jaribu zote"],["Modeli zinazotumika",".ai modeli"],["Modeli kuu",".ai modeli kuu"],["Modeli akiba",".ai modeli akiba"],["Gundua modeli upya",".ai modeli badilisha"],["Futa cache ya modeli",".ai cache futa"],["Washa majibu ya AI",".ai washa"],["Simamisha majibu ya AI",".ai zima"]],
 sms:[["Hali ya SMS",".sms hali"],["SMS zilizopokelewa",".sms zilizopokelewa"],["SMS zilizotumwa",".sms zilizotumwa"],["Historia ya SMS",".sms historia"],["Hesabu za SMS",".sms hesabu"],["Jaribu ruhusa za SMS",".sms test"],["Sawazisha SMS na contacts",".sms sync"]],
 conversations:[["Mazungumzo yanayoendelea",".mazungumzo"],["Mazungumzo ya bot",".mazungumzo yanayoendelea"]],
 bridge:[["Hali ya Bridge",".bridge hali"],["Tuma heartbeat",".bridge heartbeat"],["Jaribu Bridge",".bridge test"],["Sawazisha Bridge",".bridge sync"]],
 security:[["Hali ya usalama",".usalama hali"],["Ripoti ya usalama",".usalama ripoti"],["Jaribu ulinzi",".jaribu usalama"],["Historia ya SMS nyeti",".usalama historia"]],
 system:[["Hali ya mfumo",".hali"],["Muda na toleo",".muda"],["Diagnostics za usalama",".diagnostics security"],["Msaada wa amri",".msaada"]]
};
function populateCommandChoices(){const category=$("commandCategory").value,select=$("commandChoice");select.replaceChildren(new Option("-- Chagua amri --",""));(commandCatalog[category]||[]).forEach(([label,value])=>select.add(new Option(label,value)));select.disabled=!category;$("commandDescription").textContent=category?"Chagua amri; itatekelezwa moja kwa moja.":"Chagua kundi la amri kwanza.";}
async function runDashboardCommand(command){const out=$("commandOutput"),state=$("commandRunState");out.textContent="Inatuma amri kwa MAYG…";state.textContent="Inasubiri";state.className="badge warn";try{const q=await sendCommand("command",{command});if(q?.id){const c=await waitCommand(q.id,out);if(c){state.textContent=c.status==="done"?"Imefanikiwa":"Imeshindwa";state.className="badge "+(c.status==="done"?"good":"bad");}else{state.textContent="Inasubiri kifaa";}}else{state.textContent="Imetumwa";}}catch(e){out.textContent=e.message;state.textContent="Imeshindwa";state.className="badge bad";}}
async function runAiTest(prompt){const out=$("aiTestResult"),button=$("aiTestButton");button.disabled=true;out.textContent="AI inafanyiwa jaribio…";try{const q=await sendCommand("ai_test",{prompt});if(q?.id){const c=await waitCommand(q.id,out);if(c?.status==="done"){try{const data=JSON.parse(c.result);out.textContent=data.answer+"\n\nModeli: "+data.model+" • Provider: "+data.provider;}catch{out.textContent=c.result||"AI imejibu.";}}}}catch(e){out.textContent=e.message;}finally{button.disabled=false;}}
function logout(){if(aiRevealTimer)clearTimeout(aiRevealTimer);$("aiApiKey")&&($("aiApiKey").value="");localStorage.removeItem("mayg_session");token="";profile=null;isAdmin=false;aiAdminLoaded=false;showLogin();}

async function runDeviceOperation(kind,payload,output,timeoutMs=120000){
 const q=await sendCommand(kind,payload||{});
 if(!q?.id)throw new Error("Bridge haikurudisha utambulisho wa amri.");
 const result=await waitCommand(q.id,output,timeoutMs);
 if(!result)throw new Error("Kifaa hakijajibu kwa muda. Hakikisha MAYG inaendelea kwenye Termux.");
 if(result.status!=="done")throw new Error(result.result||"Amri imeshindwa.");
 return result;
}
function renderProviderForm(){
 const slot=$("aiProviderSlot").value,info=aiConfigState[slot]||{};
 $("aiApiUrl").value=info.base_url||"";
 $("aiProviderPreset").value=(info.base_url||"").includes("openrouter.ai")?"openrouter":"custom";
 $("aiApiKey").value="";
 $("aiApiKey").type="password";
 $("aiApiKeyStatus").textContent=info.has_key?"API key ipo: "+info.masked_key+" (imehifadhiwa kwenye Termux).":"Hakuna API key iliyowekwa kwa provider hii.";
 $("aiRevealKey").disabled=!info.has_key;
 $("aiRemoveBackup").hidden=slot!=="backup"||(!info.has_key&&!info.base_url);
 if(aiRevealTimer)clearTimeout(aiRevealTimer);
}
async function loadAiAdminData(){
 if(!isAdmin)return;
 const output=$("aiConfigOutput");
 output.textContent="Inasoma mipangilio ya API kutoka Termux…";
 const result=await runDeviceOperation("ai_config_get",{},output,120000);
 aiConfigState=JSON.parse(result.result);
 renderProviderForm();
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
async function revealAiKey(){
 if(!isAdmin)return;
 const slot=$("aiProviderSlot").value,output=$("aiConfigOutput");
 output.textContent="Inaomba ufichuaji wa mara moja…";
 try{
  const q=await sendCommand("ai_config_reveal",{slot});
  const done=await waitCommand(q.id,output,120000);
  if(!done||done.status!=="done")throw new Error(done?.result||"Imeshindwa kuonyesha API key.");
  const response=await api("/api/commands/"+encodeURIComponent(q.id)+"/secret-result");
  $("aiApiKey").value=response.secret||"";
  $("aiApiKey").type="text";
  $("aiApiKeyStatus").textContent="API key imeonyeshwa kwa muda. Itafichwa yenyewe baada ya sekunde 20.";
  if(aiRevealTimer)clearTimeout(aiRevealTimer);
  aiRevealTimer=setTimeout(()=>{$("aiApiKey").value="";$("aiApiKey").type="password";$("aiApiKeyStatus").textContent="Sehemu ya API key imefutwa kiotomatiki.";},20000);
  output.textContent="API key imeonyeshwa mara moja. Bridge imefunga matokeo yake baada ya kusoma.";
 }catch(e){output.textContent=e.message;notice(e.message,true);}
}
async function saveAiProvider(){
 if(!isAdmin)return;
 const slot=$("aiProviderSlot").value,output=$("aiConfigOutput");
 const payload={slot,base_url:$("aiApiUrl").value.trim(),api_key:$("aiApiKey").value.trim()};
 if(!payload.api_key)delete payload.api_key;
 output.textContent="Inahifadhi provider kwenye Termux…";
 try{
  const result=await runDeviceOperation("ai_config_update",payload,output,120000);
  const data=JSON.parse(result.result);
  aiConfigState=data.config||aiConfigState;
  $("aiApiKey").value="";$("aiApiKey").type="password";
  if(aiRevealTimer)clearTimeout(aiRevealTimer);
  renderProviderForm();
  output.textContent="Mipangilio imehifadhiwa kwenye .env ya Termux. Orodha ya modeli itagunduliwa upya.";
  await loadFreeModels();
  notice("Provider ya AI imehifadhiwa.");
 }catch(e){output.textContent=e.message;notice(e.message,true);}
}
async function removeBackupProvider(){
 if(!isAdmin)return;
 if(!confirm("Una uhakika unataka kuondoa provider akiba?"))return;
 const output=$("aiConfigOutput");
 try{
  const result=await runDeviceOperation("ai_config_update",{slot:"backup",remove:true},output,120000);
  const data=JSON.parse(result.result);aiConfigState=data.config||aiConfigState;
  renderProviderForm();await loadFreeModels();notice("Provider akiba imeondolewa.");
 }catch(e){output.textContent=e.message;notice(e.message,true);}
}
async function testSelectedFreeModel(){
 const item=selectedModel(),prompt=$("aiTestPrompt").value.trim(),output=$("aiModelsOutput");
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
 const prompt=$("aiTestPrompt").value.trim(),output=$("aiModelsOutput");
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

$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";try{const r=await api("/api/auth/login",{method:"POST",body:JSON.stringify({token:$("token").value.trim()})});token=r.token;localStorage.setItem("mayg_session",token);await loadMe();showApp();await refresh();switchPage("overview");}catch(x){$("loginError").textContent=x.message;}});
$("logout").addEventListener("click",logout);$("settingsLogout").addEventListener("click",logout);
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.go)));
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>sendCommand(b.dataset.command)));
document.querySelectorAll("[data-contact-command]").forEach(b=>b.addEventListener("click",()=>{const number=$("conversationNumber").value.trim();if(!/^\+?[0-9]{7,15}$/.test(number)){notice("Weka namba sahihi ya simu.",true);return;}sendCommand(b.dataset.contactCommand,{number});}));
$("smsForm").addEventListener("submit",e=>{e.preventDefault();sendCommand("send_sms",{number:$("smsNumber").value.trim(),body:$("smsBody").value.trim()}).then(()=>{$("smsBody").value="";}).catch(()=>{});});
$("commandCategory").addEventListener("change",populateCommandChoices);
$("commandChoice").addEventListener("change",e=>{const command=e.target.value;if(command)runDashboardCommand(command);});

$("aiTestForm").addEventListener("submit",e=>{e.preventDefault();runAiTest($("aiTestPrompt").value.trim());});

$("aiProviderSlot").addEventListener("change",renderProviderForm);
$("aiProviderPreset").addEventListener("change",()=>{if($("aiProviderPreset").value==="openrouter")$("aiApiUrl").value="https://openrouter.ai/api/v1";else $("aiApiUrl").focus();});
$("aiRevealKey").addEventListener("click",revealAiKey);
$("aiSaveProvider").addEventListener("click",saveAiProvider);
$("aiRemoveBackup").addEventListener("click",removeBackupProvider);
$("aiDiscoverModels").addEventListener("click",()=>loadFreeModels().catch(e=>{$("aiModelsOutput").textContent=e.message;notice(e.message,true);}));
$("aiModelProviderFilter").addEventListener("change",renderFreeModelOptions);
$("aiFreeModelSelect").addEventListener("change",()=>{$("aiChooseModel").disabled=!selectedModel()?.tested;$("aiSetFeedbackModel").disabled=!selectedModel()?.tested;});
$("aiTestSelectedModel").addEventListener("click",testSelectedFreeModel);
$("aiTestAllModels").addEventListener("click",testAllFreeModels);
$("aiChooseModel").addEventListener("click",chooseFreeModel);
$("aiSetFeedbackModel").addEventListener("click",()=>chooseFreeModel("feedback"));
async function refreshAiHealth(){const out=$("aiHealthOutput");out.textContent="Inasoma afya ya AI…";try{const r=await runDeviceOperation("ai_health",{},out,120000);const d=JSON.parse(r.result);const rows=(d.performance||[]).map(x=>x.model+" — mafanikio "+x.successes+", makosa "+x.failures+", wastani "+x.avg_latency_ms+" ms");const recent=(d.recent||[]).slice(0,10).map(x=>(x.ok?"✓ ":"✕ ")+x.model+" • "+x.latency_ms+" ms"+(x.error?" • "+x.error:""));out.textContent="Maombi: "+d.total+" | Yamefanikiwa: "+d.successes+" | Yameshindwa: "+d.failures+"\\n\\nUTENDAJI\\n"+(rows.join("\\n")||"Bado hakuna data")+"\\n\\nMATUKIO YA HIVI KARIBUNI\\n"+(recent.join("\\n")||"Hakuna logs");}catch(e){out.textContent=e.message;notice(e.message,true);}}
$("aiRefreshHealth").addEventListener("click",refreshAiHealth);

$("refresh").addEventListener("click",refresh);$("deviceRefresh").addEventListener("click",refresh);
$("messageSearch").addEventListener("input",renderEvents);$("messageFilter").addEventListener("change",renderEvents);$("activitySearch").addEventListener("input",renderEvents);$("conversationSearch").addEventListener("input",renderConversations);$("contactSearch").addEventListener("input",renderContacts);
$("exportCsv").addEventListener("click",()=>{const rows=[["event_type","number","body","event_at","source","sensitive"],...events.map(e=>[e.event_type,e.number,e.sensitive?"[REDACTED]":e.body,e.event_at,e.source,e.sensitive])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download="mayg-activity.csv";a.click();URL.revokeObjectURL(url);notice("CSV imetengenezwa.");});
$("themeToggle").addEventListener("click",()=>setTheme(document.body.dataset.theme==="dark"?"light":"dark"));document.querySelectorAll("[data-theme]").forEach(b=>b.addEventListener("click",()=>setTheme(b.dataset.theme)));
$("menuToggle").addEventListener("click",()=>{document.body.classList.toggle("menu-open");$("mobileOverlay").classList.toggle("show");});$("mobileOverlay").addEventListener("click",()=>{document.body.classList.remove("menu-open");$("mobileOverlay").classList.remove("show");});
setTheme(localStorage.getItem("mayg_theme")||"system");
(async()=>{if(token){try{await loadMe();showApp();await refresh();}catch{localStorage.removeItem("mayg_session");token="";showLogin();}}else showLogin();})();
setInterval(()=>{if(token&&!$("app").hidden)refresh();},30000);
