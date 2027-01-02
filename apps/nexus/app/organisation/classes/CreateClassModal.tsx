'use client';

import { Button, DialogFormFooter, FormModal, Input, Label, Select } from '@campuz360/ui';
import type { ClassDepartmentOption } from '@/lib/classes-queries';
import { createClassAction } from './actions';

interface CreateClassModalProps {
  studentFacingDepartments: ClassDepartmentOption[];
  defaultDepartmentId: string | null;
}

export function CreateClassModal({
  studentFacingDepartments,
  defaultDepartmentId,
}: CreateClassModalProps) {
  if (studentFacingDepartments.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-card px-3 py-2 text-xs text-mut">
        Classes can only be created under active student-facing departments.
      </p>
    );
  }

  const initialDept = studentFacingDepartments.some((d) => d.id === defaultDepartmentId)
    ? (defaultDepartmentId ?? '')
    : (studentFacingDepartments[0]?.id ?? '');

  return (
    <FormModal
      inline
      label="Create class"
      description="Add a cohort or section inside a student-facing department."
    >
      <form action={createClassAction} className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="class-dept">Department</Label>
          <Select id="class-dept" name="departmentId" defaultValue={initialDept} required>
            {studentFacingDepartments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} ({dept.code})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="class-code">Class code</Label>
            <Input id="class-code" name="code" placeholder="e.g. CSE-A" required minLength={2} maxLength={24} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="class-year">Academic year</Label>
            <Input id="class-year" name="academicYear" defaultValue="2026-27" placeholder="2026-27" required />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="class-name">Class name</Label>
            <Input id="class-name" name="name" placeholder="e.g. B.E. CSE Year 1" required minLength={2} maxLength={120} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="class-section">Section (optional)</Label>
            <Input id="class-section" name="section" placeholder="e.g. A" maxLength={24} />
          </div>
        </div>

        <DialogFormFooter primary={<Button type="submit">Create class</Button>} />
      </form>
    </FormModal>
  );
}
