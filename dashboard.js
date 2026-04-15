const STORAGE_KEY = "calorieTrackerData";
const PROFILE_STORAGE_KEY = "calorieTrackerProfileData";
const THEME_KEY = "calorieTrackerTheme";
const MEAL_TYPES = ["tiffin", "lunch", "dinner", "snacks"];
const MAINTENANCE_FACTOR = 1.3;

let currentRangeDays = 7;
let weeklyBarChart = null;
let mealPieChart = null;
let deficitBarChart = null;
let proteinBarChart = null;
let weightLineChart = null;

const sevenDayTotalEl = document.getElementById("sevenDayTotal");
const dailyAverageEl = document.getElementById("dailyAverage");
const highestDayEl = document.getElementById("highestDay");
const avgDeficitEl = document.getElementById("avgDeficit");
const deficitDaysEl = document.getElementById("deficitDays");
const overDaysEl = document.getElementById("overDays");
const avgProteinEl = document.getElementById("avgProtein");
const proteinHitDaysEl = document.getElementById("proteinHitDays");
const weightChangeEl = document.getElementById("weightChange");
const dailyTotalsList = document.getElementById("dailyTotalsList");
const fitnessNotes = document.getElementById("fitnessNotes");
const dashboardReport = document.getElementById("dashboardReport");

const rangeWeeklyBtn = document.getElementById("rangeWeeklyBtn");
const rangeMonthlyBtn = document.getElementById("rangeMonthlyBtn");
const exportPdfBtn = document.getElementById("exportPdfBtn");
const exportExcelBtn = document.getElementById("exportExcelBtn");
const exportImageBtn = document.getElementById("exportImageBtn");
const themeToggle = document.getElementById("themeToggle");

document.addEventListener("DOMContentLoaded", initDashboard);

function initDashboard() {
  applySavedTheme();
  bindEvents();
  renderDashboard();
}

function bindEvents() {
  themeToggle.addEventListener("click", toggleTheme);
  rangeWeeklyBtn.addEventListener("click", () => setRange(7));
  rangeMonthlyBtn.addEventListener("click", () => setRange(30));
  exportPdfBtn.addEventListener("click", exportDashboardPdf);
  exportExcelBtn.addEventListener("click", exportDashboardExcel);
  exportImageBtn.addEventListener("click", exportDashboardImage);
}

function setRange(days) {
  currentRangeDays = days;
  rangeWeeklyBtn.classList.toggle("active-toggle", days === 7);
  rangeMonthlyBtn.classList.toggle("active-toggle", days === 30);
  renderDashboard();
}

function getData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (error) {
    console.error("Invalid data in storage:", error);
    return {};
  }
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

function createEmptyDay() {
  return {
    tiffin: [],
    lunch: [],
    dinner: [],
    snacks: []
  };
}

function getDayTotal(dayData) {
  const safeDayData = dayData || createEmptyDay();
  return MEAL_TYPES.reduce((dayTotal, meal) => {
    const mealTotal = (safeDayData[meal] || []).reduce(
      (sum, entry) => sum + Number(entry.calories || 0),
      0
    );
    return dayTotal + mealTotal;
  }, 0);
}

function getDayProtein(dayData) {
  const safeDayData = dayData || createEmptyDay();
  return MEAL_TYPES.reduce((dayTotal, meal) => {
    const mealTotal = (safeDayData[meal] || []).reduce(
      (sum, entry) => sum + Number(entry.protein || 0),
      0
    );
    return dayTotal + mealTotal;
  }, 0);
}

function getDateRange(days) {
  const list = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    list.push(date.toISOString().split("T")[0]);
  }
  return list;
}

function getWeekStart(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDay();
  const shift = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + shift);
  return date.toISOString().split("T")[0];
}

function calculateBmr(profile) {
  const { gender, weightKg, heightCm, ageYears } = profile;
  if (gender === "female") {
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161);
  }
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5);
}

function getPhysiologyForDate(date, profileData) {
  const weekStart = getWeekStart(date);
  const fallback = { gender: "male", heightCm: 170, weightKg: 70, ageYears: 25 };
  const profile = { ...(profileData.weeklyProfiles[weekStart] || fallback) };
  const dailyWeight = Number(profileData.weightByDate?.[date]?.weightKg || 0);
  if (dailyWeight > 0) {
    profile.weightKg = dailyWeight;
  }
  const bmr = calculateBmr(profile);
  const maintenance = Math.round(bmr * MAINTENANCE_FACTOR);
  const proteinGoal = Number((profile.weightKg * 1.2).toFixed(1));
  return { profile, bmr, maintenance, proteinGoal };
}

function getWalkingCaloriesBurn(date, profile, profileData) {
  const distanceKm = Number(profileData.walkingByDate?.[date]?.distanceKm || 0);
  if (distanceKm <= 0) return 0;
  const strideMeters = profile.heightCm * 0.415 / 100;
  const estimatedSteps = (distanceKm * 1000) / Math.max(strideMeters, 0.1);
  const speedKmh = Math.min(6.0, Math.max(3.0, 4.5 + (estimatedSteps > 8000 ? 0.4 : 0)));
  const hours = distanceKm / speedKmh;
  const met = speedKmh >= 5.5 ? 4.3 : 3.5;
  return met * profile.weightKg * hours;
}

function renderDashboard() {
  const data = getData();
  const profileData = getProfileData();
  const days = getDateRange(currentRangeDays);
  const labelText = currentRangeDays === 7 ? "7-Day" : "30-Day";

  const totalsByDay = days.map((date) => {
    const intake = getDayTotal(data[date]);
    const protein = getDayProtein(data[date]);
    const physiology = getPhysiologyForDate(date, profileData);
    const walkingBurn = getWalkingCaloriesBurn(date, physiology.profile, profileData);
    const targetNeed = Math.round(physiology.maintenance + walkingBurn);
    const deficit = targetNeed - intake;
    const proteinGap = physiology.proteinGoal - protein;
    const weight = Number(profileData.weightByDate?.[date]?.weightKg || 0);
    return { date, total: intake, protein, targetNeed, deficit, walkingBurn, proteinGap, proteinGoal: physiology.proteinGoal, weight };
  });

  const totalCalories = totalsByDay.reduce((sum, row) => sum + row.total, 0);
  const avgCalories = Math.round(totalCalories / currentRangeDays);
  const highest = totalsByDay.reduce((best, row) => (row.total > best.total ? row : best), { date: "N/A", total: 0 });
  const deficitDays = totalsByDay.filter((row) => row.deficit >= 0).length;
  const overDays = totalsByDay.filter((row) => row.deficit < 0).length;
  const avgDeficit = Math.round(totalsByDay.reduce((sum, row) => sum + row.deficit, 0) / currentRangeDays);
  const avgProtein = Number((totalsByDay.reduce((sum, row) => sum + row.protein, 0) / currentRangeDays).toFixed(1));
  const proteinHitDays = totalsByDay.filter((row) => row.proteinGap <= 0).length;
  const weightChange = getWeightChangeForRange(totalsByDay);

  sevenDayTotalEl.previousElementSibling.textContent = `${labelText} Total`;
  sevenDayTotalEl.textContent = `${totalCalories} kcal`;
  dailyAverageEl.textContent = `${avgCalories} kcal`;
  highestDayEl.textContent = highest.total > 0 ? `${highest.date} (${highest.total} kcal)` : "N/A";
  avgDeficitEl.textContent = avgDeficit >= 0 ? `Deficit ${avgDeficit} kcal` : `Over ${Math.abs(avgDeficit)} kcal`;
  deficitDaysEl.textContent = `${deficitDays}`;
  overDaysEl.textContent = `${overDays}`;
  avgProteinEl.textContent = `${avgProtein} g`;
  proteinHitDaysEl.textContent = `${proteinHitDays}`;
  weightChangeEl.textContent = `${weightChange > 0 ? "+" : ""}${weightChange.toFixed(1)} kg`;

  renderDailyTotalsList(days, data, profileData);
  renderWeeklyBarChart(totalsByDay);
  renderMealPieChart(days, data);
  renderDeficitBarChart(totalsByDay);
  renderProteinBarChart(totalsByDay);
  renderWeightLineChart(totalsByDay);
  renderFitnessNotes(totalsByDay);
}

function getWeightChangeForRange(totalsByDay) {
  const known = totalsByDay.filter((row) => row.weight > 0);
  if (known.length < 2) return 0;
  return Number((known[known.length - 1].weight - known[0].weight).toFixed(1));
}

function renderDailyTotalsList(days, data, profileData) {
  const rows = [...days].reverse().map((date) => {
    const intake = getDayTotal(data[date]);
    const protein = getDayProtein(data[date]);
    const physiology = getPhysiologyForDate(date, profileData);
    const walkingBurn = getWalkingCaloriesBurn(date, physiology.profile, profileData);
    const targetNeed = Math.round(physiology.maintenance + walkingBurn);
    const deficit = Math.round(targetNeed - intake);
    const deficitText = deficit >= 0 ? `Deficit ${deficit}` : `Over ${Math.abs(deficit)}`;
    return `
      <div class="daily-totals-row">
        <span class="date">${date}</span>
        <span>Intake ${intake} | Protein ${protein.toFixed(1)}g | Need ${targetNeed} | ${deficitText} kcal</span>
      </div>
    `;
  });

  dailyTotalsList.innerHTML = rows.join("");
}

function renderWeeklyBarChart(totalsByDay) {
  const labels = totalsByDay.map((row) => row.date);
  const values = totalsByDay.map((row) => row.total);
  if (weeklyBarChart) weeklyBarChart.destroy();
  weeklyBarChart = new Chart(document.getElementById("weeklyBarChart"), {
    type: "bar",
    data: { labels, datasets: [{ label: "Calories Intake", data: values, borderRadius: 8, backgroundColor: "#6366f1" }] },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });
}

function renderMealPieChart(days, data) {
  const mealTotals = { tiffin: 0, lunch: 0, dinner: 0, snacks: 0 };
  days.forEach((date) => {
    const dayData = data[date] || createEmptyDay();
    MEAL_TYPES.forEach((meal) => {
      mealTotals[meal] += (dayData[meal] || []).reduce((sum, entry) => sum + Number(entry.calories || 0), 0);
    });
  });
  if (mealPieChart) mealPieChart.destroy();
  mealPieChart = new Chart(document.getElementById("mealPieChart"), {
    type: "pie",
    data: {
      labels: ["Tiffin", "Lunch", "Dinner", "Snacks"],
      datasets: [{ data: [mealTotals.tiffin, mealTotals.lunch, mealTotals.dinner, mealTotals.snacks], backgroundColor: ["#818cf8", "#60a5fa", "#f59e0b", "#34d399"] }]
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } }
  });
}

function renderDeficitBarChart(totalsByDay) {
  const labels = totalsByDay.map((row) => row.date);
  const values = totalsByDay.map((row) => Math.round(row.deficit));
  const colors = values.map((value) => (value >= 0 ? "#22c55e" : "#ef4444"));
  if (deficitBarChart) deficitBarChart.destroy();
  deficitBarChart = new Chart(document.getElementById("deficitBarChart"), {
    type: "bar",
    data: { labels, datasets: [{ label: "Deficit (+) / Over (-)", data: values, borderRadius: 8, backgroundColor: colors }] },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });
}

function renderProteinBarChart(totalsByDay) {
  const labels = totalsByDay.map((row) => row.date);
  const values = totalsByDay.map((row) => Number(row.protein.toFixed(1)));
  const goals = totalsByDay.map((row) => Number(row.proteinGoal.toFixed(1)));
  if (proteinBarChart) proteinBarChart.destroy();
  proteinBarChart = new Chart(document.getElementById("proteinBarChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Protein Intake", data: values, borderRadius: 8, backgroundColor: "#38bdf8" },
        { label: "Protein Goal", data: goals, type: "line", borderColor: "#f59e0b", pointRadius: 0, tension: 0.25 }
      ]
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true } } }
  });
}

function renderWeightLineChart(totalsByDay) {
  const labels = totalsByDay.map((row) => row.date);
  const values = totalsByDay.map((row) => (row.weight > 0 ? row.weight : null));
  if (weightLineChart) weightLineChart.destroy();
  weightLineChart = new Chart(document.getElementById("weightLineChart"), {
    type: "line",
    data: {
      labels,
      datasets: [{ label: "Weight (kg)", data: values, borderColor: "#22c55e", backgroundColor: "#22c55e33", spanGaps: true, tension: 0.3 }]
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } }
  });
}

function renderFitnessNotes(totalsByDay) {
  const avgWalkBurn = Math.round(totalsByDay.reduce((sum, row) => sum + row.walkingBurn, 0) / currentRangeDays);
  const avgDeficit = Math.round(totalsByDay.reduce((sum, row) => sum + row.deficit, 0) / currentRangeDays);
  const avgProteinGap = Number((totalsByDay.reduce((sum, row) => sum + row.proteinGap, 0) / currentRangeDays).toFixed(1));
  const weightChange = getWeightChangeForRange(totalsByDay);

  const notes = [
    `Average walking burn: ${avgWalkBurn} kcal/day`,
    avgDeficit >= 0 ? `Average calorie deficit: ${avgDeficit} kcal/day` : `Average calorie overage: ${Math.abs(avgDeficit)} kcal/day`,
    avgProteinGap <= 0 ? "Protein intake is matching your target." : `Increase daily protein by ~${avgProteinGap.toFixed(1)} g.`,
    weightChange > 0 ? `Weight trend: +${weightChange.toFixed(1)} kg in selected period.` : `Weight trend: ${weightChange.toFixed(1)} kg in selected period.`
  ];

  fitnessNotes.innerHTML = notes.map((note) => `<div class="daily-totals-row"><span>${note}</span></div>`).join("");
}

async function exportDashboardPdf() {
  const canvas = await html2canvas(dashboardReport, { scale: 2 });
  const imgData = canvas.toDataURL("image/png");
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const imgWidth = pageWidth - 10;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  pdf.addImage(imgData, "PNG", 5, 5, imgWidth, imgHeight);
  pdf.save(`calories-report-${currentRangeDays}d.pdf`);
}

function exportDashboardExcel() {
  const data = getData();
  const profileData = getProfileData();
  const days = getDateRange(currentRangeDays);
  const rows = days.map((date) => {
    const intake = getDayTotal(data[date]);
    const protein = getDayProtein(data[date]);
    const physiology = getPhysiologyForDate(date, profileData);
    const walkingBurn = Math.round(getWalkingCaloriesBurn(date, physiology.profile, profileData));
    const targetNeed = physiology.maintenance + walkingBurn;
    const deficit = targetNeed - intake;
    const weight = Number(profileData.weightByDate?.[date]?.weightKg || 0);
    return {
      Date: date,
      IntakeCalories: intake,
      ProteinGrams: Number(protein.toFixed(1)),
      WalkingBurn: walkingBurn,
      TargetNeed: targetNeed,
      DeficitOrOver: deficit,
      WeightKg: weight || ""
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  XLSX.writeFile(wb, `calories-report-${currentRangeDays}d.xlsx`);
}

async function exportDashboardImage() {
  const canvas = await html2canvas(dashboardReport, { scale: 2 });
  const link = document.createElement("a");
  link.download = `calories-report-${currentRangeDays}d.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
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
