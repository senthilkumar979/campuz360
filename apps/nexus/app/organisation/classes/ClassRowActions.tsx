'use client';

import { Button, DialogFormFooter, FormModal, Input, Label, Select } from '@campuz360/ui';
import type { ClassListItem, EligibleTeacher } from '@/lib/classes-queries';
import { assignClassInchargeAction, setClassStatusAction, updateClassAction } from './actions';

interface ClassRowActionsProps {
  item: ClassListItem;
  eligibleTeachers: EligibleTeacher[];
}

export function ClassRowActions({ item, eligibleTeachers }: ClassRowActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <FormModal inline icon="none" label="Edit" title={`Edit ${item.code}`} description={`${item.departmentName} (${item.departmentCode})`}>
        <form action={updateClassAction} className="space-y-3">
          <input type="hidden" name="classId" value={item.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`edit-code-${item.id}`}>Class code</Label>
              <Input id={`edit-code-${item.id}`} name="code" defaultValue={item.code} required minLength={2} maxLength={24} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`edit-year-${item.id}`}>Academic year</Label>
              <Input id={`edit-year-${item.id}`} name="academicYear" defaultValue={item.academicYear} required />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`edit-name-${item.id}`}>Class name</Label>
              <Input id={`edit-name-${item.id}`} name="name" defaultValue={item.name} required minLength={2} maxLength={120} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`edit-section-${item.id}`}>Section (optional)</Label>
              <Input id={`edit-section-${item.id}`} name="section" defaultValue={item.section ?? ''} maxLength={24} />
            </div>
          </div>
          <DialogFormFooter primary={<Button type="submit">Save changes</Button>} />
        </form>
      </FormModal>

      <FormModal
        inline
        icon="none"
        label="Incharge"
        title="Assign Class Incharge"
        description={`Scoped strictly to ${item.name} (${item.code} · ${item.academicYear}).`}
      >
        {eligibleTeachers.length === 0 ? (
          <p className="text-sm text-mut">
            No eligible teachers found. Assign an active <strong>Professor</strong> or <strong>HoD</strong> role to a campus user first.
          </p>
        ) : (
          <form action={assignClassInchargeAction} className="space-y-3">
            <input type="hidden" name="classId" value={item.id} />
            <div className="space-y-1">
              <Label htmlFor={`incharge-${item.id}`}>Eligible teacher (Professor / HoD)</Label>
              <Select id={`incharge-${item.id}`} name="userId" defaultValue={item.inchargeUserId ?? ''} required>
                <option value="">Select eligible teacher…</option>
                {eligibleTeachers.map((teacher) => (
                  <option key={teacher.userId} value={teacher.userId}>
                    {teacher.displayName}{teacher.email ? ` (${teacher.email})` : ''}
                  </option>
                ))}
              </Select>
            </div>
            <DialogFormFooter primary={<Button type="submit">Assign Class Incharge</Button>} />
          </form>
        )}
      </FormModal>

      <form action={setClassStatusAction}>
        <input type="hidden" name="classId" value={item.id} />
        <input type="hidden" name="status" value={item.status === 'active' ? 'inactive' : 'active'} />
        <Button type="submit" variant="outline" size="sm">
          {item.status === 'active' ? 'Deactivate' : 'Restore'}
        </Button>
      </form>
    </div>
  );
}
