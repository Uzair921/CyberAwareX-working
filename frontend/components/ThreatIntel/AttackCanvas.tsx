'use client';

import { useEffect, useRef, useState } from 'react';
import { Attack } from '@/lib/attackService';

interface AttackCanvasProps {
  attacks: Attack[];
  width?: number;
  height?: number;
}

export default function AttackCanvas({ attacks, width = 900, height = 500 }: AttackCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const animationRef = useRef<number | null>(null);
  const [activeAttacks, setActiveAttacks] = useState<{
    attack: Attack;
    startTime: number;
    duration: number;
    sourcePos: [number, number];
    targetPos: [number, number];
    controlPos: [number, number];
  }[]>([]);

  // Convert lat/lng to canvas coordinates
  const project = (lat: number, lng: number) => {
    const x = (lng + 180) / 360 * width;
    const y = (90 - lat) / 180 * height;
    return [x, y] as [number, number];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctxRef.current = ctx;

    // Set canvas size
    canvas.width = width;
    canvas.height = height;

    // Start render loop
    const render = () => {
      if (!ctxRef.current) return;
      const ctx = ctxRef.current;
      
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw background grid
      ctx.strokeStyle = '#1a2744';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < canvas.width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }
      for (let i = 0; i < canvas.height; i += 40) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
      }

      const now = Date.now();
      
      // Process new attacks
      const newActiveAttacks = [...activeAttacks];
      
      for (const attack of attacks) {
        const sourcePos = project(attack.sourceLat, attack.sourceLng);
        const targetPos = project(attack.targetLat, attack.targetLng);
        
        if (!sourcePos || !targetPos) continue;
        
        const dx = targetPos[0] - sourcePos[0];
        const dy = targetPos[1] - sourcePos[1];
        const dr = Math.sqrt(dx * dx + dy * dy);
        
        const midX = (sourcePos[0] + targetPos[0]) / 2;
        const midY = (sourcePos[1] + targetPos[1]) / 2;
        
        const nx = -dy / dr;
        const ny = dx / dr;
        const offset = dr * 0.3;
        const controlPos: [number, number] = [midX + nx * offset, midY + ny * offset];

        // Check if attack already exists
        const existing = newActiveAttacks.find(a => a.attack.id === attack.id);
        if (!existing) {
          newActiveAttacks.push({
            attack,
            startTime: now,
            duration: 1500,
            sourcePos,
            targetPos,
            controlPos
          });
        }
      }

      // Keep only active attacks
      const filtered = newActiveAttacks.filter(a => now - a.startTime < a.duration + 1000);
      
      // Draw active attacks
      for (const anim of filtered) {
        const elapsed = now - anim.startTime;
        const progress = Math.min(elapsed / anim.duration, 1);
        const { sourcePos, targetPos, controlPos, attack } = anim;

        // Current position along quadratic bezier
        const t = progress;
        const x = Math.pow(1 - t, 2) * sourcePos[0] + 2 * (1 - t) * t * controlPos[0] + Math.pow(t, 2) * targetPos[0];
        const y = Math.pow(1 - t, 2) * sourcePos[1] + 2 * (1 - t) * t * controlPos[1] + Math.pow(t, 2) * targetPos[1];

        // Draw path
        ctx.beginPath();
        ctx.moveTo(sourcePos[0], sourcePos[1]);
        ctx.quadraticCurveTo(controlPos[0], controlPos[1], targetPos[0], targetPos[1]);
        ctx.strokeStyle = attack.color;
        ctx.globalAlpha = 0.15;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw active segment
        const partialControlX = sourcePos[0] + t * (controlPos[0] - sourcePos[0]);
        const partialControlY = sourcePos[1] + t * (controlPos[1] - sourcePos[1]);
        
        ctx.beginPath();
        ctx.moveTo(sourcePos[0], sourcePos[1]);
        ctx.quadraticCurveTo(partialControlX, partialControlY, x, y);
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 2;
        ctx.shadowColor = attack.color;
        ctx.shadowBlur = 8;
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        // Draw head particle
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();

        // Draw source blip
        ctx.beginPath();
        ctx.arc(sourcePos[0], sourcePos[1], 2, 0, Math.PI * 2);
        ctx.fillStyle = attack.color;
        ctx.fill();

        // Draw target blip (fading)
        if (progress > 0.9) {
          const blipProgress = (progress - 0.9) / 0.1;
          const radius = 2 + blipProgress * 20;
          const opacity = 1 - blipProgress;
          
          ctx.beginPath();
          ctx.arc(targetPos[0], targetPos[1], radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${opacity * 0.3})`;
          ctx.strokeStyle = attack.color;
          ctx.globalAlpha = opacity;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      setActiveAttacks(filtered);
      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [attacks, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 z-10 pointer-events-none w-full h-full"
      style={{ width: '100%', height: '100%' }}
    />
  );
}
