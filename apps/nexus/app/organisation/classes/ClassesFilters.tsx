import Link from 'next/link';
import { Button, Card, Label, Select } from '@campuz360/ui';
import type { ClassDepartmentOption } from '@/lib/classes-queries';
import type { ClassFilters } from '@/lib/classes-schemas';

interface ClassesFiltersProps {
  departments: ClassDepartmentOption[];
  academicYears: string[];
  filters: ClassFilters;
}

export function ClassesFilters({ departments, academicYears, filters }: ClassesFiltersProps) {
  const hasActiveFilter = Boolean(filters.departmentId || filters.academicYear || filters.status !== 'all');
  const filterKey = `${filters.departmentId ?? ''}|${filters.academicYear ?? ''}|${filters.status}`;

  return (
    <Card className="mb-4 p-4">
      <form
        key={filterKey}
        method="get"
        action="/nexus/organisation/classes"
        className="grid gap-3 sm:grid-cols-[1fr_180px_160px_auto] sm:items-end"
      >
        <div className="space-y-1">
          <Label htmlFor="filter-dept">Department</Label>
          <Select id="filter-dept" name="departmentId" defaultValue={filters.departmentId ?? ''}>
            <option value="">All departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} ({dept.code}){dept.hasStudents ? '' : ' · Non-student'}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="filter-year">Academic year</Label>
          <Select id="filter-year" name="academicYear" defaultValue={filters.academicYear ?? ''}>
            <option value="">All years</option>
            {academicYears.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="filter-status">Status</Label>
          <Select id="filter-status" name="status" defaultValue={filters.status}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm">Apply</Button>
          {hasActiveFilter ? (
            <Link
              href="/organisation/classes"
              className="inline-flex h-9 items-center rounded-xl border border-line bg-card px-3 text-xs font-semibold text-ink hover:border-primary"
            >
              Clear
            </Link>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
