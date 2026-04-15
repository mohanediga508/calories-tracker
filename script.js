const STORAGE_KEY = "calorieTrackerData";
const PROFILE_STORAGE_KEY = "calorieTrackerProfileData";
const THEME_KEY = "calorieTrackerTheme";
const DAILY_LIMIT = 2000;
const MEAL_TYPES = ["tiffin", "lunch", "dinner", "snacks"];
const MAINTENANCE_FACTOR = 1.3;

let editingState = null;

const entryForm = document.getElementById("entryForm");
const entryDate = document.getElementById("entryDate");
const mealType = document.getElementById("mealType");
const foodName = document.getElementById("foodName");
const caloriesInput = document.getElementById("calories");
const proteinInput = document.getElementById("protein");
const saveEntryBtn = document.getElementById("saveEntryBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const entriesContainer = document.getElementById("entriesContainer");
const themeToggle = document.getElementById("themeToggle");

const profileForm = document.getElementById("profileForm");
const profileWeekDate = document.getElementById("profileWeekDate");
const genderInput = document.getElementById("gender");
const heightCmInput = document.getElementById("heightCm");
const weightKgInput = document.getElementById("weightKg");
const ageYearsInput = document.getElementById("ageYears");
const profileStatsText = document.getElementById("profileStatsText");

const walkingForm = document.getElementById("walkingForm");
const walkingDate = document.getElementById("walkingDate");
const walkingDistanceInput = document.getElementById("walkingDistance");
const walkingStatsText = document.getElementById("walkingStatsText");

const weightForm = document.getElementById("weightForm");
const weightDate = document.getElementById("weightDate");
const dailyWeightKgInput = document.getElementById("dailyWeightKg");
const weightStatsText = document.getElementById("weightStatsText");

const sumTiffin = document.getElementById("sumTiffin");
const sumLunch = document.getElementById("sumLunch");
const sumDinner = document.getElementById("sumDinner");
const sumSnacks = document.getElementById("sumSnacks");
const sumTotal = document.getElementById("sumTotal");
const sumBmr = document.getElementById("sumBmr");
const sumMaintenance = document.getElementById("sumMaintenance");
const sumWalkingBurn = document.getElementById("sumWalkingBurn");
const sumTargetNeed = document.getElementById("sumTargetNeed");
const sumProtein = document.getElementById("sumProtein");
const sumProteinGoal = document.getElementById("sumProteinGoal");
const limitMessage = document.getElementById("limitMessage");
const deficitMessage = document.getElementById("deficitMessage");
const proteinMessage = document.getElementById("proteinMessage");
const todayTotal = document.getElementById("todayTotal");
const todayStatus = document.getElementById("todayStatus");

document.addEventListener("DOMContentLoaded", init);

function init() {
  const today = getTodayDate();
  entryDate.value = today;
  walkingDate.value = today;
  profileWeekDate.value = today;
  weightDate.value = today;

  applySavedTheme();
  hydrateFormsForDate(today);
  renderAll();

  entryForm.addEventListener("submit", handleSubmit);
  entryDate.addEventListener("change", () => {
    hydrateFormsForDate(entryDate.value);
    renderAll();
  });
  cancelEditBtn.addEventListener("click", cancelEdit);
  themeToggle.addEventListener("click", toggleTheme);
  profileForm.addEventListener("submit", handleProfileSubmit);
  walkingForm.addEventListener("submit", handleWalkingSubmit);
  weightForm.addEventListener("submit", handleWeightSubmit);
  profileWeekDate.addEventListener("change", hydrateProfileFormBySelectedWeek);
  walkingDate.addEventListener("change", hydrateWalkingFormByDate);
  weightDate.addEventListener("change", hydrateWeightFormByDate);
  entriesContainer.addEventListener("click", handleEntryActionClick);
}

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function getWeekStart(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDay();
  const shift = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + shift);
  return date.toISOString().split("T")[0];
}

function getData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (error) {
    console.error("Invalid data in storage:", error);
    return {};
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getProfileData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY)) || {};
    return {
      weeklyProfiles: parsed.weeklyProfiles || {},
      walkingByDate: parsed.walkingByDate || {},
      weightByDate: parsed.weightByDate || {}
    };
  } catch (error) {
    console.error("Invalid profile storage:", error);
    return { weeklyProfiles: {}, walkingByDate: {}, weightByDate: {} };
  }
}

function saveProfileData(profileData) {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData));
}

function createEmptyDay() {
  return {
    tiffin: [],
    lunch: [],
    dinner: [],
    snacks: []
  };
}

function ensureDate(data, date) {
  if (!data[date]) {
    data[date] = createEmptyDay();
  }
}

function handleSubmit(event) {
  event.preventDefault();

  const date = entryDate.value;
  const meal = mealType.value;
  const food = foodName.value.trim();
  const calories = Number(caloriesInput.value);
  const protein = Number(proteinInput.value);

  if (!date || !meal || !food || !Number.isFinite(calories) || calories <= 0 || !Number.isFinite(protein) || protein < 0) {
    alert("Please enter valid meal details.");
    return;
  }

  const data = getData();
  ensureDate(data, date);

  if (editingState) {
    data[editingState.date][editingState.meal][editingState.index] = { item: food, calories, protein };
    editingState = null;
    saveEntryBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Add Entry';
    cancelEditBtn.classList.add("hidden");
  } else {
    data[date][meal].push({ item: food, calories, protein });
  }

  saveData(data);
  entryForm.reset();
  entryDate.value = date;
  mealType.value = meal;
  renderAll();
}

function handleProfileSubmit(event) {
  event.preventDefault();

  const date = profileWeekDate.value;
  const gender = genderInput.value;
  const heightCm = Number(heightCmInput.value);
  const weightKg = Number(weightKgInput.value);
  const ageYears = Number(ageYearsInput.value);

  if (
    !date ||
    !["male", "female"].includes(gender) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(ageYears) ||
    heightCm <= 0 ||
    weightKg <= 0 ||
    ageYears <= 0
  ) {
    alert("Enter valid weekly profile details.");
    return;
  }

  const weekStart = getWeekStart(date);
  const profileData = getProfileData();
  profileData.weeklyProfiles[weekStart] = {
    gender,
    heightCm,
    weightKg,
    ageYears,
    updatedAt: new Date().toISOString()
  };
  saveProfileData(profileData);
  renderAll();
}

function handleWalkingSubmit(event) {
  event.preventDefault();

  const date = walkingDate.value;
  const distanceKm = Number(walkingDistanceInput.value);
  if (!date || !Number.isFinite(distanceKm) || distanceKm < 0) {
    alert("Please enter valid walking details.");
    return;
  }

  const profileData = getProfileData();
  profileData.walkingByDate[date] = { distanceKm };
  saveProfileData(profileData);
  if (entryDate.value !== date) {
    entryDate.value = date;
  }
  renderAll();
}

function handleWeightSubmit(event) {
  event.preventDefault();

  const date = weightDate.value;
  const weightKg = Number(dailyWeightKgInput.value);
  if (!date || !Number.isFinite(weightKg) || weightKg <= 0) {
    alert("Please enter valid daily weight.");
    return;
  }

  const profileData = getProfileData();
  profileData.weightByDate[date] = { weightKg };
  saveProfileData(profileData);
  renderAll();
}

function hydrateFormsForDate(date) {
  profileWeekDate.value = date;
  walkingDate.value = date;
  weightDate.value = date;
  hydrateProfileFormBySelectedWeek();
  hydrateWalkingFormByDate();
  hydrateWeightFormByDate();
}

function hydrateProfileFormBySelectedWeek() {
  const profileData = getProfileData();
  const weekStart = getWeekStart(profileWeekDate.value || getTodayDate());
  const profile = profileData.weeklyProfiles[weekStart];
  if (!profile) return;

  genderInput.value = profile.gender;
  heightCmInput.value = profile.heightCm;
  weightKgInput.value = profile.weightKg;
  ageYearsInput.value = profile.ageYears;
}

function hydrateWalkingFormByDate() {
  const profileData = getProfileData();
  const date = walkingDate.value || getTodayDate();
  const walking = profileData.walkingByDate[date];
  walkingDistanceInput.value = walking ? walking.distanceKm : "";
}

function hydrateWeightFormByDate() {
  const profileData = getProfileData();
  const date = weightDate.value || getTodayDate();
  const weight = profileData.weightByDate[date];
  dailyWeightKgInput.value = weight ? weight.weightKg : "";
}

function renderAll() {
  const selectedDate = entryDate.value || getTodayDate();
  renderEntriesForDate(selectedDate);
  renderSummaryForDate(selectedDate);
  renderTodaySummary();
}

function renderEntriesForDate(date) {
  const data = getData();
  const dayData = data[date] || createEmptyDay();
  const rows = [];

  MEAL_TYPES.forEach((meal) => {
    dayData[meal].forEach((entry, index) => {
      const protein = Number(entry.protein || 0);
      rows.push(`
        <div class="entry-row">
          <div>
            <span class="meal-pill">${capitalize(meal)}</span>
            <strong>${escapeHtml(entry.item)}</strong>
            <span>- ${entry.calories} kcal, ${protein.toFixed(1)} g protein</span>
          </div>
          <div class="entry-actions">
            <button class="mini-btn" type="button" data-action="edit" data-date="${date}" data-meal="${meal}" data-index="${index}" aria-label="Edit entry">
              <i class="fa-solid fa-pen"></i> Edit
            </button>
            <button class="mini-btn delete" type="button" data-action="delete" data-date="${date}" data-meal="${meal}" data-index="${index}" aria-label="Delete entry">
              <i class="fa-solid fa-trash"></i> Delete
            </button>
          </div>
        </div>
      `);
    });
  });

  if (rows.length === 0) {
    entriesContainer.innerHTML = `<div class="empty-state">No entries added for this date.</div>`;
    return;
  }

  entriesContainer.innerHTML = rows.join("");
}

function renderSummaryForDate(date) {
  const data = getData();
  const dayData = data[date] || createEmptyDay();
  const totals = getMealTotals(dayData);
  const intake = totals.tiffin + totals.lunch + totals.dinner + totals.snacks;
  const proteinTotal = getProteinTotal(dayData);

  const physiology = getPhysiologyForDate(date);
  const walkBurn = getWalkingCaloriesBurn(date, physiology.profile);
  const targetNeed = Math.round(physiology.maintenance + walkBurn);
  const deficit = targetNeed - intake;
  const proteinGoal = getProteinGoal(physiology.profile);
  const proteinGap = proteinGoal - proteinTotal;

  sumTiffin.textContent = `${totals.tiffin} kcal`;
  sumLunch.textContent = `${totals.lunch} kcal`;
  sumDinner.textContent = `${totals.dinner} kcal`;
  sumSnacks.textContent = `${totals.snacks} kcal`;
  sumTotal.textContent = `${intake} kcal`;
  sumBmr.textContent = `${physiology.bmr} kcal`;
  sumMaintenance.textContent = `${physiology.maintenance} kcal`;
  sumWalkingBurn.textContent = `${Math.round(walkBurn)} kcal`;
  sumTargetNeed.textContent = `${targetNeed} kcal`;
  sumProtein.textContent = `${proteinTotal.toFixed(1)} g`;
  sumProteinGoal.textContent = `${proteinGoal.toFixed(1)} g`;

  if (intake > DAILY_LIMIT) {
    limitMessage.textContent = `Intake above 2000 kcal by ${intake - DAILY_LIMIT} kcal.`;
    limitMessage.classList.add("exceeded");
  } else {
    limitMessage.textContent = `Intake is within 2000 kcal limit (${DAILY_LIMIT - intake} kcal left).`;
    limitMessage.classList.remove("exceeded");
  }

  if (deficit >= 0) {
    deficitMessage.textContent = `Daily calorie deficit: ${Math.round(deficit)} kcal (good for fat loss).`;
    deficitMessage.classList.remove("exceeded");
  } else {
    deficitMessage.textContent = `Daily over calories: ${Math.round(Math.abs(deficit))} kcal.`;
    deficitMessage.classList.add("exceeded");
  }

  if (proteinGap <= 0) {
    proteinMessage.textContent = `Protein goal achieved (+${Math.abs(proteinGap).toFixed(1)} g over).`;
    proteinMessage.classList.remove("exceeded");
  } else {
    proteinMessage.textContent = `Need ${proteinGap.toFixed(1)} g more protein to hit goal.`;
    proteinMessage.classList.add("exceeded");
  }

  profileStatsText.textContent = `BMR ${physiology.bmr} kcal/day, maintenance ${physiology.maintenance} kcal/day, based on week ${physiology.weekStart}.`;

  const profileData = getProfileData();
  const distanceKm = Number(profileData.walkingByDate?.[date]?.distanceKm || 0);
  walkingStatsText.textContent = `Distance ${distanceKm.toFixed(1)} km -> estimated burn ${Math.round(walkBurn)} kcal.`;
  const weight = Number(profileData.weightByDate?.[date]?.weightKg || 0);
  const weeklyWeight = getWeightDelta(date, 7);
  const monthlyWeight = getWeightDelta(date, 30);
  weightStatsText.textContent = weight > 0
    ? `Weight ${weight.toFixed(1)} kg. Weekly change: ${formatDelta(weeklyWeight)} kg, monthly change: ${formatDelta(monthlyWeight)} kg.`
    : "Add today's weight to view weekly and monthly changes.";
}

function renderTodaySummary() {
  const data = getData();
  const today = getTodayDate();
  const dayData = data[today] || createEmptyDay();
  const totals = getMealTotals(dayData);
  const intake = totals.tiffin + totals.lunch + totals.dinner + totals.snacks;
  const physiology = getPhysiologyForDate(today);
  const walkBurn = getWalkingCaloriesBurn(today, physiology.profile);
  const targetNeed = Math.round(physiology.maintenance + walkBurn);
  const deficit = targetNeed - intake;

  todayTotal.textContent = `${intake} kcal`;
  if (deficit >= 0) {
    todayStatus.textContent = `Deficit ${Math.round(deficit)} kcal`;
    todayStatus.classList.remove("warn");
  } else {
    todayStatus.textContent = `Over ${Math.round(Math.abs(deficit))} kcal`;
    todayStatus.classList.add("warn");
  }
}

function getMealTotals(dayData) {
  return MEAL_TYPES.reduce((acc, meal) => {
    acc[meal] = dayData[meal].reduce((sum, entry) => sum + Number(entry.calories || 0), 0);
    return acc;
  }, {});
}

function getProteinTotal(dayData) {
  return MEAL_TYPES.reduce((total, meal) => {
    const mealProtein = dayData[meal].reduce((sum, entry) => sum + Number(entry.protein || 0), 0);
    return total + mealProtein;
  }, 0);
}

function getProteinGoal(profile) {
  return Number((profile.weightKg * 1.2).toFixed(1));
}

function getPhysiologyForDate(date) {
  const profileData = getProfileData();
  const weekStart = getWeekStart(date);
  const fallback = {
    gender: "male",
    heightCm: 170,
    weightKg: 70,
    ageYears: 25
  };
  const profile = { ...(profileData.weeklyProfiles[weekStart] || fallback) };
  const dailyWeight = Number(profileData.weightByDate?.[date]?.weightKg || 0);
  if (dailyWeight > 0) {
    profile.weightKg = dailyWeight;
  }
  const bmr = calculateBmr(profile);
  const maintenance = Math.round(bmr * MAINTENANCE_FACTOR);
  return { profile, bmr, maintenance, weekStart };
}

function getWeightDelta(date, daysBack) {
  const profileData = getProfileData();
  const current = Number(profileData.weightByDate?.[date]?.weightKg || 0);
  if (!current) return 0;

  const oldDate = new Date(`${date}T00:00:00`);
  oldDate.setDate(oldDate.getDate() - daysBack);
  const oldDateStr = oldDate.toISOString().split("T")[0];
  const previous = Number(profileData.weightByDate?.[oldDateStr]?.weightKg || 0);
  if (!previous) return 0;
  return Number((current - previous).toFixed(1));
}

function formatDelta(delta) {
  if (delta > 0) return `+${delta.toFixed(1)}`;
  if (delta < 0) return `${delta.toFixed(1)}`;
  return "0.0";
}

function calculateBmr(profile) {
  const { gender, weightKg, heightCm, ageYears } = profile;
  if (gender === "female") {
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161);
  }
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5);
}

function getWalkingCaloriesBurn(date, profile) {
  const profileData = getProfileData();
  const distanceKm = Number(profileData.walkingByDate?.[date]?.distanceKm || 0);
  if (distanceKm <= 0) return 0;

  const strideMeters = profile.heightCm * 0.415 / 100;
  const estimatedSteps = (distanceKm * 1000) / Math.max(strideMeters, 0.1);
  const speedKmh = Math.min(6.0, Math.max(3.0, 4.5 + (estimatedSteps > 8000 ? 0.4 : 0)));
  const hours = distanceKm / speedKmh;
  const met = speedKmh >= 5.5 ? 4.3 : 3.5;

  return met * profile.weightKg * hours;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function editEntry(date, meal, index) {
  const data = getData();
  const entry = data?.[date]?.[meal]?.[index];
  if (!entry) return;

  editingState = { date, meal, index };
  entryDate.value = date;
  mealType.value = meal;
  foodName.value = entry.item;
  caloriesInput.value = entry.calories;
  proteinInput.value = Number(entry.protein || 0);
  saveEntryBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Update Entry';
  cancelEditBtn.classList.remove("hidden");
}

function handleEntryActionClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const date = button.dataset.date;
  const meal = button.dataset.meal;
  const index = Number(button.dataset.index);
  if (!date || !meal || !Number.isInteger(index)) return;

  if (button.dataset.action === "edit") {
    editEntry(date, meal, index);
  } else if (button.dataset.action === "delete") {
    deleteEntry(date, meal, index);
  }
}

function cancelEdit() {
  editingState = null;
  saveEntryBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Add Entry';
  cancelEditBtn.classList.add("hidden");
  entryForm.reset();
  entryDate.value = getTodayDate();
}

function deleteEntry(date, meal, index) {
  const shouldDelete = confirm("Delete this single meal entry?");
  if (!shouldDelete) return;

  const data = getData();
  if (!data?.[date]?.[meal]?.[index]) return;

  data[date][meal].splice(index, 1);
  saveData(data);

  if (editingState && editingState.date === date && editingState.meal === meal && editingState.index === index) {
    cancelEdit();
  }

  renderAll();
}

function applySavedTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const isDark = savedTheme === "dark";
  document.body.classList.toggle("dark", isDark);
  updateThemeIcon(isDark);
}

function toggleTheme() {
  const isDark = !document.body.classList.contains("dark");
  document.body.classList.toggle("dark", isDark);
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  updateThemeIcon(isDark);
}

function updateThemeIcon(isDark) {
  themeToggle.innerHTML = isDark
    ? '<i class="fa-solid fa-sun"></i>'
    : '<i class="fa-solid fa-moon"></i>';
}
