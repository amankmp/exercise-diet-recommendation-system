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
