/* ═══════════════════════════════════════════════════════════════════
   viz.js — Nuclear Grid Reliability · Custom D3 Visualizations
   Step 1: Radial Gauge Cluster
   Step 2: Stability Stream (horizon-area hybrid)
   Step 3: Concentric Clock Rings (canvas)
   ═══════════════════════════════════════════════════════════════════ */

const COLOR = {
  Nuclear: "#FFB800",
  "Natural Gas CC": "#A78BFA",
  Coal: "#8899AA",
  Wind: "#4ECDC4",
  "Solar PV": "#FF6B6B",
};

const HOURS_PER_YEAR = 8760;
const NUCLEAR_AMBER = "#FFB800";

let currentStep = 0;
let DATA = null;
let tip = null;
let _rafCancel = null; // cancel handle for canvas RAF

// ── Boot ────────────────────────────────────────────────────────────
d3.json("clean_capacity_factors.json")
  .then((raw) => {
    DATA = cook(raw);
    buildTip();
    buildLegend();
    bootHero();
    initScrolly();
    renderStep(1);
  })
  .catch(() => {
    document.getElementById("viz-body").innerHTML =
      `<p style="color:#FF6B6B;font-family:'DM Mono',monospace;padding:2rem;font-size:.75rem;position:absolute;">
      ⚠ clean_capacity_factors.json not found in this folder.</p>`;
  });

// ── Data cooking ─────────────────────────────────────────────────────
function cook(raw) {
  const tidy = [];
  for (const [src, info] of Object.entries(raw.series)) {
    const label = src.replace(" (monthly→annual)", "").trim();
    for (const [yr, val] of Object.entries(info.data)) {
      if (val !== null && val !== "" && !isNaN(+val))
        tidy.push({ source: label, year: +yr, value: +val });
    }
  }

  const latest = tidy
    .filter((d) => d.year === 2024)
    .sort((a, b) => b.value - a.value);

  const hours = latest.map((d) => ({
    source: d.source,
    value: d.value,
    hours: Math.round((d.value / 100) * HOURS_PER_YEAR),
    dark: HOURS_PER_YEAR - Math.round((d.value / 100) * HOURS_PER_YEAR),
  }));

  // Per-source stats for step 2 deviation streams
  const bySource = d3.group(tidy, (d) => d.source);
  const streamData = [];
  for (const [src, vals] of bySource) {
    const avg = d3.mean(vals, (v) => v.value);
    const sorted = vals.sort((a, b) => a.year - b.year);
    streamData.push({ source: src, avg, values: sorted });
  }

  return { tidy, latest, hours, streamData };
}

// ── Tooltip ──────────────────────────────────────────────────────────
function buildTip() {
  tip = d3
    .select("#viz-body")
    .append("div")
    .attr("class", "tip")
    .style("opacity", 0)
    .style("position", "absolute")
    .style("pointer-events", "none");
}

function showTip(html, e) {
  const r = document.getElementById("viz-body").getBoundingClientRect();
  tip
    .html(html)
    .style("left", e.clientX - r.left + 14 + "px")
    .style("top", e.clientY - r.top - 14 + "px")
    .style("opacity", 1);
}
function hideTip() {
  tip.style("opacity", 0);
}

// ── Legend ───────────────────────────────────────────────────────────
function buildLegend() {
  const el = document.getElementById("viz-legend");
  el.innerHTML = Object.entries(COLOR)
    .map(
      ([s, c]) => `
    <div class="leg-item">
      <div class="leg-swatch" style="background:${c}"></div>
      <span>${s === "Natural Gas CC" ? "Gas CC" : s}</span>
    </div>`,
    )
    .join("");
}

// ── Hero readout animation ────────────────────────────────────────────
function bootHero() {
  // Animate bar widths
  setTimeout(() => {
    document.querySelectorAll(".readout-bar").forEach((el) => {
      el.style.width = el.dataset.pct + "%";
    });
  }, 300);

  // Count-up numbers
  document.querySelectorAll(".readout-val").forEach((el) => {
    const target = +el.dataset.target;
    const dur = 1600;
    let t0 = null;
    function frame(ts) {
      if (!t0) t0 = ts;
      const p = Math.min((ts - t0) / dur, 1);
      const ep = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * ep).toFixed(1);
      if (p < 1) requestAnimationFrame(frame);
    }
    setTimeout(() => requestAnimationFrame(frame), 500);
  });
}

// ── Scrollytelling engine ─────────────────────────────────────────────
function initScrolly() {
  const steps = document.querySelectorAll(".step");
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          const s = +e.target.dataset.step;
          steps.forEach((el) => el.classList.remove("is-active"));
          e.target.classList.add("is-active");
          if (s !== currentStep) {
            currentStep = s;
            renderStep(s);
          }
        }
      });
    },
    { rootMargin: "-28% 0px -28% 0px" },
  );
  steps.forEach((s) => obs.observe(s));
}

// ── Step renderer ─────────────────────────────────────────────────────
function renderStep(step) {
  if (!DATA) return;

  // Kill any canvas RAF
  if (_rafCancel) {
    cancelAnimationFrame(_rafCancel);
    _rafCancel = null;
  }

  // Wipe previous viz
  const body = document.getElementById("viz-body");
  d3.selectAll("#viz-body svg, #viz-body canvas").remove();
  if (tip) tip.style("opacity", 0);

  // Rebuild tooltip in fresh body context
  buildTip();

  const labels = [
    null,
    {
      tag: "01 / 03",
      title: "Capacity at a Glance",
      src: "EIA Electric Power Monthly · 2024",
    },
    {
      tag: "02 / 03",
      title: "Stability Streams 2008–24",
      src: "EIA Bulk Data · TOTAL Annual Series",
    },
    {
      tag: "03 / 03",
      title: "Hours of Light per Year",
      src: "Capacity Factor × 8,760 hrs · EIA 2024",
    },
  ];

  document.getElementById("viz-tag").textContent = labels[step].tag;
  document.getElementById("viz-title").textContent = labels[step].title;
  document.getElementById("viz-src").textContent = labels[step].src;

  const W = body.clientWidth;
  const H = body.clientHeight;

  if (step === 1) drawGauges(W, H);
  if (step === 2) drawStreams(W, H);
  if (step === 3) drawClockRings(W, H);
}

/* ════════════════════════════════════════════════════════════════════
   STEP 1 — RADIAL GAUGE CLUSTER
   Five arc gauges arranged in a quincunx. Each arc sweeps 270°.
   Nuclear glows. All animate on entry with spring easing.
   ════════════════════════════════════════════════════════════════════ */
function drawGauges(W, H) {
  const svg = d3
    .select("#viz-body")
    .append("svg")
    .attr("width", W)
    .attr("height", H);

  const defs = svg.append("defs");

  // Glow filter for nuclear
  const glow = defs.append("filter").attr("id", "glow-nuc");
  glow.append("feGaussianBlur").attr("stdDeviation", 5).attr("result", "blur");
  const mg = glow.append("feMerge");
  mg.append("feMergeNode").attr("in", "blur");
  mg.append("feMergeNode").attr("in", "SourceGraphic");

  // Layout: 3-top, 2-bottom quincunx inside the panel
  const sources = DATA.latest; // sorted by value desc
  const n = sources.length;

  // Determine radius from available space
  const cols3R = Math.min(W / 3, H / 2) * 0.38;
  const cols2R = Math.min(W / 2, H / 2) * 0.38;
  const R = Math.min(cols3R, cols2R, 90);

  // Place 3 on top row, 2 on bottom row
  const positions = [];
  const topY = H * 0.3;
  const botY = H * 0.72;
  const topXs = [W * 0.18, W * 0.5, W * 0.82];
  const botXs = [W * 0.32, W * 0.68];
  topXs.forEach((x) => positions.push({ x, y: topY }));
  botXs.forEach((x) => positions.push({ x, y: botY }));

  const ARC_START = -Math.PI * 0.75; // -135°
  const ARC_END = Math.PI * 0.75; //  135°  → 270° sweep

  sources.forEach((d, i) => {
    if (i >= positions.length) return;
    const { x: cx, y: cy } = positions[i];
    const color = COLOR[d.source] || "#fff";
    const isNuclear = d.source === "Nuclear";
    const frac = d.value / 100;
    const arcEnd = ARC_START + frac * (ARC_END - ARC_START);
    const sw = isNuclear ? R * 0.14 : R * 0.11;

    const arcGen = d3
      .arc()
      .innerRadius(R - sw / 2)
      .outerRadius(R + sw / 2)
      .startAngle((a) => a.start)
      .endAngle((a) => a.end);

    const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

    // Tick marks at 25 / 50 / 75 / 100%
    [25, 50, 75, 100].forEach((pct) => {
      const a = ARC_START + (pct / 100) * (ARC_END - ARC_START);
      const r1 = R + sw / 2 + 4;
      const r2 = R + sw / 2 + (pct % 50 === 0 ? 10 : 6);
      g.append("line")
        .attr("class", pct % 50 === 0 ? "gauge-tick-major" : "gauge-tick")
        .attr("x1", Math.cos(a) * r1)
        .attr("y1", Math.sin(a) * r1)
        .attr("x2", Math.cos(a) * r2)
        .attr("y2", Math.sin(a) * r2);
    });

    // Track arc (background)
    g.append("path")
      .attr("class", "gauge-track")
      .attr("stroke-width", sw)
      .attr("d", arcGen({ start: ARC_START, end: ARC_END }));

    // Value arc — animated
    const arcPath = g
      .append("path")
      .attr("class", "gauge-arc")
      .attr("stroke", color)
      .attr("stroke-width", sw)
      .attr("filter", isNuclear ? "url(#glow-nuc)" : null)
      .attr("d", arcGen({ start: ARC_START, end: ARC_START })); // start collapsed

    // Interpolate arc end angle
    arcPath
      .transition()
      .duration(1000)
      .delay(i * 130)
      .ease(d3.easeCubicOut)
      .attrTween("d", () => {
        const interp = d3.interpolate(ARC_START, arcEnd);
        return (t) => arcGen({ start: ARC_START, end: interp(t) });
      });

    // Centre labels
    // Source name
    g.append("text")
      .attr("class", "gauge-label-name")
      .attr("y", R * 0.15)
      .attr("fill", isNuclear ? NUCLEAR_AMBER : color)
      .attr(
        "font-size",
        isNuclear ? Math.max(R * 0.22, 11) : Math.max(R * 0.18, 9),
      )
      .attr("opacity", isNuclear ? 1 : 0.75)
      .text(d.source === "Natural Gas CC" ? "GAS CC" : d.source.toUpperCase());

    // Percentage (large)
    const pctLabel = g
      .append("text")
      .attr("class", "gauge-label-pct")
      .attr("y", -R * 0.12)
      .attr("fill", isNuclear ? NUCLEAR_AMBER : "#E8EDF8")
      .attr(
        "font-size",
        isNuclear ? Math.max(R * 0.44, 18) : Math.max(R * 0.36, 15),
      )
      .text("0");

    pctLabel
      .transition()
      .duration(1000)
      .delay(i * 130)
      .ease(d3.easeCubicOut)
      .tween("text", () => {
        const interp = d3.interpolate(0, d.value);
        return (t) => {
          pctLabel.text(interp(t).toFixed(1));
        };
      });

    // "%" superscript
    g.append("text")
      .attr("class", "gauge-label-sub")
      .attr("y", R * 0.36)
      .text(
        `${Math.round((d.value / 100) * HOURS_PER_YEAR).toLocaleString()} HRS / YR`,
      );

    // Invisible hit target for tooltip
    g.append("circle")
      .attr("r", R + sw / 2 + 12)
      .attr("fill", "transparent")
      .on("mouseover", (e) => {
        showTip(
          `<strong style="color:${color}">${d.source}</strong><br/>
           Capacity Factor: <strong>${d.value}%</strong><br/>
           Reliable hours/yr: <strong>${Math.round((d.value / 100) * HOURS_PER_YEAR).toLocaleString()}</strong><br/>
           Dark hours/yr: ${(HOURS_PER_YEAR - Math.round((d.value / 100) * HOURS_PER_YEAR)).toLocaleString()}`,
          e,
        );
        arcPath.attr("stroke-width", sw * 1.25);
      })
      .on("mousemove", (e) =>
        showTip(
          `<strong style="color:${color}">${d.source}</strong><br/>
         Capacity Factor: <strong>${d.value}%</strong><br/>
         Reliable hours/yr: <strong>${Math.round((d.value / 100) * HOURS_PER_YEAR).toLocaleString()}</strong><br/>
         Dark hours/yr: ${(HOURS_PER_YEAR - Math.round((d.value / 100) * HOURS_PER_YEAR)).toLocaleString()}`,
          e,
        ),
      )
      .on("mouseleave", () => {
        hideTip();
        arcPath.attr("stroke-width", sw);
      });
  });
}

/* ════════════════════════════════════════════════════════════════════
   STEP 2 — STABILITY STREAMS
   Each source gets a horizontal swim lane.
   A filled area shows deviation above/below its own long-run mean.
   Nuclear's lane is nearly flat — others heave.
   ════════════════════════════════════════════════════════════════════ */
function drawStreams(W, H) {
  const LANE_PAD = 6; // px between lanes
  const LABEL_W = 72;
  const margin = { top: 16, right: 12, bottom: 20, left: LABEL_W };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  // Order: nuclear first so it reads as anchor
  const order = ["Nuclear", "Natural Gas CC", "Coal", "Wind", "Solar PV"];
  const streams = order
    .map((name) => DATA.streamData.find((s) => s.source === name))
    .filter(Boolean);

  const n = streams.length;
  const laneH = (innerH - (n - 1) * LANE_PAD) / n;

  // Year scale (shared x)
  const allYears = [...new Set(DATA.tidy.map((d) => d.year))].sort(
    d3.ascending,
  );
  const xScale = d3
    .scaleLinear()
    .domain(d3.extent(allYears))
    .range([0, innerW]);

  const svg = d3
    .select("#viz-body")
    .append("svg")
    .attr("width", W)
    .attr("height", H);

  const defs = svg.append("defs");

  // Year axis at top
  const axisG = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top - 4})`);

  allYears
    .filter((y) => y % 4 === 0 || y === 2024)
    .forEach((yr) => {
      axisG
        .append("text")
        .attr("class", "axis-t")
        .attr("x", xScale(yr))
        .attr("text-anchor", "middle")
        .text(yr);
    });

  streams.forEach((stream, si) => {
    const color = COLOR[stream.source] || "#fff";
    const isNuclear = stream.source === "Nuclear";
    const laneY = margin.top + si * (laneH + LANE_PAD);
    const mid = laneY + laneH / 2;

    // Per-lane y scale: deviation from avg mapped to lane height
    const maxDev = d3.max(stream.values, (v) => Math.abs(v.value - stream.avg));
    const yDev = d3
      .scaleLinear()
      .domain([-maxDev * 1.15, maxDev * 1.15])
      .range([laneY + laneH, laneY]);

    // Lane background
    svg
      .append("rect")
      .attr("x", margin.left)
      .attr("y", laneY)
      .attr("width", innerW)
      .attr("height", laneH)
      .attr("fill", "rgba(255,255,255,0.015)")
      .attr("rx", 2);

    // Centre (average) line
    svg
      .append("line")
      .attr("class", "stream-centre-line")
      .attr("x1", margin.left)
      .attr("x2", margin.left + innerW)
      .attr("y1", mid)
      .attr("y2", mid);

    // Avg label on centre line
    svg
      .append("text")
      .attr("class", "stream-label")
      .attr("x", margin.left - 6)
      .attr("y", mid)
      .attr("dy", "0.32em")
      .attr("text-anchor", "end")
      .attr("fill", isNuclear ? NUCLEAR_AMBER : color)
      .attr("font-size", isNuclear ? 10 : 9)
      .attr("opacity", isNuclear ? 1 : 0.7)
      .text(
        stream.source === "Natural Gas CC"
          ? "GAS CC"
          : stream.source === "Solar PV"
            ? "SOLAR"
            : stream.source.toUpperCase(),
      );

    // Avg value badge
    svg
      .append("text")
      .attr("class", "stream-label")
      .attr("x", margin.left - 6)
      .attr("y", mid + 11)
      .attr("dy", "0.32em")
      .attr("text-anchor", "end")
      .attr("fill", color)
      .attr("font-size", 8)
      .attr("opacity", 0.5)
      .text(`avg ${stream.avg.toFixed(1)}%`);

    // Gradient fill
    const gradId = `grad-${si}`;
    const grad = defs
      .append("linearGradient")
      .attr("id", gradId)
      .attr("gradientUnits", "userSpaceOnUse")
      .attr("x1", margin.left)
      .attr("x2", margin.left + innerW);

    // Add colour stops along x axis (data-driven gradient for drama)
    stream.values.forEach((v, vi) => {
      const pct = (xScale(v.year) / innerW) * 100;
      const dev = Math.abs(v.value - stream.avg) / (maxDev || 1);
      grad
        .append("stop")
        .attr("offset", `${pct}%`)
        .attr("stop-color", color)
        .attr("stop-opacity", isNuclear ? 0.55 + dev * 0.3 : 0.35 + dev * 0.45);
    });

    // Area generator
    const areaGen = d3
      .area()
      .x((v) => margin.left + xScale(v.year))
      .y0(mid)
      .y1((v) => yDev(v.value - stream.avg))
      .curve(d3.curveCatmullRom.alpha(0.5));

    // Above-centre area
    const areaAbove = svg
      .append("path")
      .datum(stream.values)
      .attr("fill", `url(#${gradId})`)
      .attr("d", areaGen)
      .attr("clip-path", `inset(0 0 ${H - mid}px 0)`) // clip to above mid
      .attr("opacity", 0);

    // Below-centre area (mirrored, same fill)
    const areaBelow = svg
      .append("path")
      .datum(stream.values)
      .attr("fill", `url(#${gradId})`)
      .attr("d", areaGen)
      .attr("clip-path", `inset(${mid}px 0 0 0)`)
      .attr("opacity", 0);

    // Spine line on top of fill
    const lineGen = d3
      .line()
      .x((v) => margin.left + xScale(v.year))
      .y((v) => yDev(v.value - stream.avg))
      .curve(d3.curveCatmullRom.alpha(0.5));

    const spinePath = svg
      .append("path")
      .datum(stream.values)
      .attr("fill", "none")
      .attr("stroke", color)
      .attr("stroke-width", isNuclear ? 1.8 : 1)
      .attr("opacity", isNuclear ? 1 : 0.6)
      .attr("filter", isNuclear ? null : null)
      .attr("d", lineGen);

    if (isNuclear) {
      const glowId = "glow-nuc-stream";
      if (defs.select(`#${glowId}`).empty()) {
        const f = defs.append("filter").attr("id", glowId);
        f.append("feGaussianBlur")
          .attr("stdDeviation", 2)
          .attr("result", "blur");
        const m = f.append("feMerge");
        m.append("feMergeNode").attr("in", "blur");
        m.append("feMergeNode").attr("in", "SourceGraphic");
      }
      spinePath.attr("filter", `url(#${glowId})`);
    }

    // Animate in
    const spLen = spinePath.node().getTotalLength();
    spinePath
      .attr("stroke-dasharray", `${spLen} ${spLen}`)
      .attr("stroke-dashoffset", spLen)
      .transition()
      .duration(900)
      .delay(si * 100)
      .ease(d3.easeLinear)
      .attr("stroke-dashoffset", 0);

    areaAbove
      .transition()
      .duration(600)
      .delay(si * 100 + 600)
      .attr("opacity", 1);
    areaBelow
      .transition()
      .duration(600)
      .delay(si * 100 + 600)
      .attr("opacity", 1);

    // Hover overlay for tooltip
    svg
      .append("rect")
      .attr("x", margin.left)
      .attr("y", laneY)
      .attr("width", innerW)
      .attr("height", laneH)
      .attr("fill", "transparent")
      .on("mousemove", (e) => {
        const r = document.getElementById("viz-body").getBoundingClientRect();
        const mx = e.clientX - r.left - margin.left;
        const yr = Math.round(xScale.invert(mx));
        const found = stream.values.find((v) => v.year === yr);
        if (!found) return;
        showTip(
          `<strong style="color:${color}">${stream.source}</strong><br/>
           ${yr}: <strong>${found.value.toFixed(1)}%</strong><br/>
           vs avg: ${found.value - stream.avg >= 0 ? "+" : ""}${(found.value - stream.avg).toFixed(1)}%`,
          e,
        );
      })
      .on("mouseleave", hideTip);
  });

  // "Nuclear is flat" annotation
  const nucStream = streams.find((s) => s.source === "Nuclear");
  if (nucStream) {
    const si = streams.indexOf(nucStream);
    const anoY = margin.top + si * (laneH + LANE_PAD) + 8;
    setTimeout(() => {
      svg
        .append("text")
        .attr("x", margin.left + innerW)
        .attr("y", anoY)
        .attr("text-anchor", "end")
        .attr("fill", "rgba(255,184,0,0.55)")
        .attr("font-family", "'DM Mono', monospace")
        .attr("font-size", 9)
        .attr("letter-spacing", "0.1em")
        .attr("opacity", 0)
        .text("≈ BEDROCK — 17 YR RANGE < 7pp")
        .transition()
        .duration(500)
        .attr("opacity", 1);
    }, 1200);
  }
}

/* ════════════════════════════════════════════════════════════════════
   STEP 3 — CONCENTRIC CLOCK RINGS
   5 rings, one per source. Each ring = 2 arc() strokes per frame:
     1. Full-circle dark track
     2. Partial lit arc proportional to capacity factor
   After sweep completes, nuclear ring does a slow opacity pulse.
   Total canvas ops per frame after animation: ~15. Zero lag.
   ════════════════════════════════════════════════════════════════════ */
function drawClockRings(W, H) {
  const TAU = Math.PI * 2;
  const START = -Math.PI / 2; // 12-o'clock

  // Use DATA.hours directly — already sorted by value desc from cook()
  const sources = [...DATA.hours].sort((a, b) => b.value - a.value);

  const cx = W / 2;
  const cy = H / 2;

  const n = sources.length;
  const maxR = Math.min(W, H) * 0.42;
  const ringW = Math.min((maxR / n) * 0.52, 18);
  const ringGap = (maxR - ringW * n) / Math.max(n - 1, 1);

  // Pre-compute per-ring geometry and colour
  const rings = sources.map((s, i) => {
    const { r, g, b } = hexToRgb(COLOR[s.source] || "#888888");
    return {
      source: s.source,
      hours: s.hours,
      value: s.value,
      radius: maxR - i * (ringW + ringGap) - ringW / 2,
      sw: ringW * (s.source === "Nuclear" ? 1.08 : 0.88),
      target: (s.hours / HOURS_PER_YEAR) * TAU, // full lit angle
      r,
      g,
      b,
      isNuclear: s.source === "Nuclear",
    };
  });

  function hexToRgb(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    };
  }

  // ── Canvas ──────────────────────────────────────────────────────
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.cssText = `position:absolute;top:0;left:0;width:${W}px;height:${H}px;pointer-events:auto;`;
  document.getElementById("viz-body").appendChild(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  // ── SVG labels ──────────────────────────────────────────────────
  // Each ring gets its label at a unique angle so nothing stacks.
  const LABEL_ANGLES = [
    -0.55, // Nuclear       upper-left
    0.55, // Gas CC        lower-right
    -Math.PI + 0.4, // Coal          left
    Math.PI - 0.4, // Wind          lower-left
    0.0, // Solar PV      right
  ];

  const svg = d3
    .select("#viz-body")
    .append("svg")
    .attr("width", W)
    .attr("height", H)
    .style("position", "absolute")
    .style("top", 0)
    .style("left", 0)
    .style("pointer-events", "none");

  rings.forEach((ring, i) => {
    const angle =
      LABEL_ANGLES[i] !== undefined ? LABEL_ANGLES[i] : -0.4 - i * 0.7;
    const labelR = ring.radius + ring.sw / 2 + 11;
    const lx = cx + Math.cos(angle) * labelR;
    const ly = cy + Math.sin(angle) * labelR;
    const anchor = lx < cx ? "end" : "start";
    const name =
      ring.source === "Natural Gas CC"
        ? "GAS CC"
        : ring.source === "Solar PV"
          ? "SOLAR"
          : ring.source.toUpperCase();
    const color = COLOR[ring.source] || "#888";

    svg
      .append("text")
      .attr("x", lx)
      .attr("y", ly - 4)
      .attr("text-anchor", anchor)
      .attr("font-family", "'Bebas Neue', sans-serif")
      .attr("font-size", ring.isNuclear ? 12 : 9)
      .attr("fill", color)
      .attr("opacity", ring.isNuclear ? 1 : 0.78)
      .attr("letter-spacing", "0.06em")
      .text(name);

    svg
      .append("text")
      .attr("x", lx)
      .attr("y", ly + 8)
      .attr("text-anchor", anchor)
      .attr("font-family", "'DM Mono', monospace")
      .attr("font-size", 8)
      .attr("fill", color)
      .attr("opacity", 0.48)
      .attr("letter-spacing", "0.07em")
      .text(`${ring.hours.toLocaleString()} hrs · ${ring.value}%`);
  });

  // ── Animation ───────────────────────────────────────────────────
  // Phase 1: each ring sweeps in (staggered). ~10 arc() calls/frame.
  // Phase 2: sweep done — nuclear ring pulses opacity gently via sin().
  //          All other rings are static; only 1 ctx property changes/frame.
  const ANIM_DUR = 900; // ms for each ring sweep
  const STAGGER = 130; // ms between rings starting

  let animStart = null;

  function frame(ts) {
    if (!animStart) animStart = ts;
    const elapsed = ts - animStart;

    ctx.clearRect(0, 0, W, H);

    let sweeping = false;

    rings.forEach((ring, i) => {
      // Progress for this ring's sweep [0..1]
      const t = Math.max(0, elapsed - i * STAGGER);
      const p = Math.min(t / ANIM_DUR, 1);
      const ep = d3.easeCubicOut(p);
      if (p < 1) sweeping = true;

      const litEnd = START + ring.target * ep;

      // Lightweight pulse after sweep: nuclear ring breathes in opacity
      const pulse =
        ring.isNuclear && p >= 1
          ? 0.82 + 0.18 * Math.sin(elapsed * 0.0018)
          : ring.isNuclear
            ? ep
            : 1; // fade in during sweep for nuclear too

      // 1. Dark track — full circle
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, 0, TAU);
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = ring.sw;
      ctx.lineCap = "butt";
      ctx.stroke();

      if (ep <= 0) return;

      // 2. Lit arc
      if (ring.isNuclear) {
        ctx.shadowColor = `rgba(${ring.r},${ring.g},${ring.b},0.5)`;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, START, litEnd, false);
      ctx.strokeStyle = `rgba(${ring.r},${ring.g},${ring.b},${ring.isNuclear ? pulse * 0.95 : 0.7})`;
      ctx.lineWidth = ring.sw;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3. Tiny leading dot during sweep only
      if (ep > 0.01 && p < 0.99) {
        const dx = cx + Math.cos(litEnd) * ring.radius;
        const dy = cy + Math.sin(litEnd) * ring.radius;
        ctx.beginPath();
        ctx.arc(dx, dy, ring.sw * 0.55, 0, TAU);
        ctx.fillStyle = `rgba(${ring.r},${ring.g},${ring.b},0.95)`;
        if (ring.isNuclear) {
          ctx.shadowColor = `rgba(${ring.r},${ring.g},${ring.b},1)`;
          ctx.shadowBlur = 14;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    });

    // Keep RAF alive during sweep; after sweep only nuclear pulses so keep going
    _rafCancel = requestAnimationFrame(frame);
  }

  _rafCancel = requestAnimationFrame(frame);

  // ── Tooltip ─────────────────────────────────────────────────────
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left - cx;
    const my = e.clientY - rect.top - cy;
    const dist = Math.sqrt(mx * mx + my * my);
    const angle = (Math.atan2(my, mx) - START + TAU * 4) % TAU;
    const hour = Math.floor((angle / TAU) * HOURS_PER_YEAR);

    const hit = rings.find(
      (ring) =>
        dist >= ring.radius - ring.sw / 2 - 2 &&
        dist <= ring.radius + ring.sw / 2 + 2,
    );

    if (hit) {
      showTip(
        `<strong style="color:${COLOR[hit.source] || "#fff"}">${hit.source}</strong><br/>
         Capacity factor: <strong>${hit.value}%</strong><br/>
         Hour ${(hour + 1).toLocaleString()} of ${HOURS_PER_YEAR.toLocaleString()}<br/>
         ${hour < hit.hours ? "⚡ Producing" : "● No output"} &nbsp;·&nbsp; ${hit.hours.toLocaleString()} lit hrs`,
        e,
      );
    } else {
      hideTip();
    }
  });
  canvas.addEventListener("mouseleave", hideTip);
}