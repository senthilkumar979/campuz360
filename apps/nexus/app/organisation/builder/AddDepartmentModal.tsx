'use client';

import { useState } from 'react';
import { Button, DialogFormFooter, FormModal, Input, Label, Select } from '@campuz360/ui';
import type { DepartmentRecord } from '@/lib/organisation-graph';
import { DEPARTMENT_TYPES, REPORTING_PARENT_TYPES, formatOrganisationLabel } from '@/lib/organisation-schemas';
import { createDepartmentAction } from './actions';

export function AddDepartmentModal({ activeDepartments }: { activeDepartments: DepartmentRecord[] }) {
  const [parentType, setParentType] = useState<string>('principal');

  return (
    <FormModal inline label="Add department" description="Create a student-facing or non-student-facing department in this campus.">
      <form action={createDepartmentAction} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="dept-code">Code</Label>
            <Input id="dept-code" name="code" placeholder="e.g. PAT, LIB, CSE" required minLength={2} maxLength={20} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="dept-type">Department type</Label>
            <Select id="dept-type" name="departmentType" defaultValue="academic">
              {DEPARTMENT_TYPES.map((t) => <option key={t} value={t}>{formatOrganisationLabel(t)}</option>)}
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="dept-name">Department name</Label>
          <Input id="dept-name" name="name" placeholder="e.g. Placement & Training" required minLength={2} maxLength={120} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dept-desc">Description (optional)</Label>
          <Input id="dept-desc" name="description" placeholder="Short purpose or scope" maxLength={400} />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-ink">
          <input type="checkbox" name="hasStudents" className="h-4 w-4 rounded border-line accent-primary" />
          Student-facing department (requires classes/students)
        </label>
        <div className="space-y-1">
          <Label htmlFor="dept-parent-type">Reports to</Label>
          <Select id="dept-parent-type" name="parentType" value={parentType} onChange={(e) => setParentType(e.target.value)}>
            {REPORTING_PARENT_TYPES.map((p) => <option key={p} value={p}>{formatOrganisationLabel(p)}</option>)}
          </Select>
        </div>
        {parentType === 'department' ? (
          <div className="space-y-1">
            <Label htmlFor="dept-parent-id">Parent department</Label>
            <Select id="dept-parent-id" name="parentDepartmentId" required>
              <option value="">Select active department…</option>
              {activeDepartments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </Select>
          </div>
        ) : null}
        <DialogFormFooter primary={<Button type="submit">Create department</Button>} />
      </form>
    </FormModal>
  );
}
