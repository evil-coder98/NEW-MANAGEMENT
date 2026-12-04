/* =========================================================
   NEW MANAGEMENT — FACILITY SIMULATION
   Employees use a waypoint graph and continuous movement.
   ========================================================= */
const $=id=>document.getElementById(id);
// Healing rates are optional configuration. Supply safe defaults if a local or
// cached data.js omits them, so opening off-time can never fail on this setting.
const HEALING_RATES={hpPerPoint:2,sanityPerPoint:3,...(CONFIG.healing||{})};
let savePromptOpen=false;
const state={
  phase:"intro",shift:0,money:CONFIG.startingMoney,energy:0,quota:CONFIG.startingQuota,
  seconds:CONFIG.shiftDurationSeconds,selectedCrate:null,crates:[],employees:[],abnormalities:[],
  floors:1,selectedEntity:null,interval:null,raf:null,lastFrame:0,breachCount:0,gameOver:false,
  usedEmployeeNames:new Set(),usedAbnormalityNames:new Set(),logs:["SYSTEM INITIALISED."],
  applications:[],inventory:{"EGO Weapons":[],"EGO Gear":[],"ARMORS":[],"EGO Gifts":[]},corpses:[],activeInventoryTab:"EGO Weapons",
  firstShiftPending:true,timeSegments:0,timeCount:0,shiftGraceSeconds:10,ordeals:[],icbm:null,icbmUsedShift:0,selectedWorker:null,trumpetLevel:0,
  cameraScale:1, cameraPointers:new Map(), cameraGesture:null, saveVersion:2
};

function uniqueEmployeeName(){
  for(let i=0;i<500;i++){const n=`${UTIL.pick(CONFIG.employeeFirstNames)} ${UTIL.pick(CONFIG.employeeSurnames)}`;if(!state.usedEmployeeNames.has(n.toLowerCase())){state.usedEmployeeNames.add(n.toLowerCase());return n;}}
  return `Employee-${state.usedEmployeeNames.size+1}`;
}
function uniqueAbnormalityName(){
  for(let i=0;i<1000;i++){const n=`${UTIL.pick(CONFIG.abnormalityNamePartsA)} ${UTIL.pick(CONFIG.abnormalityNamePartsB)} ${UTIL.pick(CONFIG.abnormalityNamePartsC)}`;if(!state.usedAbnormalityNames.has(n)){state.usedAbnormalityNames.add(n);return n;}}
  return `Uncatalogued Entity ${state.usedAbnormalityNames.size+1}`;
}
function uniqueVariantName(base,suffix){let n=`${base} — ${suffix}`,i=2;while(state.usedAbnormalityNames.has(n))n=`${base} — ${suffix} ${i++}`;state.usedAbnormalityNames.add(n);return n;}
function createEmployee(role,name=""){
  const finalName=name.trim()||uniqueEmployeeName();state.usedEmployeeNames.add(finalName.toLowerCase());
  const emoji=UTIL.pick(role==="RESEARCHER"?CONFIG.researcherEmoji:role==="SUPPRESSOR"?CONFIG.suppressorEmoji:CONFIG.janitorEmoji);
  return {id:UTIL.uid(),name:finalName,role,emoji,sin:UTIL.pick(CONFIG.sinNames),hp:UTIL.rand(85,110),maxHp:110,
    sanity:CONFIG.startingEmployeeSanity,maxSanity:CONFIG.employeeSanityMaximum,
    damage:role==="SUPPRESSOR"?UTIL.rand(8,13):role==="JANITOR"?1:2,speed:UTIL.rand(...CONFIG.employeeWalkSpeed),
    floor:1,armour:0,armourId:null,weapon:0,weaponId:null,gearId:null,giftId:null,
    status:"IDLE",task:null,target:null,alive:true,node:"main",x:50,y:37,path:[],pathIndex:0,level:1,xp:0,inventory:UTIL.pick([["ENGAGEMENT RING"],["CHILDREN’S PLUSH TOY"],["PERSONAL PHONE"],["GOOD LUCK LETTER"],["ENGRAVED HEART-SHAPED STONE"],[]]),quote:UTIL.pick(["Sure hope it’s worth the pay. I miss ’em already.","My legs are tired from all this running.","They said it was a normal facility.","I just need to make it through another shift.","Fifteen dollars an hour. What a bargain."]),
    workTimer:0,nextWanderAt:0,el:null,preferredExerciseCount:{}};
}
function createApplication(){
  const role=UTIL.pick(CONFIG.employeeRoles),e=createEmployee(role);
  return {id:UTIL.uid(),employee:e};
}

function createAbnormality(cls){
  const t=CONFIG.classTemplates[cls],hp=UTIL.rand(...t.hp);
  const likes=UTIL.shuffle(CONFIG.exerciseNames).slice(0,UTIL.rand(1,2));
  const sinLikes=UTIL.shuffle(CONFIG.sinNames).slice(0,UTIL.rand(1,2));
  const sinDislikes=UTIL.shuffle(CONFIG.sinNames.filter(s=>!sinLikes.includes(s))).slice(0,UTIL.rand(1,2));
  const dislikes=UTIL.shuffle(CONFIG.exerciseNames.filter(x=>!likes.includes(x))).slice(0,UTIL.rand(1,2));
  const abnormality={id:UTIL.uid(),name:uniqueAbnormalityName(),class:cls,emoji:UTIL.pick(CONFIG.abnormalityEmoji||["👁️","🪞","🕯️","🫀","🎭","🪆","🦴","🕷️","🫥","🪬","🐦‍⬛","🔔"]),
    maxHp:hp,hp,speed:Number((Math.random()*(t.speed[1]-t.speed[0])+t.speed[0]).toFixed(1)),
    energyPerMinute:UTIL.rand(...t.energy),breachable:t.breachable,damage:UTIL.rand(...t.damage),
    sanity:cls===1?null:(cls===3?30:cls===4?40:cls===5?50:25),maxSanity:100,likes,dislikes,sinLikes,sinDislikes,interactionSanityLoss:UTIL.rand(...t.sanityLoss),
    containmentMultiplier:1,description:`A newly catalogued Class ${cls} entity. Its behaviour has not yet been fully understood.`,
    breached:false,room:null,floor:1,side:"left",work:null,energy:0,energyRate:0,idleDrain:cls===5?Math.min(1,t.idleDrain):t.idleDrain,exerciseGain:t.exerciseGain,exerciseLoss:t.exerciseLoss,
    quirks:UTIL.shuffle(CONFIG.egoQuirks).slice(0,UTIL.rand(...({1:[0,0],2:[0,1],3:[1,2],4:[2,3],5:[3,4]}[cls]||[0,0]))),
    egoClaimed:false,giftClaimed:false,giftProgress:{}};
  const replication=abnormality.quirks.find(q=>q.id==="exercise-duplicate");
  if(replication)replication.triggerExercise=UTIL.pick(CONFIG.exerciseNames);
  abnormality.hatesExercise=Math.random()<.28; abnormality.projectile=Math.random()<.22||abnormality.quirks.some(q=>q.id==="projectile-hunter"); abnormality.buffAura=Math.random()<.18||abnormality.quirks.some(q=>q.id==="war-chorus"); abnormality.attackCooldown=2;abnormality.specialCooldown=UTIL.rand(5,10);abnormality.phaseCharges=2;
  return abnormality;
}
function addLog(message){state.logs.unshift(message);state.logs=state.logs.slice(0,30);if($("shift-message"))$("shift-message").textContent=message.toUpperCase();}
function showToast(message){const t=$("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),1900);}
function healthMarkup(hp,maxHp){const pct=UTIL.clamp((Number(hp)||0)/Math.max(1,Number(maxHp)||1)*100,0,100);return `<span class="combat-health" aria-hidden="true"><i style="width:${pct}%"></i></span>`;}
function refreshCombatHealth(el,hp,maxHp){if(!el)return;let bar=el.querySelector(".combat-health");if(!bar){bar=document.createElement("span");bar.className="combat-health";bar.setAttribute("aria-hidden","true");bar.innerHTML="<i></i>";el.appendChild(bar);}bar.firstElementChild.style.width=`${UTIL.clamp((Number(hp)||0)/Math.max(1,Number(maxHp)||1)*100,0,100)}%`;}
function spawnFacilityEffect(el,type="spark",count=5){
  if(!el)return;const host=el.closest(".employee-layer")||el.closest(".floor-layout");if(!host)return;
  const a=el.getBoundingClientRect(),b=host.getBoundingClientRect();if(!b.width||!b.height)return;
  const x=(a.left+a.width/2-b.left)/b.width*100,y=(a.top+a.height/2-b.top)/b.height*100;
  for(let i=0;i<count;i++){const particle=document.createElement("i");particle.className=`facility-particle ${type}`;particle.style.left=`${x}%`;particle.style.top=`${y}%`;particle.style.setProperty("--dx",`${(Math.random()-.5)*54}px`);particle.style.setProperty("--dy",`${(Math.random()-.5)*48-12}px`);particle.style.animationDelay=`${Math.random()*.08}s`;host.appendChild(particle);setTimeout(()=>particle.remove(),950);}
}
function facilityAtmosphere(){
  document.querySelectorAll(".floor-layout").forEach(layout=>{if(layout.querySelector(".facility-atmosphere"))return;const layer=document.createElement("div");layer.className="facility-atmosphere";for(let i=0;i<7;i++){const dust=document.createElement("i");dust.className="dust-mote";dust.style.left=`${Math.random()*100}%`;dust.style.top=`${Math.random()*100}%`;dust.style.animationDelay=`-${Math.random()*12}s`;dust.style.animationDuration=`${8+Math.random()*10}s`;layer.appendChild(dust);}layout.appendChild(layer);});
}
function combatFeedback(el,amount,label="HP",kind="damage"){
  if(!el)return;el.classList.remove("combat-hit","combat-hit-sanity");void el.offsetWidth;el.classList.add(kind==="sanity"?"combat-hit-sanity":"combat-hit");
  const marker=document.createElement("span");marker.className=`combat-float ${kind==="sanity"?"sanity-float":""}`;marker.textContent=`−${fmt(amount)} ${label}`;el.appendChild(marker);setTimeout(()=>{marker.remove();el.classList.remove("combat-hit","combat-hit-sanity");},850);
  const hit=document.createElement("span");hit.className="combat-hitmarker";hit.textContent="✣";el.appendChild(hit);setTimeout(()=>hit.remove(),450);
}
function sanityMarkup(value,max=50){const pct=UTIL.clamp((Number(value)||0)/Math.max(1,max)*100,0,100);return `<span class="employee-sanity" aria-label="${fmt(value)} sanity"><i style="width:${pct}%"></i></span>`;}
function refreshEmployeeSanity(e){if(!e?.el)return;let bar=e.el.querySelector(".employee-sanity");if(!bar){e.el.insertAdjacentHTML("beforeend",sanityMarkup(e.sanity,e.maxSanity||50));bar=e.el.querySelector(".employee-sanity");}bar.firstElementChild.style.width=`${UTIL.clamp((Number(e.sanity)||0)/Math.max(1,e.maxSanity||50)*100,0,100)}%`;bar.setAttribute("aria-label",`${fmt(e.sanity)} sanity`);}
function setEmployeeSanity(e,value,reason="SANITY LOSS"){if(!e)return;const old=Number(e.sanity)||0;e.sanity=UTIL.clamp(Number(value)||0,0,e.maxSanity||50);const lost=Math.max(0,old-e.sanity);if(lost>=.5)showEmployeeDamage(e,lost,"SAN","sanity");if(lost>=1)addLog(`${e.name} LOST ${fmt(lost)} SANITY${reason?` — ${reason}`:""}.`);refreshEmployeeSanity(e);}
function showEmployeeDamage(e,amount,label="HP",kind="damage"){if(!e?.el)return;if(label==="HP")refreshCombatHealth(e.el,e.hp,e.maxHp);if(label==="SAN")refreshEmployeeSanity(e);combatFeedback(e.el,amount,label,kind);if(label==="HP")spawnFacilityEffect(e.el,"blood",7);else if(label==="SAN")spawnFacilityEffect(e.el,"psy",4);}
function showAbnormalityDamage(a,amount){const el=document.querySelector(`.breacher-sprite[data-abno="${a.id}"]`);if(!el)return;refreshCombatHealth(el,a.hp,a.maxHp);combatFeedback(el,amount,"HP","damage");spawnFacilityEffect(el,"spark",6);el.dataset.hp=fmt(a.hp);}
function showOrdealDamage(o,amount){const el=document.querySelector(`.ordeal-sprite[data-ordeal="${o.id}"]`);if(!el)return;refreshCombatHealth(el,o.hp,o.maxHp||o.hp);combatFeedback(el,amount,"HP","damage");spawnFacilityEffect(el,"spark",6);el.dataset.hp=fmt(o.hp);}

function showScreen(id){["intro-screen","start-screen","offtime-screen","shift-screen"].forEach(x=>$(x).classList.add("hidden"));$(id).classList.remove("hidden");$("camera-controls").classList.toggle("hidden",id!=="shift-screen");}
function quotaForShift(shift){
  // Keep shift progression independent of CONFIG method availability. This also
  // survives stale/mixed cached data.js files on static hosts.
  const base=Number(CONFIG.startingQuota);
  const growth=Number(CONFIG.quotaGrowthMultiplier);
  const safeBase=Number.isFinite(base)&&base>0?base:5;
  const safeGrowth=Number.isFinite(growth)&&growth>=1?growth:3;
  const safeShift=Math.max(1,Math.floor(Number(shift)||1));
  return Math.round(safeBase*Math.pow(safeGrowth,safeShift-1));
}
function fmt(n){return (Number.isFinite(Number(n))?Number(n):0).toFixed(2).replace(/\.?0+$/,"");}
function formatTime(s){s=Math.max(0,Math.floor(s));return `${Math.floor(s/60).toString().padStart(2,"0")}:${(s%60).toString().padStart(2,"0")}`;}
function updateHeader(){
  $("phase-label").textContent=state.phase.toUpperCase();$("shift-label").textContent=`SHIFT ${state.shift}`;
  $("money-label").textContent=`$${fmt(state.money)}`;$("quota-label").textContent=`ENERGY ${fmt(state.energy)} / ${fmt(state.quota)}`;
  $("timer-label").textContent=state.phase==="shift"?formatTime(state.seconds):"--:--";
}
function startGame(){
  state.phase="shift";state.shift=1;state.firstShiftPending=false;state.money=CONFIG.startingMoney;
  state.employees=[createEmployee("RESEARCHER"),createEmployee("RESEARCHER"),createEmployee("SUPPRESSOR")];
  state.inventory={"EGO Weapons":[],"EGO Gear":[],"ARMORS":[],"EGO Gifts":[]};state.corpses=[];
  const first=structuredClone(CONFIG.startingAbnormality);first.id="one-sin";first.floor=1;first.side="left";first.room=0;first.sanity=null;first.dislikes=[];first.breached=false;first.work=null;first.energy=0;first.energyRate=0;
  state.abnormalities=[first];state.usedAbnormalityNames.add(first.name);state.floors=1;
  state.energy=0;state.quota=CONFIG.startingQuota;state.seconds=CONFIG.shiftDurationSeconds;state.shiftGraceSeconds=10;state.icbm=null;state.icbmUsedShift=0;state.timeSegments=0;state.timeCount=0;state.ordeals=[];state.meltdownTimer=0;updateTimeUI();
  AudioManager.playNeutral();showScreen("shift-screen");renderFacility();updateShiftUI();startSimulation();addLog("SHIFT 1 COMMENCED. INITIAL CONTAINMENT: ONE SIN, ONE HUNDRED GOOD DEEDS.");saveGame();
}
function enterOfftime(){
  state.phase="offtime";
  clearInterval(state.interval);if(state.raf)cancelAnimationFrame(state.raf);
  state.interval=null;state.raf=null;document.body.dataset.trumpet=0;
  AudioManager.play("inactive");
  // Reveal the destination before rendering it. If any off-time panel encounters
  // malformed saved data, the player must never be stranded on the frozen facility.
  showScreen("offtime-screen");updateHeader();
  try{
    state.employees.filter(e=>e.alive).forEach(e=>e.sanity=UTIL.clamp(e.sanity+5,0,50));
    state.crates=[1,2,3].map(()=>({id:UTIL.uid(),class:UTIL.rand(1,5),abnormality:null}));
    state.selectedCrate=state.crates[0]?.id??null;
    state.applications=Array.from({length:4},()=>createApplication());
    state.abnormalities.forEach(a=>{a.work=null;a.breached=false;a.hp=a.maxHp;a.energy=0;a.energyRate=0;if(a.class!==1)a.sanity=a.class===3?30:a.class===4?40:a.class===5?50:25;});
    renderOfftime();updateHeader();saveGame();
  }catch(error){
    console.error("OFF-TIME RENDER FAILED:",error);
    const status=$("crate-status");if(status)status.textContent=`OFF-TIME INITIALISATION ERROR: ${error?.message||"UNKNOWN ERROR"}`;
    const next=$("begin-shift-button");if(next)next.disabled=false;
    showToast(`OFF-TIME OPENED WITH A DISPLAY ERROR: ${error?.message||"UNKNOWN ERROR"}`);
  }
}
function renderOfftime(){
  $("offtime-money").textContent=`$${fmt(state.money)}`;$("employee-count").textContent=state.employees.filter(e=>e.alive).length;
  $("wages").textContent=`$${CONFIG.employeeWage} / HOUR (CONTRACT)`;
  $("staff-list").innerHTML=state.employees.map(e=>`<div class="staff-entry"><button class="staff-item" data-staff="${e.id}"><span>${e.emoji} ${escapeHtml(e.name)} <span class="muted">${e.role}</span></span><span>${e.alive?`LV ${fmt(e.level||1)} · ${e.sin} · ${fmt(e.hp)} HP · ${fmt(e.sanity)} SAN`:"DECEASED"}</span></button>${e.alive?`<div class="staff-heal-actions"><button data-heal="hp" data-id="${e.id}">HEAL HP · $${fmt(Math.max(0,e.maxHp-e.hp)*HEALING_RATES.hpPerPoint)}</button><button data-heal="sanity" data-id="${e.id}">HEAL SAN · $${fmt(Math.max(0,(e.maxSanity||50)-e.sanity)*HEALING_RATES.sanityPerPoint)}</button></div>`:""}</div>`).join("");
  document.querySelectorAll("[data-staff]").forEach(b=>b.onclick=()=>openEmployee(b.dataset.staff));
  document.querySelectorAll("[data-heal]").forEach(b=>b.onclick=()=>healEmployee(b.dataset.id,b.dataset.heal));
  updateHealingControls();
  $("application-list").innerHTML=state.applications.map(app=>{const e=app.employee;return `<div class="application-card"><div><strong>${e.emoji} ${escapeHtml(e.name)} — ${e.role}</strong><small>${e.sin} affinity · ${fmt(e.hp)} HP · ${fmt(e.sanity)} SAN · ${fmt(e.speed)} speed · ${fmt(e.damage)} damage</small></div><button data-hire="${app.id}">HIRE $100</button></div>`}).join("");
  document.querySelectorAll("[data-hire]").forEach(b=>b.onclick=()=>hireEmployee(b.dataset.hire));
  $("crate-list").innerHTML=state.crates.map((c,i)=>`<button class="crate ${state.selectedCrate===c.id?"selected":""}" data-crate="${c.id}" style="--class-color:${CONFIG.classColors[c.class]}"><span class="crate-label">SEALED SHIPMENT / ${String(i+1).padStart(2,"0")}</span><span class="seal">▣</span><span class="class-name">CLASS ${c.class}</span><span class="crate-label">CONTENTS UNKNOWN</span></button>`).join("");
  // Bind directly to each freshly rendered crate button; this is reliable on touch browsers.
  $("crate-list").querySelectorAll("[data-crate]").forEach(button=>{
    button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();selectCrate(button.dataset.crate);});
  });
  $("begin-shift-button").disabled=false;$("crate-status").textContent=state.selectedCrate?"SHIPMENT SELECTED — CONFIRM TO PROCEED":"AWAITING SELECTION";
  renderInventory();saveGame();
}
function healingCost(employee,type){if(!employee?.alive)return 0;const rate=type==="hp"?HEALING_RATES.hpPerPoint:type==="sanity"?HEALING_RATES.sanityPerPoint:0;if(!Number.isFinite(Number(rate)))return 0;const missing=type==="hp"?Math.max(0,(Number(employee.maxHp)||0)-(Number(employee.hp)||0)):type==="sanity"?Math.max(0,(Number(employee.maxSanity)||50)-(Number(employee.sanity)||0)):0;return Math.round(missing*Number(rate)*100)/100;}
function healEmployee(id,type){if(state.phase!=="offtime")return;const e=state.employees.find(x=>x.id===id&&x.alive);if(!e)return;const cost=healingCost(e,type);if(cost<=0){showToast("NO RECOVERY REQUIRED.");return;}if(state.money+1e-9<cost){showToast(`INSUFFICIENT FUNDS. RECOVERY COSTS $${fmt(cost)}.`);return;}state.money-=cost;if(type==="hp")e.hp=e.maxHp;else e.sanity=e.maxSanity||50;renderOfftime();updateHeader();saveGame();showToast(`${e.name.toUpperCase()} ${type==="hp"?"HEALTH":"SANITY"} RESTORED.`);}
function healAll(type){if(state.phase!=="offtime")return;const staff=state.employees.filter(e=>e.alive);const cost=staff.reduce((sum,e)=>sum+(type==="both"?healingCost(e,"hp")+healingCost(e,"sanity"):healingCost(e,type)),0);if(cost<=0){showToast("ALL PERSONNEL ARE ALREADY RESTORED.");return;}if(state.money+1e-9<cost){showToast(`INSUFFICIENT FUNDS. TOTAL COST: $${fmt(cost)}.`);return;}state.money-=cost;staff.forEach(e=>{if(type==="hp"||type==="both")e.hp=e.maxHp;if(type==="sanity"||type==="both")e.sanity=e.maxSanity||50;});renderOfftime();updateHeader();saveGame();showToast(`FACILITY-WIDE ${type.toUpperCase()} RESTORATION COMPLETE.`);}
function updateHealingControls(){const staff=state.employees.filter(e=>e.alive);for(const type of ["hp","sanity","both"]){const cost=staff.reduce((sum,e)=>sum+(type==="both"?healingCost(e,"hp")+healingCost(e,"sanity"):healingCost(e,type)),0);const button=$("heal-all-"+type);if(button){button.textContent=`${type==="both"?"RESTORE ALL":type==="hp"?"RESTORE ALL HP":"RESTORE ALL SANITY"} · $${fmt(cost)}`;button.disabled=cost<=0||state.money+1e-9<cost;}}}
function hireEmployee(applicationId){
  if(state.money<CONFIG.employeeHireCost){showToast("INSUFFICIENT FUNDS.");return;}
  const index=state.applications.findIndex(a=>a.id===applicationId);if(index<0)return;
  const app=state.applications.splice(index,1)[0],e=app.employee;state.money-=CONFIG.employeeHireCost;
  e.floor=1;e.node="main";e.x=50;e.y=37;e.status="IDLE";state.employees.push(e);
  renderOfftime();updateHeader();showToast(`${e.name.toUpperCase()} HIRED AS ${e.role}.`);
}
function renderInventory(){
  document.querySelectorAll(".inventory-tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.activeInventoryTab));
  const category=state.activeInventoryTab,items=state.inventory[category]||[];
  let rows=[];
  if(category==="ARMORS"){
    rows=CONFIG.armourShop.map(shop=>`<div class="inventory-item"><span><b>${escapeHtml(shop.name)}</b><small>${escapeHtml(shop.description)} · ×${fmt(shop.hpMultiplier)} MAX HP</small></span><button data-buyarmor="${shop.id}">BUY $${shop.price}</button></div>`);
    rows.push(...items.map(item=>{const owner=item.ownerId?state.employees.find(e=>e.id===item.ownerId):null;return `<div class="inventory-item"><span><b>${escapeHtml(item.name)}</b><small>Owned · +${item.hp} HP</small></span>${owner?`<small>EQUIPPED: ${escapeHtml(owner.name)}</small>`:`<button data-equip="${item.id}">EQUIP</button>`}</div>`;}));
  }else{
    rows=items.map(item=>{
      const owner=item.ownerId?state.employees.find(e=>e.id===item.ownerId):null;
      const action=category==="EGO Gifts"?`<small>BOUND TO ${escapeHtml(item.boundName||owner?.name||"RECIPIENT")}</small>`:owner?`<small>EQUIPPED: ${escapeHtml(owner.name)}</small>`:`<button data-equip="${item.id}">EQUIP</button>`;
      return `<div class="inventory-item"><span><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.description||"")}</small></span>${action}</div>`;
    });
  }
  $("inventory-list").innerHTML=rows.length?rows.join(""):"<div class='muted small'>NO ITEMS IN THIS CATEGORY.</div>";
  document.querySelectorAll("[data-buyarmor]").forEach(b=>b.onclick=()=>buyArmour(b.dataset.buyarmor));
  document.querySelectorAll("[data-equip]").forEach(b=>b.onclick=()=>chooseEquipmentRecipient(b.dataset.equip));
}

function buyArmour(armourId){const a=CONFIG.armourShop.find(x=>x.id===armourId);if(!a||state.money<a.price){showToast("INSUFFICIENT FUNDS.");return;}state.money-=a.price;state.inventory.ARMORS.push({...a,id:UTIL.uid(),ownerId:null});renderOfftime();updateHeader();}
function chooseEquipmentRecipient(itemId){
  const category=state.activeInventoryTab,item=state.inventory[category].find(x=>x.id===itemId);if(!item)return;
  const staff=state.employees.filter(e=>e.alive&&(category!=="EGO Weapons"||e.role==="SUPPRESSOR"));
  if(!staff.length){showToast("NO ELIGIBLE SUPPRESSORS AVAILABLE.");return;}
  showModal(`<h2>EQUIP ${escapeHtml(item.name)}</h2><p>Select one employee. Each equipment slot accepts one item.</p><div class="action-stack">${staff.map(e=>`<button data-recipient="${e.id}">${e.emoji} ${escapeHtml(e.name)} — ${e.role}</button>`).join("")}</div>`);
  $("modal-content").querySelectorAll("[data-recipient]").forEach(b=>b.onclick=()=>{
    const e=state.employees.find(x=>x.id===b.dataset.recipient);if(!e)return;
    if(category==="ARMORS"){
      const old=e.armourId?state.inventory.ARMORS.find(x=>x.id===e.armourId):null;
      const healthRatio=UTIL.clamp((Number(e.hp)||0)/Math.max(1,Number(e.maxHp)||1),0,1);
      const oldMultiplier=old?(Number(old.hpMultiplier)||1+(Number(old.hp)||0)/100):1;
      const baseMaxHp=(Number(e.maxHp)||1)/Math.max(1,oldMultiplier);
      if(old){old.ownerId=null;e.armour=Math.max(0,(Number(e.armour)||0)-(Number(old.armourRating)||Number(old.hp)||0));}
      const newMultiplier=Number(item.hpMultiplier)||1+(Number(item.hp)||0)/100;
      e.armourId=item.id;e.armour=(Number(e.armour)||0)+(Number(item.armourRating)||0);
      e.maxHp=Math.max(1,baseMaxHp*newMultiplier);e.hp=e.maxHp*healthRatio;item.ownerId=e.id;
    }else if(category==="EGO Weapons"){
      const old=e.weaponId?state.inventory["EGO Weapons"].find(x=>x.id===e.weaponId):null;
      if(old){old.ownerId=null;e.damage=Math.max(1,Math.round(e.damage/(old.damageMultiplier||1)));}
      e.weaponId=item.id;e.damage=Math.round(e.damage*(item.damageMultiplier||1));item.ownerId=e.id;
    }else if(category==="EGO Gear"){
      const old=e.gearId?state.inventory["EGO Gear"].find(x=>x.id===e.gearId):null;
      if(old){old.ownerId=null;e.maxHp-=old.hpBonus||0;e.hp=Math.min(e.hp,e.maxHp);e.armour=Math.max(0,e.armour-(old.armourBonus||0));}
      e.gearId=item.id;e.maxHp+=item.hpBonus||0;e.hp+=item.hpBonus||0;e.armour+=item.armourBonus||0;item.ownerId=e.id;
    }
    closeModal();renderInventory();saveGame();showToast(`${item.name.toUpperCase()} EQUIPPED.`);
  });
}

function selectCrate(id){
  if(state.phase!=="offtime")return false;
  const crate=state.crates.find(x=>String(x.id)===String(id));if(!crate)return false;
  state.selectedCrate=crate.id;
  if(!crate.abnormality)crate.abnormality=createAbnormality(crate.class);
  renderOfftime();
  return true;
}
let beginShiftLock=false;
function beginShift(){
  if(beginShiftLock)return false;
  if(state.phase!=="offtime"){showToast("A NEW SHIFT CAN ONLY BEGIN DURING OFFTIME.");return false;}
  beginShiftLock=true;
  const old={phase:state.phase,shift:state.shift,energy:state.energy,quota:state.quota,seconds:state.seconds,floors:state.floors,abnormalities:[...state.abnormalities]};
  try{
    if(!Array.isArray(state.crates))state.crates=[];
    if(!state.crates.length)state.crates=[1,2,3].map(()=>({id:UTIL.uid(),class:UTIL.rand(1,5),abnormality:null}));
    let crate=state.crates.find(c=>c&&String(c.id)===String(state.selectedCrate));
    if(!crate){crate=state.crates.find(Boolean)||{id:UTIL.uid(),class:1,abnormality:null};if(!state.crates.includes(crate))state.crates.push(crate);state.selectedCrate=crate.id;}
    if(!Number.isInteger(crate.class)||crate.class<1||crate.class>5)crate.class=1;
    if(!crate.abnormality||typeof crate.abnormality!=="object")crate.abnormality=createAbnormality(crate.class);
    // Prevent the same shipment from being inserted twice after repeated taps.
    const chosen=crate.abnormality;
    if(!state.abnormalities.some(a=>a&&a.id===chosen.id))state.abnormalities.push(chosen);
    state.shift=Math.max(1,Number(state.shift)||1)+1;
    state.energy=0;state.quota=quotaForShift(state.shift);state.seconds=CONFIG.shiftDurationSeconds;
    state.floors=Math.max(1,Math.ceil(state.abnormalities.length/2));
    state.abnormalities.forEach((a,i)=>{a.room=i;a.floor=Math.floor(i/2)+1;a.side=i%2===0?"left":"right";a.energy=0;a.energyRate=0;a.work=null;a.breached=false;if(a.class!==1)a.sanity=a.class===3?30:a.class===4?40:a.class===5?50:25;});
    state.employees.filter(e=>e&&e.alive).forEach(e=>{e.status="IDLE";e.task=null;e.target=null;e.workTimer=0;e.floor=Math.min(Number(e.floor)||1,state.floors);e.node="main";e.x=50;e.y=37;e.path=[];e.pathIndex=0;});
    state.breachCount=0;state.shiftGraceSeconds=10;state.icbm=null;state.icbmUsedShift=0;state.timeSegments=0;state.timeCount=0;state.ordeals=[];state.meltdownTimer=0;
    state.abnormalities.forEach(a=>{a.meltdown=false;a.wanderTarget=null;a.breachX=undefined;a.breachY=undefined;});
    $("event-banner")?.classList.add("hidden");updateTimeUI();state.phase="shift";showScreen("shift-screen");renderFacility();updateShiftUI();AudioManager.playNeutral();startSimulation();addLog(`SHIFT ${state.shift} COMMENCED.`);saveGame();
    return true;
  }catch(error){
    // Roll back the phase transition so a rendering/runtime error never strands the player.
    clearInterval(state.interval);if(state.raf)cancelAnimationFrame(state.raf);
    Object.assign(state,{phase:old.phase,shift:old.shift,energy:old.energy,quota:old.quota,seconds:old.seconds,floors:old.floors,abnormalities:old.abnormalities});
    try{showScreen("offtime-screen");renderOfftime();updateHeader();}catch(recoveryError){console.error("Off-time recovery failed:",recoveryError);}
    console.error("BEGIN SHIFT FAILED:",error);showToast(`SHIFT START FAILED: ${error?.message||"UNKNOWN ERROR"}`);
    const status=$("crate-status");if(status)status.textContent=`SHIFT START ERROR — ${error?.message||"UNKNOWN ERROR"}`;
    return false;
  }finally{beginShiftLock=false;}
}

/* Facility waypoint graph. Coordinates are percentages of the floor layout. */
const NODES={
  main:{x:50,y:37,links:["mainDoorL","mainDoorR","stairs"]},
  mainDoorL:{x:34,y:54,links:["main","hallL"]},
  hallL:{x:17,y:54,links:["mainDoorL","hallLTop"]},
  hallLTop:{x:17,y:33,links:["hallL","roomL"]},
  roomL:{x:17,y:17,links:["hallLTop"]},
  mainDoorR:{x:66,y:54,links:["main","hallR"]},
  hallR:{x:83,y:54,links:["mainDoorR","hallRTop"]},
  hallRTop:{x:83,y:33,links:["hallR","roomR"]},
  roomR:{x:83,y:17,links:["hallRTop"]},
  stairs:{x:50,y:91,links:["main"]}
};
function shortestPath(from,to){
  if(from===to)return [];const queue=[[from]],seen=new Set([from]);
  while(queue.length){const path=queue.shift(),last=path[path.length-1];for(const next of NODES[last]?.links||[]){if(seen.has(next))continue;const p=[...path,next];if(next===to)return p;seen.add(next);queue.push(p);}}
  return [to];
}
function targetNode(a){return a.side==="left"?"roomL":"roomR";}
function floorElement(f){return document.querySelector(`.floor[data-floor="${f}"] .floor-layout`);}
function renderFacility(){
  const world=$("facility-world");world.innerHTML="";
  for(let f=1;f<=state.floors;f++){
    const floor=document.createElement("section");floor.className="floor";floor.dataset.floor=f;
    const left=state.abnormalities.find(a=>a.floor===f&&a.side==="left"),right=state.abnormalities.find(a=>a.floor===f&&a.side==="right");
    floor.innerHTML=`<div class="floor-label"><span>FACILITY LEVEL ${f.toString().padStart(2,"0")}</span><i class="siren-beacon" aria-hidden="true"></i></div><div class="floor-layout">
      <div class="containment left">${left?roomMarkup(left):'<div class="room-empty">NO CONTAINMENT</div>'}</div>
      <div class="containment right">${right?roomMarkup(right):'<div class="room-empty">NO CONTAINMENT</div>'}</div>
      <div class="hall left"><span class="hall-label">HALL 1</span></div><div class="hall right"><span class="hall-label">HALL 2</span></div>
      <div class="main-room"><strong>MAIN ROOM</strong><span class="muted">PERSONNEL HUB</span></div>
      <div class="floor-link">${f===1?"DESCEND TO LOWER LEVEL":"ACCESS UPPER LEVEL"}<br>⇅</div>
      <div class="employee-layer"></div></div>`;
    world.appendChild(floor);
  }
  world.querySelectorAll("[data-abno]").forEach(el=>el.addEventListener("click",ev=>{ev.stopPropagation();const a=state.abnormalities.find(x=>x.id===el.dataset.abno);if(!a||a.breached)return;if(state.selectedWorker){const e=state.employees.find(x=>x.id===state.selectedWorker);if(e?.alive)moveToNode(e,targetNode(a),"MANUAL",null,a.floor);state.selectedWorker=null;state.selectedOrder=null;showToast("MOVEMENT ORDER ISSUED.");}else openAbnormality(el.dataset.abno);}));
  world.querySelectorAll(".floor-layout").forEach(layout=>layout.addEventListener("click",ev=>{if(!state.selectedWorker)return;const e=state.employees.find(x=>x.id===state.selectedWorker);if(!e?.alive)return;const r=layout.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*100,y=(ev.clientY-r.top)/r.height*100;const node=Object.entries(NODES).sort((a,b)=>Math.hypot(a[1].x-x,a[1].y-y)-Math.hypot(b[1].x-x,b[1].y-y))[0][0];moveToNode(e,node,"MANUAL",null,Number(layout.closest(".floor").dataset.floor));state.selectedWorker=null;state.selectedOrder=null;showToast(`${e.name}: MOVEMENT ORDER ISSUED.`);}));
  state.employees.filter(e=>e.alive).forEach(createEmployeeSprite);renderCorpses();updateBreachers();renderOrdealSprites();facilityAtmosphere();updateFacilityUI();
}
function roomMarkup(a){
  const sanity=a.class===1?"???":`${Math.round(UTIL.clamp(UTIL.finite(a.sanity,25),0,100))}`;
  return `<div class="room" data-abno="${a.id}" style="--class-color:${CONFIG.classColors[a.class]}"><div class="room-name">${escapeHtml(a.name)}</div><div class="room-emoji">${a.breached?"🚨":a.emoji}</div><div class="room-bottom"><span class="sanity">${sanity}</span><span class="energy"><i id="energybar-${a.id}" style="width:0%"></i></span></div><div class="room-meter"><span id="rate-${a.id}">0 / 1500 E/MIN</span><span id="worktimer-${a.id}"></span></div></div>`;
}
function updateFacilityUI(){
  for(const a of state.abnormalities){
    const bar=$(`energybar-${a.id}`),rate=$(`rate-${a.id}`),timer=$(`worktimer-${a.id}`),room=document.querySelector(`[data-abno="${a.id}"]`);
    const epm=UTIL.clamp(UTIL.finite(a.energyRate),0,CONFIG.maxEnergyPerMinute);
    if(bar)bar.style.width=`${epm/CONFIG.maxEnergyPerMinute*100}%`;
    if(rate)rate.textContent=`${Math.round(epm)} / 1500 E/MIN`;
    if(timer)timer.textContent=a.work?`EXERCISE ${Math.ceil(UTIL.clamp(UTIL.finite(a.work.remaining),0,CONFIG.exerciseDurationSeconds))}s`:a.breached?"BREACHED":"";
    if(room){const sanity=room.querySelector(".sanity");if(sanity)sanity.textContent=a.class===1?"???":Math.round(UTIL.clamp(UTIL.finite(a.sanity,25),0,100));const emoji=room.querySelector(".room-emoji");if(emoji)emoji.textContent=a.breached?"🚨":a.emoji;}
  }
}
function updateShiftUI(){
  $("icbm-button").disabled=!state.icbm&&state.icbmUsedShift===state.shift;
  $("icbm-button").textContent=state.icbm?"INSTANT DETONATION":state.icbmUsedShift===state.shift?"ICBM USED THIS SHIFT":"ICBM SELF-DESTRUCT";
  $("shift-number").textContent=state.shift;$("quota-copy").textContent=`${fmt(state.energy)} / ${fmt(state.quota)}`;const grace=$("grace-label");if(grace)grace.textContent=state.shiftGraceSeconds>0?`CONTAINMENT GRACE · ${state.shiftGraceSeconds}s`:"";
  $("quota-fill").style.width=`${Math.min(100,state.energy/state.quota*100)}%`;updateHeader();updateFacilityUI();updateTimeUI();
}
function createEmployeeSprite(e){
  const layout=floorElement(e.floor);if(!layout)return;
  const layer=layout.querySelector(".employee-layer");if(!layer)return;
  const el=document.createElement("button");el.className=`employee-sprite ${e.role.toLowerCase()}`;el.type="button";el.textContent=e.emoji;el.title=`${e.name} — ${e.role} · ${fmt(e.hp)} / ${fmt(e.maxHp)} HP`;el.dataset.worker=e.id;el.insertAdjacentHTML("beforeend",healthMarkup(e.hp,e.maxHp)+sanityMarkup(e.sanity,e.maxSanity||50));
  // The facility-wide handler ran before these sprites existed. Bind inspection here, at creation.
  el.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openEmployee(e.id);});
  layer.appendChild(el);e.el=el;positionEmployee(e);
}
function renderCorpses(){
  document.querySelectorAll(".corpse-sprite").forEach(el=>el.remove());
  for(const c of state.corpses){const layout=floorElement(c.floor);const layer=layout?.querySelector(".employee-layer");if(!layer)continue;const el=document.createElement("span");el.className="corpse-sprite";el.textContent="☠";el.style.left=`${c.x}%`;el.style.top=`${c.y}%`;el.title="Uncleaned employee remains";layer.appendChild(el);}
}
function positionEmployee(e){if(e.el){e.el.style.left=`${e.x}%`;e.el.style.top=`${e.y}%`;e.el.classList.toggle("moving",e.status==="WALKING");}}
function nearestWaypoint(e){
  const layout=floorElement(e.floor),rect=layout?.getBoundingClientRect();
  let nearest=e.node,best=Infinity;
  for(const [name,n] of Object.entries(NODES)){
    if(name==="stairs")continue;
    const dx=(n.x-e.x)*(rect?.width||1)/100,dy=(n.y-e.y)*(rect?.height||1)/100;
    const d=dx*dx+dy*dy;if(d<best){best=d;nearest=name;}
  }
  return nearest;
}
function moveToNode(e,node,task=null,target=null,destinationFloor=e.floor){
  e.destinationNode=node;
  if(destinationFloor!==e.floor){
    e.destinationFloor=destinationFloor;e.destinationNode=node;e.task=task;e.target=target;e.nextWanderAt=0;
    if(e.node==="stairs"){
      e.floor=destinationFloor;e.destinationFloor=null;e.x=50;e.y=91;
      e.el?.remove();e.el=null;createEmployeeSprite(e);
      e.destinationNode=null;moveToNode(e,node,task,target,destinationFloor);return;
    }
    e.path=shortestPath(e.node,"stairs");e.pathIndex=0;e.status="WALKING";positionEmployee(e);return;
  }
  const wasWalking=e.status==="WALKING";
  if(wasWalking)e.node=nearestWaypoint(e);
  e.path=shortestPath(e.node,node);
  if(e.node===node){const n=NODES[node],dx=n.x-e.x,dy=n.y-e.y;if(Math.hypot(dx,dy)>.5)e.path=[node];}
  e.pathIndex=0;e.status="WALKING";e.task=task;e.target=target;e.nextWanderAt=0;positionEmployee(e);
  if(e.path.length===0)arriveAtDestination(e);
}
function arriveAtDestination(e){
  if(e.task==="CLEAN"){
    const corpse=state.corpses.find(c=>c.id===e.target);if(corpse){state.corpses=state.corpses.filter(c=>c.id!==corpse.id);addLog(`${e.name} CLEANED AN EMPLOYEE REMAINS.`);renderCorpses();}
    e.status="IDLE";e.task=null;e.target=null;e.nextWanderAt=performance.now()/1000+3;return;
  }
  if(e.task==="EXERCISE"){
    const a=state.abnormalities.find(x=>x.id===e.target);if(!a||a.breached){sendEmployeeHome(e);return;}
    a.work={employeeId:e.id,exercise:e.exercise,remaining:CONFIG.exerciseDurationSeconds};e.status="WORKING";onExerciseStarted(e,a);e.path=[];addLog(`${e.name} BEGAN ${e.exercise} WITH ${a.name}.`);
  }else if(e.task==="SUPPRESS"){
    if(e.targetType==="ORDEAL"){const o=state.ordeals.find(x=>x.id===e.target);if(!o){sendEmployeeHome(e);return;}e.status="SUPPRESSING";e.path=[];addLog(`${e.name} ENGAGED ${o.name||"ORDEAL ENTITY"}.`);}
    else{const a=state.abnormalities.find(x=>x.id===e.target);if(!a||!a.breached){sendEmployeeHome(e);return;}e.status="SUPPRESSING";e.path=[];advanceTime();addLog(`${e.name} ENGAGED ${a.name}.`);}
  }else{e.status="IDLE";e.task=null;e.target=null;e.nextWanderAt=performance.now()/1000+UTIL.rand(2,6);}
}
function onExerciseStarted(employee,abnormality){
  // Count every newly-started exercise, including repeat sessions on the same abnormality.
  advanceTime();addLog(`TIME ADVANCED: ${employee.name} STARTED AN EXERCISE WITH ${abnormality.name}.`);
}
function sendEmployeeHome(e){e.task=null;e.target=null;moveToNode(e,"main",null,null);}
function updateMovement(dt){
  for(const e of state.employees){if(!e.alive)continue;
    if(e.status==="IDLE"&&e.role==="JANITOR"){
      const corpse=state.corpses.find(c=>c.floor===e.floor&&!c.cleaning);
      if(corpse){corpse.cleaning=true;moveToNode(e,corpse.node||"main","CLEAN",corpse.id);continue;}
    }
    if(e.status==="IDLE"&&performance.now()/1000>=e.nextWanderAt){const options=["main","hallL","hallR"].filter(n=>n!==e.node);moveToNode(e,UTIL.pick(options));}
    if(e.status!=="WALKING"||!e.path.length)continue;
    const nextName=e.path[e.pathIndex],target=NODES[nextName];if(!target){e.status="IDLE";continue;}
    const layout=floorElement(e.floor);const rect=layout?.getBoundingClientRect();if(!rect)continue;
    const dx=(target.x-e.x)*rect.width/100,dy=(target.y-e.y)*rect.height/100,dist=Math.hypot(dx,dy),step=e.speed*dt*state.cameraScale*(state.abnormalities.some(a=>a.breached)&&["RESEARCHER","JANITOR"].includes(e.role)?1.35:1);
    if(dist<=step||dist<1){e.x=target.x;e.y=target.y;e.node=nextName;e.pathIndex++;if(e.pathIndex>=e.path.length){if(e.destinationFloor&&e.destinationFloor!==e.floor){e.floor=e.destinationFloor;e.destinationFloor=null;e.node="stairs";e.x=50;e.y=91;const old=e.el;e.el=null;old?.remove();createEmployeeSprite(e);const destination=e.destinationNode||"main";e.destinationNode=null;e.status="IDLE";moveToNode(e,destination,e.task,e.target); }else arriveAtDestination(e);}}
    else{const ratio=step/dist;e.x+=dx*ratio*100/rect.width;e.y+=dy*ratio*100/rect.height;}
    positionEmployee(e);
  }
}
function frame(now){if(state.phase!=="shift")return;const dt=Math.min(.05,(now-state.lastFrame)/1000||0);state.lastFrame=now;updateMovement(dt);updateHostileMovement(dt);state.raf=requestAnimationFrame(frame);}
function startSimulation(){clearInterval(state.interval);cancelAnimationFrame(state.raf);state.lastFrame=performance.now();state.raf=requestAnimationFrame(frame);state.interval=setInterval(tick,1000);}

function tick(){
  if(state.phase!=="shift")return;state.seconds=Math.max(0,state.seconds-1);
  const inGrace=state.shiftGraceSeconds>0;if(inGrace)state.shiftGraceSeconds=Math.max(0,state.shiftGraceSeconds-1);
  if(state.icbm){
    state.icbm.remaining=Math.max(0,state.icbm.remaining-1);
    updateICBMOverlay();
    if(state.icbm.remaining<=0){detonateFloors();return;}
  }
  for(const e of state.employees.filter(x=>x.alive)){
    if(e.role==="SUPPRESSOR")e.sanity=UTIL.clamp(e.sanity+0.1,0,50);
    if(e.role==="RESEARCHER"&&state.corpses.some(c=>c.floor===e.floor&&Math.hypot(c.x-e.x,c.y-e.y)<24))setEmployeeSanity(e,e.sanity-1,"CORPSE DISTRESS");
    if(e.sanity<=0)killEmployee(e,"SANITY COLLAPSE");
  }
  for(const a of state.abnormalities){
    if(a.breached){
      a.energyRate=0;
      if(a.quirks?.some(q=>q.id==="regenerator"))a.hp=Math.min(a.maxHp,a.hp+Math.max(1,a.maxHp*.002));
      if(a.quirks?.some(q=>q.id==="panic-aura"))state.employees.filter(e=>e.alive&&e.role==="RESEARCHER"&&e.floor===a.floor).forEach(e=>{setEmployeeSanity(e,e.sanity-.15,"CONTAGIOUS DREAD");if(e.sanity<=0)killEmployee(e,"CONTAGIOUS DREAD");});
      continue;
    }
    const worker=a.work?state.employees.find(e=>e.id===a.work.employeeId&&e.alive):null;
    if(a.work&&!worker)a.work=null;
    if(a.class===1)a.sanity=null;
    if(worker){
      const liked=a.likes.includes(a.work.exercise),disliked=a.dislikes.includes(a.work.exercise);
      if(a.class!==1){
        const sinLike=a.sinLikes.includes(worker.sin),sinHate=a.sinDislikes.includes(worker.sin);
        let delta=inGrace?0:liked?a.exerciseGain:disliked?-(a.exerciseLoss*(a.hatesExercise?8:1)):-(a.exerciseLoss*.35);
        if(sinLike)delta*=a.containmentMultiplier;if(sinHate)delta-=.5;
        a.sanity=UTIL.clamp(UTIL.finite(a.sanity,25)+delta,0,100);
      }
      a.work.remaining=Math.max(0,a.work.remaining-1);
      if(a.work.remaining<=0)finishExercise(a,worker,liked,disliked);
      if(a.class!==1&&a.sanity<=0&&a.breachable)breach(a);
    }else if(a.class!==1&&!inGrace){
      const drain=Math.min(a.class===5?1:Infinity,a.idleDrain*(a.quirks?.some(q=>q.id==="fast-decay")?2:1));
      a.sanity=UTIL.clamp(UTIL.finite(a.sanity,25)-drain,0,100);
      if(a.sanity<=0&&a.breachable)breach(a);
    }
    if(a.breached){a.energyRate=0;continue;}
    const sanityFactor=a.class===1?1:UTIL.clamp(UTIL.finite(a.sanity)/100,.05,1);
    const working=!!a.work;const workFactor=working?(a.likes.includes(a.work.exercise)?1.35:.45):.65;
    a.energyRate=UTIL.clamp(UTIL.finite(a.energyPerMinute)*sanityFactor*workFactor,0,CONFIG.maxEnergyPerMinute);
    state.energy+=a.energyRate/60;
  }
  updateOrdeals();
  for(const e of state.employees.filter(x=>x.alive&&x.status==="SUPPRESSING"&&x.target)){
    if(e.targetType==="ORDEAL"){
      const o=state.ordeals.find(x=>x.id===e.target);
      if(!o){sendEmployeeHome(e);continue;}
      o.hp=Math.max(0,o.hp-e.damage);showOrdealDamage(o,e.damage);e.xp=(e.xp||0)+1;
      if(e.xp>=100){e.xp-=100;e.level=(e.level||1)+1;e.maxHp+=5;e.hp+=5;e.damage+=1;e.speed+=1;}
      if(o.hp<=0){state.ordeals=state.ordeals.filter(x=>x.id!==o.id);addLog(`${o.name||"ORDEAL ENTITY"} SUPPRESSED BY ${e.name}.`);sendEmployeeHome(e);renderOrdealSprites();updateTrumpets();}
      else if(Math.random()<.08){const dealt=o.damage*.5;e.hp=Math.max(0,e.hp-dealt);setEmployeeSanity(e,e.sanity-1,"SUPPRESSION STRESS");showEmployeeDamage(e,dealt);showEmployeeDamage(e,1,"SAN","sanity");if(e.hp<=0||e.sanity<=0)killEmployee(e,"ORDEAL SUPPRESSION CASUALTY");}
      continue;
    }
    const a=state.abnormalities.find(x=>x.id===e.target);if(!a||!a.breached){sendEmployeeHome(e);continue;}
    a.hp=Math.max(0,a.hp-e.damage);showAbnormalityDamage(a,e.damage);e.xp=(e.xp||0)+1;if(e.xp>=100){e.xp-=100;e.level=(e.level||1)+1;e.maxHp+=5;e.hp+=5;e.damage+=1;e.speed+=1;}if(a.hp<=0)suppress(a);
    else if(Math.random()<.08){
      const psychic=a.quirks?.some(q=>q.id==="sp-damage"),raw=a.damage*.35;
      const pierce=a.quirks?.some(q=>q.id==="armour-pierce");
      const mitigated=raw*(pierce?1:Math.max(.25,1-e.armour/100));
      if(psychic){setEmployeeSanity(e,e.sanity-mitigated,"PSYCHIC PRESSURE");}else{e.hp=Math.max(0,e.hp-mitigated);showEmployeeDamage(e,mitigated);}
      setEmployeeSanity(e,e.sanity-1,"SUPPRESSION STRESS");
      if(e.hp<=0||e.sanity<=0)killEmployee(e,"SUPPRESSION CASUALTY");
    }
  }
  updateTrumpets();
  if(state.seconds<=0&&!state.icbm){if(state.energy>=state.quota)completeShift();else lose("SHIFT TIME EXPIRED. ENERGY QUOTA NOT MET.");return;}
  if(state.employees.filter(e=>e.alive).length===0){lose("ALL PERSONNEL LOST.");return;}
  if(state.money<=0){lose("INSUFFICIENT FUNDS.");return;}
  updateShiftUI();
}

function advanceTime(){
  state.timeSegments=(state.timeSegments||0)+1;
  if(state.timeSegments>=4){state.timeSegments=0;state.timeCount=(state.timeCount||0)+1;triggerEscalation();}
  updateTimeUI();saveGame();
}
function updateTimeUI(){const n=$("time-count"),fill=$("time-fill");if(n)n.textContent=state.timeCount||0;if(fill)fill.style.width=`${UTIL.clamp((state.timeSegments||0)/4*100,0,100)}%`;}
function showEventBanner(text,level=1){const el=$("event-banner");if(!el)return;el.textContent=text;el.dataset.level=level;el.classList.remove("hidden");clearTimeout(el._hideTimer);el._hideTimer=setTimeout(()=>el.classList.add("hidden"),5000);}
function triggerEscalation(){
  if(state.timeCount===1||state.timeCount>1){const eligible=state.abnormalities.filter(a=>!a.breached&&a.class>1&&Number.isFinite(Number(a.sanity)));const affected=UTIL.shuffle(eligible).slice(0,UTIL.rand(1,Math.min(3,eligible.length)||1));affected.forEach(a=>{a.sanity=UTIL.clamp(Number(a.sanity)*.5,0,100);a.meltdown=false;});const severity=Math.max(1,...affected.map(a=>a.class>=5?3:a.class===4?2:1));const affectedNames=affected.slice(0,3).map(a=>a.name).join(" / ");showEventBanner(`MELTDOWN — ${affectedNames||"CONTAINMENT INSTABILITY"}`,severity);showToast("MELTDOWN — SELECTED ABNORMALITIES LOST 50% SANITY.");addLog(`MELTDOWN: ${affected.length} ABNORMALITIES LOST 50% OF THEIR SANITY.`);updateFacilityUI();if(state.timeCount===1)return;spawnOrdeal(state.timeCount-1);}
  else spawnOrdeal(Math.max(1,state.timeCount-1));
}
function spawnOrdeal(level=1){
  const floor=UTIL.rand(1,state.floors),count=Math.min(7,2+level);
  const name=UTIL.pick(CONFIG.ordealNames||["So That No One Will Cry","A Place to Rest","The Last One Awake","A Debt Unpaid"]);
  showEventBanner(`ORDEAL INCOMING — ${name}`,Math.min(3,level));
  addLog(`ORDEAL INCOMING: ${name}.`);
  setTimeout(()=>{
    if(state.phase!=="shift")return;
    for(let i=0;i<count;i++)state.ordeals.push({id:UTIL.uid(),name,level,floor,x:UTIL.rand(20,80),y:UTIL.rand(25,75),hp:8+level*2,maxHp:8+level*2,damage:.5+level*.25,speed:4+level*.5,cooldown:0,emoji:UTIL.pick(CONFIG.ordealEmoji||["☠","◆","👹","🕷️","⚠"]),targetId:null});
    renderOrdealSprites();state.employees.filter(e=>e.alive&&e.role==="SUPPRESSOR"&&(e.status==="IDLE"||e.status==="WALKING")).forEach((e,i)=>dispatchSuppressorToOrdeal(e,state.ordeals[state.ordeals.length-count+(i%count)]));addLog(`ORDEAL ${name.toUpperCase()}: ${count} HOSTILE ENTITIES DEPLOYED ON FLOOR ${floor}.`);
    showEventBanner(`${name} — ORDEAL LEVEL ${level}`,Math.min(3,level));showToast(`ORDEAL — FLOOR ${floor}`);
    AudioManager.effect("breach");updateTrumpets();
  },3500);
}
function throwProjectile(a,victim){
  const layer=floorElement(a.floor)?.querySelector(".employee-layer");if(!layer)return;
  const el=document.createElement("span");el.className="knife-projectile";el.textContent="🔪";el.style.left=(a.breachX??50)+"%";el.style.top=(a.breachY??30)+"%";layer.appendChild(el);
  if(el.animate){const animation=el.animate([{left:(a.breachX??50)+"%",top:(a.breachY??30)+"%"},{left:victim.x+"%",top:victim.y+"%"}],{duration:280,easing:"ease-in"});animation.onfinish=()=>el.remove();}
  else setTimeout(()=>el.remove(),300);
}
function updateBreachers(){
  document.querySelectorAll(".breacher-sprite").forEach(el=>el.remove());
  state.abnormalities.filter(a=>a.breached).forEach(a=>{
    const layer=floorElement(a.floor)?.querySelector(".employee-layer");if(!layer)return;
    const el=document.createElement("button");el.type="button";el.className="breacher-sprite";el.dataset.abno=a.id;el.dataset.name=a.name;el.dataset.hp=fmt(a.hp);el.textContent=a.emoji;el.insertAdjacentHTML("beforeend",healthMarkup(a.hp,a.maxHp));el.title=`BREACHED: ${a.name} · ${fmt(a.hp)} / ${fmt(a.maxHp)} HP — TAP TO INSPECT`;el.setAttribute("aria-label",`Breached abnormality ${a.name}; tap to inspect`);el.style.left=(a.breachX??(a.side==="left"?17:83))+"%";el.style.top=(a.breachY??17)+"%";el.onclick=ev=>{ev.stopPropagation();if(state.selectedWorker&&state.selectedOrder==="SUPPRESS"){const worker=state.employees.find(x=>x.id===state.selectedWorker);if(worker?.alive&&worker.role==="SUPPRESSOR")dispatchSuppressorToAbnormality(worker,a);state.selectedWorker=null;state.selectedOrder=null;showToast("SUPPRESSOR DISPATCHED TO BREACHED ENTITY.");}else openAbnormality(a.id);};layer.appendChild(el);
  });
}
function renderOrdealSprites(){
  document.querySelectorAll(".ordeal-sprite").forEach(el=>el.remove());
  state.ordeals.forEach(o=>{o.maxHp=Number(o.maxHp)||18+(Number(o.level)||1)*5;const layer=floorElement(o.floor)?.querySelector(".employee-layer");if(!layer)return;const el=document.createElement("button");el.className="ordeal-sprite";el.type="button";el.textContent=o.emoji||"☠";el.title=`${o.name||"ORDEAL"} · ${fmt(o.hp)} HP · CHASING PERSONNEL`;el.setAttribute("aria-label",`${o.name||"Ordeal entity"}, ${fmt(o.hp)} health`);el.dataset.name=o.name||"ORDEAL";el.style.left=o.x+"%";el.style.top=o.y+"%";el.dataset.ordeal=o.id;el.dataset.hp=fmt(o.hp);el.insertAdjacentHTML("beforeend",healthMarkup(o.hp,o.maxHp||o.hp));el.onclick=(ev)=>{ev.stopPropagation();if(state.selectedWorker&&state.selectedOrder==="SUPPRESS"){const e=state.employees.find(x=>x.id===state.selectedWorker);if(e?.alive&&e.role==="SUPPRESSOR")dispatchSuppressorToOrdeal(e,o);state.selectedWorker=null;state.selectedOrder=null;showToast("SUPPRESSOR DISPATCHED.");}else openOrdeal(o.id);};layer.appendChild(el);});
}
function updateOrdeals(){for(const o of state.ordeals){o.maxHp=Number(o.maxHp)||18+(Number(o.level)||1)*5;const el=document.querySelector(`.ordeal-sprite[data-ordeal="${o.id}"]`);if(el){el.dataset.hp=fmt(o.hp);refreshCombatHealth(el,o.hp,o.maxHp||o.hp);}}}
function moveHostileToward(entity,target,speed,dt){
  const dx=target.x-entity.x,dy=target.y-entity.y,dist=Math.hypot(dx,dy);if(dist<.001)return dist;
  const step=speed*dt;const ratio=Math.min(1,step/dist);entity.x=UTIL.clamp(entity.x+dx*ratio,5,95);entity.y=UTIL.clamp(entity.y+dy*ratio,7,93);return dist;
}
function updateHostileMovement(dt){
  // Breached abnormalities are independent moving agents, not containment-room decorations.
  for(const a of state.abnormalities.filter(x=>x.breached)){
    a.breachX=UTIL.finite(a.breachX,a.side==="left"?17:83);a.breachY=UTIL.finite(a.breachY,17);a.attackCooldown=Math.max(0,(a.attackCooldown||0)-dt);a.specialCooldown=Math.max(0,(a.specialCooldown||0)-dt);
    const targets=state.employees.filter(e=>e.alive&&e.floor===a.floor);
    if(!targets.length){
      if(!a.wanderTarget||Math.hypot(a.wanderTarget.x-a.breachX,a.wanderTarget.y-a.breachY)<3)a.wanderTarget={x:UTIL.rand(10,90),y:UTIL.rand(12,88)};
      moveHostileToward({get x(){return a.breachX},set x(v){a.breachX=v},get y(){return a.breachY},set y(v){a.breachY=v}},a.wanderTarget,(a.speed||10)*.65,dt);
      const idleSprite=document.querySelector(`.breacher-sprite[data-abno="${a.id}"]`);if(idleSprite){idleSprite.style.left=a.breachX+"%";idleSprite.style.top=a.breachY+"%";}continue;
    }
    a.wanderTarget=null;
    if(a.quirks?.some(q=>q.id==="researcher-hunter")){const researchers=targets.filter(e=>e.role==="RESEARCHER");if(researchers.length)targets.splice(0,targets.length,...researchers);}
    if(a.quirks?.some(q=>q.id==="phase-step")&&a.phaseCharges>0&&a.specialCooldown<=0){const far=targets.slice().sort((x,y)=>Math.hypot(y.x-a.breachX,y.y-a.breachY)-Math.hypot(x.x-a.breachX,x.y-a.breachY))[0];if(far){a.breachX=UTIL.clamp(far.x+UTIL.rand(-12,12),8,92);a.breachY=UTIL.clamp(far.y+UTIL.rand(-10,10),10,90);a.phaseCharges--;a.specialCooldown=UTIL.rand(9,14);addLog(`${a.name} PHASE-SHIFTED ACROSS THE FACILITY.`);}}
    if(a.quirks?.some(q=>q.id==="cowardly-stalker")&&targets.some(e=>e.role==="SUPPRESSOR"&&Math.hypot(e.x-a.breachX,e.y-a.breachY)<18)){const suppressor=targets.find(e=>e.role==="SUPPRESSOR");const dx=a.breachX-suppressor.x,dy=a.breachY-suppressor.y,len=Math.hypot(dx,dy)||1;a.breachX=UTIL.clamp(a.breachX+dx/len*12,8,92);a.breachY=UTIL.clamp(a.breachY+dy/len*12,10,90);}
    targets.sort((x,y)=>Math.hypot(x.x-a.breachX,x.y-a.breachY)-Math.hypot(y.x-a.breachX,y.y-a.breachY));
    const victim=targets[0],preDistance=Math.hypot(victim.x-a.breachX,victim.y-a.breachY),ambush=a.quirks?.some(q=>q.id==="ambush"),moveSpeed=(a.speed||10)*(ambush?(preDistance>24?.48:1.8):1),distance=moveHostileToward({get x(){return a.breachX},set x(v){a.breachX=v},get y(){return a.breachY},set y(v){a.breachY=v}},victim,moveSpeed,dt);
    if(distance<9&&a.attackCooldown<=0){
      const psychic=a.quirks?.some(q=>q.id==="sp-damage"),pierce=a.quirks?.some(q=>q.id==="armour-pierce");
      if(a.projectile){throwProjectile(a,victim);setEmployeeSanity(victim,victim.sanity-3,"PROJECTILE IMPACT");addLog(`${a.name} THREW A PROJECTILE AT ${victim.name}.`);}
      const raw=a.damage*(a.quirks?.some(q=>q.id==="blood-hunger")&&victim.hp/victim.maxHp<.5?1.65:1)*(a.quirks?.some(q=>q.id==="last-stand")&&a.hp/a.maxHp<.25?1.8:1)*(a.buffAura?1.25:1)*(state.abnormalities.some(b=>b!==a&&b.breached&&b.buffAura&&b.floor===a.floor)?1.25:1)*(psychic?1:Math.max(.25,1-victim.armour/100));
      if(psychic){setEmployeeSanity(victim,victim.sanity-raw,"PSYCHIC ATTACK");}else{victim.hp=Math.max(0,victim.hp-raw);showEmployeeDamage(victim,raw);}
      setEmployeeSanity(victim,victim.sanity-1,"ATTACK TRAUMA");addLog(`${a.name} ATTACKED ${victim.name}${psychic?"'S SANITY":""}.`);
      if(victim.hp<=0||victim.sanity<=0){killEmployee(victim,`${a.name} KILLED THEM`,a);if(a.quirks?.some(q=>q.id==="adaptive-kill")){const next=UTIL.pick(CONFIG.egoQuirks.filter(q=>!a.quirks.some(old=>old.id===q.id)));if(next){a.quirks.push({...next});addLog(`${a.name} GAINED A NEW QUIRK: ${next.name}.`);}}}
      if(a.quirks?.some(q=>q.id==="scream-burst")&&a.specialCooldown<=0){targets.filter(e=>e.alive&&e.floor===a.floor&&e.id!==victim.id&&Math.hypot(e.x-a.breachX,e.y-a.breachY)<24).forEach(e=>setEmployeeSanity(e,e.sanity-5,"SONIC SHRIEK"));a.specialCooldown=8;addLog(`${a.name} RELEASED A SANITY-SHATTERING SHRIEK.`);}
      a.attackCooldown=a.projectile?2.4:1.8;
    }
    const sprite=document.querySelector(`.breacher-sprite[data-abno="${a.id}"]`);if(sprite){sprite.style.left=a.breachX+"%";sprite.style.top=a.breachY+"%";}
  }
  // Ordeal entities pursue employees; if no employees remain nearby, they hunt contained abnormalities.
  for(const o of [...state.ordeals]){
    o.cooldown=Math.max(0,(o.cooldown||0)-dt);const people=state.employees.filter(e=>e.alive&&e.floor===o.floor);
    const contained=state.abnormalities.filter(a=>!a.breached&&a.floor===o.floor);
    const target=people.length?people.sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y))[0]:contained.length?(()=>{const a=contained[0];return {x:a.side==="left"?17:83,y:17,_abno:a};})():null;
    if(!target){if(!o.wanderTarget||Math.hypot(o.wanderTarget.x-o.x,o.wanderTarget.y-o.y)<3)o.wanderTarget={x:UTIL.rand(10,90),y:UTIL.rand(12,88)};moveHostileToward(o,o.wanderTarget,(o.speed||10)*.65,dt);const idleSprite=document.querySelector(`.ordeal-sprite[data-ordeal="${o.id}"]`);if(idleSprite){idleSprite.style.left=o.x+"%";idleSprite.style.top=o.y+"%";}continue;}
    o.wanderTarget=null;const distance=moveHostileToward(o,target,o.speed||10,dt);
    if(distance<9&&o.cooldown<=0){
      if(target._abno){breach(target._abno);addLog(`ORDEAL ENTITY BREACHED ${target._abno.name}.`);}
      else{target.hp=Math.max(0,target.hp-o.damage);setEmployeeSanity(target,target.sanity-.5,"ORDEAL ATTACK");showEmployeeDamage(target,o.damage);addLog(`ORDEAL ENTITY ATTACKED ${target.name}.`);if(target.hp<=0||target.sanity<=0)killEmployee(target,"KILLED BY AN ORDEAL");}
      o.cooldown=3.2;
    }
    const sprite=document.querySelector(`.ordeal-sprite[data-ordeal="${o.id}"]`);if(sprite){sprite.style.left=o.x+"%";sprite.style.top=o.y+"%";sprite.dataset.hp=fmt(o.hp);}
  }
}
function updateTrumpets(){
  if(state.phase!=="shift"){state.trumpetLevel=0;AudioManager.stopMusic();document.body.dataset.trumpet=0;return;}
  const points=state.abnormalities.filter(a=>a.breached).reduce((n,a)=>n+(a.class===2?1:a.class===3?3:a.class===4?5:a.class===5?8:0),0)+state.ordeals.length*2;
  const level=points>=10?3:points>=5?2:points>=1?1:0;state.trumpetLevel=level;
  document.body.dataset.trumpet=level;
  if(state.icbm){
    state.icbm.specialMusic=level>0;
    AudioManager.play(level>0?"tooManyTrumpets":"icbm");
  }else AudioManager.setPanic(level);
}
function fleeEmployee(e,a){if(e.task==="MANUAL")return;const candidates=["main","hallL","hallR"];const node=UTIL.pick(candidates);const floor=state.floors>1?UTIL.rand(1,state.floors):e.floor;moveToNode(e,node,null,null,floor);}
function startICBM(floor){
  if(state.phase!=="shift"||state.icbm||state.icbmUsedShift===state.shift){showToast("ICBM ALREADY USED THIS SHIFT.");return;}const count=state.floors-floor+1,cost=count*150;
  if(state.money<cost){showToast("INSUFFICIENT FUNDS.");return;}
  {state.money-=cost;state.icbmUsedShift=state.shift;state.icbm={floor,remaining:count*30,specialMusic:(state.trumpetLevel||0)>0};AudioManager.play(state.icbm.specialMusic?"tooManyTrumpets":"icbm");$("icbm-button").textContent="INSTANT DETONATION";$("icbm-button").disabled=false;$("icbm-overlay").classList.remove("hidden");updateICBMOverlay();showToast(`ICBM SEQUENCE INITIATED — ${count} FLOORS`);addLog(`ICBM DETONATION AUTHORIZED: FLOOR ${floor} AND BELOW. COST $${cost}.`);saveGame();updateHeader();}
}
function updateICBMOverlay(){
  if(!state.icbm)return;
  const t=Math.max(0,state.icbm.remaining);
  const value=`${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`;
  $("icbm-big-timer").textContent=value;
  $("icbm-overlay").classList.remove("hidden");
}
function instantDetonate(){if(!state.icbm)return;state.icbm.remaining=0;detonateFloors();}
function detonateFloors(){
  if(!state.icbm)return;
  const floor=state.icbm.floor;
  $("icbm-overlay").classList.add("hidden");document.body.classList.add("screen-shake");
  $("explosion-flash").classList.remove("hidden");$("explosion-flash").classList.add("detonating");
  setTimeout(()=>{document.body.classList.remove("screen-shake");$("explosion-flash").classList.remove("detonating");$("explosion-flash").classList.add("hidden");},1200);state.employees.filter(e=>e.alive&&e.floor>=floor).forEach(e=>killEmployee(e,"ICBM DETONATION"));
  state.abnormalities=state.abnormalities.filter(a=>a.floor<floor);state.ordeals=state.ordeals.filter(o=>o.floor<floor);state.corpses=state.corpses.filter(c=>c.floor<floor);
  state.floors=floor-1;state.icbm=null;AudioManager.effect("explosion");AudioManager.stopMusic();
  if(state.floors<=0){lose("ALL FACILITY FLOORS DESTROYED BY ICBM.");return;}
  state.employees.filter(e=>e.alive).forEach(e=>{e.el?.remove();e.el=null;});renderFacility();addLog("ICBM DETONATION COMPLETE. AFFECTED FLOORS ERASED.");showToast("DETONATION COMPLETE.");updateTrumpets();updateShiftUI();saveGame();
}
function saveGame(){
  try{const data={version:1,phase:state.phase,shift:state.shift,money:state.money,energy:state.energy,quota:state.quota,seconds:state.seconds,usedEmployeeNames:[...state.usedEmployeeNames],usedAbnormalityNames:[...state.usedAbnormalityNames],employees:state.employees.map(e=>({...e,el:null})),abnormalities:state.abnormalities,floors:state.floors,corpses:state.corpses,inventory:state.inventory,timeSegments:state.timeSegments,timeCount:state.timeCount,ordeals:state.ordeals,crates:state.crates,selectedCrate:state.selectedCrate,applications:state.applications,icbm:state.icbm,icbmUsedShift:state.icbmUsedShift,shiftGraceSeconds:state.shiftGraceSeconds,meltdownTimer:state.meltdownTimer};localStorage.setItem("new-management-save",JSON.stringify(data));}catch(e){}
}
function loadGame(){
  try{const raw=localStorage.getItem("new-management-save");if(!raw)return false;const d=JSON.parse(raw);if(!d||d.version!==1||!["shift","offtime"].includes(d.phase))return false;
    const restoredCrates=Array.isArray(d.crates)?d.crates:[];
    const validSelectedCrate=restoredCrates.some(c=>String(c.id)===String(d.selectedCrate))?d.selectedCrate:(restoredCrates[0]?.id??null);
    Object.assign(state,{usedEmployeeNames:new Set(d.usedEmployeeNames||[]),usedAbnormalityNames:new Set(d.usedAbnormalityNames||[]),phase:d.phase,shift:d.shift,money:d.money,energy:d.energy,quota:d.quota,seconds:d.seconds,employees:d.employees||[],abnormalities:d.abnormalities||[],floors:d.floors||1,corpses:d.corpses||[],inventory:d.inventory||state.inventory,timeSegments:d.timeSegments||0,timeCount:d.timeCount||0,ordeals:d.ordeals||[],crates:restoredCrates,selectedCrate:validSelectedCrate,applications:d.applications||[],icbm:d.icbm||null,icbmUsedShift:d.icbmUsedShift||0,shiftGraceSeconds:d.shiftGraceSeconds||0,meltdownTimer:d.meltdownTimer||0,firstShiftPending:false});
    if(state.phase==="offtime"&&!state.crates.length){state.crates=[1,2,3].map(()=>({id:UTIL.uid(),class:UTIL.rand(1,5),abnormality:null}));state.selectedCrate=state.crates[0].id;}
    state.employees.forEach(e=>{e.el=null;e.path=[];e.status=e.alive?"IDLE":"DEAD";e.task=null;e.target=null;e.targetType=null;if(e.role==="RESEARCHER")e.emoji=CONFIG.researcherEmoji[0];if(e.role==="SUPPRESSOR")e.emoji=CONFIG.suppressorEmoji[0];if(e.role==="JANITOR")e.emoji=CONFIG.janitorEmoji[0];});
    state.abnormalities.forEach(a=>a.emoji=CONFIG.abnormalityEmoji[0]);state.ordeals.forEach(o=>o.emoji=CONFIG.ordealEmoji[0]);
    for(const a of state.abnormalities){if(a.work){const e=state.employees.find(x=>x.id===a.work.employeeId&&x.alive);if(e){e.status="WORKING";e.task="EXERCISE";e.target=a.id;e.exercise=a.work.exercise;e.floor=a.floor;e.node=targetNode(a);e.x=NODES[e.node].x;e.y=NODES[e.node].y;}}}
    if(state.icbm){$("icbm-button").disabled=false;$("icbm-button").textContent="INSTANT DETONATION";$("icbm-overlay").classList.remove("hidden");updateICBMOverlay();}return true;
  }catch(e){return false;}
}

function finishExercise(a,e,liked,disliked){
  const performedExercise=a.work?.exercise;
  a.work=null;e.status="IDLE";e.target=null;e.task=null;e.nextWanderAt=performance.now()/1000+2;
  if(a.class===1){e.sanity=25;}
  else if(liked){e.sanity=UTIL.clamp(e.sanity+5,0,50);}
  else if(a.class>=4&&disliked){setEmployeeSanity(e,e.sanity-a.interactionSanityLoss,`${a.name} REJECTION`);if(e.sanity<=0)killEmployee(e,`${a.name} REJECTED THE EMPLOYEE`);}
  if(a.sinLikes.includes(e.sin)&&liked){e.preferredExerciseCount[a.id]=(e.preferredExerciseCount[a.id]||0)+1;if(e.preferredExerciseCount[a.id]>=3&&!a.giftClaimed){grantEgoGift(a,e);}}
  const replicationQuirk=a.quirks?.find(q=>q.id==="exercise-duplicate");
  if(replicationQuirk&&performedExercise===replicationQuirk.triggerExercise){const clone=createAbnormality(a.class);clone.name=uniqueVariantName(a.name,"ECHO");clone.floor=a.floor;clone.side=a.side;clone.breached=true;clone.sanity=0;clone.hp=clone.maxHp;clone.quirks=[];clone.isDuplicate=true;state.abnormalities.push(clone);state.floors=Math.max(state.floors,clone.floor);addLog(`${a.name} DUPLICATED. ITS ECHO HAS BREACHED.`);renderFacility();}
  e.xp=(e.xp||0)+10;if(e.xp>=100){e.xp-=100;e.level=(e.level||1)+1;e.maxHp+=5;e.hp+=5;e.damage+=1;e.speed+=1;addLog(`${e.name} REACHED LEVEL ${e.level}.`);}addLog(`${e.name} COMPLETED EXERCISE WITH ${a.name}.`);
}
function makeEgoItems(a){
  const tier=a.class;
  const weapon={id:UTIL.uid(),name:`${a.name} — EGO Weapon`,sourceId:a.id,description:`Class ${tier} weapon · ${fmt(1+tier*.12)}x damage`,damageMultiplier:1+tier*.12,ownerId:null};
  const gear={id:UTIL.uid(),name:`${a.name} — EGO Suit`,sourceId:a.id,description:`Class ${tier} suit · +${tier*18} HP · +${tier*3} protection`,hpBonus:tier*18,armourBonus:tier*3,ownerId:null};
  return {weapon,gear};
}
function grantEgoGift(a,e){
  if(a.giftClaimed)return;a.giftClaimed=true;const gift={id:UTIL.uid(),name:`${a.name} — EGO Gift`,sourceId:a.id,description:`Exclusive gift for ${e.name}. Grants ${fmt(1+a.class*.1)}x damage and ${a.class*5} maximum HP.`,damageMultiplier:1+a.class*.1,hpBonus:a.class*5,ownerId:e.id,boundName:e.name};
  state.inventory["EGO Gifts"].push(gift);e.giftId=gift.id;e.maxHp+=gift.hpBonus;e.hp+=gift.hpBonus;e.damage=Math.round(e.damage*gift.damageMultiplier);
  addLog(`${a.name} BESTOWED AN EGO GIFT UPON ${e.name}.`);showToast(`${e.name.toUpperCase()} RECEIVED AN EGO GIFT.`);
}

function breach(a){if(a.breached||!a.breachable)return;const assigned=a.work?state.employees.find(e=>e.id===a.work.employeeId&&e.alive):null;a.breached=true;a.work=null;if(assigned){assigned.status="IDLE";assigned.task=null;assigned.target=null;sendEmployeeHome(assigned);}a.energyRate=0;a.attackCooldown=a.class===5?.85:a.class===4?1.05:1.35;a.speed=UTIL.clamp((a.speed||10)*({2:1.2,3:1.45,4:1.65,5:1.9}[a.class]||1.2),5,88);a.baseBreachSpeed=a.speed;if(a.class===5){a.damage=Math.max(a.damage||0,42);a.maxHp=Math.max(a.maxHp||0,950);a.hp=Math.max(a.hp||0,a.maxHp);}a.breachX=a.side==="left"?17:83;a.breachY=17;state.breachCount++;
  addLog(`CLASS ${a.class} BREACH: ${a.name}`);
  state.employees.filter(e=>e.alive&&e.role==="RESEARCHER").forEach(e=>setEmployeeSanity(e,e.sanity-10,"BREACH SHOCK"));
  state.employees.filter(e=>e.alive&&e.role==="RESEARCHER"&&e.sanity<=0).forEach(e=>killEmployee(e,"SANITY COLLAPSE"));AudioManager.effect("breach");updateTrumpets();
  showToast(`${a.name.toUpperCase()} HAS BREACHED.`);updateBreachers();const breachSprite=document.querySelector(`.breacher-sprite[data-abno="${a.id}"]`);if(breachSprite)spawnFacilityEffect(breachSprite,"smoke",14);state.employees.filter(e=>e.alive&&e.status!=="SUPPRESSING").forEach(e=>{if(e.role==="SUPPRESSOR"&&(e.status==="IDLE"||e.status==="WALKING")){dispatchSuppressorToAbnormality(e,a);}else if(e.task!=="MANUAL")fleeEmployee(e,a);});updateFacilityUI();
}
function suppress(a){a.breached=false;a.hp=a.maxHp;a.sanity=a.class===1?null:a.class===3?30:a.class===4?40:a.class===5?50:25;a.work=null;a.energyRate=0;
  state.employees.filter(e=>e.target===a.id).forEach(e=>{e.sanity=UTIL.clamp(e.sanity+10,0,50);sendEmployeeHome(e);});state.breachCount=Math.max(0,state.breachCount-1);
  document.querySelector(`.breacher-sprite[data-abno="${a.id}"]`)?.remove();updateBreachers();addLog(`${a.name} SUPPRESSED. CONTAINMENT RESTORED.`);updateTrumpets();closeDetail();showToast("ABNORMALITY SUPPRESSED.");updateFacilityUI();
}
function killEmployee(e,reason,killerAbnormality=null){if(!e.alive)return;
  if(e.task==="CLEAN"){const pending=state.corpses.find(c=>c.id===e.target);if(pending)pending.cleaning=false;}
  state.corpses.push({id:UTIL.uid(),floor:e.floor,x:e.x,y:e.y,node:e.node||"main",cleaning:false});
  e.alive=false;e.hp=0;e.status="DEAD";e.target=null;e.el?.remove();
  if(e.giftId){state.inventory["EGO Gifts"]=state.inventory["EGO Gifts"].filter(g=>g.id!==e.giftId);e.giftId=null;}
  for(const category of ["EGO Weapons","EGO Gear","ARMORS"]){for(const item of state.inventory[category])if(item.ownerId===e.id)item.ownerId=null;}
  addLog(`${e.name} LOST: ${reason}. NO FINANCIAL PENALTY.`);AudioManager.effect("death");renderCorpses();
  if(killerAbnormality?.quirks?.some(q=>q.id==="kill-duplicate")){
    const clone=createAbnormality(killerAbnormality.class);clone.name=uniqueVariantName(killerAbnormality.name,"AFTERIMAGE");clone.floor=killerAbnormality.floor;clone.side=killerAbnormality.side;clone.breached=true;clone.sanity=0;clone.isDuplicate=true;clone.quirks=[];state.abnormalities.push(clone);state.floors=Math.max(state.floors,Math.ceil(state.abnormalities.length/2));addLog(`${killerAbnormality.name} LEFT AN AFTERIMAGE. ANOTHER ENTITY HAS BREACHED.`);renderFacility();
  }
}
function completeShift(){clearInterval(state.interval);cancelAnimationFrame(state.raf);saveGame();
  const bonus=Math.floor(state.energy*3);state.money+=bonus;state.breachCount=0;AudioManager.stopMusic();
  showModal(`<div class="eyebrow">OPERATIONS REPORT</div><h2>SHIFT ${state.shift} COMPLETE</h2><p>Energy produced: <strong>${fmt(state.energy)}</strong></p><p>Performance bonus: <strong>$${bonus}</strong></p><p>Personnel remaining: <strong>${state.employees.filter(e=>e.alive).length}</strong></p><button class="primary" id="report-continue">CONTINUE TO OFFTIME</button>`);
  $("report-continue").onclick=()=>{closeModal();enterOfftime();};
}
function lose(reason){state.gameOver=true;clearInterval(state.interval);cancelAnimationFrame(state.raf);state.phase="lost";state.gameOver=true;localStorage.removeItem("new-management-save");AudioManager.stopMusic();showModal(`<div class="eyebrow">CORPORATE NOTICE</div><h2>EMPLOYMENT TERMINATED</h2><p>${escapeHtml(reason)}</p><p>Final shift: ${state.shift}</p><button class="primary" id="restart-facility">RESTART FACILITY</button>`);$("restart-facility").onclick=()=>location.reload();}
function openAbnormality(id){
  const a=state.abnormalities.find(x=>x.id===id);if(!a)return;state.selectedEntity=id;
  const sanity=a.class===1?"??? (PERMANENT)":`${Math.round(UTIL.clamp(UTIL.finite(a.sanity,25),0,100))} / 100`;
  $("detail-content").innerHTML=`<div class="eyebrow">ABNORMALITY RECORD / CLASS ${a.class}</div><div class="detail-title">${a.emoji} ${escapeHtml(a.name)}</div><p>${escapeHtml(a.description)}</p>
    <div class="stat-grid"><div class="stat"><span>SANITY</span><strong>${sanity}</strong></div><div class="stat"><span>ENERGY / MIN</span><strong>${fmt(a.energyRate)} / 1500</strong></div><div class="stat"><span>HEALTH</span><strong>${fmt(a.hp)} / ${fmt(a.maxHp)}</strong></div><div class="stat"><span>BREACH DAMAGE</span><strong>${fmt(a.damage)}</strong></div><div class="stat"><span>MOVEMENT SPEED</span><strong>${fmt(a.speed)}</strong></div><div class="stat"><span>BREACHABLE</span><strong>${a.breachable?"YES":"NO"}</strong></div></div>
    <p><b>Preferred exercises:</b> ${a.likes.join(", ")}</p><p><b>Disliked exercises:</b> ${a.dislikes.join(", ")}</p><p><b>Favoured sins:</b> ${a.sinLikes.join(", ")}</p><p><b>Disliked sins:</b> ${a.sinDislikes.join(", ")}</p><p><b>Employee interaction penalty:</b> ${fmt(a.interactionSanityLoss)} sanity per exercise</p><p><b>Special behaviours:</b> ${[a.hatesExercise?"STRONGLY DISLIKES EXERCISE":"",a.projectile?"PROJECTILE ATTACKS":"",a.buffAura?"BUFFS OTHER ABNORMALITIES":""] .filter(Boolean).join(", ")||"No unusual behaviour recorded"}</p><p><b>Quirks:</b> ${a.quirks?.length?a.quirks.map(q=>`${q.name}${q.id==="exercise-duplicate"?` (TRIGGER: ${q.triggerExercise||"UNDISCLOSED"})`:""}: ${q.description}`).join("<br>"):"No known quirks"}</p>
    <div class="action-stack">${a.breached?'<button id="suppress-open">ORDER SUPPRESSION</button><button id="suppress-all-open">DISPATCH ALL AVAILABLE SUPPRESSORS</button>':'<button id="exercise-open">ASSIGN EXERCISE</button><button id="sacrifice-open">SACRIFICE EMPLOYEE</button>'}</div>`;
  $("detail-panel").classList.remove("hidden");
  if(a.breached){$("suppress-open").onclick=()=>chooseEmployee(a.id,"SUPPRESS");$("suppress-all-open").onclick=()=>{const team=state.employees.filter(e=>e.alive&&e.role==="SUPPRESSOR"&&(e.status==="IDLE"||e.status==="WALKING"));team.forEach(e=>dispatchSuppressorToAbnormality(e,a));addLog(`${team.length} SUPPRESSORS DISPATCHED TO ${a.name}.`);closeDetail();};}
  else{$("exercise-open").onclick=()=>chooseExercise(a.id);$("sacrifice-open").onclick=()=>chooseEmployee(a.id,"SACRIFICE");}
}
function chooseExercise(id){
  const a=state.abnormalities.find(x=>x.id===id);const floor=a.floor;
  const researchers=state.employees.filter(e=>e.alive&&e.role==="RESEARCHER"&&(e.status==="IDLE"||e.status==="WALKING"));
  if(a.work){showToast("AN EMPLOYEE IS ALREADY EXERCISING THIS ABNORMALITY.");return;}
  if(!researchers.length){showToast("NO AVAILABLE RESEARCHERS ON THIS FLOOR.");return;}
  showModal(`<h2>ASSIGN EXERCISE</h2><p>Exercise duration: ${CONFIG.exerciseDurationSeconds} seconds. Select an exercise, then a researcher.</p><div class="action-stack">${CONFIG.exerciseNames.map(x=>`<button data-exercise="${x}">${x}${a.likes.includes(x)?" — PREFERRED":""}</button>`).join("")}</div><div class="action-stack">${researchers.map(e=>`<button data-worker="${e.id}">${e.emoji} ${escapeHtml(e.name)} — ${e.sin}</button>`).join("")}</div>`);
  let exercise=null;document.querySelectorAll("[data-exercise]").forEach(b=>b.onclick=()=>{exercise=b.dataset.exercise;document.querySelectorAll("[data-exercise]").forEach(x=>x.classList.toggle("selected",x===b));});
  $("modal-content").querySelectorAll("[data-worker]").forEach(b=>b.onclick=()=>{if(!exercise){showToast("SELECT AN EXERCISE FIRST.");return;}const e=state.employees.find(x=>x.id===b.dataset.worker);if(!e||!e.alive||!(e.status==="IDLE"||e.status==="WALKING")){showToast("EMPLOYEE IS NO LONGER AVAILABLE.");return;}e.exercise=exercise;moveToNode(e,targetNode(a),"EXERCISE",a.id,a.floor);closeModal();closeDetail();addLog(`${e.name} DISPATCHED TO ${a.name}.`);});
}
function chooseEmployee(id,mode){
  const a=state.abnormalities.find(x=>x.id===id);const eligible=state.employees.filter(e=>e.alive&&(mode==="SUPPRESS"?e.role==="SUPPRESSOR":true)&&(e.status==="IDLE"||e.status==="WALKING"));
  if(!eligible.length){showToast("NO ELIGIBLE EMPLOYEES.");return;}
  showModal(`<h2>${mode==="SUPPRESS"?"ORDER SUPPRESSION":"SACRIFICE EMPLOYEE"}</h2><p>Select personnel.</p><div class="action-stack">${eligible.map(e=>`<button data-worker="${e.id}">${e.emoji} ${escapeHtml(e.name)} — ${e.role} / ${fmt(e.hp)} HP / ${e.sin}</button>`).join("")}</div>`);
  $("modal-content").querySelectorAll("[data-worker]").forEach(b=>b.onclick=()=>{const e=state.employees.find(x=>x.id===b.dataset.worker);if(mode==="SUPPRESS"){if(!a.breached){showToast("THE ABNORMALITY IS NOT BREACHED.");return;}dispatchSuppressorToAbnormality(e,a);addLog(`${e.name} ORDERED TO SUPPRESS ${a.name}.`);}else{const eligible=a.class!==1&&a.sanity>50&&!a.egoClaimed;killEmployee(e,"SACRIFICE");if(eligible){a.egoClaimed=true;const items=makeEgoItems(a);state.inventory["EGO Weapons"].push(items.weapon);state.inventory["EGO Gear"].push(items.gear);addLog(`${a.name} YIELDED EGO EQUIPMENT.`);showToast("EGO EQUIPMENT RECOVERED.");}else if(a.class===1){a.sanity=null;}addLog(`${e.name} SACRIFICED TO ${a.name}.`);updateFacilityUI();}closeModal();closeDetail();});
}
function openEmployee(id){
  const e=state.employees.find(x=>x.id===id);if(!e)return;
  const weapon=e.weaponId?state.inventory["EGO Weapons"].find(x=>x.id===e.weaponId)?.name:"None";
  const gear=e.gearId?state.inventory["EGO Gear"].find(x=>x.id===e.gearId)?.name:"None";
  const armour=e.armourId?state.inventory.ARMORS.find(x=>x.id===e.armourId)?.name:"None";
  $("detail-content").innerHTML=`<div class="eyebrow">PERSONNEL RECORD</div><div class="detail-title">${e.emoji} ${escapeHtml(e.name)}</div>
  <div class="stat-grid"><div class="stat"><span>ROLE</span><strong>${e.role}</strong></div><div class="stat"><span>LEVEL / XP</span><strong>${fmt(e.level||1)} / ${fmt(e.xp||0)}</strong></div><div class="stat"><span>SIN AFFINITY</span><strong>${e.sin}</strong></div><div class="stat"><span>HEALTH</span><strong>${fmt(e.hp)} / ${fmt(e.maxHp)}</strong></div><div class="stat"><span>SANITY</span><strong>${fmt(e.sanity)} / 50</strong></div><div class="stat"><span>MOVE SPEED</span><strong>${fmt(e.speed)}</strong></div><div class="stat"><span>DAMAGE</span><strong>${fmt(e.damage)}</strong></div><div class="stat"><span>PROTECTION</span><strong>${fmt(e.armour)}</strong></div><div class="stat"><span>FLOOR</span><strong>${fmt(e.floor)}</strong></div><div class="stat"><span>STATUS</span><strong>${escapeHtml(e.status)}</strong></div></div>
  <p><b>Armour:</b> ${escapeHtml(armour)}<br><b>EGO Weapon:</b> ${escapeHtml(weapon)}<br><b>EGO Gear:</b> ${escapeHtml(gear)}<br><b>EGO Gift:</b> ${e.giftId?escapeHtml(state.inventory["EGO Gifts"].find(x=>x.id===e.giftId)?.name||"Gift"):"None"}</p>
  <p><b>Assignment:</b> ${escapeHtml(e.task||"NONE")}<br><b>Target:</b> ${escapeHtml(e.target?((state.abnormalities.find(a=>a.id===e.target)||state.ordeals.find(o=>o.id===e.target))?.name||e.target):"NONE")}<br><b>Current waypoint:</b> ${escapeHtml(e.node||"main")}<br><b>Experience:</b> ${fmt(e.xp||0)} / 100<br><b>Personal effects:</b> ${(e.inventory||[]).map(escapeHtml).join(", ")||"None"}</p><blockquote>${escapeHtml(e.quote||"")}</blockquote>
  <h3>INDIVIDUAL MOVEMENT ORDERS</h3><p>Choose a floor, then a destination. Orders use the facility stairs and preserve the employee's selected task.</p>
  <div class="action-stack" id="employee-floor-orders">${Array.from({length:state.floors},(_,i)=>i+1).map(f=>`<button data-employee-floor="${f}" ${!e.alive||state.phase!=="shift"?"disabled":""}>MOVE TO FLOOR ${f}</button>`).join("")}</div>
  <div class="action-stack"><button id="select-move" ${!e.alive||state.phase!=="shift"?"disabled":""}>SELECT FOR FREE MOVEMENT</button>${e.role==="SUPPRESSOR"?`<button id="select-suppress" ${!e.alive||state.phase!=="shift"?"disabled":""}>SELECT SUPPRESSOR</button>`:""}<button id="train-employee" ${state.phase!=="offtime"||!e.alive?"disabled":""}>TRAIN EMPLOYEE — $${fmt((e.level||1)*40)}</button></div>`;
  $("detail-panel").classList.remove("hidden");
  $("detail-content").querySelectorAll("[data-employee-floor]").forEach(button=>button.onclick=()=>{const floor=Number(button.dataset.employeeFloor);const choices=Object.keys(NODES).filter(n=>n!=="stairs").map(n=>`<button data-employee-node="${n}" data-floor="${floor}">${n.replace(/[A-Z]/g,m=>" "+m).toUpperCase()}</button>`).join("");showModal(`<h2>MOVE ${escapeHtml(e.name)}</h2><p>Destination: FLOOR ${floor}. Select a location.</p><div class="action-stack">${choices}</div>`);$("modal-content").querySelectorAll("[data-employee-node]").forEach(choice=>choice.onclick=()=>{if(!e.alive)return;moveToNode(e,choice.dataset.employeeNode,"MANUAL",null,floor);closeModal();closeDetail();addLog(`${e.name} ORDERED TO FLOOR ${floor}, ${choice.dataset.employeeNode}.`);showToast(`${e.name}: FLOOR ${floor} MOVEMENT ORDERED.`);});});
  $("select-move").onclick=()=>{state.selectedWorker=e.id;state.selectedOrder="MOVE";closeDetail();showToast("TAP A ROOM OR FLOOR LOCATION TO MOVE THIS EMPLOYEE.");};
  if($("select-suppress"))$("select-suppress").onclick=()=>{state.selectedWorker=e.id;state.selectedOrder="SUPPRESS";closeDetail();showToast("TAP A BREACHED ABNORMALITY OR ORDEAL ENTITY TO ASSIGN SUPPRESSION.");};
  $("select-move").disabled=!e.alive||state.phase!=="shift";
  $("train-employee").onclick=()=>{
    const button=$("train-employee");
    if(state.phase!=="offtime"||!e.alive||button.disabled)return;
    const level=Math.max(1,Math.floor(Number(e.level)||1));
    const cost=level*40;
    if(!Number.isFinite(cost)||cost<=0||state.money<cost){showToast("INSUFFICIENT FUNDS.");return;}
    button.disabled=true;
    state.money=Math.max(0,Number(state.money)-cost);
    e.level=level+1;
    e.maxHp=Math.max(1,Number(e.maxHp)||1)+12;
    e.hp=Math.min(e.maxHp,Math.max(0,Number(e.hp)||0)+12);
    e.damage=(Number(e.damage)||0)+2;
    addLog(`${e.name} COMPLETED PAID TRAINING — $${fmt(cost)}.`);
    updateHeader();
    $("offtime-money").textContent=`$${fmt(state.money)}`;
    saveGame();
    openEmployee(e.id);
  };
}
function openOrdeal(id){
  const o=state.ordeals.find(x=>x.id===id);if(!o)return;
  $("detail-content").innerHTML=`<div class="eyebrow">HOSTILE ENTITY / ORDEAL LEVEL ${fmt(o.level||1)}</div><div class="detail-title">${o.emoji} ${escapeHtml(o.name||"ORDEAL ENTITY")}</div>
  <div class="stat-grid"><div class="stat"><span>HEALTH</span><strong>${fmt(o.hp)}</strong></div><div class="stat"><span>DAMAGE</span><strong>${fmt(o.damage)}</strong></div><div class="stat"><span>SPEED</span><strong>${fmt(o.speed)}</strong></div><div class="stat"><span>FLOOR</span><strong>${fmt(o.floor)}</strong></div></div>
  <p>Hostile ordeal entity. Suppressors are the only personnel able to damage this target.</p>
  <div class="action-stack"><button id="ordeal-suppress-one">ORDER ONE SUPPRESSOR</button><button id="ordeal-suppress-all">DISPATCH ALL AVAILABLE SUPPRESSORS</button></div>`;
  $("detail-panel").classList.remove("hidden");
  $("ordeal-suppress-one").onclick=()=>{const team=state.employees.filter(e=>e.alive&&e.role==="SUPPRESSOR"&&(e.status==="IDLE"||e.status==="WALKING"));if(!team.length){showToast("NO AVAILABLE SUPPRESSORS.");return;}showModal(`<h2>SELECT SUPPRESSOR</h2><div class="action-stack">${team.map(e=>`<button data-ordeal-worker="${e.id}">${e.emoji} ${escapeHtml(e.name)} — ${fmt(e.hp)} HP</button>`).join("")}</div>`);$("modal-content").querySelectorAll("[data-ordeal-worker]").forEach(b=>b.onclick=()=>{const e=state.employees.find(x=>x.id===b.dataset.ordealWorker);if(e)dispatchSuppressorToOrdeal(e,o);closeModal();closeDetail();});};
  $("ordeal-suppress-all").onclick=()=>{const team=state.employees.filter(e=>e.alive&&e.role==="SUPPRESSOR"&&(e.status==="IDLE"||e.status==="WALKING"));team.forEach(e=>dispatchSuppressorToOrdeal(e,o));addLog(`${team.length} SUPPRESSORS DISPATCHED AGAINST ${o.name}.`);closeDetail();};
}
function dispatchSuppressorToAbnormality(e,a){if(!e?.alive||e.role!=="SUPPRESSOR"||!a?.breached)return;const point={floor:a.floor,x:a.breachX??(a.side==="left"?17:83),y:a.breachY??17,node:"main"};const candidates=["main","hallL","hallR"];const node=candidates.sort((x,y)=>Math.hypot(NODES[x].x-point.x,NODES[x].y-point.y)-Math.hypot(NODES[y].x-point.x,NODES[y].y-point.y))[0];e.targetType="ABNORMALITY";moveToNode(e,node,"SUPPRESS",a.id,a.floor);e.targetType="ABNORMALITY";}
function dispatchSuppressorToOrdeal(e,o){if(!e?.alive||e.role!=="SUPPRESSOR"||!o)return;const node=nearestWaypoint({floor:o.floor,x:o.x,y:o.y,node:"main"});e.targetType="ORDEAL";moveToNode(e,node,"SUPPRESS",o.id,o.floor);e.targetType="ORDEAL";}
function initFacilityCamera(){
  const viewport=$("facility-viewport"),world=$("facility-world");if(!viewport||!world)return;
  const controls=$("camera-controls");controls.classList.remove("hidden");
  const apply=()=>{world.style.transform="none";world.style.zoom=String(state.cameraScale);world.style.width="100%";world.style.minHeight="100%";$("zoom-label").textContent=`${Math.round(state.cameraScale*100)}%`;};
  const zoom=(next,cx=viewport.clientWidth/2,cy=viewport.clientHeight/2)=>{const old=state.cameraScale;next=UTIL.clamp(next,.55,2.5);if(Math.abs(next-old)<.001)return;const beforeX=(viewport.scrollLeft+cx)/old,beforeY=(viewport.scrollTop+cy)/old;state.cameraScale=next;apply();viewport.scrollLeft=beforeX*next-cx;viewport.scrollTop=beforeY*next-cy;};
  $("zoom-in").onclick=()=>zoom(state.cameraScale*1.2);$("zoom-out").onclick=()=>zoom(state.cameraScale/1.2);$("zoom-reset").onclick=()=>{state.cameraScale=1;apply();viewport.scrollTo({left:0,top:0,behavior:"smooth"});};
  let pointers=new Map(),lastDist=0,lastMid=null,dragged=false,velocity={x:0,y:0},suppressClickUntil=0;
  viewport.addEventListener("pointerdown",e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){dragged=false;velocity={x:0,y:0};}if(pointers.size===2){dragged=true;const a=[...pointers.values()];lastDist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);lastMid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};}});
  viewport.addEventListener("pointermove",e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),dx=e.clientX-old.x,dy=e.clientY-old.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){dragged=true;const a=[...pointers.values()],dist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),mid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};if(lastDist)zoom(state.cameraScale*(dist/lastDist),mid.x-viewport.getBoundingClientRect().left,mid.y-viewport.getBoundingClientRect().top);if(lastMid){const mx=mid.x-lastMid.x,my=mid.y-lastMid.y;viewport.scrollLeft-=mx;viewport.scrollTop-=my;velocity={x:-mx,y:-my};}lastDist=dist;lastMid=mid;
    }else if(e.buttons===1&&Math.hypot(dx,dy)>2){dragged=true;viewport.scrollLeft-=dx;viewport.scrollTop-=dy;velocity={x:-dx,y:-dy};}
  });
  viewport.addEventListener("click",e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopPropagation();}},true);
  const release=e=>{pointers.delete(e.pointerId);if(pointers.size<2){lastDist=0;lastMid=null;}if(pointers.size===0){if(dragged){suppressClickUntil=performance.now()+280;let vx=velocity.x*.75,vy=velocity.y*.75;const coast=()=>{if(Math.abs(vx)+Math.abs(vy)<.7)return;viewport.scrollLeft+=vx;viewport.scrollTop+=vy;vx*=.9;vy*=.9;requestAnimationFrame(coast);};requestAnimationFrame(coast);}dragged=false;}};viewport.addEventListener("pointerup",release);viewport.addEventListener("pointercancel",release);
  viewport.addEventListener("wheel",e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=viewport.getBoundingClientRect();zoom(state.cameraScale*(e.deltaY<0?1.1:.9),e.clientX-r.left,e.clientY-r.top);}},{passive:false});
  apply();
}

function applyCodePalette(){
  const p=CONFIG.palette||{},art=CONFIG.artDesign||{},r=document.documentElement;
  for(const [key,value] of Object.entries({"--black":p.background,"--panel":p.panel,"--white":p.text,"--blue":p.accent,"--floor":p.floor,"--hall":p.hall,"--room":p.room})){if(value)r.style.setProperty(key,value);}
  const cssUrl=value=>value?`url("${String(value).replace(/["\\]/g,"\\$&")}")`:"none";
  r.style.setProperty("--floor-art-image",cssUrl(art.floorBackgroundImage));
  r.style.setProperty("--floor-art-repeat",art.floorBackgroundRepeat||"repeat");
  r.style.setProperty("--floor-art-size",art.floorBackgroundSize||"auto");
  r.style.setProperty("--floor-art-position",art.floorBackgroundPosition||"center");
  r.style.setProperty("--floor-art-opacity",String(UTIL.clamp(Number(art.floorBackgroundOpacity??.22),0,1)));
  r.style.setProperty("--world-art-image",cssUrl(art.worldBackgroundImage));
  r.style.setProperty("--world-art-repeat",art.worldBackgroundRepeat||"repeat");
  r.style.setProperty("--world-art-size",art.worldBackgroundSize||"auto");
}
function showInfo(){
  showModal(`<div class="eyebrow">FACILITY STATUS</div><h2>MANAGEMENT RECORD</h2><div class="stat-grid"><div class="stat"><span>SHIFT</span><strong>${state.shift}</strong></div><div class="stat"><span>FUNDS</span><strong>$${fmt(state.money)}</strong></div><div class="stat"><span>ENERGY</span><strong>${fmt(state.energy)}</strong></div><div class="stat"><span>QUOTA</span><strong>${fmt(state.quota)}</strong></div><div class="stat"><span>PERSONNEL</span><strong>${state.employees.filter(e=>e.alive).length}</strong></div><div class="stat"><span>ABNORMALITIES</span><strong>${state.abnormalities.length}</strong></div></div><h3>ABNORMALITIES</h3>${state.abnormalities.map(a=>`<p>${a.emoji} ${escapeHtml(a.name)} — CLASS ${a.class} / SANITY ${a.class===1?"???":Math.round(a.sanity)} / ${Math.round(a.energyRate)} E/MIN</p>`).join("")}<h3>PERSONNEL</h3>${state.employees.map(e=>`<p>${e.emoji} ${escapeHtml(e.name)} — ${e.alive?e.role:"DECEASED"} / ${fmt(e.hp)} HP / ${fmt(e.sanity)} SAN / ${e.sin}</p>`).join("")}<h3>RECENT LOG</h3>${state.logs.slice(0,10).map(x=>`<p class="muted">${escapeHtml(x)}</p>`).join("")}`);
}
function showModal(html){$("modal-content").innerHTML=html;$("modal-backdrop").classList.remove("hidden");$("close-modal").classList.toggle("hidden",state.gameOver);}
function closeModal(){if(state.gameOver||savePromptOpen)return;$("modal-backdrop").classList.add("hidden");}
function closeDetail(){$("detail-panel").classList.add("hidden");}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

applyCodePalette();
if(typeof CONFIG.quotaForShift!=="function"){
  console.warn("CONFIG.quotaForShift is unavailable; using the built-in quota calculator. Check that data.js and game.js are from the same release.");
}
$("intro-copy").textContent=CONFIG.intro;
$("contract-agree").onchange=()=>{$("intro-confirm").disabled=!$("contract-agree").checked;};
$("intro-confirm").onclick=()=>{if(!$("contract-agree").checked)return;showScreen("start-screen");AudioManager.play("inactive");};
$("start-button").onclick=()=>{AudioManager.stopMusic();startGame();};
document.querySelectorAll(".inventory-tab").forEach(b=>b.onclick=()=>{state.activeInventoryTab=b.dataset.tab;renderInventory();});
document.addEventListener("click",event=>{
  const control=event.target.closest?.("button,a,input,select,textarea,[role=button],[data-staff],[data-abno],.employee-sprite,.breacher-sprite,.ordeal-sprite,.floor-link");
  if(control&&!control.disabled&&control.getAttribute("aria-disabled")!=="true")AudioManager.click();
},true);
document.addEventListener("click",event=>{const button=event.target.closest?.("#heal-all-hp,#heal-all-sanity,#heal-all-both");if(!button)return;event.preventDefault();event.stopPropagation();healAll(button.id==="heal-all-hp"?"hp":button.id==="heal-all-sanity"?"sanity":"both");},true);
// Capture the action at document level so mobile taps still reach the control even
// if the off-time panel is re-rendered after the button was first displayed.
document.addEventListener("click",event=>{
  const button=event.target.closest?.("#begin-shift-button");
  if(!button)return;
  event.preventDefault();event.stopPropagation();
  if(button.disabled)button.disabled=false;
  beginShift();
},true);
$("end-shift-button").onclick=()=>{if(state.icbm){showToast("THE ICBM COUNTDOWN MUST FINISH BEFORE THE SHIFT CAN END.");return;}if(state.energy>=state.quota)completeShift();else lose("MANAGEMENT ENDED THE SHIFT BEFORE THE REQUIRED ENERGY QUOTA WAS MET.");};
$("icbm-instant-button").onclick=instantDetonate;
$("icbm-button").onclick=()=>{if(state.icbm){instantDetonate();return;}if(state.icbmUsedShift===state.shift){showToast("ICBM ALREADY USED THIS SHIFT.");return;}const options=Array.from({length:state.floors},(_,i)=>i+1).map(f=>`<button data-icbm-floor="${f}">FLOOR ${f} AND BELOW — $${(state.floors-f+1)*150}</button>`).join("");showModal(`<h2>ICBM DETONATION</h2><p>Every floor at and below the selected floor will be destroyed. Countdown: 30 seconds per floor. Personnel and contained entities on affected floors will be lost.</p><div class="action-stack">${options}</div>`);$("modal-content").querySelectorAll("[data-icbm-floor]").forEach(b=>b.onclick=()=>{startICBM(Number(b.dataset.icbmFloor));closeModal();});};
$("group-order-button").onclick=()=>{const roles=CONFIG.employeeRoles.map(role=>`<button data-group-role="${role}">MOVE ALL ${role}s</button>`).join("");showModal(`<h2>GROUP MOVEMENT ORDERS</h2><p>Select an employee type, then a floor and destination.</p><div class="action-stack">${roles}</div><div id="group-destinations"></div>`);$("modal-content").querySelectorAll("[data-group-role]").forEach(b=>b.onclick=()=>{const role=b.dataset.groupRole;const dest=$("group-destinations");dest.innerHTML=`<h3>${role} DESTINATION</h3><div class="action-stack">${Array.from({length:state.floors},(_,i)=>i+1).map(f=>`<button data-group-floor="${f}">FLOOR ${f}</button>`).join("")}</div>`;dest.querySelectorAll("[data-group-floor]").forEach(fb=>fb.onclick=()=>{const floor=Number(fb.dataset.groupFloor);dest.innerHTML=`<h3>FLOOR ${floor} — DESTINATION</h3><div class="action-stack">${Object.keys(NODES).map(node=>`<button data-group-node="${node}">${node.toUpperCase()}</button>`).join("")}</div>`;dest.querySelectorAll("[data-group-node]").forEach(nb=>nb.onclick=()=>{const node=nb.dataset.groupNode;state.employees.filter(e=>e.alive&&e.role===role).forEach(e=>moveToNode(e,node,"MANUAL",null,floor));addLog(`GROUP ORDER: ALL ${role}s TO FLOOR ${floor}, ${node}.`);closeModal();});});});};$("info-button").onclick=showInfo;$("close-detail").onclick=closeDetail;$("close-modal").onclick=closeModal;
initFacilityCamera();
function resumeSavedSession(){
  if(!loadGame())return false;
  savePromptOpen=false;$("close-modal").classList.remove("hidden");
  $("modal-backdrop").classList.add("hidden");
  if(state.phase==="shift"){showScreen("shift-screen");renderFacility();updateShiftUI();startSimulation();updateTrumpets();if(state.icbm)updateICBMOverlay();}
  else if(state.phase==="offtime"){showScreen("offtime-screen");renderOfftime();AudioManager.play("inactive");}
  showToast("PREVIOUS MANAGEMENT SESSION RESTORED.");return true;
}
function startFreshFacility(){
  localStorage.removeItem("new-management-save");
  savePromptOpen=false;$("close-modal").classList.remove("hidden");
  $("modal-backdrop").classList.add("hidden");state.phase="intro";state.gameOver=false;showScreen("intro-screen");
}
const savedSessionAvailable=(()=>{try{const d=JSON.parse(localStorage.getItem("new-management-save")||"null");return !!d&&d.version===1&&["shift","offtime"].includes(d.phase);}catch(e){return false;}})();
if(savedSessionAvailable){
  showScreen("start-screen");
  savePromptOpen=true;
  showModal(`<div class="eyebrow">RECOVER FACILITY</div><h2>PREVIOUS SESSION FOUND</h2><p>A saved management session is available. Would you like to continue where you left off?</p><div class="action-stack"><button class="primary" id="resume-save-button">RELOAD PREVIOUS SAVE</button><button class="secondary" id="new-facility-button">START A NEW FACILITY</button></div>`);
  $("close-modal").classList.add("hidden");
  $("resume-save-button").onclick=resumeSavedSession;
  $("new-facility-button").onclick=startFreshFacility;
}else{showScreen("intro-screen");}
document.addEventListener("pointerdown",()=>{if(state.phase==="shift"&&!AudioManager.currentKey){if(state.icbm)AudioManager.play(state.icbm.specialMusic?"tooManyTrumpets":"icbm");else updateTrumpets();}},{once:true});
$("modal-backdrop").addEventListener("click",e=>{if(e.target===$("modal-backdrop"))closeModal();});
function installDragScrollbars(){
  const targets=[$("offtime-screen"),$("facility-viewport"),$("detail-panel"),document.querySelector(".modal")].filter(Boolean);
  targets.forEach(el=>{
    if(el.dataset.dragScrollbar==="1")return;
    el.dataset.dragScrollbar="1";
    const isFacility=el.id==="facility-viewport";
    const track=document.createElement("div");
    track.className=`drag-scroll-track${isFacility?" facility-drag-scroll-track":""}`;
    track.setAttribute("aria-hidden","true");
    const thumb=document.createElement("div");thumb.className="drag-scroll-thumb";track.appendChild(thumb);
    if(isFacility){
      // Keep the facility scrollbar outside the scrolling content so it cannot
      // travel with the floor layout or be clipped by the viewport.
      document.body.appendChild(track);
    }else{
      if(getComputedStyle(el).position==="static")el.style.position="relative";
      el.appendChild(track);
    }
    let dragging=false,startY=0,startScroll=0;
    const refresh=()=>{
      const max=el.scrollHeight-el.clientHeight;
      if(isFacility){
        const r=el.getBoundingClientRect();
        const top=Math.max(5,r.top+4),bottom=Math.min(window.innerHeight-5,r.bottom-4);
        const visible=bottom-top;
        const onScreen=r.bottom>5&&r.top<window.innerHeight-5&&r.right>0&&r.left<window.innerWidth;
        track.style.top=`${top}px`;
        track.style.height=`${Math.max(0,visible)}px`;
        track.style.right=`${Math.max(3,window.innerWidth-r.right+3)}px`;
        track.style.bottom="auto";
        track.classList.toggle("visible",max>2&&visible>48&&onScreen);
      }else{
        track.classList.toggle("visible",max>2&&el.clientHeight>0);
      }
      if(max<=2)return;
      const trackH=track.clientHeight;
      if(trackH<=0)return;
      const thumbH=Math.min(trackH,Math.max(42,trackH*el.clientHeight/el.scrollHeight));
      const travel=Math.max(0,trackH-thumbH);
      const top=travel*(el.scrollTop/max);
      thumb.style.height=`${thumbH}px`;
      thumb.style.top=`${top}px`;
      thumb.style.transform="none";
    };
    const move=ev=>{
      if(!dragging)return;
      const max=el.scrollHeight-el.clientHeight,travel=track.clientHeight-thumb.offsetHeight;
      if(travel>0)el.scrollTop=startScroll+(ev.clientY-startY)*max/travel;
    };
    const end=()=>{dragging=false;};
    el.addEventListener("scroll",refresh,{passive:true});
    thumb.addEventListener("pointerdown",ev=>{
      ev.preventDefault();ev.stopPropagation();dragging=true;startY=ev.clientY;startScroll=el.scrollTop;
      thumb.setPointerCapture?.(ev.pointerId);
    });
    thumb.addEventListener("pointermove",move);
    thumb.addEventListener("pointerup",end);thumb.addEventListener("pointercancel",end);thumb.addEventListener("lostpointercapture",end);
    track.addEventListener("pointerdown",ev=>{
      if(ev.target===thumb)return;
      ev.preventDefault();ev.stopPropagation();
      const r=track.getBoundingClientRect(),max=el.scrollHeight-el.clientHeight;
      const thumbH=thumb.offsetHeight,travel=Math.max(1,r.height-thumbH);
      const target=UTIL.clamp(ev.clientY-r.top-thumbH/2,0,travel);
      el.scrollTop=(target/travel)*max;refresh();
    });
    if(typeof ResizeObserver!=="undefined"){
      const ro=new ResizeObserver(refresh);ro.observe(el);if(el.firstElementChild)ro.observe(el.firstElementChild);
    }
    if(isFacility){
      window.addEventListener("resize",refresh,{passive:true});
      window.addEventListener("scroll",refresh,{passive:true,capture:true});
    }
    if(typeof MutationObserver!=="undefined"){
      const mo=new MutationObserver(refresh);mo.observe(el,{childList:true,subtree:true,characterData:true});
    }
    refresh();
  });
}
installDragScrollbars();
updateHeader();
