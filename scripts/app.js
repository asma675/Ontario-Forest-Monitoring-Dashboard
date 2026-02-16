
let monitoring = [];
let regionsGeo = null;

const els = {
  regionSelect: document.getElementById("regionSelect"),
  yearSelect: document.getElementById("yearSelect"),
  riskSelect: document.getElementById("riskSelect"),
  statCount: document.getElementById("statCount"),
  statAvgRisk: document.getElementById("statAvgRisk"),
  statFlag: document.getElementById("statFlag"),
  statIssues: document.getElementById("statIssues"),
  issuesBox: document.getElementById("issuesBox"),
  issuesList: document.getElementById("issuesList"),
  tableBody: document.getElementById("tableBody"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  resetBtn: document.getElementById("resetBtn"),
};

const RISK_LABEL = {1:"Low",2:"Moderate",3:"Elevated",4:"High"};
const uniq = (arr) => Array.from(new Set(arr));

function validateRow(row){
  const issues = [];
  if (!row.region || typeof row.region !== "string") issues.push("region missing/invalid");
  if (!row.year || typeof row.year !== "number") issues.push("year missing/invalid");

  const numericFields = ["treeDensityIndex","carbonIndex","droughtIndex","pestPressureIndex","riskScore"];
  for (const f of numericFields){
    const v = row[f];
    if (v === null || v === undefined || v === "") { issues.push(`${f} missing`); continue; }
    if (typeof v !== "number") issues.push(`${f} not a number`);
  }
  if (row.riskScore && (row.riskScore < 1 || row.riskScore > 4)) issues.push("riskScore out of range");
  return { ok: issues.length === 0, issues };
}

function formatNum(v){
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return v.toFixed(1);
  return String(v);
}

function getFilters(){
  return { region: els.regionSelect.value, year: els.yearSelect.value, risk: els.riskSelect.value };
}

function applyFilters(data){
  const { region, year, risk } = getFilters();
  return data.filter(r => {
    if (region !== "ALL" && r.region !== region) return false;
    if (year !== "ALL" && String(r.year) !== year) return false;
    if (risk !== "ALL" && String(r.riskScore) !== risk) return false;
    return true;
  });
}

function calcSummary(filtered){
  const count = filtered.length;
  const numericRisk = filtered
    .map(r => (typeof r.riskScore === "number" ? r.riskScore : null))
    .filter(v => v !== null);

  const avgRisk = numericRisk.length ? (numericRisk.reduce((a,b)=>a+b,0)/numericRisk.length) : null;
  const anyHigh = filtered.some(r => r.riskScore === 4);
  const flag = (avgRisk !== null && avgRisk >= 3) || anyHigh ? "Review needed" : "Within range";

  const issues = [];
  let issueCount = 0;
  for (const r of filtered){
    const v = validateRow(r);
    if (!v.ok){
      issueCount += 1;
      issues.push(`${r.region} ${r.year}: ${v.issues.join(", ")}`);
    }
  }
  return { count, avgRisk, flag, issueCount, issues };
}

function renderSummary(summary){
  els.statCount.textContent = String(summary.count);
  els.statAvgRisk.textContent = summary.avgRisk === null ? "—" : summary.avgRisk.toFixed(2);
  els.statFlag.textContent = summary.flag;
  els.statFlag.style.color = summary.flag.includes("Review") ? "var(--warn)" : "var(--good)";
  els.statIssues.textContent = String(summary.issueCount);
  els.statIssues.style.color = summary.issueCount ? "var(--bad)" : "var(--good)";

  if (summary.issues.length){
    els.issuesBox.style.display = "block";
    els.issuesList.innerHTML = "";
    for (const item of summary.issues.slice(0,6)){
      const li = document.createElement("li");
      li.textContent = item;
      els.issuesList.appendChild(li);
    }
    if (summary.issues.length > 6){
      const li = document.createElement("li");
      li.textContent = `…and ${summary.issues.length - 6} more`;
      els.issuesList.appendChild(li);
    }
  } else {
    els.issuesBox.style.display = "none";
  }
}

function renderTable(filtered){
  els.tableBody.innerHTML = "";
  for (const r of filtered){
    const v = validateRow(r);
    const tr = document.createElement("tr");
    if (!v.ok) tr.classList.add("badrow");
    tr.innerHTML = `
      <td>${r.region}</td>
      <td>${r.year}</td>
      <td>${formatNum(r.treeDensityIndex)}</td>
      <td>${formatNum(r.carbonIndex)}</td>
      <td>${formatNum(r.droughtIndex)}</td>
      <td>${formatNum(r.pestPressureIndex)}</td>
      <td>${RISK_LABEL[r.riskScore] ?? formatNum(r.riskScore)}</td>
      <td>${v.ok ? `<span class="badge-ok">OK</span>` : `<span class="badge-bad">Check</span>`}</td>
    `;
    els.tableBody.appendChild(tr);
  }
}

let chart = null;

function buildTrendSeries(){
  const { region } = getFilters();
  const byYear = new Map();
  for (const row of monitoring){
    if (region !== "ALL" && row.region !== region) continue;
    const v = validateRow(row);
    if (!v.ok) continue;
    if (!byYear.has(row.year)) byYear.set(row.year, []);
    byYear.get(row.year).push(row.riskScore);
  }
  const years = Array.from(byYear.keys()).sort((a,b)=>a-b);
  const vals = years.map(y => {
    const arr = byYear.get(y);
    return arr.reduce((a,b)=>a+b,0)/arr.length;
  });
  return { years, vals };
}

function renderChart(){
  const ctx = document.getElementById("trendChart");
  const { years, vals } = buildTrendSeries();
  const label = els.regionSelect.value === "ALL" ? "All regions" : els.regionSelect.value;

  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: years.map(String),
      datasets: [{
        label: `Average risk (${label})`,
        data: vals.map(v => Number(v.toFixed(2))),
        tension: 0.35,
        fill: true,
        pointRadius: 4,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: "#e9eefc" } } },
      scales: {
        x: { ticks: { color: "#aeb9d8" }, grid: { color: "rgba(255,255,255,.06)" } },
        y: { ticks: { color: "#aeb9d8" }, grid: { color: "rgba(255,255,255,.06)" }, suggestedMin: 1, suggestedMax: 4 }
      }
    }
  });
}

let map = null;
let geoLayer = null;

function riskToFill(risk){
  if (risk === 1) return "rgba(52,211,153,.55)";
  if (risk === 2) return "rgba(251,191,36,.55)";
  if (risk === 3) return "rgba(244,114,182,.55)";
  if (risk === 4) return "rgba(248,113,113,.55)";
  return "rgba(148,163,184,.20)";
}

function avgRiskForRegionYear(region, year){
  const rows = monitoring.filter(r => r.region === region && r.year === year);
  const good = rows.map(r => validateRow(r).ok ? r.riskScore : null).filter(v => v !== null);
  if (!good.length) return null;
  return good.reduce((a,b)=>a+b,0)/good.length;
}

function initMap(){
  map = L.map("map", { zoomControl: true, scrollWheelZoom: false });
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(map);
}

function refreshMap(){
  if (!regionsGeo || !map) return;
  const yearVal = els.yearSelect.value === "ALL" ? Math.max(...monitoring.map(r=>r.year)) : Number(els.yearSelect.value);

  if (geoLayer) geoLayer.remove();
  geoLayer = L.geoJSON(regionsGeo, {
    style: (feature) => {
      const region = feature.properties.region;
      const avg = avgRiskForRegionYear(region, yearVal);
      const approxRisk = avg === null ? null : Math.round(avg);
      return { color: "rgba(255,255,255,.25)", weight: 1, fillColor: riskToFill(approxRisk), fillOpacity: 1 };
    },
    onEachFeature: (feature, layer) => {
      const region = feature.properties.region;
      layer.on("click", () => { els.regionSelect.value = region; update(); });
      layer.bindTooltip(region, { sticky: true });
    }
  }).addTo(map);

  map.fitBounds(geoLayer.getBounds(), { padding: [10,10] });
}

function toCsv(rows){
  const header = ["region","year","avgRisk","records","dataIssues"];
  const lines = [header.join(",")];
  for (const r of rows){
    lines.push([r.region, r.year, r.avgRisk ?? "", r.records, r.dataIssues].join(","));
  }
  return lines.join("\n");
}

function exportSummaryCsv(){
  const yearVal = els.yearSelect.value === "ALL" ? Math.max(...monitoring.map(r=>r.year)) : Number(els.yearSelect.value);
  const out = [];
  for (const region of uniq(monitoring.map(r=>r.region)).sort()){
    const subset = monitoring.filter(r => r.region === region && r.year === yearVal);
    const good = subset.filter(r => validateRow(r).ok);
    const avgRisk = good.length ? good.reduce((a,b)=>a+b.riskScore,0)/good.length : null;
    const issues = subset.filter(r => !validateRow(r).ok).length;
    out.push({ region, year: yearVal, avgRisk: avgRisk === null ? null : Number(avgRisk.toFixed(2)), records: subset.length, dataIssues: issues });
  }

  const blob = new Blob([toCsv(out)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `forest-summary-${yearVal}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function populateFilters(){
  const years = uniq(monitoring.map(r=>r.year)).sort((a,b)=>a-b);
  const regions = uniq(monitoring.map(r=>r.region)).sort();

  els.regionSelect.innerHTML = `<option value="ALL">All</option>` + regions.map(r=>`<option value="${r}">${r}</option>`).join("");
  els.yearSelect.innerHTML = `<option value="ALL">All</option>` + years.map(y=>`<option value="${y}">${y}</option>`).join("");

  els.yearSelect.value = String(Math.max(...years));
  els.regionSelect.value = "ALL";
  els.riskSelect.value = "ALL";
}

function update(){
  const filtered = applyFilters(monitoring);
  const summary = calcSummary(filtered);
  renderSummary(summary);
  renderTable(filtered);
  renderChart();
  refreshMap();
}

async function loadData(){
  const [monRes, geoRes] = await Promise.all([
    fetch("data/forest-monitoring.json"),
    fetch("data/regions.geojson"),
  ]);
  monitoring = await monRes.json();
  regionsGeo = await geoRes.json();

  populateFilters();
  initMap();
  refreshMap();
  update();
}

els.exportCsvBtn.addEventListener("click", exportSummaryCsv);
els.resetBtn.addEventListener("click", () => {
  els.regionSelect.value = "ALL";
  els.riskSelect.value = "ALL";
  const years = uniq(monitoring.map(r=>r.year)).sort((a,b)=>a-b);
  els.yearSelect.value = String(Math.max(...years));
  update();
});

["change"].forEach(evt => {
  els.regionSelect.addEventListener(evt, update);
  els.yearSelect.addEventListener(evt, update);
  els.riskSelect.addEventListener(evt, update);
});

loadData().catch(err => {
  console.error(err);
  alert("Failed to load local data. If you opened the file directly, run a local server (README) and try again.");
});
