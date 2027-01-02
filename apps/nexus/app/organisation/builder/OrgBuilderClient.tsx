'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { Badge, Button, Card, Input, fireCampusToast } from '@campuz360/ui';
import {
  buildOrgGraph,
  filterGraphNodes,
  type OrganisationSnapshot,
} from '@/lib/organisation-graph';
import { saveNodePositionAction } from './actions';
import { AddDepartmentModal } from './AddDepartmentModal';
import { NODE_HEIGHT, NODE_WIDTH, OrgCanvas } from './OrgCanvas';
import { OrgNodeInspector } from './OrgNodeInspector';

interface OrgBuilderClientProps {
  snapshot: OrganisationSnapshot;
}

export function OrgBuilderClient({ snapshot }: OrgBuilderClientProps) {
  const graph = useMemo(() => buildOrgGraph(snapshot), [snapshot]);
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, { x: number; y: number }>>({});
  const [, startTransition] = useTransition();
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const positionedNodes = useMemo(
    () => graph.nodes.map((node) => (overrides[node.key] ? { ...node, ...overrides[node.key] } : node)),
    [graph.nodes, overrides],
  );
  const visibleKeys = useMemo(() => filterGraphNodes(positionedNodes, query), [positionedNodes, query]);
  const selectedDept = snapshot.departments.find((d) => d.id === selectedDeptId) ?? null;
  const activeDepartments = snapshot.departments.filter((d) => d.status === 'active');

  const handleFit = () => {
    const el = canvasRef.current;
    if (!el || positionedNodes.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const pad = 32;
    const minX = Math.min(...positionedNodes.map((n) => n.x));
    const minY = Math.min(...positionedNodes.map((n) => n.y));
    const maxX = Math.max(...positionedNodes.map((n) => n.x + NODE_WIDTH));
    const maxY = Math.max(...positionedNodes.map((n) => n.y + NODE_HEIGHT));
    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);
    const availW = Math.max(100, el.clientWidth - pad * 2);
    const availH = Math.max(100, el.clientHeight - pad * 2);
    const fitZoom = Number(Math.min(1.2, Math.max(0.4, Math.min(availW / boxW, availH / boxH))).toFixed(2));
    setZoom(fitZoom);
    setPan({
      x: Math.round((el.clientWidth - boxW * fitZoom) / 2 - minX * fitZoom),
      y: Math.round((el.clientHeight - boxH * fitZoom) / 2 - minY * fitZoom),
    });
  };

  const handleDragMove = (nodeKey: string, x: number, y: number) => {
    setOverrides((prev) => ({ ...prev, [nodeKey]: { x, y } }));
  };

  const handleDragEnd = (nodeKey: string, x: number, y: number) => {
    const fd = new FormData();
    fd.set('nodeKey', nodeKey);
    fd.set('x', String(Math.round(x)));
    fd.set('y', String(Math.round(y)));
    startTransition(async () => {
      try {
        await saveNodePositionAction(fd);
      } catch {
        fireCampusToast({ title: 'Could not save node position.', tone: 'error' });
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search departments, codes, HoD…"
            aria-label="Search organisation nodes"
            className="w-60"
          />
          <div className="flex items-center gap-1 rounded-xl border border-line bg-card p-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(1))))}>−</Button>
            <span className="min-w-12 text-center text-xs font-semibold text-ink">{Math.round(zoom * 100)}%</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(1))))}>+</Button>
            <Button type="button" variant="outline" size="sm" onClick={handleFit}>Fit</Button>
          </div>
        </div>

        <AddDepartmentModal activeDepartments={activeDepartments} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="hidden md:block">
          <OrgCanvas
            containerRef={canvasRef}
            nodes={positionedNodes}
            edges={graph.edges}
            visibleKeys={visibleKeys}
            selectedDeptId={selectedDeptId}
            zoom={zoom}
            pan={pan}
            onPanChange={setPan}
            onSelectDept={setSelectedDeptId}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
          />
        </div>

        <div className="space-y-2 md:hidden">
          {snapshot.departments.map((dept) => (
            <button key={dept.id} type="button" onClick={() => setSelectedDeptId(dept.id)} className="w-full text-left">
              <Card className={dept.id === selectedDeptId ? 'border-primary p-3' : 'p-3'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">{dept.name}</span>
                  <Badge tone={dept.status === 'active' ? 'success' : 'warn'}>{dept.status === 'active' ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="mt-1 text-mut">{dept.code} · {dept.hasStudents ? 'Student-facing' : 'Non-student-facing'}</p>
              </Card>
            </button>
          ))}
        </div>

        <OrgNodeInspector snapshot={snapshot} department={selectedDept} />
      </div>
    </div>
  );
}
