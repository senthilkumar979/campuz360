'use client';

import { useState } from 'react';
import { Button, Card, Input, Label, Select } from '@campuz360/ui';
import type { PlacementClassRef, PlacementStudentRef } from '@/lib/student-memberships-schemas';
import { assignOrTransferStudentAction } from './actions';

interface PlacementFormProps {
  students: PlacementStudentRef[];
  departments: Array<{ id: string; code: string; name: string }>;
  classes: PlacementClassRef[];
  defaultStudentId: string | null;
  today: string;
}

export function PlacementForm({
  students,
  departments,
  classes,
  defaultStudentId,
  today,
}: PlacementFormProps) {
  const activeStudents = students.filter((s) => s.isActive);
  const activeClasses = classes.filter((c) => c.hasStudents && c.isActive);
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? '');
  const [academicYear, setAcademicYear] = useState(activeClasses[0]?.academicYear ?? '2026-27');

  const matchingClasses = activeClasses.filter(
    (c) => c.departmentId === departmentId && c.academicYear === academicYear,
  );
  const academicYears = [...new Set(activeClasses.map((c) => c.academicYear))];
  if (!academicYears.includes(academicYear)) academicYears.unshift(academicYear);

  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-sm font-bold text-ink">Assign or transfer student</h2>
        <p className="text-mut">
          Only active student-facing departments are listed. Transfers close the previous active membership and preserve history.
        </p>
      </div>

      <form action={assignOrTransferStudentAction} className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="placement-student">Student</Label>
          <Select id="placement-student" name="studentProfileId" defaultValue={defaultStudentId ?? ''} required>
            <option value="">Select student…</option>
            {activeStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.displayName}{s.email ? ` (${s.email})` : ''}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="placement-year">Academic year</Label>
          <Select id="placement-year" name="academicYear" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} required>
            {academicYears.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="placement-dept">Department (student-facing)</Label>
          <Select id="placement-dept" name="departmentId" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="placement-class">Class</Label>
          <Select id="placement-class" name="classId" defaultValue={matchingClasses[0]?.id ?? ''} key={`${departmentId}:${academicYear}`} required>
            {matchingClasses.length === 0 ? (
              <option value="">No active classes for selection</option>
            ) : (
              matchingClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.code}</option>
              ))
            )}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="placement-date">Effective date</Label>
          <Input id="placement-date" name="validFrom" type="date" defaultValue={today} required />
        </div>

        <div className="space-y-1">
          <Label htmlFor="placement-reason">Reason (required for transfers)</Label>
          <Input id="placement-reason" name="reason" placeholder="e.g. Section rebalance or programme change" maxLength={300} />
        </div>

        <div className="md:col-span-2 flex justify-end pt-1">
          <Button type="submit" disabled={departments.length === 0 || matchingClasses.length === 0}>
            Save placement
          </Button>
        </div>
      </form>
    </Card>
  );
}
