const meals = [
  {name:"Poha with peas", type:"Breakfast", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["energy","balanced","light"]},
  {name:"Besan chilla", type:"Breakfast", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["protein","balanced"]},
  {name:"Idli with sambar", type:"Breakfast", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["balanced","recovery"]},
  {name:"Oats with banana", type:"Breakfast", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["energy","recovery"]},
  {name:"Paneer bhurji and roti", type:"Lunch", diets:["vegetarian","eggetarian","nonvegetarian"], allergens:["dairy","gluten"], tags:["protein","strength"]},
  {name:"Chana masala with rice", type:"Lunch", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["protein","balanced","strength"]},
  {name:"Rajma and brown rice", type:"Lunch", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["protein","balanced"]},
  {name:"Grilled chicken and rice", type:"Lunch", diets:["nonvegetarian"], allergens:[], tags:["protein","strength"]},
  {name:"Sprouts chaat", type:"Snack", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["light","protein"]},
  {name:"Roasted makhana", type:"Snack", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:[], tags:["light"]},
  {name:"Fruit and peanut bowl", type:"Snack", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:["nuts"], tags:["energy","light"]},
  {name:"Tofu and vegetable stir-fry", type:"Dinner", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:["soy"], tags:["protein","balanced","recovery"]},
  {name:"Dal, seasonal vegetables and roti", type:"Dinner", diets:["vegetarian","eggetarian","nonvegetarian","vegan"], allergens:["gluten"], tags:["balanced","recovery"]},
  {name:"Egg curry with rice", type:"Dinner", diets:["eggetarian","nonvegetarian"], allergens:["eggs"], tags:["protein","strength"]},
  {name:"Fish curry and rice", type:"Dinner", diets:["nonvegetarian"], allergens:[], tags:["protein","recovery"]}
];

const training = {
  home: {
    none: ["Bodyweight squat · push-up variation · glute bridge", "Brisk walk · mobility work", "Reverse lunge · incline push-up · bird dog", "Rest or gentle stretching", "Hip hinge · wall push-up · dead bug", "Easy cycling or brisk walk", "Rest"],
    basic: ["Goblet squat · dumbbell floor press · row", "Brisk walk · mobility work", "Split squat · overhead press · dead bug", "Rest or gentle stretching", "Dumbbell hinge · row · carry", "Easy cycling or brisk walk", "Rest"],
    full: ["Squat · dumbbell press · cable row", "Brisk walk · mobility work", "Hip hinge · overhead press · split squat", "Rest or gentle stretching", "Pulldown · chest press · carry", "Easy cycling or brisk walk", "Rest"]
  },
  gym: {
    none: ["Bodyweight squat · push-up variation · glute bridge", "Brisk walk · mobility work", "Reverse lunge · incline push-up · bird dog", "Rest or gentle stretching", "Hip hinge · wall push-up · dead bug", "Easy cycling or brisk walk", "Rest"],
    basic: ["Goblet squat · dumbbell press · cable row", "Brisk walk · mobility work", "Dumbbell hinge · overhead press · split squat", "Rest or gentle stretching", "Lat pulldown · dumbbell bench · carry", "Easy cycling or brisk walk", "Rest"],
    full: ["Squat · bench press · seated row", "Brisk walk · mobility work", "Romanian deadlift · overhead press · split squat", "Rest or gentle stretching", "Lat pulldown · chest press · farmer carry", "Easy cycling or brisk walk", "Rest"]
  }
};

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const slots = ["Breakfast", "Lunch", "Snack", "Dinner"];
const form = document.querySelector("#profile-form");
const results = document.querySelector("#results");
const formMessage = document.querySelector("#form-message, #page-message");
let currentProfile = null;
let currentPlan = null;
let dayCount = 7;

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function number(value) { return Number.parseFloat(value); }

function getProfile() {
  const data = new FormData(form);
  return {
    age: number(data.get("age")), sex: data.get("sex"), height: number(data.get("height")), weight: number(data.get("weight")),
    activity: number(data.get("activity")), goal: data.get("goal"), diet: data.get("diet"), setting: data.get("setting"), level: data.get("level"), equipment: data.get("equipment"),
    allergies: data.getAll("allergy"), screens: data.getAll("screen")
  };
}

function estimate(profile) {
  const bmi = profile.weight / ((profile.height / 100) ** 2);
  const ree = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + (profile.sex === "male" ? 5 : -161);
  const expenditure = ree * profile.activity;
  let target = expenditure;
  let note = "Maintenance estimate";
  if (profile.goal === "fatloss" && bmi >= 18.5) { target = Math.max(ree, expenditure * .875); note = "Gradual reduction estimate"; }
  if (profile.goal === "gain") { target = expenditure * 1.1; note = "Small surplus estimate"; }
  if (profile.goal === "fatloss" && bmi < 18.5) note = "No calorie reduction for this BMI";
  let category = "Normal range";
  if (bmi < 18.5) category = "Below 18.5";
  else if (bmi < 23) category = "18.5 to 22.9";
  else if (bmi < 25) category = "23 to 24.9";
  else category = "25 or above";
  return {bmi, ree, expenditure, target, note, category};
}

function isVeganMeal(meal) { return meal.diets.includes("vegan") && !meal.allergens.includes("dairy") && !meal.allergens.includes("eggs"); }
function rankMeals(profile, estimateResult) {
  const excluded = new Set(profile.allergies);
  const eligible = meals.filter(meal => {
    if (profile.diet === "vegan" ? !isVeganMeal(meal) : !meal.diets.includes(profile.diet)) return false;
    return !meal.allergens.some(allergen => excluded.has(allergen));
  });
  if (slots.some(slot => !eligible.some(meal => meal.type === slot))) return null;
  const feedback = readStore("ff-feedback", {});
  const goalTags = profile.goal === "fatloss" ? ["balanced", "light"] : profile.goal === "gain" ? ["protein", "strength"] : ["balanced", "recovery"];
  return [...eligible].sort((a, b) => {
    const score = meal => goalTags.filter(tag => meal.tags.includes(tag)).length + (feedback[meal.name] === "like" ? 2 : 0) - (feedback[meal.name] === "dislike" ? 3 : 0);
    return score(b) - score(a);
  });
}

function buildMeals(profile, estimateResult, count) {
  const ranked = rankMeals(profile, estimateResult);
  if (!ranked) return null;
  const selected = {};
  slots.forEach(slot => selected[slot] = ranked.filter(meal => meal.type === slot));
  return Array.from({length: count}, (_, dayIndex) => ({
    day: days[dayIndex],
    items: slots.map(slot => {
      const candidates = selected[slot];
      return candidates[dayIndex % candidates.length];
    })
  }));
}

function buildTraining(profile) {
  const entries = training[profile.setting][profile.equipment];
  const levelGuidance = {
    beginner: "Choose an easy variation and focus on controlled movement.",
    intermediate: "Use a comfortable challenge and increase resistance gradually.",
    advanced: "Choose a challenging load while keeping clean form."
  };
  return days.map((day, index) => {
    const activity = entries[index];
    const guidance = /rest|walk|mobility|cycling/i.test(activity) ? "" : ` ${levelGuidance[profile.level]}`;
    return {day, activity:activity + guidance};
  });
}

function renderMetrics(estimateResult) {
  const format = value => Math.round(value).toLocaleString();
  document.querySelector("#metrics").innerHTML = `
    <div class="metric"><span class="metric-label">BMI ESTIMATE</span><strong class="metric-value">${estimateResult.bmi.toFixed(1)}</strong><span class="metric-note">${estimateResult.category}; screening measure</span></div>
    <div class="metric"><span class="metric-label">DAILY ENERGY</span><strong class="metric-value">${format(estimateResult.target)} kcal</strong><span class="metric-note">${estimateResult.note}</span></div>
    <div class="metric"><span class="metric-label">RESTING ESTIMATE</span><strong class="metric-value">${format(estimateResult.ree)} kcal</strong><span class="metric-note">Mifflin–St Jeor estimate</span></div>`;
}

function mealMarkup(meal) {
  const feedback = readStore("ff-feedback", {})[meal.name];
  return `<div class="meal-item"><small>${escapeHtml(meal.type)}</small><strong>${escapeHtml(meal.name)}</strong><p>Sample meal idea · adjust portions to your needs</p><div class="feedback" aria-label="Rate ${escapeHtml(meal.name)}"><button type="button" data-feedback="like" data-meal="${escapeHtml(meal.name)}" class="${feedback === "like" ? "chosen" : ""}">Like</button><button type="button" data-feedback="dislike" data-meal="${escapeHtml(meal.name)}" class="${feedback === "dislike" ? "chosen" : ""}">Not for me</button></div></div>`;
}

function renderMeals() {
  if (!currentPlan) return;
  const plans = buildMeals(currentProfile, currentPlan.estimates, dayCount);
  const target = document.querySelector("#meal-plan");
  if (!plans) { target.innerHTML = `<p class="saved-empty">The current diet and allergy filters leave too few options for a complete sample day. Remove an optional filter and try again.</p>`; return; }
  target.innerHTML = plans.map(day => `<article class="meal-day"><strong class="day-name">${day.day}</strong><div class="meal-list">${day.items.map(mealMarkup).join("")}</div></article>`).join("");
  target.querySelectorAll("[data-feedback]").forEach(button => button.addEventListener("click", () => {
    const feedback = readStore("ff-feedback", {}); feedback[button.dataset.meal] = button.dataset.feedback; writeStore("ff-feedback", feedback); renderMeals();
  }));
}

function renderTraining() {
  document.querySelector("#training-plan").innerHTML = currentPlan.training.map(item => `<article class="training-day"><strong>${item.day}</strong><p class="${item.activity === "Rest" ? "rest-label" : ""}">${item.activity}</p></article>`).join("");
}

function showTab(name) {
  document.querySelectorAll(".plan-tab").forEach(tab => { const selected = tab.id === `${name}-tab`; tab.classList.toggle("active", selected); tab.setAttribute("aria-selected", String(selected)); });
  document.querySelectorAll(".tab-panel").forEach(panel => { panel.hidden = panel.id !== `${name}-panel`; });
  if (name === "saved") renderSaved();
}

function renderSaved() {
  const saved = readStore("ff-saved", []);
  const target = document.querySelector("#saved-plans");
  if (!target) return;
  if (!saved.length) { target.innerHTML = `<p class="saved-empty">No saved plans yet. Generate a plan and save it here for this device.</p>`; return; }
  target.innerHTML = saved.map((plan, index) => `<article class="saved-item"><div><strong>${escapeHtml(plan.title)}</strong><small>${escapeHtml(plan.date)} · ${escapeHtml(plan.dietLabel)} · ${escapeHtml(plan.settingLabel)}</small></div><div class="saved-actions"><button class="outline-button small" type="button" data-open-saved="${index}">Open</button><button class="outline-button small" type="button" data-delete-saved="${index}">Delete</button></div></article>`).join("");
  target.querySelectorAll("[data-open-saved]").forEach(button => button.addEventListener("click", () => {
    const plan = saved[Number(button.dataset.openSaved)];
    currentProfile = plan.profile; currentPlan = plan.plan; dayCount = 7;
    renderMetrics(currentPlan.estimates); renderMeals(); renderTraining(); showTab("meals"); results.scrollIntoView({behavior:"smooth"});
  }));
  target.querySelectorAll("[data-delete-saved]").forEach(button => button.addEventListener("click", () => { saved.splice(Number(button.dataset.deleteSaved), 1); writeStore("ff-saved", saved); renderSaved(); }));
}

function profileLabel(key, value) {
  const choices = {diet:{vegetarian:"Vegetarian",eggetarian:"Vegetarian with eggs",nonvegetarian:"Includes meat",vegan:"Vegan"},setting:{home:"Home",gym:"Gym"}};
  return choices[key][value];
}

function generate() {
  const profile = getProfile();
  formMessage.textContent = "";
  if (!Number.isFinite(profile.age) || !Number.isFinite(profile.height) || !Number.isFinite(profile.weight)) { formMessage.textContent = "Please enter valid age, height and weight."; return; }
  if (profile.age < 18 || profile.age > 30) { formMessage.textContent = "This prototype is scoped to adults aged 18 to 30. No plan has been generated."; return; }
  if (profile.screens.length) { formMessage.textContent = "This prototype cannot safely personalize plans for the selected condition. Please consult a qualified health professional for guidance."; return; }
  const estimates = estimate(profile);
  if (profile.goal === "fatloss" && estimates.bmi < 18.5) { /* target remains at maintenance; no calorie reduction is applied */ }
  currentProfile = profile;
  currentPlan = {estimates, training:buildTraining(profile)};
  if (!writeStore("ff-current-plan", {profile:currentProfile, plan:currentPlan})) {
    formMessage.textContent = "This browser could not store your plan. Please allow local storage and try again.";
    return;
  }
  window.location.assign("results.html");
}

if (form) {
  const lastPlan = readStore("ff-current-plan", null);
  if (lastPlan?.profile) {
    Object.entries(lastPlan.profile).forEach(([name, value]) => {
      const fieldName = name === "allergies" ? "allergy" : name === "screens" ? "screen" : name;
      const control = form.elements.namedItem(fieldName);
      if (!control) return;
      if (Array.isArray(value)) {
        value.forEach(item => { const checkbox = form.querySelector(`[name="${fieldName}"][value="${item}"]`); if (checkbox) checkbox.checked = true; });
      } else if (control instanceof RadioNodeList) {
        control.value = value;
      } else if (control.type !== "checkbox") {
        control.value = value;
      }
    });
  }
  form.addEventListener("submit", event => { event.preventDefault(); generate(); });
}

if (results) {
  const lastPlan = readStore("ff-current-plan", null);
  if (lastPlan?.profile && lastPlan?.plan) {
    currentProfile = lastPlan.profile;
    currentPlan = lastPlan.plan;
    results.hidden = false;
    renderMetrics(currentPlan.estimates);
    renderMeals();
    renderTraining();
    showTab("meals");
  } else {
    results.hidden = true;
    const emptyState = document.querySelector("#results-empty");
    if (emptyState) emptyState.hidden = false;
  }

  document.querySelector("#edit-profile")?.addEventListener("click", () => window.location.assign("index.html"));
  document.querySelectorAll(".plan-tab").forEach(tab => tab.addEventListener("click", () => showTab(tab.id.replace("-tab", ""))));
  document.querySelectorAll("[data-days]").forEach(button => button.addEventListener("click", () => { dayCount = Number(button.dataset.days); document.querySelectorAll("[data-days]").forEach(item => item.classList.toggle("selected", item === button)); renderMeals(); }));
}

document.querySelector("#save-plan")?.addEventListener("click", () => {
  if (!currentPlan || !currentProfile) return;
  const saved = readStore("ff-saved", []);
  saved.unshift({title:`${profileLabel("diet", currentProfile.diet)} · ${profileLabel("setting", currentProfile.setting)}`, date:new Date().toLocaleDateString(), dietLabel:profileLabel("diet", currentProfile.diet), settingLabel:profileLabel("setting", currentProfile.setting), profile:currentProfile, plan:currentPlan});
  if (writeStore("ff-saved", saved.slice(0, 12))) { formMessage.textContent = "Plan saved on this device."; } else { formMessage.textContent = "Storage is unavailable in this browser. The plan was not saved."; }
});
document.querySelector("#clear-data")?.addEventListener("click", () => {
  ["ff-saved", "ff-feedback"].forEach(key => localStorage.removeItem(key));
  formMessage.textContent = "Saved plans and feedback cleared from this browser.";
  if (results) renderSaved();
});

const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#main-nav");
menuToggle?.addEventListener("click", () => { const open = menuToggle.getAttribute("aria-expanded") !== "true"; menuToggle.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); });
nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => { nav.classList.remove("open"); menuToggle?.setAttribute("aria-expanded", "false"); }));

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); } }), {threshold:.12});
  document.querySelectorAll(".reveal").forEach(element => observer.observe(element));
} else document.querySelectorAll(".reveal").forEach(element => element.classList.add("is-visible"));


/* Perspective 3D deadlift scene; scroll progress drives the complete lift */
(() => {
  const story=document.querySelector('#lift-story'), canvas=document.querySelector('#deadlift-scene');
  if(!story||!canvas) return;
  const ctx=canvas.getContext('2d'), phase=document.querySelector('#lift-phase');
  let width=0,height=0,frame=0;
  const V=(x,y,z)=>({x,y,z}), add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z), sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z), mul=(a,s)=>V(a.x*s,a.y*s,a.z*s);
  const cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x), norm=a=>{const d=Math.hypot(a.x,a.y,a.z)||1;return mul(a,1/d)};
  const lerp=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  const camera=(p,w,h)=>{const d=8-p.z,f=Math.min(w,h)*1.16;return{x:w/2+p.x*f/d,y:h*.84-(p.y*.94-p.z*.20)*f/d,z:d}};
  const meshes=[];
  const polygon=(pts,color)=>meshes.push({pts,color,z:pts.reduce((n,p)=>n+p.z,0)/pts.length});
  const box=(c,size,color)=>{const[x,y,z]=size.map(v=>v/2),v=[V(c.x-x,c.y-y,c.z-z),V(c.x+x,c.y-y,c.z-z),V(c.x+x,c.y+y,c.z-z),V(c.x-x,c.y+y,c.z-z),V(c.x-x,c.y-y,c.z+z),V(c.x+x,c.y-y,c.z+z),V(c.x+x,c.y+y,c.z+z),V(c.x-x,c.y+y,c.z+z)],faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];faces.forEach((f,i)=>polygon(f.map(j=>v[j]),[color,'#b4b4b4','#303030','#666','#161616','#444'][i]))};
  const cylinder=(a,b,r,color,n=10)=>{const axis=norm(sub(b,a)),ref=Math.abs(axis.y)<.9?V(0,1,0):V(1,0,0),u=norm(cross(axis,ref)),v=norm(cross(axis,u)),ring=p=>Array.from({length:n},(_,i)=>V(p.x+u.x*Math.cos(i*2*Math.PI/n)*r+v.x*Math.sin(i*2*Math.PI/n)*r,p.y+u.y*Math.cos(i*2*Math.PI/n)*r+v.y*Math.sin(i*2*Math.PI/n)*r,p.z+u.z*Math.cos(i*2*Math.PI/n)*r+v.z*Math.sin(i*2*Math.PI/n)*r)),A=ring(a),B=ring(b),shade=[color,'#4c4c4c','#777','#aaa','#333','#d0d0d0','#535353','#202020','#999','#383838'];for(let i=0;i<n;i++)polygon([A[i],A[(i+1)%n],B[(i+1)%n],B[i]],shade[i%shade.length]);polygon(A,color);polygon(B,'#555')};
  const sphere=(c,r,color)=>{const rings=6,n=10,p=[];for(let j=0;j<=rings;j++){const lat=-Math.PI/2+j*Math.PI/rings;p[j]=[];for(let i=0;i<n;i++){const lon=i*2*Math.PI/n;p[j].push(V(c.x+r[0]*Math.cos(lat)*Math.cos(lon),c.y+r[1]*Math.sin(lat),c.z+r[2]*Math.cos(lat)*Math.sin(lon)))}}const shades=[color,'#9a674a','#d39b75','#8b5c40','#b77b58','#69452f','#dca581','#82563c'];for(let j=0;j<rings;j++)for(let i=0;i<n;i++)polygon([p[j][i],p[j][(i+1)%n],p[j+1][(i+1)%n],p[j+1][i]],shades[(i+j*3)%shades.length])};
  const smooth=t=>t*t*(3-2*t);
  const render=t=>{const dpr=Math.min(devicePixelRatio||1,2),r=canvas.getBoundingClientRect();if(Math.abs(r.width-width)>.5||Math.abs(r.height-height)>.5){width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}if(!width||!height)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const q=smooth(t),x=-.18,z=0,p=(a,b)=>lerp(a,b,q),ankleL=V(x-.32,.42,z+.2),ankleR=V(x+.32,.42,z-.2),kneeL=V(x-.32,p(1.45,1.62),z+.2),kneeR=V(x+.32,p(1.35,1.62),z-.2),hip=V(x,p(2.14,2.85),z),shoulder=V(p(.75,-.04),p(3.45,4.38),z),head=V(shoulder.x-.10,p(4.12,5.28),z),barY=p(.60,2.62),barA=V(-2.35,barY,0),barB=V(2.35,barY,0);meshes.length=0;
    box(V(0,.05,-.18),[5.5,.1,2.2],'#929292');box(V(ankleL.x-.12,.22,ankleL.z+.2),[.68,.3,.42],'#171717');box(V(ankleR.x-.12,.22,ankleR.z+.2),[.68,.3,.42],'#171717');box(V(ankleL.x-.12,.075,ankleL.z+.2),[.7,.08,.44],'#8B0000');box(V(ankleR.x-.12,.075,ankleR.z+.2),[.7,.08,.44],'#8B0000');
    cylinder(ankleR,kneeR,.19,'#704832');cylinder(kneeR,hip,.25,'#494949');cylinder(ankleL,kneeL,.2,'#bd8a68');cylinder(kneeL,hip,.27,'#222');sphere(kneeL,[.23,.22,.25],'#494949');
    cylinder(hip,shoulder,.43,'#8B0000',12);box(V((hip.x+shoulder.x)/2,(hip.y+shoulder.y)/2,.12),[.22,Math.hypot(shoulder.y-hip.y,shoulder.x-hip.x)*.76,.68],'#8B0000');
    const elbowL=lerp(V(.12,2.78,.3),V(-.42,3.03,.3),q),elbowR=V(elbowL.x+.42,elbowL.y,-.3),wristL=V(-.62,barY+.12,.3),wristR=V(-.2,barY+.12,-.3);cylinder(V(shoulder.x-.28,shoulder.y-.18,.3),elbowL,.14,'#e0ad88');cylinder(elbowL,wristL,.12,'#bd8a68');cylinder(V(shoulder.x-.2,shoulder.y-.2,-.3),elbowR,.13,'#704832');cylinder(elbowR,wristR,.11,'#704832');cylinder(V(shoulder.x,shoulder.y-.18,0),V(head.x,head.y-.27,0),.18,'#704832');sphere(head,[.28,.37,.26],'#bd8a68');
    box(V(barA.x-.38,barY,0),[.16,.78,.68],'#202020');box(V(barB.x+.38,barY,0),[.16,.78,.68],'#202020');cylinder(V(barA.x-.3,barY,0),V(barA.x-.3,barY,.36),.22,'#8B0000',12);cylinder(V(barB.x+.3,barY,0),V(barB.x+.3,barY,.36),.22,'#8B0000',12);cylinder(barA,barB,.055,'#bcbcbc',12);sphere(V(wristL.x,barY+.02,.2),[.13,.11,.13],'#e0ad88');sphere(V(wristR.x,barY+.02,-.2),[.13,.11,.13],'#bd8a68');meshes.sort((a,b)=>a.z-b.z);for(const m of meshes){const pts=m.pts.map(v=>camera(v,width,height));ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.closePath();ctx.fillStyle=m.color;ctx.fill();ctx.strokeStyle='rgba(0,0,0,.42)';ctx.lineWidth=Math.max(.6,Math.min(1.3,width/650));ctx.stroke()}const screen=v=>camera(v,width,height), stroke=(a,b,weight,color,edge='#171717')=>{const A=screen(a),B=screen(b);ctx.lineCap='round';ctx.lineWidth=weight+5;ctx.strokeStyle=edge;ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke()};
    // Lit front faces keep the athlete readable while preserving the 3D mesh depth.
    stroke(ankleR,kneeR,12,'#a8795c');stroke(kneeR,hip,20,'#343434');stroke(ankleL,kneeL,14,'#d1a080');stroke(kneeL,hip,24,'#272727');
    stroke(hip,shoulder,36,'#8B0000','#171717');stroke(V(shoulder.x-.25,shoulder.y-.12,.3),elbowL,9,'#d1a080');stroke(elbowL,wristL,8,'#bd8a68');stroke(V(shoulder.x-.2,shoulder.y-.15,-.3),elbowR,8,'#aa795a');stroke(elbowR,wristR,7,'#8c6148');
    const H=screen(head);ctx.beginPath();ctx.ellipse(H.x,H.y,Math.max(9,head.y*0+width*.028),Math.max(12,width*.036),0,0,Math.PI*2);ctx.fillStyle='#bd8a68';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#171717';ctx.stroke();
  };
  const update=()=>{frame=0;const rect=story.getBoundingClientRect(),travel=Math.max(1,story.offsetHeight-innerHeight),progress=Math.max(0,Math.min(1,-rect.top/travel));render(progress);if(phase){const label=progress<.28?'SET YOUR POSITION':progress<.72?'DRIVE UP':progress<1?'PASS THE KNEES':'STAND TALL';if(phase.textContent!==label)phase.textContent=label}};
  const request=()=>{if(!frame)frame=requestAnimationFrame(update)},resize=()=>{width=0;height=0;request()};addEventListener('scroll',request,{passive:true});addEventListener('resize',resize);request();
})();
const foodSearchForm = document.querySelector("#food-search-form");
if (foodSearchForm) {
  const searchInput = document.querySelector("#food-query");
  const searchStatus = document.querySelector("#food-search-status");
  const searchResults = document.querySelector("#food-search-results");
  const diaryList = document.querySelector("#food-diary-list");
  const chart = document.querySelector("#nutrition-chart");
  const todayKey = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();
  const cacheKey = "ff-food-search-cache-v3";
  let displayedFoods = [];
  let diary = readStore("ff-food-diary-v1", {date:todayKey, items:[]});
  if (!diary || diary.date !== todayKey || !Array.isArray(diary.items)) diary = {date:todayKey, items:[]};

  const numOrNull = value => { if (value == null || String(value).trim() === "") return null; const n = Number(value); return Number.isFinite(n) && n >= 0 ? n : null; };
  const formatAmount = (value, digits=1) => value == null ? "—" : Number(value).toLocaleString(undefined,{maximumFractionDigits:digits});
  const productNutrition = product => {
    const n = product.nutriments || {};
    const read = (...keys) => { for (const key of keys) { const value = numOrNull(n[key]); if (value != null) return value; } return null; };
    let kcal = read("energy-kcal_100g");
    if (kcal == null) { const kj = read("energy_100g"); if (kj != null) kcal = kj / 4.184; }
    let sodium = read("sodium_100g");
    if (sodium != null) sodium *= 1000;
    else { const salt = read("salt_100g"); if (salt != null) sodium = salt * 400; }
    return {kcal, protein:read("proteins_100g","protein_100g"), carbs:read("carbohydrates_100g","carbohydrate_100g"), fat:read("fat_100g"), fiber:read("fiber_100g"), sugars:read("sugars_100g","sugar_100g"), saturatedFat:read("saturated-fat_100g"), sodium};
  };
  const imageFor = product => {
    const value = product.image_front_small_url || product.image_front_url || product.image_url || "";
    return /^https:\/\//i.test(value) ? value : "";
  };
  const renderFoodResults = foods => {
    displayedFoods = foods;
    if (!foods.length) { searchResults.innerHTML = `<p class="food-empty">No matching products with nutrition details were found. Try another name or add the food manually.</p>`; return; }
    searchResults.innerHTML = foods.map((food,index) => {
      const image = imageFor(food);
      const nutrients = productNutrition(food);
      const brand = food.brands ? `<p class="food-brand">${escapeHtml(food.brands)}</p>` : "";
      const code = String(food.code || "");
      const productUrl = /^\d+$/.test(code) ? `https://fdc.nal.usda.gov/food-details/${encodeURIComponent(code)}/nutrients` : "https://fdc.nal.usda.gov/";
      const photoLink = food.image_source_url ? `<a class="food-source" href="${escapeHtml(food.image_source_url)}" target="_blank" rel="noopener">Photo: Wikimedia Commons</a>` : "";
      return `<article class="food-result"><div class="food-photo">${image ? `<img src="${escapeHtml(image)}" alt="Representative photo of ${escapeHtml(food.product_name)}" loading="lazy" referrerpolicy="no-referrer">` : `<span>No photo available</span>`}</div><div class="food-result-copy"><h2>${escapeHtml(food.product_name)}</h2>${brand}<p class="food-per-100">Per 100 g: ${formatAmount(nutrients.kcal,0)} kcal · protein ${formatAmount(nutrients.protein)} g · carbs ${formatAmount(nutrients.carbs)} g · fat ${formatAmount(nutrients.fat)} g</p><a class="food-source" href="${productUrl}" target="_blank" rel="noopener">Nutrition data: USDA FoodData Central</a>${photoLink}</div><div class="food-add-control"><label>Amount in grams<input type="number" min="1" max="5000" step="1" value="100" data-grams="${index}"></label><button class="button button-red" type="button" data-add-food="${index}">Add to today</button></div></article>`;
    }).join("");
    searchResults.querySelectorAll("[data-add-food]").forEach(button => button.addEventListener("click", () => {
      const index = Number(button.dataset.addFood), food = displayedFoods[index];
      const grams = Number(searchResults.querySelector(`[data-grams="${index}"]`)?.value);
      if (!food || !Number.isFinite(grams) || grams <= 0 || grams > 5000) { searchStatus.textContent = "Enter an amount between 1 and 5,000 grams."; return; }
      addFood({name:food.product_name, brand:food.brands || "", image:imageFor(food), imageSourceUrl:food.image_source_url || "", code:String(food.code || ""), source:"USDA FoodData Central", nutrients:productNutrition(food)}, grams);
      searchStatus.textContent = `${food.product_name} added to today's diary.`;
    }));
  };
  const safeFoodData = food => {
    const name = String(food.description || "").trim();
    const branded = food.dataType === "Branded";
    const serving = Number(food.servingSize);
    if (branded && (food.servingSizeUnit?.toLowerCase() !== "g" || serving <= 0)) return null;
    const factor = branded && food.servingSizeUnit?.toLowerCase() === "g" && serving > 0 ? 100 / serving : 1;
    const found = Object.fromEntries((food.foodNutrients || []).map(item => [Number(item.nutrientId), numOrNull(item.value) == null ? null : Number(item.value) * factor]));
    const n = id => found[id] == null ? "" : found[id];
    const nutrients = {
      "energy-kcal_100g":n(1008), "proteins_100g":n(1003), "carbohydrates_100g":n(1005), "fat_100g":n(1004),
      "fiber_100g":n(1079), "sugars_100g":n(2000), "saturated-fat_100g":n(1258), "sodium_100g":found[1093] == null ? "" : found[1093] / 1000
    };
    return name && Object.values(nutrients).some(value => value !== "") ? {
      product_name:name, brands:[food.dataType,food.brandName || food.brandOwner].filter(Boolean).join(" · "), code:String(food.fdcId || ""), nutrients
    } : null;
  };
  const findFoodPhotos = async query => {
    const params = new URLSearchParams({action:"query",generator:"search",gsrsearch:`file:${query} food`,gsrnamespace:"6",gsrlimit:"10",prop:"imageinfo",iiprop:"url",iiurlwidth:"360",format:"json",origin:"*"});
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {headers:{Accept:"application/json"}});
    if (!response.ok) return [];
    const data = await response.json();
    return Object.values(data.query?.pages || {}).map(page => page.imageinfo?.[0]).filter(info => info?.thumburl && info?.descriptionurl).map(info => ({url:info.thumburl,source:info.descriptionurl}));
  };
  const searchFoods = async query => {
    const key = query.toLocaleLowerCase();
    const cache = readStore(cacheKey, {});
    if (cache[key] && cache[key].expires > Date.now()) { renderFoodResults(cache[key].foods); searchStatus.textContent = `${cache[key].foods.length} cached results for “${query}”.`; return; }
    const times = readStore("ff-food-search-times-v2", []).filter(time => Number.isFinite(time) && Date.now()-time < 3600000);
    if (times.length >= 8) { searchStatus.textContent = "Search limit reached for this hour. Please wait before searching again."; return; }
    times.push(Date.now());
    writeStore("ff-food-search-times-v2",times);
    searchStatus.textContent = "Searching nutrition data and matching food photos…";
    searchResults.innerHTML = "";
    try {
      const params = new URLSearchParams({api_key:"DEMO_KEY",query,pageSize:"10",pageNumber:"1",dataType:"Foundation,SR Legacy,Survey (FNDDS),Branded"});
      const [response, photos] = await Promise.all([
        fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?${params.toString()}`, {headers:{Accept:"application/json"}}),
        findFoodPhotos(query).catch(() => [])
      ]);
      if (!response.ok) throw new Error(`Search service returned ${response.status}.`);
      const data = await response.json();
      const foods = (Array.isArray(data.foods) ? data.foods : []).map(safeFoodData).filter(Boolean).map((food,index) => ({...food,image_front_small_url:photos[index % Math.max(photos.length,1)]?.url || "",image_source_url:photos[index % Math.max(photos.length,1)]?.source || ""}));
      cache[key] = {expires:Date.now()+30*60*1000,foods};
      writeStore(cacheKey,cache);
      renderFoodResults(foods);
      searchStatus.textContent = `${foods.length} results for “${query}”. Nutrition data: USDA FoodData Central; photos are representative Wikimedia Commons images.`;
    } catch (error) {
      searchStatus.textContent = "The food database could not be reached. You can still add the food manually below.";
      searchResults.innerHTML = `<p class="food-empty">Food search is temporarily unavailable. Try again later or use the manual entry form.</p>`;
    }
  };

  function addFood(food, grams) {
    diary.items.push({id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,name:food.name,brand:food.brand,image:food.image,imageSourceUrl:food.imageSourceUrl || "",code:food.code,source:food.source,grams,nutrients:food.nutrients});
    writeStore("ff-food-diary-v1",diary);
    renderDiary();
  }
  function totals() {
    const keys=["kcal","protein","carbs","fat","fiber","sugars","saturatedFat","sodium"];
    return Object.fromEntries(keys.map(key=>{const items=diary.items.filter(item=>item.nutrients?.[key]!=null);return [key,items.length?items.reduce((sum,item)=>sum+item.nutrients[key]*item.grams/100,0):null];}));
  }
  function targetSet() {
    const current=readStore("ff-current-plan",null);
    const weight=Number(current?.profile?.weight);
    const energy=Number(current?.plan?.estimates?.target);
    return {energy:Number.isFinite(energy)&&energy>0?energy:null,proteinLow:Number.isFinite(weight)&&weight>0?weight*1.4:null,proteinHigh:Number.isFinite(weight)&&weight>0?weight*2:null};
  }
  function progressRow(label,value,target,unit,detail="") {
    const known=value!=null;
    const pct=known&&target?Math.min(100,value/target*100):0;
    return `<li class="nutrition-row"><div class="nutrition-row-label"><strong>${label}</strong><span>${known?`${formatAmount(value,unit==="kcal"?0:1)} ${unit}`:"No nutrition value listed"}${detail?` · ${detail}`:""}</span></div><div class="nutrition-track" role="progressbar" aria-label="${label} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div></li>`;
  }
  function renderDiary() {
    const t=totals(), targets=targetSet();
    if (!diary.items.length) diaryList.innerHTML=`<p class="food-empty">Nothing logged today. Search for a food and add its amount in grams.</p>`;
    else diaryList.innerHTML=diary.items.map(item=>{
      const sourceUrl=item.code?`https://fdc.nal.usda.gov/food-details/${encodeURIComponent(item.code)}/nutrients`:"";
      return `<article class="food-log-item"><div class="food-log-photo">${item.image?`<img src="${escapeHtml(item.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<span>No photo</span>`}</div><div class="food-log-name"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.brand || item.source || "Manually added")} · ${formatAmount(item.grams,0)} g</span>${sourceUrl?`<a href="${sourceUrl}" target="_blank" rel="noopener">Nutrition data: USDA</a>`:""}${item.imageSourceUrl?`<a href="${escapeHtml(item.imageSourceUrl)}" target="_blank" rel="noopener">Photo: Wikimedia Commons</a>`:""}</div><p class="food-log-nutrients">${formatAmount(item.nutrients.kcal==null?null:item.nutrients.kcal*item.grams/100,0)} kcal<br>${formatAmount(item.nutrients.protein==null?null:item.nutrients.protein*item.grams/100)} g protein</p><button class="clear-button" type="button" data-remove-food="${escapeHtml(item.id)}">Remove</button></article>`;
    }).join("");
    diaryList.querySelectorAll("[data-remove-food]").forEach(button=>button.addEventListener("click",()=>{diary.items=diary.items.filter(item=>item.id!==button.dataset.removeFood);writeStore("ff-food-diary-v1",diary);renderDiary();}));
    const energyTarget=targets.energy;
    const proteinTarget=targets.proteinHigh || 50;
    const proteinDetail=targets.proteinLow!=null?`reference range ${formatAmount(targets.proteinLow)}–${formatAmount(targets.proteinHigh)} g`:`label reference 50 g`;
    chart.innerHTML=`<p class="target-note">${energyTarget?`Energy target uses your saved planner estimate (${formatAmount(energyTarget,0)} kcal).`:`Create a planner profile for an energy estimate.`} Protein uses ${targets.proteinLow!=null?`an exercise reference range based on your saved weight.`:`the general label reference until a planner profile is saved.`}</p><ul class="nutrition-chart-list">${progressRow("Energy",t.kcal,energyTarget,"kcal",energyTarget?"personal estimate":"set up planner")}${progressRow("Protein",t.protein,proteinTarget,"g",proteinDetail)}${progressRow("Carbohydrate",t.carbs,275,"g","label reference")}${progressRow("Total fat",t.fat,78,"g","label reference")}${progressRow("Fiber",t.fiber,28,"g","label reference")}${progressRow("Saturated fat",t.saturatedFat,20,"g","label reference")}${progressRow("Sodium",t.sodium,2300,"mg","label reference")}</ul><p class="target-note">Carbohydrate, fat, fiber and sodium targets are FDA label references for general nutrition information, not personalized prescriptions. Nutrition labels and database entries may be incomplete.</p>`;
  }
  foodSearchForm.addEventListener("submit",event=>{event.preventDefault();const query=searchInput.value.trim();if(query.length<2){searchStatus.textContent="Enter at least two characters to search.";return;}searchFoods(query);});
  document.querySelector("#clear-food-diary")?.addEventListener("click",()=>{diary.items=[];writeStore("ff-food-diary-v1",diary);renderDiary();searchStatus.textContent="Today's food diary was cleared.";});
  const manualToggle=document.querySelector("#toggle-manual-food");
  const manualForm=document.querySelector("#manual-food-form");
  manualToggle?.addEventListener("click",()=>{manualForm.hidden=!manualForm.hidden;manualToggle.setAttribute("aria-expanded",String(!manualForm.hidden));});
  manualForm?.addEventListener("submit",event=>{
    event.preventDefault();const data=new FormData(manualForm);const get=name=>numOrNull(data.get(name));
    const name=String(data.get("name")||"").trim(),grams=get("grams"),image=String(data.get("image")||"").trim();
    if(!name||!grams||grams>5000){document.querySelector("#manual-food-status").textContent="Add a name and a gram amount between 1 and 5,000.";return;}
    let safeImage="";if(image){try{const url=new URL(image);if(url.protocol==="https:")safeImage=url.href;}catch{}}
    addFood({name,brand:"",image:safeImage,code:"",source:"Manual entry",nutrients:{kcal:get("kcal"),protein:get("protein"),carbs:get("carbs"),fat:get("fat"),fiber:get("fiber"),sugars:get("sugars"),saturatedFat:get("saturatedFat"),sodium:get("sodium")}},grams);
    manualForm.reset();document.querySelector("#manual-food-status").textContent=`${name} added to today's diary.`;
  });
  renderDiary();
}
