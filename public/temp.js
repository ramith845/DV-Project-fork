/* ═══════════════════════════════════════════════════════════════════════
   viz.js  —  Nuclear Grid Reliability · Scrollytelling Visualization
   Data source: EIA Bulk Export (clean_capacity_factors.json)
   D3 v7
   ═══════════════════════════════════════════════════════════════════════ */

// ── Constants & palette ─────────────────────────────────────────────────
const COLOR = {
  Nuclear: "#FFB800",
  Wind: "#4ECDC4",
  "Solar PV": "#FF6B6B",
  Coal: "#8899AA",
  "Natural Gas CC": "#A78BFA",
};

const HOURS_PER_YEAR = 8760;

// ── State ────────────────────────────────────────────────────────────────
let currentStep = 0;
let data = null; // cleaned JSON
let tooltip = null;

// ── Load data & boot ─────────────────────────────────────────────────────
d3.json("clean_capacity_factors.json")
  .then((raw) => {
    data = processData(raw);
    buildTooltip();
    buildLegend();
    initScrolly();
    animateHeroStats();
    renderStep(1); // draw first chart immediately
  })
  .catch((err) => {
    console.error("Could not load clean_capacity_factors.json", err);
    document.getElementById("viz-container").innerHTML =
      `<p style="color:#FF6B6B;font-family:var(--font-mono);padding:2rem;font-size:.8rem;">
      ⚠ Could not load data file.<br/>
      Make sure clean_capacity_factors.json is in the same folder.
    </p>`;
  });

// ── Data processing ──────────────────────────────────────────────────────
function processData(raw) {
  const series = raw.series;
  const years = raw.years;

  // Build tidy array: [{source, year, value}]
  const tidy = [];
  for (const [source, info] of Object.entries(series)) {
    const label = source.replace(" (monthly→annual)", "");
    for (const [year, value] of Object.entries(info.data)) {
      if (value !== null && value !== "") {
        tidy.push({ source: label, year: +year, value: +value });
      }
    }
  }

  // 2024 snapshot for bar chart
  const latest = tidy
    .filter((d) => d.year === 2024)
    .sort((a, b) => b.value - a.value);

  // Hours per year
  const hours = latest.map((d) => ({
    source: d.source,
    value: d.value,
    hours: Math.round((d.value / 100) * HOURS_PER_YEAR),
  }));

  return { tidy, latest, hours, years };
}

// ── Tooltip ──────────────────────────────────────────────────────────────
function buildTooltip() {
  tooltip = d3
    .select("#viz-container")
    .append("div")
    .attr("class", "chart-tooltip")
    .style("opacity", 0)
    .style("position", "absolute");
}

function showTooltip(html, event) {
  const container = document
    .getElementById("viz-container")
    .getBoundingClientRect();
  const x = event.clientX - container.left + 12;
  const y = event.clientY - container.top - 10;
  tooltip
    .html(html)
    .style("left", x + "px")
    .style("top", y + "px")
    .style("opacity", 1);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

// ── Legend ───────────────────────────────────────────────────────────────
function buildLegend() {
  const legend = document.getElementById("chart-legend");
  const sources = Object.keys(COLOR);
  legend.innerHTML = sources
    .map(
      (s) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${COLOR[s]}"></div>
      <span>${s}</span>
    </div>
  `,
    )
    .join("");
}

// ── Hero stat counter ─────────────────────────────────────────────────────
function animateHeroStats() {
  document.querySelectorAll(".stat-value").forEach((el) => {
    const target = +el.dataset.target;
    let start = null;
    const duration = 1800;
    function step(ts) {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * ease).toFixed(1);
      if (p < 1) requestAnimationFrame(step);
    }
    // Delay slightly so page renders first
    setTimeout(() => requestAnimationFrame(step), 400);
  });
}

// ── Scrollytelling engine ────────────────────────────────────────────────
function initScrolly() {
  const steps = document.querySelectorAll(".step");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const step = +entry.target.dataset.step;
          steps.forEach((s) => s.classList.remove("is-active"));
          entry.target.classList.add("is-active");
          if (step !== currentStep) {
            currentStep = step;
            renderStep(step);
          }
        }
      });
    },
    {
      root: null,
      rootMargin: "-30% 0px -30% 0px",
      threshold: 0,
    },
  );

  steps.forEach((s) => observer.observe(s));
}

// ── Chart dispatcher ─────────────────────────────────────────────────────
function renderStep(step) {
  if (!data) return;

  const container = document.getElementById("viz-container");
  const titleEl = document.getElementById("chart-title");
  const stepLbl = document.getElementById("chart-step-label");
  const subEl = document.getElementById("chart-subtitle");

  // Cancel any running canvas animation from step 3
  const vc = document.getElementById("viz-container");
  if (vc._cancelHoursAnim) {
    vc._cancelHoursAnim();
    vc._cancelHoursAnim = null;
  }

  // Clear previous chart (SVG + canvas)
  d3.select("#viz-container svg").remove();
  const oldCanvas = vc.querySelector("canvas");
  if (oldCanvas) oldCanvas.remove();
  if (tooltip) tooltip.style("opacity", 0);

  const labels = [
    null,
    {
      title: "2024 Capacity Factors",
      sub: "U.S. Energy Information Administration · Annual Data",
    },
    {
      title: "2008 – 2024 Trend",
      sub: "Annual capacity factor by energy source · EIA Bulk Export",
    },
    {
      title: "Reliable Hours / Year",
      sub: "Capacity Factor × 8,760 hrs · EIA 2024",
    },
  ];

  stepLbl.textContent = `Step ${step} of 3`;
  titleEl.textContent = labels[step].title;
  subEl.textContent = labels[step].sub;

  const w = container.clientWidth;
  const h = container.clientHeight;

  if (step === 1) drawBarChart(w, h);
  if (step === 2) drawLineChart(w, h);
  if (step === 3) drawHoursGrid(w, h);
}

// ═══════════════════════════════════════════════════════════════════════
// STEP 1 — Horizontal Bar Chart
// ═══════════════════════════════════════════════════════════════════════
function drawBarChart(W, H) {
  const margin = { top: 20, right: 90, bottom: 20, left: 110 };
  const width = W - margin.left - margin.right;
  const height = H - margin.top - margin.bottom;

  const svg = d3
    .select("#viz-container")
    .append("svg")
    .attr("width", W)
    .attr("height", H);

  const g = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const sources = data.latest.map((d) => d.source);
  const maxVal = 100;

  const y = d3.scaleBand().domain(sources).range([0, height]).padding(0.35);

  const x = d3.scaleLinear().domain([0, maxVal]).range([0, width]);

  // Grid lines
  [25, 50, 75, 100].forEach((v) => {
    g.append("line")
      .attr("class", "grid-line")
      .attr("x1", x(v))
      .attr("x2", x(v))
      .attr("y1", 0)
      .attr("y2", height);

    g.append("text")
      .attr("class", "axis-tick-text")
      .attr("x", x(v))
      .attr("y", height + 16)
      .attr("text-anchor", "middle")
      .text(`${v}%`);
  });

  // Background bars (track)
  g.selectAll(".bar-bg")
    .data(data.latest)
    .join("rect")
    .attr("class", "bar-bg")
    .attr("x", 0)
    .attr("y", (d) => y(d.source))
    .attr("width", width)
    .attr("height", y.bandwidth())
    .attr("rx", 3);

  // Foreground bars (animated)
  const bars = g
    .selectAll(".bar-fill")
    .data(data.latest)
    .join("rect")
    .attr("class", "bar-fill")
    .attr("x", 0)
    .attr("y", (d) => y(d.source))
    .attr("width", 0)
    .attr("height", y.bandwidth())
    .attr("rx", 3)
    .attr("fill", (d) => COLOR[d.source] || "#fff")
    .attr("opacity", (d) => (d.source === "Nuclear" ? 1 : 0.65));

  // Special glow on nuclear bar
  bars
    .filter((d) => d.source === "Nuclear")
    .attr("filter", "url(#nuclear-glow)");

  // Define glow filter
  const defs = svg.append("defs");
  const filter = defs.append("filter").attr("id", "nuclear-glow");
  filter
    .append("feGaussianBlur")
    .attr("stdDeviation", "3")
    .attr("result", "blur");
  const merge = filter.append("feMerge");
  merge.append("feMergeNode").attr("in", "blur");
  merge.append("feMergeNode").attr("in", "SourceGraphic");

  bars
    .transition()
    .duration(900)
    .delay((d, i) => i * 120)
    .ease(d3.easeCubicOut)
    .attr("width", (d) => x(d.value));

  // Source labels (left axis)
  g.selectAll(".bar-label-name")
    .data(data.latest)
    .join("text")
    .attr("class", "bar-label-name")
    .attr("x", -10)
    .attr("y", (d) => y(d.source) + y.bandwidth() / 2 + 1)
    .attr("dy", "0.35em")
    .attr("text-anchor", "end")
    .style("fill", (d) => (d.source === "Nuclear" ? COLOR["Nuclear"] : null))
    .style("font-weight", (d) => (d.source === "Nuclear" ? "500" : "300"))
    .text((d) => d.source);

  // Value labels (right of bar)
  const valueLabels = g
    .selectAll(".bar-label-value")
    .data(data.latest)
    .join("text")
    .attr("class", "bar-label-value")
    .attr("x", 4)
    .attr("y", (d) => y(d.source) + y.bandwidth() / 2)
    .attr("dy", "0.35em")
    .attr("opacity", 0)
    .attr("fill", (d) => COLOR[d.source] || "#fff");

  bars
    .on("mouseover", (event, d) => {
      showTooltip(
        `<strong style="color:${COLOR[d.source]}">${d.source}</strong><br/>
       Capacity Factor: <strong>${d.value}%</strong><br/>
       Hours/year: ~${Math.round((d.value / 100) * 8760).toLocaleString()}`,
        event,
      );
    })
    .on("mousemove", (event, d) => {
      showTooltip(
        `<strong style="color:${COLOR[d.source]}">${d.source}</strong><br/>
       Capacity Factor: <strong>${d.value}%</strong><br/>
       Hours/year: ~${Math.round((d.value / 100) * 8760).toLocaleString()}`,
        event,
      );
    })
    .on("mouseleave", hideTooltip);

  // Animate value labels appearing after bars
  setTimeout(() => {
    g.selectAll(".bar-label-value")
      .data(data.latest)
      .join("text")
      .attr("class", "bar-label-value")
      .attr("x", (d) => x(d.value) + 8)
      .attr("y", (d) => y(d.source) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("fill", (d) => COLOR[d.source] || "#fff")
      .style("font-size", "16px")
      .text((d) => `${d.value}%`)
      .attr("opacity", 0)
      .transition()
      .duration(400)
      .attr("opacity", 1);
  }, 1200);

  // "vs renewables" annotation for nuclear bar
  setTimeout(() => {
    const nuclearD = data.latest.find((d) => d.source === "Nuclear");
    if (!nuclearD) return;

    const annoY = y(nuclearD.source) + y.bandwidth() / 2;
    g.append("text")
      .attr("x", x(nuclearD.value) / 2)
      .attr("y", annoY)
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      .attr("fill", "#080c14")
      .style("font-family", "var(--font-mono)")
      .style("font-size", "9px")
      .style("letter-spacing", "0.1em")
      .style("text-transform", "uppercase")
      .style("font-weight", "500")
      .attr("opacity", 0)
      .text("↑ 4× solar capacity factor")
      .transition()
      .delay(200)
      .duration(500)
      .attr("opacity", 0.85);
  }, 1600);
}

// ═══════════════════════════════════════════════════════════════════════
// STEP 2 — Multi-line Trend Chart (2008–2024)
// ═══════════════════════════════════════════════════════════════════════
function drawLineChart(W, H) {
  const margin = { top: 20, right: 70, bottom: 40, left: 55 };
  const width = W - margin.left - margin.right;
  const height = H - margin.top - margin.bottom;

  const svg = d3
    .select("#viz-container")
    .append("svg")
    .attr("width", W)
    .attr("height", H);

  const g = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  // Group tidy data by source
  const nested = d3.group(data.tidy, (d) => d.source);

  const allYears = [...new Set(data.tidy.map((d) => d.year))].sort(
    d3.ascending,
  );

  const x = d3.scaleLinear().domain(d3.extent(allYears)).range([0, width]);

  const y = d3.scaleLinear().domain([0, 100]).range([height, 0]);

  // Grid lines
  [25, 50, 75, 100].forEach((v) => {
    g.append("line")
      .attr("class", "grid-line")
      .attr("x1", 0)
      .attr("x2", width)
      .attr("y1", y(v))
      .attr("y2", y(v));

    g.append("text")
      .attr("class", "axis-tick-text")
      .attr("x", -8)
      .attr("y", y(v))
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .text(`${v}%`);
  });

  // X axis ticks
  const xTicks = allYears.filter(
    (yr) => yr % 4 === 0 || yr === 2024 || yr === 2008,
  );
  xTicks.forEach((yr) => {
    g.append("text")
      .attr("class", "axis-tick-text")
      .attr("x", x(yr))
      .attr("y", height + 20)
      .attr("text-anchor", "middle")
      .text(yr);
  });

  // Baseline axis
  g.append("line")
    .attr("class", "axis-line")
    .attr("x1", 0)
    .attr("x2", width)
    .attr("y1", height)
    .attr("y2", height);

  // Nuclear stability band (±5%)
  const nuclearData = nested.get("Nuclear");
  if (nuclearData) {
    const nucAvg = d3.mean(nuclearData, (d) => d.value);
    g.append("rect")
      .attr("x", 0)
      .attr("y", y(nucAvg + 5))
      .attr("width", width)
      .attr("height", y(nucAvg - 5) - y(nucAvg + 5))
      .attr("fill", "rgba(255,184,0,0.05)")
      .attr("rx", 2);

    g.append("text")
      .attr("x", width + 5)
      .attr("y", y(nucAvg))
      .attr("dy", "0.35em")
      .style("font-family", "var(--font-mono)")
      .style("font-size", "9px")
      .style("fill", "rgba(255,184,0,0.5)")
      .style("letter-spacing", "0.06em")
      .text("stable zone");
  }

  // Line generator
  const lineGen = d3
    .line()
    .x((d) => x(d.year))
    .y((d) => y(d.value))
    .curve(d3.curveMonotoneX)
    .defined((d) => d.value !== null);

  // Draw each source line with animation
  const sources = [...nested.keys()].sort(
    (a, b) => (a === "Nuclear" ? 1 : 0) - (b === "Nuclear" ? 1 : 0),
  );

  sources.forEach((source, i) => {
    const seriesData = nested
      .get(source)
      .filter((d) => d.value !== null)
      .sort((a, b) => a.year - b.year);

    const isNuclear = source === "Nuclear";
    const color = COLOR[source] || "#fff";

    const path = g
      .append("path")
      .datum(seriesData)
      .attr("class", `line-path ${isNuclear ? "nuclear" : ""}`)
      .attr("stroke", color)
      .attr("opacity", isNuclear ? 1 : 0.55)
      .attr("d", lineGen);

    // Animate path drawing
    const len = path.node().getTotalLength();
    path
      .attr("stroke-dasharray", `${len} ${len}`)
      .attr("stroke-dashoffset", len)
      .transition()
      .duration(1200)
      .delay(i * 120)
      .ease(d3.easeLinear)
      .attr("stroke-dashoffset", 0);

    // End label
    const lastPoint = seriesData[seriesData.length - 1];
    if (lastPoint) {
      g.append("text")
        .attr("x", x(lastPoint.year) + 6)
        .attr("y", y(lastPoint.value))
        .attr("dy", "0.35em")
        .style("font-family", "var(--font-mono)")
        .style("font-size", isNuclear ? "11px" : "9px")
        .style("fill", color)
        .style("font-weight", isNuclear ? "500" : "300")
        .style("letter-spacing", "0.04em")
        .attr("opacity", 0)
        .text(source === "Natural Gas CC" ? "Gas CC" : source)
        .transition()
        .delay(1400 + i * 80)
        .duration(400)
        .attr("opacity", 1);
    }

    // Interactive dots (only show on hover)
    const dotGroup = g.append("g").attr("class", "dot-group");

    dotGroup
      .selectAll("circle")
      .data(seriesData)
      .join("circle")
      .attr("class", "line-dot")
      .attr("cx", (d) => x(d.year))
      .attr("cy", (d) => y(d.value))
      .attr("r", isNuclear ? 3 : 2)
      .attr("fill", color)
      .attr("opacity", 0)
      .on("mouseover", (event, d) => {
        d3.select(event.target).attr("r", 5).attr("opacity", 1);
        showTooltip(
          `<strong style="color:${color}">${source}</strong><br/>
           ${d.year}: <strong>${d.value}%</strong>`,
          event,
        );
      })
      .on("mouseleave", (event) => {
        d3.select(event.target)
          .attr("r", isNuclear ? 3 : 2)
          .attr("opacity", 0);
        hideTooltip();
      });

    // Hover region per line (wide invisible stroke)
    g.append("path")
      .datum(seriesData)
      .attr("d", lineGen)
      .attr("fill", "none")
      .attr("stroke", "transparent")
      .attr("stroke-width", 12)
      .on("mouseover", () => {
        dotGroup.selectAll("circle").attr("opacity", 0.6);
      })
      .on("mouseleave", () => {
        dotGroup.selectAll("circle").attr("opacity", 0);
        hideTooltip();
      });
  });

  // Annotate the nuclear flatness
  setTimeout(() => {
    const nuclearData2 = (nested.get("Nuclear") || [])
      .filter((d) => d.value !== null)
      .sort((a, b) => a.year - b.year);
    if (nuclearData2.length < 2) return;

    const first = nuclearData2[0];
    const last = nuclearData2[nuclearData2.length - 1];

    g.append("line")
      .attr("x1", x(first.year))
      .attr("x2", x(last.year))
      .attr("y1", y(first.value) - 18)
      .attr("y2", y(last.value) - 18)
      .attr("stroke", "rgba(255,184,0,0.3)")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "4,3");

    g.append("text")
      .attr("x", x(first.year + (last.year - first.year) / 2))
      .attr("y", y(first.value) - 26)
      .attr("text-anchor", "middle")
      .style("font-family", "var(--font-mono)")
      .style("font-size", "9px")
      .style("fill", "rgba(255,184,0,0.6)")
      .style("letter-spacing", "0.1em")
      .text("≈ FLAT OVER 17 YEARS");
  }, 1600);
}

// ═══════════════════════════════════════════════════════════════════════
// STEP 3 — Hours Grid (Canvas-based for performance)
// Replaces SVG rects with a single <canvas> element.
// Labels are rendered on a thin SVG overlay so fonts stay crisp.
// ═══════════════════════════════════════════════════════════════════════
function drawHoursGrid(W, H) {
  const TOTAL_HOURS = HOURS_PER_YEAR; // 8760
  const COLS = 120; // cells per row
  const CELL_GAP = 1; // px gap between cells
  const LABEL_H = 38; // px reserved above each grid for text
  const ROW_GAP = 14; // px gap between source rows

  const margin = { top: 20, right: 20, bottom: 10, left: 20 };
  const width = W - margin.left - margin.right;
  const height = H - margin.top - margin.bottom;

  const sources = [...data.hours].sort((a, b) => b.hours - a.hours);
  const nSrc = sources.length;

  // Cell dimensions derived from available space
  const totalRowH = (height - (nSrc - 1) * ROW_GAP) / nSrc;
  const gridH = totalRowH - LABEL_H;
  const ROWS = Math.ceil(TOTAL_HOURS / COLS);
  const cellW = (width - (COLS - 1) * CELL_GAP) / COLS;
  const cellH = (gridH - (ROWS - 1) * CELL_GAP) / ROWS;

  const container = document.getElementById("viz-container");

  // ── Canvas (pixel rendering) ──────────────────────────────────────
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  canvas.style.position = "absolute";
  canvas.style.top = "0";
  canvas.style.left = "0";
  container.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  // ── SVG overlay (labels only) ─────────────────────────────────────
  const svg = d3
    .select(container)
    .append("svg")
    .attr("width", W)
    .attr("height", H)
    .style("position", "absolute")
    .style("top", "0")
    .style("left", "0")
    .style("pointer-events", "none"); // let mouse events pass to canvas

  // ── Pre-compute row layout ────────────────────────────────────────
  const rowMeta = sources.map((src, si) => {
    const topY = margin.top + si * (totalRowH + ROW_GAP);
    const gridY = topY + LABEL_H;
    return { src, si, topY, gridY };
  });

  // ── Draw labels via SVG ───────────────────────────────────────────
  rowMeta.forEach(({ src, topY }) => {
    const color = COLOR[src.source] || "#fff";
    const isNuclear = src.source === "Nuclear";
    const label = src.source === "Natural Gas CC" ? "Natural Gas" : src.source;

    svg
      .append("text")
      .attr("x", margin.left)
      .attr("y", topY + 14)
      .style("font-family", "'Bebas Neue', sans-serif")
      .style("font-size", isNuclear ? "15px" : "13px")
      .style("fill", color)
      .style("letter-spacing", "0.06em")
      .style("opacity", isNuclear ? 1 : 0.85)
      .text(label);

    svg
      .append("text")
      .attr("x", margin.left)
      .attr("y", topY + 30)
      .style("font-family", "'DM Mono', monospace")
      .style("font-size", "9px")
      .style("fill", color)
      .style("opacity", "0.55")
      .style("letter-spacing", "0.1em")
      .text(`${src.hours.toLocaleString()} HRS  ·  ${src.value}%`);
  });

  // ── Canvas drawing helper ─────────────────────────────────────────
  // Parse hex color once per source and derive rgba strings
  function hexToRgb(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return { r, g, b };
  }

  // Draw a full grid for one source at a given progress [0..1]
  function drawSourceGrid(meta, progress) {
    const { src, gridY } = meta;
    const color = COLOR[src.source] || "#ffffff";
    const rgb = hexToRgb(color);
    const isNuclear = src.source === "Nuclear";
    const filledN = Math.round(src.hours * progress); // how many lit cells

    const filledColor = isNuclear
      ? `rgba(${rgb.r},${rgb.g},${rgb.b},1)`
      : `rgba(${rgb.r},${rgb.g},${rgb.b},0.7)`;
    const emptyColor = "rgba(255,255,255,0.04)";

    for (let i = 0; i < TOTAL_HOURS; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const px = margin.left + col * (cellW + CELL_GAP);
      const py = gridY + row * (cellH + CELL_GAP);

      ctx.fillStyle = i < filledN ? filledColor : emptyColor;
      ctx.beginPath();
      ctx.roundRect(px, py, cellW, cellH, 1);
      ctx.fill();
    }
  }

  // ── Animate with requestAnimationFrame ───────────────────────────
  // Each source fills up sequentially with a staggered offset.
  const ANIM_DURATION = 700; // ms per source
  const STAGGER = 120; // ms between sources starting
  let animStart = null;
  let animHandle = null;

  function animate(ts) {
    if (!animStart) animStart = ts;
    const elapsed = ts - animStart;

    ctx.clearRect(0, 0, W, H);

    let allDone = true;

    rowMeta.forEach((meta, si) => {
      const srcStart = si * STAGGER;
      const srcElapsed = Math.max(0, elapsed - srcStart);
      const progress = Math.min(srcElapsed / ANIM_DURATION, 1);
      if (progress < 1) allDone = false;
      drawSourceGrid(meta, progress);
    });

    if (!allDone) {
      animHandle = requestAnimationFrame(animate);
    } else {
      // Final full draw — add nuclear glow via shadow
      ctx.clearRect(0, 0, W, H);
      rowMeta.forEach((meta) => {
        const isNuclear = meta.src.source === "Nuclear";
        if (isNuclear) {
          ctx.shadowColor = "rgba(255,184,0,0.45)";
          ctx.shadowBlur = 4;
        } else {
          ctx.shadowBlur = 0;
        }
        drawSourceGrid(meta, 1);
      });
      ctx.shadowBlur = 0;

      // Show annotation after animation completes
      showGridAnnotation(svg, rowMeta, margin);
    }
  }

  animHandle = requestAnimationFrame(animate);

  // ── Mouse interaction (canvas hit-test) ─────────────────────────
  // Re-enable pointer events on canvas for tooltip
  canvas.style.pointerEvents = "auto";

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let hit = null;
    rowMeta.forEach(({ src, gridY }) => {
      for (let i = 0; i < TOTAL_HOURS; i++) {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const px = margin.left + col * (cellW + CELL_GAP);
        const py = gridY + row * (cellH + CELL_GAP);
        if (mx >= px && mx <= px + cellW && my >= py && my <= py + cellH) {
          hit = { src, i, filled: i < src.hours };
          break;
        }
      }
    });

    if (hit) {
      const color = COLOR[hit.src.source] || "#fff";
      const label =
        hit.src.source === "Natural Gas CC" ? "Natural Gas" : hit.src.source;
      showTooltip(
        `<strong style="color:${color}">${label}</strong><br/>
         Hour ${(hit.i + 1).toLocaleString()} of ${TOTAL_HOURS.toLocaleString()}<br/>
         ${hit.filled ? "⚡ Producing power" : "— No output"}`,
        e,
      );
    } else {
      hideTooltip();
    }
  });

  canvas.addEventListener("mouseleave", hideTooltip);

  // Cleanup: cancel animation if step changes before it finishes
  container._cancelHoursAnim = () => {
    if (animHandle) cancelAnimationFrame(animHandle);
  };
}

// ── Grid annotation (solar dark-hours label) ──────────────────────────
function showGridAnnotation(svg, rowMeta, margin) {
  const solarMeta = rowMeta.find((m) => m.src.source === "Solar PV");
  if (!solarMeta) return;

  const W = +svg.attr("width");

  svg
    .append("text")
    .attr("x", W - margin.right)
    .attr("y", solarMeta.gridY + 14)
    .attr("text-anchor", "end")
    .style("font-family", "'DM Mono', monospace")
    .style("font-size", "9px")
    .style("fill", "rgba(255,107,107,0.65)")
    .style("letter-spacing", "0.12em")
    .style("pointer-events", "none")
    .attr("opacity", 0)
    .text("← DARK HOURS: no output")
    .transition()
    .duration(500)
    .attr("opacity", 1);
}
