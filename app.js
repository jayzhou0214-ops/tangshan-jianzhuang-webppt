const DATA = window.JZ_DATA;

const colors = {
  "有开瓶有进货": "#d6a74e",
  "有开瓶无进货": "#38b59d",
  "有进货无开瓶": "#4ea3d8",
  "无进货无开瓶": "#d96b7a",
};

const categoryClass = {
  "有开瓶有进货": "",
  "有开瓶无进货": "open-only",
  "有进货无开瓶": "purchase-only",
  "无进货无开瓶": "closed",
};

const slideIds = ["overview", "districts", "ranking", "detail", "all"];
let activeSlide = "overview";
let activeDistrict = DATA.districts[0].name;
let activeRanking = "purchase";
let districtSearchText = "";
let globalPage = 1;
const pageSize = 60;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function fmt(value, digits = 0) {
  const number = Number(value) || 0;
  return number.toLocaleString("zh-CN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function pct(value, total) {
  if (!total) return "0%";
  return `${Math.round((value / total) * 100)}%`;
}

function shortCode(value) {
  if (!value) return "";
  return value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
}

function metricTile(label, value, sub = "") {
  return `
    <article class="metric-tile">
      <span class="metric-label">${label}</span>
      <strong class="metric-value">${value}</strong>
      ${sub ? `<span class="kpi-sub">${sub}</span>` : ""}
    </article>
  `;
}

function kpiCard(label, value, sub = "") {
  return `
    <article class="kpi-card">
      <span class="kpi-label">${label}</span>
      <strong class="kpi-value">${value}</strong>
      ${sub ? `<span class="kpi-sub">${sub}</span>` : ""}
    </article>
  `;
}

function miniKpi(label, value) {
  return `
    <article class="mini-kpi">
      <span>${label}</span>
      <strong>${value}</strong>
    </article>
  `;
}

function barRows(items, key, options = {}) {
  const max = Math.max(...items.map((item) => Number(item[key]) || 0), 1);
  const formatter = options.formatter || ((value) => fmt(value));
  return items
    .map((item) => {
      const value = Number(item[key]) || 0;
      const width = Math.max((value / max) * 100, value ? 2 : 0);
      return `
        <div class="bar-row">
          <span class="bar-name" title="${item.name}">${item.name}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${width}%"></span></span>
          <span class="bar-value">${formatter(value)}</span>
        </div>
      `;
    })
    .join("");
}

function terminalRow(record, includeDistrict = false) {
  const cls = categoryClass[record.category] || "";
  return `
    <tr>
      ${includeDistrict ? `<td>${record.district}</td>` : ""}
      <td title="${record.name}">${record.name}</td>
      <td class="terminal-code" title="${record.id}">${shortCode(record.id)}</td>
      ${includeDistrict ? `<td>${fmt(record.purchaseAmount, 1)}</td>` : ""}
      <td>${fmt(record.purchaseCases)}</td>
      <td>${fmt(record.openingQty)}</td>
      <td>${fmt(record.openingPeople)}</td>
      <td><span class="category-badge ${cls}">${record.category}</span></td>
    </tr>
  `;
}

function showDeck(slide = "overview") {
  $("#cover").style.display = "none";
  $("#deck").classList.add("is-visible");
  setSlide(slide);
}

function showCover() {
  $("#deck").classList.remove("is-visible");
  $("#cover").style.display = "grid";
  history.replaceState(null, "", "#cover");
}

function setSlide(slide) {
  activeSlide = slideIds.includes(slide) ? slide : "overview";
  $$(".slide").forEach((node) => node.classList.toggle("is-active", node.dataset.slide === activeSlide));
  $$(".nav-pill").forEach((node) => node.classList.toggle("is-active", node.dataset.slide === activeSlide));
  history.replaceState(null, "", `#${activeSlide}`);
  if (activeSlide === "detail") renderDistrictDetail();
  if (activeSlide === "all") renderGlobalTable();
}

function initShell() {
  $("#enterDeck").addEventListener("click", () => showDeck("overview"));
  $(".brand-mark").addEventListener("click", showCover);
  $$(".nav-pill").forEach((button) => {
    button.addEventListener("click", () => setSlide(button.dataset.slide));
  });
  $$(".metric-tab").forEach((button) => {
    button.addEventListener("click", () => {
      activeRanking = button.dataset.ranking;
      $$(".metric-tab").forEach((node) => node.classList.toggle("is-active", node === button));
      renderRanking();
    });
  });
  $("#districtSearch").addEventListener("input", (event) => {
    districtSearchText = event.target.value.trim().toLowerCase();
    renderDistrictTable();
  });
  ["globalSearch", "globalDistrict", "globalCategory", "globalSort"].forEach((id) => {
    $(`#${id}`).addEventListener("input", () => {
      globalPage = 1;
      renderGlobalTable();
    });
  });
  $("#prevPage").addEventListener("click", () => {
    globalPage = Math.max(1, globalPage - 1);
    renderGlobalTable();
  });
  $("#nextPage").addEventListener("click", () => {
    globalPage += 1;
    renderGlobalTable();
  });
}

function renderCover() {
  const s = DATA.summary;
  $("#coverMetrics").innerHTML = [
    metricTile("终端总数", fmt(s.terminalCount), "覆盖 14 个区县"),
    metricTile("开瓶抽奖量", fmt(s.openingQty), `${fmt(s.openingPeople)} 人参与`),
    metricTile("进货件数", fmt(s.purchaseCases), `${fmt(s.purchaseTerminals)} 个终端有进货`),
    metricTile("开瓶覆盖", pct(s.openingTerminals, s.terminalCount), `${fmt(s.openingTerminals)} 个终端有开瓶`),
  ].join("");
  $("#headerStat").textContent = `${fmt(s.terminalCount)} 个终端 · ${fmt(s.openingQty)} 开瓶抽奖量`;
}

function renderOverview() {
  const s = DATA.summary;
  $("#overviewKpis").innerHTML = [
    kpiCard("终端总数", fmt(s.terminalCount), "唐山全市"),
    kpiCard("有开瓶终端", fmt(s.openingTerminals), pct(s.openingTerminals, s.terminalCount)),
    kpiCard("有进货终端", fmt(s.purchaseTerminals), pct(s.purchaseTerminals, s.terminalCount)),
    kpiCard("进货件数", fmt(s.purchaseCases), `进货金额 ${fmt(s.purchaseAmount, 1)}`),
    kpiCard("开瓶抽奖量", fmt(s.openingQty), `开瓶人数 ${fmt(s.openingPeople)}`),
  ].join("");

  const total = s.terminalCount;
  let cursor = 0;
  const segments = Object.entries(s.categoryCounts).map(([name, value]) => {
    const start = cursor;
    const end = cursor + value / total;
    cursor = end;
    return `${colors[name]} ${start}turn ${end}turn`;
  });
  $("#categoryDonut").style.background = `conic-gradient(${segments.join(",")})`;
  $("#categoryDonut").dataset.total = fmt(total);
  $("#categoryTotal").textContent = `${fmt(total)} 个终端`;
  $("#categoryLegend").innerHTML = Object.entries(s.categoryCounts)
    .map(([name, value]) => `
      <div class="legend-row">
        <span class="legend-dot" style="background:${colors[name]}"></span>
        <span>${name}</span>
        <span class="legend-value">${fmt(value)} · ${pct(value, total)}</span>
      </div>
    `)
    .join("");

  const hot = [...DATA.districts].sort((a, b) => b.openingQty - a.openingQty).slice(0, 8);
  $("#hotDistrictChart").innerHTML = barRows(hot, "openingQty");
}

function renderDistricts() {
  const byTerminals = [...DATA.districts].sort((a, b) => b.terminalCount - a.terminalCount);
  $("#districtTerminalChart").innerHTML = barRows(byTerminals, "terminalCount");
  $("#districtCoverage").innerHTML = byTerminals
    .map((item) => {
      const purchase = (item.purchaseTerminals / item.terminalCount) * 100;
      const opening = (item.openingTerminals / item.terminalCount) * 100;
      return `
        <div class="coverage-row">
          <span class="bar-name" title="${item.name}">${item.name}</span>
          <span class="coverage-bars">
            <span class="coverage-track"><span class="coverage-fill purchase" style="display:block;width:${purchase}%"></span></span>
            <span class="coverage-track"><span class="coverage-fill opening" style="display:block;width:${opening}%"></span></span>
          </span>
          <span class="coverage-values">进 ${pct(item.purchaseTerminals, item.terminalCount)}<br>开 ${pct(item.openingTerminals, item.terminalCount)}</span>
        </div>
      `;
    })
    .join("");
}

function rankingConfig() {
  if (activeRanking === "opening") {
    return {
      title: "开瓶抽奖量 TOP 15",
      label: "开瓶抽奖量",
      key: "openingQty",
      list: DATA.topOpening,
    };
  }
  if (activeRanking === "people") {
    return {
      title: "开瓶人数 TOP 15",
      label: "开瓶人数",
      key: "openingPeople",
      list: DATA.topPeople,
    };
  }
  return {
    title: "进货件数 TOP 15",
    label: "进货件数",
    key: "purchaseCases",
    list: DATA.topPurchase,
  };
}

function renderRanking() {
  const config = rankingConfig();
  $("#rankingTitle").textContent = config.title;
  $("#rankingUnit").textContent = config.label;
  $("#rankingList").innerHTML = config.list
    .slice(0, 15)
    .map((record, index) => `
      <div class="rank-item">
        <span class="rank-number">${index + 1}</span>
        <span class="rank-main">
          <strong title="${record.name}">${record.name}</strong>
          <span>${record.district} · ${record.category}</span>
        </span>
        <span class="rank-score">${fmt(record[config.key])}</span>
      </div>
    `)
    .join("");
  const chart = [...DATA.districts].sort((a, b) => b[config.key] - a[config.key]);
  $("#rankingDistrictLabel").textContent = config.label;
  $("#rankingDistrictChart").innerHTML = barRows(chart, config.key);
}

function renderDistrictSelector() {
  $("#districtSelector").innerHTML = DATA.districts
    .map((item) => `
      <button class="district-chip ${item.name === activeDistrict ? "is-active" : ""}" type="button" data-district="${item.name}">
        ${item.name}
      </button>
    `)
    .join("");
  $$(".district-chip").forEach((button) => {
    button.addEventListener("click", () => {
      activeDistrict = button.dataset.district;
      districtSearchText = "";
      $("#districtSearch").value = "";
      renderDistrictDetail();
    });
  });
}

function getActiveDistrict() {
  return DATA.districts.find((item) => item.name === activeDistrict) || DATA.districts[0];
}

function renderDistrictDetail() {
  renderDistrictSelector();
  const district = getActiveDistrict();
  $("#detailTitle").textContent = `${district.name}终端明细`;
  $("#detailKpis").innerHTML = [
    miniKpi("终端数", fmt(district.terminalCount)),
    miniKpi("开瓶抽奖量", fmt(district.openingQty)),
    miniKpi("进货件数", fmt(district.purchaseCases)),
    miniKpi("开瓶人数", fmt(district.openingPeople)),
  ].join("");
  $("#detailTotal").textContent = `${fmt(district.terminalCount)} 个`;

  const stackItems = Object.entries(district.classCounts).filter(([, value]) => value > 0);
  $("#detailStack").innerHTML = `
    <div class="stack-bar">
      ${stackItems
        .map(([name, value]) => `<span style="width:${(value / district.terminalCount) * 100}%;background:${colors[name]}"></span>`)
        .join("")}
    </div>
    <div class="stack-legend">
      ${stackItems
        .map(([name, value]) => `
          <div class="stack-segment">
            <span class="legend-dot" style="background:${colors[name]}"></span>
            <span>${name}</span>
            <strong>${fmt(value)} · ${pct(value, district.terminalCount)}</strong>
          </div>
        `)
        .join("")}
    </div>
  `;
  renderDistrictTable();
}

function renderDistrictTable() {
  const district = getActiveDistrict();
  const records = DATA.records
    .filter((item) => item.district === district.name)
    .filter((item) => {
      if (!districtSearchText) return true;
      return `${item.name} ${item.id}`.toLowerCase().includes(districtSearchText);
    })
    .sort((a, b) => b.openingQty - a.openingQty || b.purchaseCases - a.purchaseCases || b.openingPeople - a.openingPeople);
  $("#districtTableTitle").textContent = `${district.name}终端`;
  $("#districtTableCount").textContent = `${fmt(records.length)} 条`;
  $("#districtTableBody").innerHTML = records.map((record) => terminalRow(record)).join("");
}

function initGlobalFilters() {
  $("#globalDistrict").innerHTML = `<option value="">全部区县</option>${DATA.districts
    .map((district) => `<option value="${district.name}">${district.name}</option>`)
    .join("")}`;
  const categories = Object.keys(DATA.summary.categoryCounts);
  $("#globalCategory").innerHTML = `<option value="">全部分类</option>${categories
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("")}`;
}

function filteredGlobalRecords() {
  const q = $("#globalSearch").value.trim().toLowerCase();
  const district = $("#globalDistrict").value;
  const category = $("#globalCategory").value;
  const sort = $("#globalSort").value;
  const records = DATA.records
    .filter((item) => !district || item.district === district)
    .filter((item) => !category || item.category === category)
    .filter((item) => {
      if (!q) return true;
      return `${item.name} ${item.id} ${item.district}`.toLowerCase().includes(q);
    });

  records.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name, "zh-CN");
    return b[sort] - a[sort] || b.openingQty - a.openingQty || b.purchaseCases - a.purchaseCases;
  });
  return records;
}

function renderGlobalTable() {
  const records = filteredGlobalRecords();
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize));
  globalPage = Math.min(globalPage, pageCount);
  const start = (globalPage - 1) * pageSize;
  const pageRows = records.slice(start, start + pageSize);
  $("#globalCount").textContent = `共 ${fmt(records.length)} 个终端`;
  $("#pageInfo").textContent = `${globalPage} / ${pageCount}`;
  $("#prevPage").disabled = globalPage <= 1;
  $("#nextPage").disabled = globalPage >= pageCount;
  $("#globalTableBody").innerHTML = pageRows.map((record) => terminalRow(record, true)).join("");
}

function initRoute() {
  const hash = location.hash.replace("#", "");
  if (slideIds.includes(hash)) {
    showDeck(hash);
  } else {
    showCover();
  }
}

function boot() {
  initShell();
  initGlobalFilters();
  renderCover();
  renderOverview();
  renderDistricts();
  renderRanking();
  renderDistrictDetail();
  renderGlobalTable();
  window.addEventListener("hashchange", () => {
    const hash = location.hash.replace("#", "");
    if (hash === "cover" || !hash) {
      showCover();
      return;
    }
    if (slideIds.includes(hash)) {
      if (!$("#deck").classList.contains("is-visible")) {
        showDeck(hash);
      } else {
        setSlide(hash);
      }
    }
  });
  initRoute();
}

boot();
