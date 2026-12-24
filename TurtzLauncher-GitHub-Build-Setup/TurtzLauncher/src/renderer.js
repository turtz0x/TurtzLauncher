const $ = id => document.getElementById(id);
let state = { profiles: [{id:"default",name:"Player",type:"offline"}], activeProfileId:"default", modules:{}, instances:[] };
let versions = [];
const moduleDefs = [
 ["FPS Counter","hud","Needs the Turtz in-game mod"],["CPS Counter","hud","Needs the Turtz in-game mod"],["Keystrokes","hud","Needs the Turtz in-game mod"],["Coordinates","hud","Needs the Turtz in-game mod"],["Direction","hud","Needs the Turtz in-game mod"],["Ping","hud","Needs the Turtz in-game mod"],["Armor Status","hud","Needs the Turtz in-game mod"],["Potion Effects","hud","Needs the Turtz in-game mod"],["Clock","hud","Needs the Turtz in-game mod"],
 ["Zoom","visual","Needs the Turtz in-game mod"],["FOV Changer","visual","Needs the Turtz in-game mod"],["Saturation","visual","Needs the Turtz in-game mod"],["Fullbright","visual","Needs the Turtz in-game mod"],["Custom Crosshair","visual","Needs the Turtz in-game mod"],["Weather Visuals","visual","Local-only visual effect, planned"],["Time Visuals","visual","Local-only visual effect, planned"],
 ["Freecam","camera","Needs the Turtz in-game mod; check server rules"],["Freelook","camera","Needs the Turtz in-game mod"],["Perspective","camera","Needs the Turtz in-game mod"],["Smooth Camera","camera","Needs the Turtz in-game mod"],
 ["Toggle Sprint","player","Needs the Turtz in-game mod"],["Toggle Sneak","player","Needs the Turtz in-game mod"]
];
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function save(){await window.turtz.saveState(state);updateAccount();}
function activeProfile(){return state.profiles.find(p=>p.id===state.activeProfileId)||state.profiles[0];}
function updateAccount(){
 const p=activeProfile()||{name:"Player",type:"offline"};
 $("profileName").textContent=p.name;$("profileType").textContent=p.type==="offline"?"Offline profile":"Microsoft account";
}
function navigate(page){
 document.querySelectorAll(".page").forEach(p=>p.classList.remove("show"));
 $("page-"+page).classList.add("show");
 document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
 $("pageTitle").textContent=({home:"Welcome back",versions:"Minecraft versions",client:"Turtz Client",mods:"Mod browser",library:"Instances & profiles",settings:"Settings"})[page];
}
document.querySelectorAll(".nav").forEach(b=>b.onclick=()=>navigate(b.dataset.page));
document.querySelectorAll("[data-target]").forEach(b=>b.onclick=()=>navigate(b.dataset.target));
$("goVersions").onclick=()=>navigate("versions");$("goClient").onclick=()=>navigate("client");

async function loadVersions(){
 const box=$("versionList");box.innerHTML='<div class="muted">Fetching Mojang version manifest…</div>';
 try{
  const m=await window.turtz.getVersions();versions=m.versions||[];
  $("versionSummary").textContent=versions.length+" versions · Latest release: "+m.latest.release+" · Latest snapshot: "+m.latest.snapshot;
  const releases=versions.filter(v=>v.type==="release");
  $("newInstanceVersion").innerHTML=releases.map(v=>'<option value="'+escapeHtml(v.id)+'">'+escapeHtml(v.id)+'</option>').join("");
  renderVersions();
 }catch(e){box.textContent="Could not load version manifest: "+e.message;}
}
function renderVersions(){
 const q=$("versionSearch").value.toLowerCase(),type=$("versionType").value;
 const list=versions.filter(v=>(type==="all"||v.type===type)&&v.id.toLowerCase().includes(q));
 $("versionList").innerHTML=list.slice(0,500).map(v=>'<div class="version-row"><div><b>'+escapeHtml(v.id)+'</b><small>'+escapeHtml(v.releaseTime?.slice(0,10)||"")+' · '+escapeHtml(v.type)+'</small></div><button class="secondary small" data-create-version="'+escapeHtml(v.id)+'">Create instance</button></div>').join("")||'<div class="muted">No matching versions.</div>';
 document.querySelectorAll("[data-create-version]").forEach(b=>b.onclick=()=>createInstance(b.dataset.createVersion));
}
$("versionSearch").oninput=renderVersions;$("versionType").onchange=renderVersions;$("refreshVersions").onclick=loadVersions;

function renderModules(category="all"){
 $("moduleGrid").innerHTML=moduleDefs.filter(m=>category==="all"||m[1]===category).map(m=>'<div class="module-card"><div><b>'+escapeHtml(m[0])+'</b><small>'+escapeHtml(m[2])+'</small></div><input class="switch" type="checkbox" data-module="'+escapeHtml(m[0])+'" '+(state.modules[m[0]]?"checked":"")+'></div>').join("");
 document.querySelectorAll("[data-module]").forEach(el=>el.onchange=async()=>{state.modules[el.dataset.module]=el.checked;await save();});
}
document.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{document.querySelectorAll(".chip").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");renderModules(b.dataset.category);});

async function searchMods(){
 const q=$("modSearch").value.trim();if(!q)return;
 $("modSummary").textContent="Searching Modrinth…";$("modResults").innerHTML="";
 try{
  const type=$("modType").value,r=await window.turtz.searchModrinth(q,type);
  $("modSummary").textContent=r.hits.length+" results from Modrinth. Choose an instance, then install a compatible release.";
  $("modResults").innerHTML=r.hits.map(h=>'<div class="result-card">'+(h.icon_url?'<img class="project-icon" src="'+escapeHtml(h.icon_url)+'" alt="">':'')+'<h4>'+escapeHtml(h.title)+'</h4><small class="muted">'+escapeHtml(h.author)+' · '+escapeHtml(h.project_type)+'</small><p>'+escapeHtml(h.description||"No description")+'</p><div class="result-actions"><button class="secondary" data-project="'+escapeHtml(h.slug)+'">View project</button><button class="primary" data-install-project="'+escapeHtml(h.project_id)+'">Install</button></div></div>').join("");
  document.querySelectorAll("[data-project]").forEach(b=>b.onclick=()=>window.turtz.openExternal("https://modrinth.com/"+type+"/"+encodeURIComponent(b.dataset.project)));
  document.querySelectorAll("[data-install-project]").forEach(b=>b.onclick=async()=>{
   const instanceId=$("modInstance").value;if(!instanceId){alert("Create an instance first.");return;}
   b.disabled=true;b.textContent="Installing…";
   try{const result=await window.turtz.installModrinth({projectId:b.dataset.installProject,instanceId,type});b.textContent="Installed";$("modSummary").textContent="Installed "+result.name+" ("+result.version+") into "+result.folder+"."; }
   catch(e){b.disabled=false;b.textContent="Install";alert("Install failed: "+e.message);}
  });
 }catch(e){$("modSummary").textContent="Search failed: "+e.message;}
}
$("searchMods").onclick=searchMods;$("modSearch").onkeydown=e=>{if(e.key==="Enter")searchMods();};

function renderProfiles(){
 const p=activeProfile();
 $("profileList").innerHTML=state.profiles.map(x=>'<button class="profile-item '+(p&&p.id===x.id?'selected':'')+'" data-profile="'+escapeHtml(x.id)+'"><span><b>'+escapeHtml(x.name)+'</b><small>Offline username</small></span><span class="tag">'+(p&&p.id===x.id?"Active":"Select")+'</span></button>').join("");
 $("homeProfile").innerHTML=state.profiles.map(x=>'<option value="'+escapeHtml(x.id)+'" '+(p&&p.id===x.id?"selected":"")+'>'+escapeHtml(x.name)+'</option>').join("");
 document.querySelectorAll("[data-profile]").forEach(b=>b.onclick=async()=>{state.activeProfileId=b.dataset.profile;await save();renderProfiles();});
}
function renderInstances(){
 const html=state.instances.map(i=>'<div class="instance-item"><span><b>'+escapeHtml(i.name)+'</b><small>Minecraft '+escapeHtml(i.version)+' · '+escapeHtml(i.loader)+'</small></span><span class="tag">Ready to launch</span></div>').join("")||'<p class="muted">No instances yet. Create one from Versions.</p>';
 $("instanceList").innerHTML=html;
 const options=state.instances.map(i=>'<option value="'+escapeHtml(i.id)+'">'+escapeHtml(i.name)+' · '+escapeHtml(i.version)+'</option>').join("");
 $("homeInstance").innerHTML=options||'<option value="">Create an instance first</option>';
 $("modInstance").innerHTML=options||'<option value="">Create an instance first</option>';
}
async function createInstance(versionOverride){
 const name=versionOverride?"Minecraft "+versionOverride:$("newInstanceName").value.trim();
 const version=versionOverride||$("newInstanceVersion").value;
 const loader=$("newInstanceLoader").value;
 if(!name){alert("Enter an instance name.");return;}
 try{
  const instance=await window.turtz.createInstance({name,version,loader});
  state.instances.push(instance);await save();renderInstances();$("newInstanceName").value="";
  $("gameStatus").textContent="Created "+instance.name+" ("+instance.loader+"). Select it and press Play.";
 }catch(e){alert("Could not create instance: "+e.message);}
}
$("createInstance").onclick=()=>createInstance();
$("addProfile").onclick=async()=>{
 const name=prompt("Offline player name (3–16 characters):");if(!name)return;
 if(!/^[A-Za-z0-9_]{3,16}$/.test(name)){alert("Use 3–16 letters, numbers or underscores.");return;}
 const p={id:crypto.randomUUID(),name,type:"offline"};state.profiles.push(p);state.activeProfileId=p.id;await save();renderProfiles();
};

$("playGame").onclick=async()=>{
 const instanceId=$("homeInstance").value,profileId=$("homeProfile").value;
 if(!instanceId){alert("Create an instance first.");return;}
 $("playGame").disabled=true;$("playGame").textContent="Starting…";
 $("gameStatus").textContent="Preparing Minecraft…";
 try{const r=await window.turtz.launchMinecraft({instanceId,profileId,ram:$("homeRam").value});$("gameStatus").textContent=r.message;}
 catch(e){$("gameStatus").textContent="Launch failed: "+e.message;alert("Minecraft could not start: "+e.message);}
 finally{$("playGame").disabled=false;$("playGame").textContent="▶ Play";}
};
$("openData").onclick=()=>window.turtz.openData();
$("checkUpdates").onclick=async()=>{const r=await window.turtz.checkForUpdates();showUpdate(r);};
function showUpdate(s){
 const el=$("updateStatus");if(!el||!s)return;el.textContent=s.message||s.state;el.dataset.state=s.state;
 if(s.state==="downloaded"){const b=document.createElement("button");b.className="primary";b.textContent="Restart and install";b.onclick=()=>window.turtz.installUpdate();el.appendChild(document.createTextNode(" "));el.appendChild(b);}
}
$("checkSkin").onclick=async()=>{
 const username=$("skinName").value.trim();$("skinResult").textContent="Checking Ely.by…";
 try{
  const result=await window.turtz.getElyBySkin(username);
  $("skinResult").innerHTML=result.found?'<img class="skin-preview" src="'+escapeHtml(result.url)+'" alt="Ely.by skin preview"><span>Skin found for '+escapeHtml(username)+'.</span>':'No Ely.by skin found for '+escapeHtml(username)+'.';
 }catch(e){$("skinResult").textContent=e.message;}
};
window.turtz.onUpdateStatus(showUpdate);
window.turtz.onGameStatus(s=>{$("gameStatus").textContent=s.message||s.state;});
window.turtz.onGameLog(line=>{const el=$("gameLog");el.textContent=(el.textContent+"\n"+line.text).slice(-12000);el.scrollTop=el.scrollHeight;});
(async()=>{
 try{state=await window.turtz.getState();}catch{}
 if(!state.profiles||!state.profiles.length)state.profiles=[{id:"default",name:"Player",type:"offline"}];
 if(!state.activeProfileId)state.activeProfileId=state.profiles[0].id;
 updateAccount();renderModules();renderProfiles();renderInstances();loadVersions();
})();
