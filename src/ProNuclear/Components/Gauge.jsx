import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

export default function Gauge({ label, color, icon, value }) {
    const containerRef = useRef(null);
    const updateFnRef = useRef(null);

    useEffect(() => {
        if (!containerRef.current) return;

        const group = d3.select(containerRef.current);
        group.selectAll('*').remove(); 

        const header = group.append('div').attr('class', 'gauge-header');
        header.append('div').attr('class', 'gauge-label').html(`<span class="header-icon">${icon}</span> ${label}`);

        const body = group.append('div').attr('class', 'gauge-body');
        const circleWrap = body.append('div').attr('class', 'gauge-unit-wrap');

        const svg = circleWrap.append('svg').attr('viewBox', '0 0 200 200');
        const g = svg.append('g').attr('transform', 'translate(100, 100)'); 

        const defs = svg.append("defs");
        const filter = defs.append("filter")
            .attr("id", "drop-shadow")
            .attr("height", "130%");

        filter.append("feGaussianBlur")
            .attr("in", "SourceAlpha")
            .attr("stdDeviation", 3)
            .attr("result", "blur");

        filter.append("feOffset")
            .attr("in", "blur")
            .attr("dx", 1)
            .attr("dy", 2)
            .attr("result", "offsetBlur");

        const feMerge = filter.append("feMerge");
        feMerge.append("feMergeNode").attr("in", "offsetBlur");
        feMerge.append("feMergeNode").attr("in", "SourceGraphic");

        const arcScale = d3.scaleLinear().domain([0, 100]).range([-Math.PI * 0.72, Math.PI * 0.72]);

        g.append('path')
            .attr('d', d3.arc().innerRadius(55).outerRadius(88).startAngle(-Math.PI * 0.72).endAngle(Math.PI * 0.72))
            .attr('fill', '#E0E0E0')
            .style("filter", "url(#drop-shadow)"); 

        const fill = g.append('path')
            .datum({endAngle: -Math.PI * 0.72})
            .attr('fill', color)
            .style("filter", "url(#drop-shadow)"); 

        g.append('text')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .style('font-size', '30px')
            .text(icon);

        const needleGroup = g.append('g').attr('class', 'needle-group');

        needleGroup.append('path')
            .attr('d', 'M -4,0 L 0,-62 L 4,0 Z') 
            .attr('fill', '#333');

        needleGroup.append('circle')
            .attr('r', 8)
            .attr('fill', '#333');

        const valText = circleWrap.append('div').attr('class', 'gauge-val');

        updateFnRef.current = (val) => {
            const target = arcScale(val);
            fill.transition().duration(800).attrTween('d', function(d) {
                const i = d3.interpolate(d.endAngle, target);
                return t => {
                    d.endAngle = i(t);
                    return d3.arc().innerRadius(55).outerRadius(88).startAngle(-Math.PI * 0.72).endAngle(d.endAngle)();
                };
            });
            needleGroup.transition().duration(800).attr('transform', `rotate(${(target * 180) / Math.PI})`);
            valText.text(Math.round(val));
        };

        updateFnRef.current(value);

    }, [label, color, icon]); 

    useEffect(() => {
        if (updateFnRef.current) {
            updateFnRef.current(value);
        }
    }, [value]);

    return <div className="gauge-group" ref={containerRef}></div>;
}