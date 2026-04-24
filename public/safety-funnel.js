/* ═══════════════════════════════════════════════════════════════════
   safety-funnel.js — Deaths per TWh · Vortex Ribbon Funnel
   Theme: industrial dark · amber nuclear · red fossil · green safe
   Data: Our World in Data (2020) — https://ourworldindata.org/grapher/death-rates-from-energy-production-per-twh
   ═══════════════════════════════════════════════════════════════════ */

(function () {

  // ── 5 ribbon levels grouping sources by risk magnitude ───────────────────
  const FUNNEL_LEVELS = [
    {
      id:           "extreme",
      label:        "Brown Coal & Coal",
      members:      ["Brown Coal", "Coal"],
      value:        32.72,
      displayValue: "24 – 33",
      color:        "#C0392B",   // deep red — maximum danger
    },
    {
      id:           "high",
      label:        "Oil",
      members:      ["Oil"],
      value:        18.43,
      displayValue: "18.4",
      color:        "#E8622A",   // red-orange
    },
    {
      id:           "moderate",
      label:        "Biomass & Gas",
      members:      ["Biomass", "Gas"],
      value:        4.63,
      displayValue: "2.8 – 4.6",
      color:        "#E8B84B",   // amber-yellow — caution
    },
    {
      id:           "low",
      label:        "Hydropower",
      members:      ["Hydropower"],
      value:        1.3,
      displayValue: "1.3",
      color:        "#7EC8A0",   // soft green — low risk
    },
    {
      id:           "safe",
      label:        "Nuclear, Wind & Solar",
      members:      ["Nuclear", "Wind", "Solar"],
      value:        0.035,
      displayValue: "< 0.04",
      color:        "#2ECC71",   // vivid green — safest
    },
  ];

  // ── Individual source data for the stat sidebar (unchanged) ──────────────
  const SAFETY_DATA = [
    { entity: "Brown Coal",  value: 32.72 },
    { entity: "Coal",        value: 24.62 },
    { entity: "Oil",         value: 18.43 },
    { entity: "Biomass",     value: 4.63  },
    { entity: "Gas",         value: 2.821 },
    { entity: "Hydropower",  value: 1.3   },
    { entity: "Wind",        value: 0.035 },
    { entity: "Nuclear",     value: 0.03  },
    { entity: "Solar",       value: 0.019 },
  ].sort((a, b) => b.value - a.value);

  const BAR_COLOR = {
    "Brown Coal": "#C0392B",   // deep red
    "Coal":       "#D44030",   // red
    "Oil":        "#E8622A",   // red-orange
    "Biomass":    "#E8A23A",   // orange-amber
    "Gas":        "#E8B84B",   // amber-yellow
    "Hydropower": "#7EC8A0",   // soft green
    "Wind":       "#3DBE72",   // medium green
    "Nuclear":    "#2ECC71",   // vivid green
    "Solar":      "#27AE60",   // deeper green
  };

  const SAFE_ENTITIES = new Set(["Wind", "Nuclear", "Solar"]);

  // ── Stat sidebar (kept from original) ────────────────────────────────────
  function buildStatRows() {
    const block = document.getElementById("safety-stats");
    if (!block) return;

    const maxVal = SAFETY_DATA[0].value;
    const rows = SAFETY_DATA.map(d => {
      const pct   = (d.value / maxVal) * 100;
      const color = BAR_COLOR[d.entity] || "#8899AA";
      const isSafe = SAFE_ENTITIES.has(d.entity);
      return `
        <div class="stat-row${isSafe ? " stat-row--safe" : ""}" data-entity="${d.entity}">
          <div class="stat-swatch" style="background:${color};${isSafe ? "box-shadow:0 0 6px " + color + ";" : ""}"></div>
          <span class="stat-label">${d.entity}</span>
          <div class="stat-bar-track">
            <div class="stat-bar" data-pct="${pct}" style="background:${color};${isSafe ? "box-shadow:0 0 6px " + color + ";" : ""}"></div>
          </div>
          <span class="stat-val" style="color:${color}">${d.value < 0.1 ? d.value.toFixed(3) : d.value}</span>
        </div>`;
    }).join("");

    block.innerHTML = rows;

    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        setTimeout(() => {
          block.querySelectorAll(".stat-bar").forEach(el => {
            el.style.width = el.dataset.pct + "%";
          });
        }, 200);
      } else {
        // Reset so bars animate in again next time
        block.querySelectorAll(".stat-bar").forEach(el => {
          el.style.transition = "none";
          el.style.width = "0%";
          // Re-enable transition after reset frame
          requestAnimationFrame(() => {
            el.style.transition = "";
          });
        });
      }
    }, { threshold: 0.3 });
    obs.observe(block);
  }

  // ── Vortex Ribbon Funnel ──────────────────────────────────────────────────
  function buildFunnel() {
    const container = document.getElementById("funnel-container");
    if (!container) return;

    // Clear previous renders (handles resize redraws)
    container.querySelectorAll("svg.vortex-svg").forEach(el => el.remove());

    const tip = document.getElementById("funnel-tip");

    // Geometry — mirrors React implementation
    const W           = Math.max(container.getBoundingClientRect().width || 560, 340);
    const cx          = W * 0.62;
    const startY      = 490;
    const totalY      = 390;
    const minRadius   = 30;
    const maxRadius   = Math.min(W * 0.33, 175);
    const ribbonThick = 56;
    // Crop viewBox to actual content bounds — removes dead space above/below
    const cropTop     = startY - totalY - 20;
    const cropBottom  = startY + ribbonThick + 16;
    const H           = cropBottom - cropTop;
    const tilt        = 0.15;
    const numSteps    = 40;
    const N           = FUNNEL_LEVELS.length;

    const getRadius = p => minRadius + p * (maxRadius - minRadius);

    const svg = d3.select(container)
      .append("svg")
      .attr("class", "vortex-svg")
      .attr("viewBox", `0 ${cropTop} ${W} ${H}`)
      .attr("width", W)
      .attr("height", H)
      .style("overflow", "visible")
      .style("display", "block");

    // Glow filter for green "safe" ribbon
    const defs = svg.append("defs");
    const glow = defs.append("filter")
      .attr("id", "vortex-glow")
      .attr("x", "-30%").attr("y", "-30%")
      .attr("width", "160%").attr("height", "160%");
    glow.append("feGaussianBlur").attr("stdDeviation", 5).attr("result", "blur");
    const fm = glow.append("feMerge");
    fm.append("feMergeNode").attr("in", "blur");
    fm.append("feMergeNode").attr("in", "SourceGraphic");

    const chart = svg.append("g");

    // ── Generate path segments (front + back per level) ─────────────────
    const segments = [];

    FUNNEL_LEVELS.forEach((level, k) => {
      // Front half
      const frontPts = [];
      const theta0f  = k * 2 * Math.PI;

      for (let j = 0; j <= numSteps; j++) {
        const theta = theta0f + (j / numSteps) * Math.PI;
        const p  = theta / (N * 2 * Math.PI);
        const rx = getRadius(p), ry = rx * tilt;
        frontPts.push({ x: cx - rx * Math.cos(theta), y: (startY - p * totalY) + ry * Math.sin(theta) });
      }
      for (let j = numSteps; j >= 0; j--) {
        const theta = theta0f + (j / numSteps) * Math.PI;
        const p  = theta / (N * 2 * Math.PI);
        const rx = getRadius(p), ry = rx * tilt;
        frontPts.push({ x: cx - rx * Math.cos(theta), y: (startY - p * totalY) + ry * Math.sin(theta) + ribbonThick });
      }

      segments.push({
        isFront: true, k, level,
        pathData: "M " + frontPts.map(pt => `${pt.x},${pt.y}`).join(" L ") + " Z",
      });

      // Back half — truncated for topmost ring
      const backRatio = (k === N - 1) ? 0.20 : 1.0;
      const backSteps = Math.max(2, Math.floor(numSteps * backRatio));
      const backPts   = [];
      const theta0b   = k * 2 * Math.PI + Math.PI;

      for (let j = 0; j <= backSteps; j++) {
        const theta = theta0b + (j / backSteps) * (Math.PI * backRatio);
        const p  = theta / (N * 2 * Math.PI);
        const rx = getRadius(p), ry = rx * tilt;
        backPts.push({ x: cx - rx * Math.cos(theta), y: (startY - p * totalY) + ry * Math.sin(theta) });
      }
      for (let j = backSteps; j >= 0; j--) {
        const theta = theta0b + (j / backSteps) * (Math.PI * backRatio);
        const p  = theta / (N * 2 * Math.PI);
        const rx = getRadius(p), ry = rx * tilt;
        backPts.push({ x: cx - rx * Math.cos(theta), y: (startY - p * totalY) + ry * Math.sin(theta) + ribbonThick });
      }

      segments.push({
        isFront: false, k, level,
        pathData: "M " + backPts.map(pt => `${pt.x},${pt.y}`).join(" L ") + " Z",
      });
    });

    // ── Draw back ribbons (z-bottom) ─────────────────────────────────────
    chart.selectAll(".vx-back")
      .data(segments.filter(s => !s.isFront))
      .join("path")
      .attr("class", d => `vx-back vx-seg-${d.level.id}`)
      .attr("d",      d => d.pathData)
      .attr("fill",   d => d3.rgb(d.level.color).darker(1.4))
      .attr("stroke", d => d3.rgb(d.level.color).darker(1.8))
      .attr("stroke-width", 1);

    // ── Draw front ribbons ────────────────────────────────────────────────
    const frontRibbons = chart.selectAll(".vx-front")
      .data(segments.filter(s => s.isFront))
      .join("path")
      .attr("class",  d => `vx-front vx-seg-${d.level.id}`)
      .attr("d",      d => d.pathData)
      .attr("fill",   d => d.level.color)
      .attr("stroke", d => d3.rgb(d.level.color).darker(0.4))
      .attr("stroke-width", 0.8)
      .attr("filter", d => d.level.id === "safe" ? "url(#vortex-glow)" : null)
      .style("cursor", "pointer");

    // ── Value labels ──────────────────────────────────────────────────────
    chart.selectAll(".vx-val")
      .data(segments.filter(s => s.isFront))
      .join("text")
      .attr("class", "vx-val")
      .attr("x", cx)
      .attr("y", d => {
        const p  = (d.k + 0.25) / N;
        const rx = getRadius(p);
        return (startY - p * totalY) + rx * tilt + ribbonThick / 2;
      })
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("fill", "#fff")
      .attr("font-family", "'DM Mono', monospace")
      .attr("font-size", "11px")
      .attr("font-weight", "700")
      .attr("letter-spacing", "0.06em")
      .style("pointer-events", "none")
      .style("filter", "drop-shadow(0 1px 3px rgba(0,0,0,0.7))")
      .text(d => d.level.displayValue);

    // ── Leader lines + labels ─────────────────────────────────────────────
    const labelsG   = chart.append("g");
    const frontData = segments.filter(s => s.isFront);

    const anchorX    = d => cx - getRadius(d.k / N);
    const anchorY    = d => startY - (d.k / N) * totalY + ribbonThick / 2;
    const leaderEndX = d => anchorX(d) - 26;

    labelsG.selectAll(".vx-line")
      .data(frontData)
      .join("line")
      .attr("class", d => `vx-line vx-line-${d.level.id}`)
      .attr("x1", d => anchorX(d))    .attr("y1", d => anchorY(d))
      .attr("x2", d => leaderEndX(d)) .attr("y2", d => anchorY(d))
      .attr("stroke", "rgba(255,255,255,0.18)")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3 3");

    labelsG.selectAll(".vx-label")
      .data(frontData)
      .join("text")
      .attr("class",  d => `vx-label vx-label-${d.level.id}`)
      .attr("x",      d => leaderEndX(d) - 6)
      .attr("y",      d => anchorY(d))
      .attr("text-anchor", "end")
      .attr("dominant-baseline", "middle")
      .attr("font-family", d => d.level.id === "safe" ? "'Bebas Neue', sans-serif" : "'DM Mono', monospace")
      .attr("font-size",   d => d.level.id === "safe" ? "14px" : "9.5px")
      .attr("letter-spacing", "0.08em")
      .attr("font-weight", d => d.level.id === "safe" ? "400" : "500")
      .attr("fill",    d => d.level.color)
      .attr("opacity", 0.85)
      .style("cursor", "pointer")
      .text(d => d.level.label.toUpperCase());

    // ── Interaction helpers ───────────────────────────────────────────────
    function highlight(levelId, level) {
      chart.selectAll(`.vx-seg-${levelId}`)
        .transition().duration(180)
        .attr("stroke", "#fff")
        .attr("stroke-width", 2.5)
        .style("filter", "drop-shadow(0 8px 14px rgba(0,0,0,0.6))");
      chart.selectAll(`.vx-line-${levelId}`)
        .attr("stroke", "rgba(255,255,255,0.55)")
        .attr("stroke-dasharray", "none");
      chart.selectAll(`.vx-label-${levelId}`)
        .attr("opacity", 1);
    }

    function unhighlight(d) {
      chart.selectAll(`.vx-seg-${d.level.id}`)
        .transition().duration(180)
        .attr("stroke", d3.rgb(d.level.color).darker(0.4))
        .attr("stroke-width", 0.8)
        .style("filter", d.level.id === "safe" ? "url(#vortex-glow)" : "none");
      chart.selectAll(`.vx-line-${d.level.id}`)
        .attr("stroke", "rgba(255,255,255,0.18)")
        .attr("stroke-dasharray", "3 3");
      chart.selectAll(`.vx-label-${d.level.id}`)
        .attr("opacity", 0.85);
    }

    function showTip(event, d) {
      if (!tip) return;
      const rect  = container.getBoundingClientRect();
      const color = d.level.color;
      const isHigh = d.level.value > 1;
      const compare = isHigh
        ? `${(d.level.value / 0.03).toFixed(0)}× deadlier than Nuclear`
        : "Safest generation on the planet";

      tip.innerHTML = `
        <strong style="color:${color}">${d.level.label}</strong><br/>
        Deaths / TWh: <strong style="color:${color}">${d.level.displayValue}</strong><br/>
        <span style="color:rgba(255,255,255,0.38);font-size:0.58rem">${d.level.members.join(", ")}</span><br/>
        <span style="color:rgba(255,255,255,0.35);font-size:0.58rem">${compare}</span>`;
      tip.style.opacity = "1";
      tip.style.left = (event.clientX - rect.left + 14) + "px";
      tip.style.top  = (event.clientY - rect.top  - 14) + "px";
    }

    function hideTip() { if (tip) tip.style.opacity = "0"; }

    frontRibbons
      .on("mousemove",  (ev, d) => { highlight(d.level.id); showTip(ev, d); })
      .on("mouseleave", (ev, d) => { unhighlight(d); hideTip(); });

    labelsG.selectAll(".vx-label")
      .on("mousemove",  (ev, d) => { highlight(d.level.id); showTip(ev, d); })
      .on("mouseleave", (ev, d) => { unhighlight(d); hideTip(); });

    // ── Staggered entrance animation — re-fires every time chart enters view ─
    function resetVortex() {
      chart.selectAll(".vx-front, .vx-back, .vx-val, .vx-label, .vx-line")
        .interrupt()
        .attr("opacity", 0);
    }

    function playVortex() {
      chart.selectAll(".vx-front, .vx-back")
        .each(function (d, i) {
          d3.select(this).transition()
            .delay(i * 100)
            .duration(650)
            .ease(d3.easeCubicOut)
            .attr("opacity", 1);
        });

      chart.selectAll(".vx-val, .vx-label, .vx-line")
        .transition()
        .delay(N * 120 + 300)
        .duration(500)
        .attr("opacity", function () {
          return d3.select(this).classed("vx-label") ? 0.85 : 1;
        });
    }

    // Start hidden
    resetVortex();

    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        playVortex();
      } else {
        resetVortex();
      }
    }, { threshold: 0.15 });

    obs.observe(container);
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  function init() {
    buildStatRows();
    buildFunnel();

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildFunnel, 220);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();