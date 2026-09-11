'use client';

import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  MarkerType,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import {
  Network, Loader2, RefreshCw, Shield, Save, Link2, Trash2,
  ArrowRight, GitBranch, Eye, Unplug, Square, Circle, BoxSelect,
  Download, PanelRightOpen, PanelRightClose,
} from 'lucide-react';

type ArchData = {
  label: string;
  zone?: string;
  asset_type?: string;
  exposure?: string;
  criticality?: string;
  ip_address?: string;
  asset_id?: string;
  color?: string;
  kind: 'asset' | 'zone' | 'shape';
  shape?: 'rect' | 'ellipse' | 'boundary';
  width?: number;
  height?: number;
};

type EdgeMeta = {
  kind?: string;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  edgeColor?: string;
  edgeType?: 'smoothstep' | 'straight' | 'step';
  direction?: 'forward' | 'both';
};

type CtxMenu = { x: number; y: number; nodeId: string; data: ArchData } | null;

const ZONE_COLORS: Record<string, string> = {
  internet: '#EF4444', edge: '#F97316', dmz: '#EAB308',
  internal: '#22C55E', restricted: '#3B82F6', cloud: '#8B5CF6',
};
const LANE_W = 320;
const LANE_H_MIN = 900;

const EDGE_COLORS = [
  { id: 'trust', color: '#60A5FA', label: 'Trust' },
  { id: 'data', color: '#22C55E', label: 'Data' },
  { id: 'admin', color: '#F59E0B', label: 'Admin' },
  { id: 'internet', color: '#EF4444', label: 'Internet' },
  { id: 'mgmt', color: '#A78BFA', label: 'Mgmt' },
];

function strokeDash(s?: string) {
  if (s === 'dashed') return '8 6';
  if (s === 'dotted') return '2 4';
  return undefined;
}
function buildEdgeStyle(m: EdgeMeta): React.CSSProperties {
  return { stroke: m.edgeColor || '#60A5FA', strokeWidth: 2.5, strokeDasharray: strokeDash(m.lineStyle) };
}

function AssetNode({ data, selected }: { data: ArchData; selected?: boolean }) {
  const border = data.criticality === 'critical' ? '#EF4444' : selected ? '#3B82F6' : '#4B5563';
  return (
    <div style={{
      background: '#111827', border: `2px solid ${border}`, color: '#E5E7EB',
      borderRadius: 10, padding: '12px 16px', minWidth: 200, maxWidth: 260, fontSize: 13,
      boxShadow: selected ? '0 0 0 2px #3B82F655' : '0 2px 8px #0006',
    }}>
      <Handle type="target" position={Position.Left} style={{ background: '#60A5FA', width: 10, height: 10 }} />
      <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.label}</div>
      <div style={{ color: '#94A3B8', marginTop: 4, fontSize: 12 }}>{data.asset_type || data.exposure || 'asset'}</div>
      {data.ip_address ? (
        <div style={{ color: '#64748B', fontFamily: 'ui-monospace, monospace', fontSize: 11, marginTop: 2 }}>{data.ip_address}</div>
      ) : null}
      <Handle type="source" position={Position.Right} style={{ background: '#60A5FA', width: 10, height: 10 }} />
    </div>
  );
}

function ZoneNode({ data }: { data: ArchData }) {
  return (
    <div style={{
      background: data.color || '#6B7280', color: '#fff', borderRadius: 8,
      padding: '8px 14px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', minWidth: 140,
    }}>{data.label}</div>
  );
}

function ShapeNode({ data, selected }: { data: ArchData; selected?: boolean }) {
  const w = data.width || 220, h = data.height || 140;
  const isEllipse = data.shape === 'ellipse';
  const isBoundary = data.shape === 'boundary';
  return (
    <div style={{
      width: w, height: h, borderRadius: isEllipse ? '50%' : 12,
      border: isBoundary ? `2px dashed ${data.color || '#94A3B8'}` : `2px solid ${selected ? '#3B82F6' : data.color || '#64748B'}`,
      background: isBoundary ? 'transparent' : `${data.color || '#334155'}22`,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 10,
      color: '#E5E7EB', fontSize: 12, fontWeight: 600,
    }}>{data.label}</div>
  );
}

function SwimlaneNode({ data }: { data: { label: string; color: string; height: number } }) {
  return (
    <div style={{
      width: LANE_W - 20, height: data.height, borderRadius: 14,
      background: `${data.color}12`, border: `1px solid ${data.color}40`, pointerEvents: 'none',
    }}>
      <div style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: data.color, padding: '10px 4px', textTransform: 'uppercase' }}>
        {data.label}
      </div>
    </div>
  );
}

const nodeTypes = { asset: AssetNode, zone: ZoneNode, shape: ShapeNode, swimlane: SwimlaneNode };

function makeSwimlanes(zones: any[], assetCountByZone?: Record<string, number>): Node[] {
  const list = zones?.length ? zones : Object.keys(ZONE_COLORS).map((id, i) => ({ id, name: id, color: ZONE_COLORS[id], order: i }));
  return list.map((z: any, i: number) => {
    const count = assetCountByZone?.[z.id] || 0;
    const h = Math.max(LANE_H_MIN, 80 + count * 95 + 40);
    return {
      id: `swimlane-${z.id}`, type: 'swimlane',
      position: { x: i * LANE_W, y: 0 },
      data: { label: z.name || z.id, color: z.color || ZONE_COLORS[z.id] || '#64748B', height: h },
      draggable: false, selectable: false, connectable: false, zIndex: -10,
    };
  });
}

function toFlowNodes(raw: any[], zones: any[]): Node[] {
  const assetRows = (raw || []).filter((n: any) => n.type === 'asset');
  const byZone: Record<string, number> = {};
  assetRows.forEach((n: any) => {
    const z = n.zone || 'internal';
    byZone[z] = (byZone[z] || 0) + 1;
  });
  const swim = makeSwimlanes(zones, byZone);
  const mapped = (raw || []).filter((n: any) => n.type !== 'swimlane').map((n: any) => {
    if (n.type === 'shape') {
      return {
        id: String(n.id), type: 'shape', position: n.position || { x: 100, y: 100 }, zIndex: 0,
        data: { label: n.label || 'Shape', kind: 'shape' as const, shape: n.shape || 'rect', color: n.color || '#64748B', width: n.width || 220, height: n.height || 140 },
        style: { width: n.width || 220, height: n.height || 140 }, draggable: true,
      } as Node;
    }
    const isZone = n.type === 'zone';
    const zoneId = n.zone || String(n.id || '').replace('zone-', '');
    const zColor = (zones || []).find((z: any) => z.id === zoneId)?.color || ZONE_COLORS[zoneId] || '#6B7280';
    // Spread assets more: larger lane spacing already via LANE_W
    const pos = n.position || { x: 0, y: 0 };
    return {
      id: String(n.id), type: isZone ? 'zone' : 'asset', position: pos, zIndex: isZone ? 2 : 1,
      data: {
        label: n.label || n.id, zone: n.zone, asset_type: n.asset_type, exposure: n.exposure,
        criticality: n.criticality, ip_address: n.ip_address, asset_id: n.asset_id,
        color: n.color || zColor, kind: (isZone ? 'zone' : 'asset') as const,
      },
      draggable: true,
    } as Node;
  });
  return [...swim, ...mapped];
}

function toFlowEdges(raw: any[]): Edge[] {
  return (raw || []).map((e: any) => {
    const meta: EdgeMeta = {
      kind: e.type || e.kind || 'link', lineStyle: e.lineStyle || 'solid',
      edgeColor: e.edgeColor || (e.type === 'zone_link' ? '#475569' : '#60A5FA'),
      edgeType: e.edgeType || 'smoothstep', direction: e.direction || 'forward',
    };
    return {
      id: e.id || `e-${e.source}-${e.target}`, source: String(e.source), target: String(e.target),
      label: e.label || '', type: meta.edgeType, animated: meta.kind === 'zone_link',
      style: buildEdgeStyle(meta),
      markerEnd: { type: MarkerType.ArrowClosed, color: meta.edgeColor || '#60A5FA', width: 18, height: 18 },
      markerStart: meta.direction === 'both' ? { type: MarkerType.ArrowClosed, color: meta.edgeColor || '#60A5FA', width: 18, height: 18 } : undefined,
      data: meta,
    } as Edge;
  });
}

function ArchitectureCanvas() {
  const [version, setVersion] = useState<number | undefined>();
  const [zones, setZones] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [selectedNode, setSelectedNode] = useState<ArchData | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false); // default CLOSED → more canvas

  const [linkLabel, setLinkLabel] = useState('communicates');
  const [lineStyle, setLineStyle] = useState<'solid' | 'dashed' | 'dotted'>('solid');
  const [edgeType, setEdgeType] = useState<'smoothstep' | 'straight' | 'step'>('smoothstep');
  const [edgeColor, setEdgeColor] = useState('#60A5FA');
  const [direction, setDirection] = useState<'forward' | 'both'>('forward');

  const [ctx, setCtx] = useState<CtxMenu>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { fitView, getNodes } = useReactFlow();

  const selectedEdge = useMemo(() => edges.find((e) => e.id === selectedEdgeId) || null, [edges, selectedEdgeId]);

  const applyGraph = useCallback((data: any) => {
    setVersion(data.version);
    setZones(data.zones || []);
    setMeta(data.meta || null);
    setNodes(toFlowNodes(data.nodes || [], data.zones || []));
    setEdges(toFlowEdges(data.edges || []));
    setSelectedEdgeId(null);
    setSelectedNode(null);
    setCtx(null);
    setConnectFrom(null);
    setTimeout(() => {
      const content = getNodes().filter(
        (n) => n.type === 'asset' || n.type === 'zone' || n.type === 'shape'
      );
      if (content.length) {
        fitView({ nodes: content, padding: 0.25, maxZoom: 1.0, minZoom: 0.4, duration: 200 });
      } else {
        fitView({ padding: 0.2, maxZoom: 1.0, duration: 200 });
      }
    }, 120);
  }, [setNodes, setEdges, fitView, getNodes]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/api/v1/architecture/as-is');
      applyGraph(res.data);
      setMsg(`Loaded ${res.data?.nodes?.length || 0} nodes`);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Load failed');
    } finally { setLoading(false); }
  }, [applyGraph]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onDoc = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as HTMLElement)) setCtx(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setConnectFrom(null); setCtx(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const makeLink = useCallback((source: string, target: string) => {
    if (source === target || source.startsWith('swimlane-') || target.startsWith('swimlane-')) return;
    const meta: EdgeMeta = { kind: 'manual_link', lineStyle, edgeColor, edgeType, direction };
    setEdges((eds) => {
      if (eds.some((e) => e.source === source && e.target === target)) { setMsg('Link exists'); return eds; }
      return addEdge({
        id: `manual-${source}-${target}-${Date.now()}`, source, target, type: edgeType, label: linkLabel,
        style: buildEdgeStyle(meta),
        markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor, width: 18, height: 18 },
        markerStart: direction === 'both' ? { type: MarkerType.ArrowClosed, color: edgeColor, width: 18, height: 18 } : undefined,
        data: meta,
      }, eds);
    });
    setMsg('Link created');
  }, [lineStyle, edgeColor, edgeType, direction, linkLabel, setEdges]);

  const onConnect = useCallback((conn: Connection) => {
    if (!editMode || !conn.source || !conn.target) return;
    makeLink(conn.source, conn.target);
  }, [editMode, makeLink]);

  const addShape = (shape: 'rect' | 'ellipse' | 'boundary') => {
    const id = `shape-${shape}-${Date.now()}`;
    const labels = { rect: 'VLAN / Segment', ellipse: 'Cluster', boundary: 'Trust boundary' };
    const colors = { rect: '#38BDF8', ellipse: '#A78BFA', boundary: '#F87171' };
    const w = shape === 'ellipse' ? 200 : 240, h = shape === 'ellipse' ? 160 : 150;
    setNodes((nds) => [...nds, {
      id, type: 'shape', position: { x: 140, y: 180 }, zIndex: 0,
      data: { label: labels[shape], kind: 'shape', shape, color: colors[shape], width: w, height: h },
      style: { width: w, height: h }, draggable: true,
    }]);
    setMsg(`Added ${labels[shape]}`);
  };

  const exportPng = async () => {
    const el = document.querySelector('.react-flow') as HTMLElement | null;
    if (!el) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(el, { backgroundColor: '#0B1220', pixelRatio: 2, filter: (n) => !n?.classList?.contains('react-flow__controls') });
      const a = document.createElement('a'); a.href = dataUrl; a.download = `architecture-v${version || 1}.png`; a.click();
      setMsg('PNG exported');
    } catch (e: any) { setError(e?.message || 'Export failed'); }
    finally { setExporting(false); }
  };

  const onNodeContextMenu = useCallback((event: React.MouseEvent, node: Node) => {
    event.preventDefault();
    const d = node.data as ArchData;
    if (d.kind === 'zone' || node.type === 'swimlane') return;
    setCtx({ x: event.clientX, y: event.clientY, nodeId: node.id, data: d });
    setSelectedNode(d); setSelectedEdgeId(null); setPanelOpen(true);
  }, []);

  const onNodeClick = useCallback((_: any, node: Node) => {
    setCtx(null);
    if (node.type === 'swimlane') return;
    const d = node.data as ArchData;
    setSelectedNode(d); setSelectedEdgeId(null); setPanelOpen(true);
    if (connectFrom && editMode && d.kind === 'asset' && node.id !== connectFrom) {
      makeLink(connectFrom, node.id); setConnectFrom(null);
    }
  }, [connectFrom, editMode, makeLink]);

  const startConnectFrom = (nodeId: string) => { setConnectFrom(nodeId); setCtx(null); setMsg('Click target asset'); };
  const removeLinksOf = (nodeId: string) => { setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId)); setCtx(null); };

  const patchSelectedEdge = (patch: Partial<EdgeMeta> & { label?: string }) => {
    if (!selectedEdgeId) return;
    setEdges((eds) => eds.map((e) => {
      if (e.id !== selectedEdgeId) return e;
      const meta: EdgeMeta = { ...(e.data as EdgeMeta), ...patch };
      return {
        ...e, label: patch.label !== undefined ? patch.label : e.label, type: meta.edgeType || e.type, data: meta,
        style: buildEdgeStyle(meta),
        markerEnd: { type: MarkerType.ArrowClosed, color: meta.edgeColor || '#60A5FA', width: 18, height: 18 },
        markerStart: meta.direction === 'both' ? { type: MarkerType.ArrowClosed, color: meta.edgeColor || '#60A5FA', width: 18, height: 18 } : undefined,
      };
    }));
  };

  const deleteSelectedLinks = () => { setEdges((eds) => eds.filter((e) => !e.selected && e.id !== selectedEdgeId)); setSelectedEdgeId(null); };
  const deleteSelectedShape = () => { setNodes((nds) => nds.filter((n) => !(n.type === 'shape' && n.selected))); setSelectedNode(null); };

  const regenerate = async () => {
    if (!confirm('Regenerate from assets?')) return;
    setGenerating(true);
    try {
      const shapes = nodes.filter((n) => n.type === 'shape');
      const res = await api.post('/api/v1/architecture/as-is/generate');
      applyGraph(res.data);
      if (shapes.length) setNodes((nds) => [...nds, ...shapes]);
      setMsg('Regenerated');
    } catch (e: any) { setError(e?.response?.data?.detail || e?.message); }
    finally { setGenerating(false); }
  };

  const save = async () => {
    setSaving(true); setError('');
    try {
      const payload = {
        zones,
        nodes: nodes.filter((n) => n.type !== 'swimlane').map((n) => {
          const d = n.data as ArchData;
          if (n.type === 'shape' || d.kind === 'shape') {
            return { id: n.id, type: 'shape', shape: d.shape || 'rect', label: d.label, color: d.color, width: d.width || 220, height: d.height || 140, position: n.position };
          }
          return {
            id: n.id, type: d.kind === 'zone' ? 'zone' : 'asset', zone: d.zone, label: d.label,
            asset_type: d.asset_type, exposure: d.exposure, criticality: d.criticality,
            ip_address: d.ip_address, asset_id: d.asset_id, color: d.color, position: n.position,
          };
        }),
        edges: edges.map((e) => {
          const d = (e.data || {}) as EdgeMeta;
          return { id: e.id, source: e.source, target: e.target, type: d.kind || 'manual_link', label: typeof e.label === 'string' ? e.label : '', lineStyle: d.lineStyle || 'solid', edgeColor: d.edgeColor || '#60A5FA', edgeType: d.edgeType || 'smoothstep', direction: d.direction || 'forward' };
        }),
      };
      const res = await api.put('/api/v1/architecture/as-is/save', payload);
      applyGraph(res.data);
      setMsg('Saved');
    } catch (e: any) { setError(e?.response?.data?.detail || e?.message); }
    finally { setSaving(false); }
  };

  const byZone = useMemo(() => {
    const m: Record<string, number> = {};
    nodes.forEach((n) => { const d = n.data as ArchData; if (d.kind === 'asset' && d.zone) m[d.zone] = (m[d.zone] || 0) + 1; });
    return m;
  }, [nodes]);

  const ctxWirePresets = [
    { label: 'Trust', lineStyle: 'solid' as const, edgeColor: '#60A5FA', edgeType: 'smoothstep' as const },
    { label: 'Data', lineStyle: 'solid' as const, edgeColor: '#22C55E', edgeType: 'smoothstep' as const },
    { label: 'Admin', lineStyle: 'dashed' as const, edgeColor: '#F59E0B', edgeType: 'step' as const },
    { label: 'Untrusted', lineStyle: 'dashed' as const, edgeColor: '#EF4444', edgeType: 'straight' as const },
  ];

  // FULL viewport under app chrome — minimize outer padding
  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col gap-1.5 p-2 md:p-3">
      {/* Compact toolbar — single row */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <span className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-1.5 mr-1">
          <Network className="w-4 h-4 text-[#3B82F6]" /> Architecture
          {version != null ? <span className="text-[10px] text-[#64748B] font-normal">v{version}</span> : null}
        </span>
        <label className="flex items-center gap-1 text-[10px] text-[#94A3B8]">
          <input type="checkbox" checked={editMode} onChange={(e) => setEditMode(e.target.checked)} /> Edit
        </label>
        <input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} className="text-[11px] px-1.5 py-1 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB] w-24" />
        <select value={edgeType} onChange={(e) => setEdgeType(e.target.value as any)} className="text-[11px] px-1 py-1 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB]">
          <option value="smoothstep">Curved</option>
          <option value="step">Ortho</option>
          <option value="straight">Straight</option>
        </select>
        <select value={lineStyle} onChange={(e) => setLineStyle(e.target.value as any)} className="text-[11px] px-1 py-1 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB]">
          <option value="solid">Solid</option>
          <option value="dashed">Dash</option>
          <option value="dotted">Dot</option>
        </select>
        <select value={edgeColor} onChange={(e) => setEdgeColor(e.target.value)} className="text-[11px] px-1 py-1 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB]">
          {EDGE_COLORS.map((c) => <option key={c.id} value={c.color}>{c.label}</option>)}
        </select>
        <div className="h-4 w-px bg-[#1F2937]" />
        <button type="button" onClick={() => addShape('rect')} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]" title="Box"><Square className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => addShape('ellipse')} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]" title="Circle"><Circle className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => addShape('boundary')} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]" title="Boundary"><BoxSelect className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={deleteSelectedShape} className="p-1.5 rounded border border-[#1F2937] text-red-400" title="Delete shape"><Trash2 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={deleteSelectedLinks} className="p-1.5 rounded border border-[#1F2937] text-red-400" title="Delete link"><Unplug className="w-3.5 h-3.5" /></button>
        <div className="h-4 w-px bg-[#1F2937]" />
        <button type="button" onClick={exportPng} disabled={exporting} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]"><Download className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={load} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]"><RefreshCw className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={regenerate} disabled={generating} className="p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]"><Shield className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-[#3B82F6] text-white">
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
        </button>
        <button type="button" onClick={() => setPanelOpen((v) => !v)} className="ml-auto p-1.5 rounded border border-[#1F2937] text-[#E5E7EB]" title="Toggle inspector">
          {panelOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Zone counts — single compact line */}
      <div className="flex flex-wrap gap-1.5 shrink-0 items-center">
        {zones.map((z: any) => (
          <span key={z.id} className="text-[10px] px-1.5 py-0.5 rounded-full border border-[#1F2937] text-[#CBD5E1]" style={{ borderLeftColor: z.color, borderLeftWidth: 3 }}>
            {z.name}: {byZone[z.id] ?? meta?.by_zone?.[z.id] ?? 0}
          </span>
        ))}
        {msg && !error ? <span className="text-[10px] text-emerald-400 ml-1">{msg}</span> : null}
        {error ? <span className="text-[10px] text-red-400">{error}</span> : null}
        {connectFrom ? <span className="text-[10px] text-amber-300">Connect mode — click target</span> : null}
      </div>

      {/* CANVAS = almost full remaining height */}
      <div className="flex-1 min-h-0 flex gap-2">
        <div className="flex-1 min-w-0 rounded-xl border border-[#1F2937] bg-[#0B1220] overflow-hidden relative">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center text-[#94A3B8] gap-2 z-10">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading…
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={editMode ? onNodesChange : undefined}
              onEdgesChange={editMode ? onEdgesChange : undefined}
              onConnect={onConnect}
              onNodeClick={onNodeClick}
              onNodeContextMenu={onNodeContextMenu}
              onEdgeClick={(_, edge) => { setSelectedEdgeId(edge.id); setSelectedNode(null); setPanelOpen(true); setCtx(null); }}
              onPaneClick={() => { setSelectedEdgeId(null); setSelectedNode(null); setCtx(null); }}
              nodeTypes={nodeTypes as any}
              fitViewOptions={{ padding: 0.25, maxZoom: 1.0 }}
              proOptions={{ hideAttribution: true }}
              nodesDraggable={editMode}
              nodesConnectable={editMode}
              elementsSelectable
              minZoom={0.12}
              maxZoom={2}
              defaultEdgeOptions={{ type: 'smoothstep' }}
            >
              <Background color="#1F2937" gap={22} />
              <Controls showInteractive={false} />
            </ReactFlow>
          )}
        </div>

        {panelOpen ? (
          <div className="w-64 shrink-0 rounded-xl border border-[#1F2937] bg-[#111827] p-3 overflow-y-auto space-y-2">
            <h2 className="text-xs font-semibold text-[#E5E7EB]">Inspector</h2>
            {selectedEdge ? (
              <div className="space-y-1.5 text-[11px]">
                <input className="w-full rounded bg-[#0F172A] border border-[#1F2937] px-2 py-1 text-[#E5E7EB]" value={typeof selectedEdge.label === 'string' ? selectedEdge.label : ''} onChange={(e) => patchSelectedEdge({ label: e.target.value })} />
                <select className="w-full rounded bg-[#0F172A] border border-[#1F2937] px-2 py-1 text-[#E5E7EB]" value={(selectedEdge.data as EdgeMeta)?.lineStyle || 'solid'} onChange={(e) => patchSelectedEdge({ lineStyle: e.target.value as any })}>
                  <option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option>
                </select>
                <select className="w-full rounded bg-[#0F172A] border border-[#1F2937] px-2 py-1 text-[#E5E7EB]" value={(selectedEdge.data as EdgeMeta)?.edgeColor || '#60A5FA'} onChange={(e) => patchSelectedEdge({ edgeColor: e.target.value })}>
                  {EDGE_COLORS.map((c) => <option key={c.id} value={c.color}>{c.label}</option>)}
                </select>
                <button type="button" onClick={deleteSelectedLinks} className="w-full py-1 rounded border border-red-500/40 text-red-400">Delete link</button>
              </div>
            ) : selectedNode ? (
              <dl className="space-y-1.5 text-[11px]">
                <div><dt className="text-[#64748B]">Name</dt><dd className="text-[#E5E7EB] font-medium break-all">{selectedNode.label}</dd></div>
                <div><dt className="text-[#64748B]">Zone</dt><dd className="text-[#E5E7EB] capitalize">{selectedNode.zone || selectedNode.kind}</dd></div>
                <div><dt className="text-[#64748B]">Type</dt><dd className="text-[#E5E7EB]">{selectedNode.asset_type || '—'}</dd></div>
                <div><dt className="text-[#64748B]">IP</dt><dd className="text-[#E5E7EB] font-mono">{selectedNode.ip_address || '—'}</dd></div>
              </dl>
            ) : (
              <p className="text-[11px] text-[#64748B]">Click a node/link. Panel can stay closed for max canvas.</p>
            )}
            <p className="text-[10px] text-[#64748B] border-t border-[#1F2937] pt-2">
              {nodes.filter((n) => n.type !== 'swimlane').length} nodes · {edges.length} links
            </p>
          </div>
        ) : null}
      </div>

      {ctx ? (
        <div ref={menuRef} className="fixed z-[100] min-w-[200px] rounded-lg border border-[#1F2937] bg-[#0F172A] shadow-2xl py-1 text-xs text-[#E5E7EB]"
          style={{ left: Math.min(ctx.x, window.innerWidth - 220), top: Math.min(ctx.y, window.innerHeight - 260) }}>
          <div className="px-3 py-1.5 border-b border-[#1F2937] text-[10px] text-[#94A3B8] truncate">{ctx.data.label}</div>
          {ctx.data.kind === 'asset' ? (
            <>
              <button type="button" className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#1E293B] text-left" onClick={() => startConnectFrom(ctx.nodeId)}>
                <ArrowRight className="w-3.5 h-3.5 text-[#60A5FA]" /> Connect to…
              </button>
              {ctxWirePresets.map((p) => (
                <button key={p.label} type="button" className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#1E293B] text-left"
                  onClick={() => { setLineStyle(p.lineStyle); setEdgeColor(p.edgeColor); setEdgeType(p.edgeType); startConnectFrom(ctx.nodeId); }}>
                  <GitBranch className="w-3.5 h-3.5" style={{ color: p.edgeColor }} /> {p.label}
                </button>
              ))}
              <button type="button" className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#1E293B] text-left text-red-400" onClick={() => removeLinksOf(ctx.nodeId)}>
                <Unplug className="w-3.5 h-3.5" /> Remove links
              </button>
            </>
          ) : (
            <button type="button" className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#1E293B] text-left text-red-400"
              onClick={() => { setNodes((nds) => nds.filter((n) => n.id !== ctx.nodeId)); setCtx(null); }}>
              <Trash2 className="w-3.5 h-3.5" /> Delete shape
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function SecurityArchitecturePage() {
  return (
    <Layout>
      <ReactFlowProvider>
        <ArchitectureCanvas />
      </ReactFlowProvider>
    </Layout>
  );
}
