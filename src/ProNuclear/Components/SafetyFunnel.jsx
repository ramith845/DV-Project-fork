import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

// Import using the Vite ?url suffix to prevent parsing errors
import csvFilePath from '../Data/deathsPerUnit.csv?url'; 

// Strictly define the metrics we want to visualize/display
const ALLOWED_ENTRICS = ['Coal', 'Oil', 'Gas', 'Solar', 'Wind', 'Nuclear'];

// Full individual color map for the legend and grouping logic
const FULL_COLOR_MAP = {
    'Coal': '#B32824',    // Dark Red
    'Oil': '#D64309',     // Red-Orange
    'Gas': '#F39C12',     // Orange
    'Solar': '#8BC34A',   // Light Green
    'Wind': '#4CAF50',    // Medium Green
    'Nuclear': '#2E7D32'  // Dark Green
};

// Target label for the grouped funnel level
const SAFE_GROUP_ID = 'Nuclear, Wind & Solar';

export default function SafetyFunnel() {
    const containerRef = useRef(null);
    const [allMetrics, setAllMetrics] = useState([]); 
    const [groupedFunnelMetrics, setGroupedFunnelMetrics] = useState([]); 

    useEffect(() => {
        // Load and parse the CSV data
        d3.csv(csvFilePath).then(data => {
            if (!data || data.length === 0) return;

            const deathColKey = Object.keys(data[0]).find(k => k.toLowerCase().includes('deaths'));

            // Filter for allowed metrics and parse values
            let individualData = data
                .filter(d => ALLOWED_ENTRICS.includes(d.Entity))
                .map(d => ({
                    id: d.Entity,
                    label: d.Entity,
                    value: parseFloat(d[deathColKey]),
                    color: FULL_COLOR_MAP[d.Entity]
                }))
                .filter(d => !isNaN(d.value));

            individualData.sort((a, b) => b.value - a.value);
            setAllMetrics(individualData); 

            // --- DATA PRE-PROCESSING FOR FUNNEL CHART ---
            const otherMetrics = individualData.filter(d => !['Solar', 'Wind', 'Nuclear'].includes(d.id));
            const safeGroupMetrics = individualData.filter(d => ['Solar', 'Wind', 'Nuclear'].includes(d.id));

            let groupedList = [...otherMetrics];

            if (safeGroupMetrics.length > 0) {
                const maxVal = Math.max(...safeGroupMetrics.map(d => d.value));
                groupedList.push({
                    id: SAFE_GROUP_ID,
                    label: SAFE_GROUP_ID,
                    value: maxVal, 
                    displayValue: '< 0.1', 
                    ribbonClassId: 'safeGroup', 
                    color: FULL_COLOR_MAP['Nuclear'] 
                });
            }

            groupedList.sort((a, b) => b.value - a.value);
            setGroupedFunnelMetrics(groupedList); 

        });
    }, []);

    useEffect(() => {
        if (!containerRef.current || allMetrics.length === 0 || groupedFunnelMetrics.length === 0) return;

        const width = 560; 
        const height = 580; 
        const cx = 360; 
        const N = groupedFunnelMetrics.length; 

        const svg = d3.select(containerRef.current)
            .selectAll("svg")
            .data([null])
            .join("svg")
            .attr("viewBox", `0 0 ${width} ${height}`) 
            .style("width", "100%")
            .style("height", "auto")
            .style("overflow", "visible");

        svg.selectAll('*').remove();
        const chart = svg.append("g");
        
        // --- TITLE ---
        chart.append('text')
            .attr('x', 280) 
            .attr('y', 65)  
            .text('Deaths per TWh of energy produced')
            .attr('text-anchor', 'middle')
            .attr('font-size', '16px') 
            .attr('font-family', 'sans-serif')
            .attr('font-weight', '900')
            .attr('fill', '#000000') // Made bold black
            .attr('letter-spacing', '0.5px');

        // --- GEOMETRY ---
        const startY = 480;          
        const totalY = 410;          
        const minRadius = 35;        
        const maxRadius = 180;       
        const ribbonThickness = 60;  
        const tilt = 0.15;            
        const numSteps = 40;          

        const getRadius = (progress) => minRadius + progress * (maxRadius - minRadius);

        const segments = [];

        // 1. GENERATE FULL LOOPS 
        for (let k = 0; k < N; k++) {
            const dataItem = groupedFunnelMetrics[N - 1 - k]; 
            const ribbonClass = dataItem.ribbonClassId || dataItem.id.toLowerCase();
            
            // --- FRONT SEGMENT ---
            let theta_start_front = k * 2 * Math.PI;
            let frontPoints = [];
            
            for (let j = 0; j <= numSteps; j++) {
                const theta = theta_start_front + (j / numSteps) * Math.PI;
                const p = theta / (N * 2 * Math.PI); 
                const rx = getRadius(p);
                const ry = rx * tilt; 
                
                const x = cx - rx * Math.cos(theta);
                const y_center = startY - p * totalY;
                const y = y_center + ry * Math.sin(theta);
                frontPoints.push({x, y});
            }
            for (let j = numSteps; j >= 0; j--) {
                const theta = theta_start_front + (j / numSteps) * Math.PI;
                const p = theta / (N * 2 * Math.PI);
                const rx = getRadius(p);
                const ry = rx * tilt;
                
                const x = cx - rx * Math.cos(theta);
                const y_center = startY - p * totalY;
                const y = y_center + ry * Math.sin(theta) + ribbonThickness;
                frontPoints.push({x, y});
            }
            segments.push({
                isFront: true, k, ribbonClass, data: dataItem,
                pathData: `M ${frontPoints.map(pt => `${pt.x},${pt.y}`).join(' L ')} Z`
            });

            // --- BACK SEGMENT ---
            const backSweepRatio = (k === N - 1) ? 0.20 : 1.0; 
            const segmentSteps = Math.max(2, Math.floor(numSteps * backSweepRatio)); 
            
            let theta_start_back = k * 2 * Math.PI + Math.PI;
            let backPoints = [];
            
            for (let j = 0; j <= segmentSteps; j++) {
                const theta = theta_start_back + (j / segmentSteps) * (Math.PI * backSweepRatio);
                const p = theta / (N * 2 * Math.PI);
                const rx = getRadius(p);
                const ry = rx * tilt;
                
                const x = cx - rx * Math.cos(theta);
                const y_center = startY - p * totalY;
                const y = y_center + ry * Math.sin(theta);
                backPoints.push({x, y});
            }
            for (let j = segmentSteps; j >= 0; j--) {
                const theta = theta_start_back + (j / segmentSteps) * (Math.PI * backSweepRatio);
                const p = theta / (N * 2 * Math.PI);
                const rx = getRadius(p);
                const ry = rx * tilt;
                
                const x = cx - rx * Math.cos(theta);
                const y_center = startY - p * totalY;
                const y = y_center + ry * Math.sin(theta) + ribbonThickness;
                backPoints.push({x, y});
            }
            segments.push({
                isFront: false, k, ribbonClass, data: dataItem,
                pathData: `M ${backPoints.map(pt => `${pt.x},${pt.y}`).join(' L ')} Z`
            });
        }

        // 2. DRAW Z-SORTED 3D GEOMETRY
        chart.selectAll('.back-ribbon')
            .data(segments.filter(s => !s.isFront))
            .join('path')
            .attr("class", d => `back-ribbon segment-${d.ribbonClass}`)
            .attr("d", d => d.pathData)
            .attr("fill", d => d3.rgb(d.data.color).darker(1.2))
            .attr("stroke", d => d3.rgb(d.data.color).darker(1.5))
            .attr("stroke-width", 1);

        const frontRibbons = chart.selectAll('.front-ribbon')
            .data(segments.filter(s => s.isFront))
            .join('path')
            .attr("class", d => `front-ribbon segment-${d.ribbonClass}`)
            .attr("d", d => d.pathData)
            .attr("fill", d => d.data.color)
            .attr("stroke", d => d3.rgb(d.data.color).darker(0.3))
            .attr("stroke-width", 0.5)
            .style("transition", "filter 0.2s ease")
            .style("cursor", "pointer");

        chart.selectAll('.ribbon-text')
            .data(segments.filter(s => s.isFront))
            .join('text')
            .attr('class', d => `ribbon-text text-${d.ribbonClass}`) 
            .text(d => d.data.displayValue !== undefined ? d.data.displayValue : d.data.value)
            .attr('x', cx) 
            .attr('y', d => {
                const p = (d.k + 0.25) / N; 
                const rx = getRadius(p);
                const ry = rx * tilt;
                return startY - p * totalY + ry + (ribbonThickness / 2);
            })
            .attr('text-anchor', 'middle')
            .attr('alignment-baseline', 'middle')
            .attr('fill', '#FFFFFF')
            .style('font-weight', '900')
            .style('font-size', '14px') 
            .style('letter-spacing', '0.5px')
            .style('pointer-events', 'none')
            .style('filter', 'drop-shadow(0px 1px 3px rgba(0,0,0,0.6))');

        // 3. DRAW LEADER LINES & MAIN LABELS
        const labelsGroup = chart.append('g').attr('class', 'funnel-labels');
        const frontData = segments.filter(s => s.isFront);

        labelsGroup.selectAll('.leader-line')
            .data(frontData)
            .join('line')
            .attr('class', d => `leader-line line-${d.ribbonClass}`)
            .attr('x1', d => cx - getRadius(d.k / N)) 
            .attr('y1', d => startY - (d.k / N) * totalY + ribbonThickness / 2) 
            .attr('x2', d => cx - getRadius(d.k / N) - 30) 
            .attr('y2', d => startY - (d.k / N) * totalY + ribbonThickness / 2)
            .attr('stroke', '#AAA')
            .attr('stroke-width', 1.5) 
            .attr('stroke-dasharray', '2,2')
            .style("transition", "all 0.2s ease");

        const labelTexts = labelsGroup.selectAll('.leader-label')
            .data(frontData)
            .join('text')
            .attr('class', d => `leader-label label-${d.ribbonClass}`)
            .text(d => d.data.label) 
            .style('cursor', 'pointer')
            .style('transition', 'transform 0.2s ease, opacity 0.2s ease')
            .style('opacity', 0.8)
            .attr('transform', d => `translate(${cx - getRadius(d.k / N) - 40}, ${startY - (d.k / N) * totalY + ribbonThickness / 2})`)
            .attr('text-anchor', 'end')
            .attr('alignment-baseline', 'middle')
            .attr('font-size', '14px') 
            .attr('font-family', 'sans-serif')
            .attr('font-weight', '800')
            .attr('fill', d => d.data.color);

        // 4. DRAW MINIATURE LEGEND ON LEFT
        const legendGroup = chart.append('g')
            .attr('class', 'funnel-legend')
            .attr('transform', `translate(10, 240)`); 

        const sortedLegendData = [...allMetrics].sort((a, b) => b.value - a.value);

        const enhancedLegendData = sortedLegendData.map(d => {
            const isSafeEntity = ['Solar', 'Wind', 'Nuclear'].includes(d.id);
            return {
                ...d,
                containingRibbonId: isSafeEntity ? 'safeGroup' : d.id.toLowerCase()
            };
        });
        
        const legendRows = legendGroup.selectAll('.legend-row')
            .data(enhancedLegendData)
            .join('g')
            .attr('class', d => `legend-row row-${d.id.toLowerCase()}`)
            .attr('transform', (d, i) => `translate(0, ${i * 18})`) 
            .style('cursor', 'pointer');

        legendRows.append('rect')
            .attr('class', 'legend-color-box')
            .attr('x', 0)
            .attr('y', -8)
            .attr('width', 10) 
            .attr('height', 10)
            .attr('rx', 2)
            .attr('fill', d => d.color)
            .attr('stroke', d => d3.rgb(d.color).darker(0.5))
            .attr('stroke-width', 0.5) 
            .style("transition", "all 0.2s ease");

        legendRows.append('text')
            .attr('class', 'legend-text')
            .attr('x', 18)
            .attr('y', 1)
            .attr('font-size', '11px') 
            .attr('font-family', 'sans-serif')
            .attr('fill', '#555')
            .style("transition", "color 0.2s ease")
            .html(d => `<tspan font-weight="700">${d.label}</tspan>: <tspan font-weight="500">${d.value}</tspan>`);

        // 5. INTERACTION LOGIC
        const handleMouseOver = (event, d) => {
            chart.selectAll(`path.segment-${d.ribbonClass}`)
                .transition().duration(200)
                .attr('stroke', '#FFFFFF')
                .attr('stroke-width', 2.5) 
                .style('filter', 'drop-shadow(0px 8px 12px rgba(0,0,0,0.5))');

            chart.selectAll(`.line-${d.ribbonClass}`)
                .attr('stroke', '#222')
                .attr('stroke-width', 2)
                .attr('stroke-dasharray', 'none');

            chart.selectAll(`.label-${d.ribbonClass}`)
                .style('opacity', 1)
                .style('transform', `translate(${cx - getRadius(d.k / N) - 45}px, ${startY - (d.k / N) * totalY + ribbonThickness / 2}px)`);
        };

        const handleMouseOut = (event, d) => {
            chart.selectAll(`path.segment-${d.ribbonClass}`)
                .transition().duration(200)
                .attr("stroke", d3.rgb(d.data.color).darker(0.3))
                .attr("stroke-width", 0.5)
                .style('filter', 'none');

            chart.selectAll(`.line-${d.ribbonClass}`)
                .attr('stroke', '#AAA')
                .attr('stroke-width', 1.5)
                .attr('stroke-dasharray', '2,2');

            chart.selectAll(`.label-${d.ribbonClass}`)
                .style('opacity', 0.8)
                .style('transform', `translate(${cx - getRadius(d.k / N) - 40}px, ${startY - (d.k / N) * totalY + ribbonThickness / 2}px)`);
        };

        const handleLegendMouseOver = (event, d) => {
            chart.selectAll(`.row-${d.id.toLowerCase()} .legend-color-box`)
                .attr('width', 13)
                .attr('height', 13)
                .attr('y', -9.5)
                .attr('x', -1.5);
                
            chart.selectAll(`.row-${d.id.toLowerCase()} .legend-text`)
                .attr('fill', '#000');

            const targetData = groupedFunnelMetrics.find(m => (m.ribbonClassId || m.id.toLowerCase()) === d.containingRibbonId);
            if(!targetData) return;
            const k = groupedFunnelMetrics.indexOf(targetData);
            
            chart.selectAll(`path.segment-${d.containingRibbonId}`)
                .transition().duration(200)
                .attr('stroke', '#FFFFFF')
                .attr('stroke-width', 2.5) 
                .style('filter', 'drop-shadow(0px 8px 12px rgba(0,0,0,0.5))');

            chart.selectAll(`.line-${d.containingRibbonId}`)
                .attr('stroke', '#222')
                .attr('stroke-width', 2)
                .attr('stroke-dasharray', 'none');

            chart.selectAll(`.label-${d.containingRibbonId}`)
                .style('opacity', 1)
                .style('transform', `translate(${cx - getRadius(k / N) - 45}px, ${startY - (k / N) * totalY + ribbonThickness / 2}px)`);
        };

        const handleLegendMouseOut = (event, d) => {
            chart.selectAll(`.row-${d.id.toLowerCase()} .legend-color-box`)
                .attr('width', 10)
                .attr('height', 10)
                .attr('y', -8)
                .attr('x', 0);
                
            chart.selectAll(`.row-${d.id.toLowerCase()} .legend-text`)
                .attr('fill', '#555');

            const targetData = groupedFunnelMetrics.find(m => (m.ribbonClassId || m.id.toLowerCase()) === d.containingRibbonId);
            if(!targetData) return;
            const k = groupedFunnelMetrics.indexOf(targetData);

            chart.selectAll(`path.segment-${d.containingRibbonId}`)
                .transition().duration(200)
                .attr("stroke", d3.rgb(targetData.color).darker(0.3))
                .attr("stroke-width", 0.5)
                .style('filter', 'none');

            chart.selectAll(`.line-${d.containingRibbonId}`)
                .attr('stroke', '#AAA')
                .attr('stroke-width', 1.5)
                .attr('stroke-dasharray', '2,2');

            chart.selectAll(`.label-${d.containingRibbonId}`)
                .style('opacity', 0.8)
                .style('transform', `translate(${cx - getRadius(k / N) - 40}px, ${startY - (k / N) * totalY + ribbonThickness / 2}px)`);
        };

        frontRibbons.on('mouseenter', handleMouseOver).on('mouseleave', handleMouseOut);
        labelTexts.on('mouseenter', handleMouseOver).on('mouseleave', handleMouseOut);
        legendRows.on('mouseenter', handleLegendMouseOver).on('mouseleave', handleLegendMouseOut);

    }, [groupedFunnelMetrics, allMetrics]);

    return (
        <div ref={containerRef} style={{ width: '100%', maxWidth: '560px', margin: '0 auto', display: 'flex', justifyContent: 'center' }}>
            {groupedFunnelMetrics.length === 0 && <p style={{fontFamily: 'sans-serif', color: '#888'}}>Loading data...</p>}
        </div>
    );
}