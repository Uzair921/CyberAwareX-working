'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';

interface WorldMapProps {
  data: Array<{ code: string; count: number }>;
  onCountryClick?: (country: string) => void;
}

export default function WorldMap({ data, onCountryClick }: WorldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!data || data.length === 0 || !svgRef.current) return;

    const width = 900;
    const height = 500;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const projection = d3.geoMercator()
      .scale(130)
      .translate([width / 2, height / 1.5]);

    const path = d3.geoPath().projection(projection);

    // Color scale
    const maxCount = d3.max(data, d => d.count) || 1;
    const colorScale = d3.scaleSequential(d3.interpolateReds)
      .domain([0, maxCount]);

    // Create country map
    const countryMap = new Map();
    data.forEach(d => {
      countryMap.set(d.code, d.count);
    });

    // Load world map data
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(res => res.json())
      .then(world => {
        const countries = (topojson as any).feature(world, world.objects.countries);

        svg.selectAll('path')
          .data(countries.features)
          .enter()
          .append('path')
          .attr('d', path as any)
          .attr('fill', (d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            const count = countryMap.get(code) || 0;
            return count > 0 ? colorScale(count) : '#1e293b';
          })
          .attr('stroke', '#334155')
          .attr('stroke-width', 0.5)
          .style('cursor', 'pointer')
          .on('click', (event: any, d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            if (onCountryClick && countryMap.get(code)) {
              onCountryClick(code);
            }
          })
          .append('title')
          .text((d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            const count = countryMap.get(code) || 0;
            return `${d.properties?.name || code}: ${count} attacks`;
          });

        // Add legend
        const legend = svg.append('g')
          .attr('transform', `translate(${width - 150}, ${height - 80})`);

        legend.append('rect')
          .attr('width', 120)
          .attr('height', 30)
          .attr('fill', '#0f1929')
          .attr('rx', 4)
          .attr('stroke', '#334155');

        const legendGradient = legend.append('defs')
          .append('linearGradient')
          .attr('id', 'legendGradient')
          .attr('x1', '0%').attr('y1', '0%')
          .attr('x2', '100%').attr('y2', '0%');

        legendGradient.append('stop')
          .attr('offset', '0%')
          .attr('style', 'stop-color:#fee0d2;stop-opacity:1');

        legendGradient.append('stop')
          .attr('offset', '100%')
          .attr('style', 'stop-color:#de2d26;stop-opacity:1');

        legend.append('rect')
          .attr('x', 10)
          .attr('y', 8)
          .attr('width', 80)
          .attr('height', 10)
          .attr('fill', 'url(#legendGradient)')
          .attr('rx', 2);

        legend.append('text')
          .attr('x', 10)
          .attr('y', 28)
          .attr('fill', '#64748b')
          .attr('font-size', 8)
          .text('Low');

        legend.append('text')
          .attr('x', 70)
          .attr('y', 28)
          .attr('fill', '#64748b')
          .attr('font-size', 8)
          .text('High');

        legend.append('text')
          .attr('x', 10)
          .attr('y', 42)
          .attr('fill', '#64748b')
          .attr('font-size', 8)
          .text('Attack Density');
      });
  }, [data, onCountryClick]);

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox="0 0 900 500"
        className="bg-[#0a1628] rounded-xl"
      />
    </div>
  );
}
