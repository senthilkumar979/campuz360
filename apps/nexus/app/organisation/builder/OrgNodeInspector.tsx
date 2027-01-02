'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, Input, Label, Select } from '@campuz360/ui';
import {
  activePrimaryHodFor,
  activeReportingEdgeFor,
  getReportingPath,
  type DepartmentRecord,
  type OrganisationSnapshot,
} from '@/lib/organisation-graph';
import { DEPARTMENT_TYPES, REPORTING_PARENT_TYPES, formatOrganisationLabel } from '@/lib/organisation-schemas';
import {
  assignPrimaryHodAction,
  saveReportingParentAction,
  setDepartmentStatusAction,
  updateDepartmentAction,
} from './actions';

interface OrgNodeInspectorProps {
  snapshot: OrganisationSnapshot;
  department: DepartmentRecord | null;
}

export function OrgNodeInspector({ snapshot, department }: OrgNodeInspectorProps) {
  const activeEdge = department ? activeReportingEdgeFor(snapshot.reportingEdges, department.id) : null;
  const activeHod = department ? activePrimaryHodFor(snapshot.leadershipAssignments, department.id) : null;
  const [parentType, setParentType] = useState<string>(activeEdge?.parentType ?? 'principal');

  useEffect(() => {
    setParentType(activeEdge?.parentType ?? 'principal');
  }, [department?.id, activeEdge?.parentType]);

  if (!department) {
    return (
      <EmptyState
        title="Select a department"
        description="Click any department node on the canvas (or card on mobile) to edit details, reporting lines, or HoD ownership."
      />
    );
  }

  const memberNameById = new Map(snapshot.members.map((m) => [m.id, m.displayName]));
  const reportingPath = getReportingPath(snapshot, department.id);
  const candidateParents = snapshot.departments.filter((d) => d.status === 'active' && d.id !== department.id);
  const classesForDept = snapshot.classes.filter((c) => c.departmentId === department.id);

  return (
    <Card className="space-y-5 p-4">
      <div className="space-y-1 border-b border-line pb-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{department.name}</h2>
          <Badge tone={department.status === 'active' ? 'success' : 'warn'}>
            {department.status === 'active' ? 'Active' : 'Inactive'}
          </Badge>
        </div>
        <p className="text-mut">Code: {department.code} · {reportingPath.join(' → ')}</p>
        <div className="flex flex-wrap gap-1 pt-1">
          <Badge tone={department.hasStudents ? 'success' : 'default'}>
            {department.hasStudents ? 'Student-facing' : 'Non-student-facing'}
          </Badge>
          <Badge>{department.departmentType}</Badge>
          <Badge>{classesForDept.length} {classesForDept.length === 1 ? 'class' : 'classes'}</Badge>
        </div>
        {department.hasStudents ? (
          <Link
            href={`/organisation/classes?departmentId=${department.id}`}
            className="inline-block pt-1 text-xs font-semibold text-primary-dark underline-offset-2 hover:underline"
          >
            Manage classes →
          </Link>
        ) : null}
      </div>

      <form action={updateDepartmentAction} key={`edit-${department.id}-${department.code}`} className="space-y-2.5">
        <input type="hidden" name="departmentId" value={department.id} />
        <h3 className="text-xs font-bold uppercase tracking-wide text-mut">Edit department</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="edit-code">Code</Label>
            <Input id="edit-code" name="code" defaultValue={department.code} required minLength={2} maxLength={20} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-type">Type</Label>
            <Select id="edit-type" name="departmentType" defaultValue={department.departmentType}>
              {DEPARTMENT_TYPES.map((t) => <option key={t} value={t}>{formatOrganisationLabel(t)}</option>)}
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="edit-name">Name</Label>
          <Input id="edit-name" name="name" defaultValue={department.name} required minLength={2} maxLength={120} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="edit-desc">Description</Label>
          <Input id="edit-desc" name="description" defaultValue={department.description} maxLength={400} />
        </div>
        <label className="flex items-center gap-2 text-xs text-ink">
          <input type="checkbox" name="hasStudents" defaultChecked={department.hasStudents} className="h-4 w-4 rounded border-line accent-primary" />
          Student-facing department
        </label>
        <Button type="submit" size="sm" className="w-full">Save details</Button>
      </form>

      <form action={saveReportingParentAction} key={`edge-${department.id}-${activeEdge?.id ?? 'none'}`} className="space-y-2.5 border-t border-line pt-4">
        <input type="hidden" name="departmentId" value={department.id} />
        <h3 className="text-xs font-bold uppercase tracking-wide text-mut">Reporting parent</h3>
        <Select name="parentType" value={parentType} onChange={(e) => setParentType(e.target.value)} aria-label="Reporting parent type">
          {REPORTING_PARENT_TYPES.map((p) => <option key={p} value={p}>{formatOrganisationLabel(p)}</option>)}
        </Select>
        {parentType === 'department' ? (
          <Select name="parentDepartmentId" defaultValue={activeEdge?.parentDepartmentId ?? ''} required aria-label="Parent department">
            <option value="">Choose active department…</option>
            {candidateParents.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </Select>
        ) : null}
        <Button type="submit" variant="outline" size="sm" className="w-full">Update reporting line</Button>
      </form>

      <form action={assignPrimaryHodAction} key={`hod-${department.id}-${activeHod?.id ?? 'none'}`} className="space-y-2.5 border-t border-line pt-4">
        <input type="hidden" name="departmentId" value={department.id} />
        <h3 className="text-xs font-bold uppercase tracking-wide text-mut">Primary HoD</h3>
        <p className="text-mut">Current: {activeHod ? (memberNameById.get(activeHod.userId) ?? 'Assigned user') : 'Unassigned'}</p>
        <Select name="userId" defaultValue={activeHod?.userId ?? ''} required aria-label="Select primary HoD">
          <option value="">Select campus member…</option>
          {snapshot.members.map((m) => <option key={m.id} value={m.id}>{m.displayName}{m.email ? ` (${m.email})` : ''}</option>)}
        </Select>
        <Button type="submit" variant="outline" size="sm" className="w-full">Assign primary HoD</Button>
      </form>

      <form action={setDepartmentStatusAction} className="border-t border-line pt-4">
        <input type="hidden" name="departmentId" value={department.id} />
        <input type="hidden" name="status" value={department.status === 'active' ? 'inactive' : 'active'} />
        <Button type="submit" variant={department.status === 'active' ? 'outline' : 'primary'} size="sm" className="w-full">
          {department.status === 'active' ? 'Deactivate department' : 'Restore department'}
        </Button>
      </form>
    </Card>
  );
}
