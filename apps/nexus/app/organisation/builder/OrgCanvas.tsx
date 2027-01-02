'use client';

import type { RefObject } from 'react';
import { useRef, useState } from 'react';
import { Badge } from '@campuz360/ui';
import type { OrgGraphEdge, OrgGraphNode } from '@/lib/organisation-graph';

export const NODE_WIDTH = 210;
export const NODE_HEIGHT = 82;

interface OrgCanvasProps {
  containerRef?: RefObject<HTMLDivElement | null>;
  nodes: OrgGraphNode[];
  edges: OrgGraphEdge[];
  visibleKeys: Set<string>;
  selectedDeptId: string | null;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  onSelectDept: (deptId: string) => void;
  onDragMove: (nodeKey: string, x: number, y: number) => void;
  onDragEnd: (nodeKey: string, x: number, y: number) => void;
}

export function OrgCanvas({
  containerRef,
  nodes,
  edges,
  visibleKeys,
  selectedDeptId,
  zoom,
  pan,
  onPanChange,
  onSelectDept,
  onDragMove,
  onDragEnd,
}: OrgCanvasProps) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const dragOrigin = useRef<{ startX: number; startY: number; baseX: number; baseY: number; isPan: boolean }>({
    startX: 0, startY: 0, baseX: 0, baseY: 0, isPan: false,
  });
  const byKey = new Map(nodes.map((n) => [n.key, n]));

  const canvasWidth = Math.max(960, ...nodes.map((n) => n.x + NODE_WIDTH + 120));
  const canvasHeight = Math.max(520, ...nodes.map((n) => n.y + NODE_HEIGHT + 120));

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOrigin.current = { startX: e.clientX, startY: e.clientY, baseX: pan.x, baseY: pan.y, isPan: true };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current.isPan) {
      onPanChange({
        x: dragOrigin.current.baseX + (e.clientX - dragOrigin.current.startX),
        y: dragOrigin.current.baseY + (e.clientY - dragOrigin.current.startY),
      });
      return;
    }
    if (!draggingKey) return;
    const nextX = dragOrigin.current.baseX + (e.clientX - dragOrigin.current.startX) / zoom;
    const nextY = dragOrigin.current.baseY + (e.clientY - dragOrigin.current.startY) / zoom;
    onDragMove(draggingKey, Math.max(12, nextX), Math.max(12, nextY));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current.isPan) {
      dragOrigin.current.isPan = false;
      return;
    }
    if (!draggingKey) return;
    const nextX = Math.max(12, dragOrigin.current.baseX + (e.clientX - dragOrigin.current.startX) / zoom);
    const nextY = Math.max(12, dragOrigin.current.baseY + (e.clientY - dragOrigin.current.startY) / zoom);
    const finishedKey = draggingKey;
    setDraggingKey(null);
    onDragEnd(finishedKey, nextX, nextY);
  };

  return (
    <div
      ref={containerRef}
      className="relative h-[560px] w-full cursor-grab overflow-hidden rounded-2xl border border-line bg-bg active:cursor-grabbing"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      role="region"
      aria-label="Interactive organisation hierarchy canvas"
    >
      <div
        className="relative origin-top-left"
        style={{ width: canvasWidth, height: canvasHeight, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full" width={canvasWidth} height={canvasHeight} aria-hidden="true">
          <defs>
            <marker id="org-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#0095c7" />
            </marker>
          </defs>
          {edges.map((edge) => {
            const from = byKey.get(edge.fromKey);
            const to = byKey.get(edge.toKey);
            if (!from || !to) return null;
            const x1 = from.x + NODE_WIDTH / 2;
            const y1 = from.y + NODE_HEIGHT;
            const x2 = to.x + NODE_WIDTH / 2;
            const y2 = to.y;
            const midY = (y1 + y2) / 2;
            const dimmed = !visibleKeys.has(edge.fromKey) && !visibleKeys.has(edge.toKey);
            return (
              <path
                key={`${edge.fromKey}->${edge.toKey}`}
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                fill="none"
                stroke={edge.kind === 'contains' ? '#33c2f1' : '#0095c7'}
                strokeWidth={edge.kind === 'contains' ? 1.5 : 2}
                strokeDasharray={edge.kind === 'contains' ? '5 4' : undefined}
                opacity={dimmed ? 0.2 : 0.85}
                markerEnd="url(#org-arrow)"
              />
            );
          })}
        </svg>

        {nodes.map((node) => {
          const isSelected = node.kind === 'department' && node.id === selectedDeptId;
          const isDimmed = !visibleKeys.has(node.key);
          const isDept = node.kind === 'department';
          return (
            <div
              key={node.key}
              style={{ left: node.x, top: node.y, width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (isDept) onSelectDept(node.id);
                dragOrigin.current = { startX: e.clientX, startY: e.clientY, baseX: node.x, baseY: node.y, isPan: false };
                setDraggingKey(node.key);
              }}
              className={`absolute select-none rounded-xl border bg-card p-3 shadow-sm transition ${
                isSelected ? 'border-primary ring-2 ring-primary/25' : 'border-line hover:border-primary-light'
              } ${isDimmed ? 'opacity-30' : 'opacity-100'} ${node.status === 'inactive' ? 'border-dashed' : ''} ${isDept ? 'cursor-pointer' : 'cursor-move'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-ink">{node.title}</div>
                  <div className="truncate text-[11px] text-mut">{node.subtitle}</div>
                </div>
                {node.kind === 'principal' || node.kind === 'dean' ? <Badge>{node.kind === 'principal' ? 'Root' : 'Lead'}</Badge> : null}
                {node.kind === 'class' ? <Badge tone="default">Class</Badge> : null}
                {isDept && node.status === 'inactive' ? <Badge tone="warn">Inactive</Badge> : null}
              </div>
              {isDept ? (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <Badge tone={node.hasStudents ? 'success' : 'default'}>
                    {node.hasStudents ? 'Student-facing' : 'Non-student'}
                  </Badge>
                  {node.hodName ? <span className="truncate text-[11px] text-mut">HoD: {node.hodName}</span> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
