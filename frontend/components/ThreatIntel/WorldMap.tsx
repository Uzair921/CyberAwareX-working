'use client';

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';

interface CountryData {
  code: string;
  name: string;
  count: number;
  lat: number;
  lng: number;
}

interface FlowData {
  id: string;
  source: string;
  target: string;
  severity: string;
  title: string;
  source_name?: string;
  target_name?: string;
}

interface WorldMapProps {
  data: CountryData[];
  flows?: FlowData[];
  onCountryClick?: (country: string) => void;
  liveCount?: number;
}

export default function WorldMap({ data = [], flows = [], onCountryClick, liveCount = 0 }: WorldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const animationRef = useRef<NodeJS.Timeout | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 900;
    const height = 500;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    // Projection
    const projection = d3.geoMercator()
      .scale(130)
      .translate([width / 2, height / 1.5]);

    const path = d3.geoPath().projection(projection);

    // Color scale
    const maxCount = data.length > 0 ? d3.max(data, d => d.count) || 1 : 1;
    const colorScale = d3.scaleSequential(d3.interpolateReds)
      .domain([0, maxCount]);

    const countryMap = new Map();
    data.forEach(d => countryMap.set(d.code, d.count));

    // Load world map data
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(res => {
        if (!res.ok) throw new Error('Failed to load world map');
        return res.json();
      })
      .then(world => {
        setMapLoaded(true);
        const countriesGeo = (topojson as any).feature(world, world.objects.countries);

        // Draw countries
        svg.selectAll('path.country')
          .data(countriesGeo.features)
          .enter()
          .append('path')
          .attr('class', 'country')
          .attr('d', path as any)
          .attr('fill', (d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            return countryMap.has(code) ? colorScale(countryMap.get(code)) : '#1a2744';
          })
          .attr('stroke', (d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            return countryMap.has(code) ? '#3b82f6' : '#1e293b';
          })
          .attr('stroke-width', 0.5)
          .style('cursor', 'pointer')
          .style('transition', 'fill 0.2s, stroke 0.2s')
          .on('mouseenter', (event: any, d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            const count = countryMap.get(code);
            if (count) {
              d3.select(event.currentTarget)
                .attr('stroke', '#60a5fa')
                .attr('stroke-width', 2);
              setTooltip({
                x: event.pageX - 80,
                y: event.pageY - 40,
                text: `${d.properties?.name || code}: ${count} attacks`
              });
            }
          })
          .on('mousemove', (event: any) => {
            if (tooltip) {
              setTooltip({
                x: event.pageX - 80,
                y: event.pageY - 40,
                text: tooltip.text
              });
            }
          })
          .on('mouseout', (event: any) => {
            d3.select(event.currentTarget)
              .attr('stroke', (d: any) => {
                const code = d.properties?.iso_a2 || d.id;
                return countryMap.has(code) ? '#3b82f6' : '#1e293b';
              })
              .attr('stroke-width', 0.5);
            setTooltip(null);
          })
          .on('click', (event: any, d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            if (onCountryClick && countryMap.has(code)) {
              onCountryClick(code);
            }
          });

        // Draw country labels
        svg.selectAll('text.label')
          .data(countriesGeo.features)
          .enter()
          .filter((d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            return countryMap.has(code) && countryMap.get(code) > 2;
          })
          .append('text')
          .attr('class', 'label')
          .attr('transform', (d: any) => {
            const centroid = path.centroid(d);
            return `translate(${centroid[0]}, ${centroid[1]})`;
          })
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'central')
          .attr('fill', '#64748b')
          .attr('font-size', '6px')
          .attr('font-weight', 'bold')
          .text((d: any) => {
            const code = d.properties?.iso_a2 || d.id;
            return countryMap.has(code) ? code : '';
          });

        // Draw attack flow lines
        if (flows && flows.length > 0) {
          const flowGroup = svg.append('g').attr('class', 'flows');
          
          function animateFlows() {
            flowGroup.selectAll('*').remove();
            
            flows.slice(0, 15).forEach((flow, index) => {
              const sourceCoords = projection([COUNTRIES[flow.source]?.lng || 0, COUNTRIES[flow.source]?.lat || 0]);
              const targetCoords = projection([COUNTRIES[flow.target]?.lng || 0, COUNTRIES[flow.target]?.lat || 0]);
              
              if (!sourceCoords || !targetCoords) return;
              
              const color = flow.severity === 'critical' ? '#ef4444' : 
                           flow.severity === 'high' ? '#f97316' : '#3b82f6';
              
              // Path line
              const line = flowGroup.append('line')
                .attr('x1', sourceCoords[0])
                .attr('y1', sourceCoords[1])
                .attr('x2', sourceCoords[0])
                .attr('y2', sourceCoords[1])
                .attr('stroke', color)
                .attr('stroke-width', 1.5)
                .attr('opacity', 0.6)
                .style('stroke-dasharray', '6,4');

              // Animate line
              setTimeout(() => {
                line.transition()
                  .duration(1200 + index * 150)
                  .attr('x2', targetCoords[0])
                  .attr('y2', targetCoords[1])
                  .attr('opacity', 0.3)
                  .transition()
                  .duration(800)
                  .attr('opacity', 0)
                  .remove();

                // Pulse dot
                flowGroup.append('circle')
                  .attr('cx', sourceCoords[0])
                  .attr('cy', sourceCoords[1])
                  .attr('r', 3)
                  .attr('fill', color)
                  .attr('opacity', 0.9)
                  .transition()
                  .duration(1200 + index * 150)
                  .attr('r', 8)
                  .attr('opacity', 0)
                  .remove();

                // Glow
                flowGroup.append('circle')
                  .attr('cx', sourceCoords[0])
                  .attr('cy', sourceCoords[1])
                  .attr('r', 5)
                  .attr('fill', color)
                  .attr('opacity', 0.3)
                  .transition()
                  .duration(1200 + index * 150)
                  .attr('r', 20)
                  .attr('opacity', 0)
                  .remove();
              }, index * 200);
            });
          }

          animateFlows();

          // Repeat animation
          if (animationRef.current) clearInterval(animationRef.current);
          animationRef.current = setInterval(animateFlows, 5000);
        }

        // Live badge
        if (liveCount && liveCount > 0) {
          const badge = svg.append('g').attr('transform', 'translate(20, 20)');
          
          badge.append('rect')
            .attr('width', 140)
            .attr('height', 34)
            .attr('fill', '#ef4444')
            .attr('rx', 17)
            .attr('opacity', 0.9);

          badge.append('rect')
            .attr('width', 140)
            .attr('height', 34)
            .attr('fill', '#ef4444')
            .attr('rx', 17)
            .attr('opacity', 0.3)
            .style('animation', 'pulse 1.5s ease-in-out infinite');

          badge.append('circle')
            .attr('cx', 35)
            .attr('cy', 17)
            .attr('r', 6)
            .attr('fill', 'white')
            .attr('opacity', 0.8);

          badge.append('circle')
            .attr('cx', 35)
            .attr('cy', 17)
            .attr('r', 14)
            .attr('fill', 'white')
            .attr('opacity', 0.15)
            .style('animation', 'pulse-ring 1.5s ease-in-out infinite');

          badge.append('text')
            .attr('x', 52)
            .attr('y', 22)
            .attr('fill', 'white')
            .attr('font-size', 13)
            .attr('font-weight', 'bold')
            .text(`🔴 ${liveCount} Live`);
        }

        // Stats overlay
        const statsGroup = svg.append('g').attr('transform', `translate(20, ${height - 60})`);
        statsGroup.append('rect')
          .attr('width', 280)
          .attr('height', 40)
          .attr('fill', '#0f1929')
          .attr('rx', 8)
          .attr('opacity', 0.85);

        statsGroup.append('text')
          .attr('x', 15)
          .attr('y', 18)
          .attr('fill', '#94a3b8')
          .attr('font-size', 11)
          .text(`🌍 ${data.length} countries • 🔴 ${liveCount || 0} live`);

        statsGroup.append('text')
          .attr('x', 15)
          .attr('y', 34)
          .attr('fill', '#475569')
          .attr('font-size', 9)
          .text(`Updated: ${new Date().toLocaleTimeString()}`);

        // Legend
        const legend = svg.append('g').attr('transform', `translate(${width - 150}, ${height - 60})`);
        legend.append('rect')
          .attr('width', 120)
          .attr('height', 25)
          .attr('fill', '#0f1929')
          .attr('rx', 4)
          .attr('stroke', '#334155');

        const grad = legend.append('defs')
          .append('linearGradient')
          .attr('id', 'legendGrad')
          .attr('x1', '0%').attr('y1', '0%')
          .attr('x2', '100%').attr('y2', '0%');

        grad.append('stop').attr('offset', '0%').attr('style', 'stop-color:#fee0d2');
        grad.append('stop').attr('offset', '100%').attr('style', 'stop-color:#de2d26');

        legend.append('rect')
          .attr('x', 10)
          .attr('y', 6)
          .attr('width', 80)
          .attr('height', 8)
          .attr('fill', 'url(#legendGrad)')
          .attr('rx', 2);

        legend.append('text')
          .attr('x', 10)
          .attr('y', 22)
          .attr('fill', '#64748b')
          .attr('font-size', 8)
          .text('Low');

        legend.append('text')
          .attr('x', 70)
          .attr('y', 22)
          .attr('fill', '#64748b')
          .attr('font-size', 8)
          .text('High');

        // Add CSS animations
        const style = document.createElement('style');
        style.textContent = `
          @keyframes pulse {
            0%, 100% { opacity: 0.3; }
            50% { opacity: 0.6; }
          }
          @keyframes pulse-ring {
            0%, 100% { opacity: 0.15; transform: scale(1); }
            50% { opacity: 0.05; transform: scale(1.8); }
          }
          .country {
            transition: fill 0.3s, stroke 0.3s;
          }
          .country:hover {
            stroke: #60a5fa !important;
            stroke-width: 2px !important;
          }
        `;
        document.head.appendChild(style);

        setMapLoaded(true);
      })
      .catch(err => {
        console.error('Error loading map:', err);
        // Show error message on map
        svg.append('text')
          .attr('x', width / 2)
          .attr('y', height / 2)
          .attr('text-anchor', 'middle')
          .attr('fill', '#64748b')
          .attr('font-size', 14)
          .text('🌍 Loading world map...');
      });

    return () => {
      if (animationRef.current) clearInterval(animationRef.current);
    };

  }, [data, flows, onCountryClick, liveCount]);

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        ref={svgRef}
        width="100%"
        height="500px"
        viewBox="0 0 900 500"
        className="bg-[#0a1628] rounded-xl"
        style={{ minHeight: '500px' }}
      />
      {tooltip && (
        <div
          className="fixed bg-[#0d1b2e] border border-[#1e3a5f] rounded-lg px-3 py-2 text-sm text-white pointer-events-none z-50 shadow-xl"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.text}
        </div>
      )}
      {!mapLoaded && data.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a1628]/50">
          <div className="text-[#64748b] text-sm">Loading map...</div>
        </div>
      )}
    </div>
  );
}

// Country data for animation
const COUNTRIES: Record<string, {lat: number, lng: number}> = {
  'US': {lat: 37.0902, lng: -95.7129},
  'CN': {lat: 35.8617, lng: 104.1954},
  'RU': {lat: 61.5240, lng: 105.3188},
  'GB': {lat: 55.3781, lng: -3.4360},
  'DE': {lat: 51.1657, lng: 10.4515},
  'FR': {lat: 46.2276, lng: 2.2137},
  'IN': {lat: 20.5937, lng: 78.9629},
  'BR': {lat: -14.2350, lng: -51.9253},
  'JP': {lat: 36.2048, lng: 138.2529},
  'KR': {lat: 35.9078, lng: 127.7669},
  'NL': {lat: 52.1326, lng: 5.2913},
  'SE': {lat: 60.1282, lng: 18.6435},
  'RO': {lat: 45.9432, lng: 24.9668},
  'VN': {lat: 14.0583, lng: 108.2772},
  'CA': {lat: 56.1304, lng: -106.3468},
  'AU': {lat: -25.2744, lng: 133.7751},
  'IT': {lat: 41.8719, lng: 12.5674},
  'ES': {lat: 40.4637, lng: -3.7492},
  'MX': {lat: 23.6345, lng: -102.5528},
  'ID': {lat: -0.7893, lng: 113.9213},
  'TR': {lat: 38.9637, lng: 35.2433},
  'PL': {lat: 51.9194, lng: 19.1451},
  'SA': {lat: 23.8859, lng: 45.0792},
  'UA': {lat: 48.3794, lng: 31.1656},
  'IL': {lat: 31.0461, lng: 34.8516},
  'IR': {lat: 32.4279, lng: 53.6880},
  'PK': {lat: 30.3753, lng: 69.3451},
  'TH': {lat: 15.8700, lng: 100.9925},
  'SG': {lat: 1.3521, lng: 103.8198},
  'NZ': {lat: -40.9006, lng: 174.8860},
  'ZA': {lat: -30.5595, lng: 22.9375},
  'EG': {lat: 26.8206, lng: 30.8025},
  'NG': {lat: 9.0820, lng: 8.6753},
  'KE': {lat: -1.2921, lng: 36.8219},
  'AR': {lat: -38.4161, lng: -63.6167},
  'CL': {lat: -35.6751, lng: -71.5430},
  'CO': {lat: 4.5709, lng: -74.2973},
  'PE': {lat: -9.1900, lng: -75.0152},
  'MY': {lat: 4.2105, lng: 101.9758},
  'PH': {lat: 12.8797, lng: 121.7740},
  'AE': {lat: 23.4241, lng: 53.8478},
  'CH': {lat: 46.8182, lng: 8.2275},
  'AT': {lat: 47.5162, lng: 14.5501},
  'BE': {lat: 50.5039, lng: 4.4699},
  'DK': {lat: 56.2639, lng: 9.5018},
  'FI': {lat: 61.9241, lng: 25.7482},
  'NO': {lat: 60.4720, lng: 8.4689},
  'PT': {lat: 39.3999, lng: -8.2245},
  'GR': {lat: 39.0742, lng: 21.8243},
  'CZ': {lat: 49.8175, lng: 15.4730},
  'HU': {lat: 47.1625, lng: 19.5033},
  'SK': {lat: 48.6690, lng: 19.6990},
  'SI': {lat: 46.1512, lng: 14.9955},
  'HR': {lat: 45.1000, lng: 15.2000},
  'TW': {lat: 23.5, lng: 121.0},
  'HK': {lat: 22.3193, lng: 114.1694},
};
