(function () {
  const LAND_DATA = [
    { source: "Wind",     value: 72,   eff: "34.3%", deaths: 0.04, color: "#4ECDC4", lon: -101, lat: 39 }, 
    { source: "Coal",     value: 25,   eff: "42.6%", deaths: 24.6, color: "#8899AA", lon: -82,  lat: 38 },  
    { source: "Solar PV", value: 12,   eff: "23.2%", deaths: 0.02, color: "#FF6B6B", lon: -115, lat: 33 }, 
    { source: "Gas",      value: 6,    eff: "60.4%", deaths: 2.8,  color: "#A78BFA", lon: -96,  lat: 30 },  
    { source: "Nuclear",  value: 0.5,  eff: "90.3%", deaths: 0.03, color: "#FFB800", lon: -75,  lat: 41 },  
  ];

  async function buildTerritory() {
    const container = document.getElementById("territory-container");
    if (!container) return;
    container.innerHTML = ''; 

    // 1. CORRECTED: Academic Land Use Header
    d3.select(container).append("div").attr("class", "legend-header")
      .html(`<span>Metric: Lifecycle land footprint per unit of generation</span> <span>Increasing Spatial Intensity ➔</span>`);
    
    // 2. Legend Bar (Sorted by land footprint: Best/Lowest to Worst/Highest)
    const legendBar = d3.select(container).append("div").attr("class", "land-legend-bar");
    [...LAND_DATA].sort((a,b) => a.value - b.value).forEach(d => {
      legendBar.append("div")
        .attr("class", "legend-segment")
        .style("width", `${100 / LAND_DATA.length}%`)
        .style("background", d.color)
        .text(`${d.source.toUpperCase()}: ${d.value} m²`);
    });

    const tip = d3.select("#territory-tip");
    const W = container.clientWidth;
    const H = 460; 

    const svg = d3.select(container).append("svg")
      .attr("viewBox", `0 0 ${W} ${H}`)
      .style("overflow", "visible");

    const defs = svg.append("defs");

    // Luminous Patterns preserved
    LAND_DATA.forEach(d => {
      const pattern = defs.append("pattern")
        .attr("id", `dots-${d.source.replace(/\s+/g, '')}`)
        .attr("width", 10).attr("height", 10)
        .attr("patternUnits", "userSpaceOnUse");
      pattern.append("circle")
        .attr("cx", 3).attr("cy", 3).attr("r", 1.2)
        .attr("fill", "#FFFFFF").attr("fill-opacity", 0.25);
    });

    const projection = d3.geoAlbersUsa().scale(W * 1.15).translate([W / 2, H / 2.1]);
    const pathGenerator = d3.geoPath().projection(projection);

    try {
      const usData = await d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json");
      const usMesh = topojson.merge(usData, usData.objects.states.geometries);
      const points = LAND_DATA.map(d => {
        const coords = projection([d.lon, d.lat]);
        return coords ? { x: coords[0], y: coords[1], data: d } : null;
      }).filter(d => d);

      const voronoi = d3.Delaunay.from(points.map(p => [p.x, p.y])).voronoi([-100, -100, W + 100, H + 100]);
      svg.append("defs").append("clipPath").attr("id", "land-map-clip").append("path").attr("d", pathGenerator(usMesh));

      const mapLayer = svg.append("g").attr("clip-path", "url(#land-map-clip)");
      const labelLayer = svg.append("g"); 

      points.forEach((p, i) => {
        const isNuclear = p.data.source === "Nuclear";
        const cellPath = voronoi.renderCell(i);
        const cellGroup = mapLayer.append("g").style("cursor", "crosshair");

        const poly = cellGroup.append("path")
          .attr("d", cellPath)
          .attr("fill", p.data.color)
          .attr("fill-opacity", isNuclear ? 0.45 : 0.28)
          .attr("stroke", p.data.color)
          .attr("stroke-width", isNuclear ? 2 : 1.2)
          .attr("stroke-opacity", 0.7);

        cellGroup.append("path")
          .attr("d", cellPath)
          .attr("fill", `url(#dots-${p.data.source.replace(/\s+/g, '')})`)
          .style("pointer-events", "none");

        // 50% LARGER LABELS PRESERVED
        labelLayer.append("text")
          .attr("transform", `translate(${p.x}, ${p.y})`)
          .attr("dy", -15) 
          .attr("text-anchor", "middle")
          .attr("fill", p.data.color)
          .style("filter", "brightness(1.3)")
          .attr("font-family", "var(--f-display)")
          .attr("font-size", isNuclear ? "20px" : "15px") 
          .attr("letter-spacing", "0.05em")
          .style("pointer-events", "none")
          .text(p.data.source.toUpperCase());

        cellGroup.on("mouseenter", () => {
          poly.attr("fill-opacity", 0.65);
          tip.style("opacity", 1).style("border-color", p.data.color)
             .html(`
                <span class="hud-label">Energy Source</span><span class="hud-val">${p.data.source}</span>
                <span class="hud-label">Efficiency</span><span class="hud-val highlight">${p.data.eff}</span>
                <span class="hud-label">Lifecycle Land Use</span><span class="hud-val">${p.data.value} m² / MWh</span>
                <span class="hud-label">Relative Mortality</span><span class="hud-val">${p.data.deaths}</span>
             `);
        })
        .on("mousemove", (event) => {
          const [mx, my] = d3.pointer(event, container);
          tip.style("left", (mx + 15) + "px").style("top", (my + 15) + "px");
        })
        .on("mouseleave", () => {
          poly.attr("fill-opacity", isNuclear ? 0.45 : 0.28);
          tip.style("opacity", 0);
        });
      });

      svg.append("path").attr("d", pathGenerator(usMesh)).attr("fill", "none")
        .attr("stroke", "rgba(255,255,255,0.25)").attr("stroke-width", 1.2).style("pointer-events", "none");

    } catch (err) { console.error(err); }
  }

  window.addEventListener("resize", buildTerritory);
  buildTerritory();
})();