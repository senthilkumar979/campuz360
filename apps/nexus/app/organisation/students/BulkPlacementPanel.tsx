'use client';

import { useState } from 'react';
import { Badge, Button, Card, Label } from '@campuz360/ui';
import {
  validateBulkPlacementCsv,
  type BulkPreviewRow,
  type PlacementClassRef,
  type PlacementStudentRef,
  type StudentPlacementInput,
} from '@/lib/student-memberships-schemas';
import { commitBulkPlacementAction } from './actions';

interface BulkPlacementPanelProps {
  students: PlacementStudentRef[];
  classes: PlacementClassRef[];
  today: string;
}

const SAMPLE_CSV = 'student_email,department_code,class_code,academic_year,valid_from,reason';

export function BulkPlacementPanel({ students, classes, today }: BulkPlacementPanelProps) {
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<{
    rows: BulkPreviewRow[];
    validPayloads: StudentPlacementInput[];
    invalidCount: number;
  } | null>(null);

  function handlePreview() {
    setPreview(validateBulkPlacementCsv(csv, students, classes, today));
  }

  const canCommit = Boolean(preview && preview.rows.length > 0 && preview.invalidCount === 0);

  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-sm font-bold text-ink">Bulk assignment (dry-run preview)</h2>
        <p className="text-mut">
          Paste CSV rows to validate without writing data. Commits are all-or-nothing and blocked until every row is valid.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bulk-placement-csv">CSV input ({SAMPLE_CSV})</Label>
        <textarea
          id="bulk-placement-csv"
          value={csv}
          onChange={(e) => {
            setCsv(e.target.value);
            setPreview(null);
          }}
          rows={4}
          placeholder={`${SAMPLE_CSV}\nstudent@campus.edu,CSE,CSE-A,2026-27,${today},Initial placement`}
          className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-xs text-ink outline-none focus:border-primary"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handlePreview} disabled={!csv.trim()}>
          Preview &amp; validate
        </Button>

        {preview ? (
          <form action={commitBulkPlacementAction}>
            <input type="hidden" name="payload" value={JSON.stringify(preview.validPayloads)} />
            <Button type="submit" size="sm" disabled={!canCommit}>
              Commit {preview.validPayloads.length} valid {preview.validPayloads.length === 1 ? 'row' : 'rows'}
            </Button>
          </form>
        ) : null}
      </div>

      {preview ? (
        <div className="space-y-2 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={preview.invalidCount === 0 ? 'success' : 'warn'}>
              {preview.rows.length - preview.invalidCount} valid · {preview.invalidCount} invalid
            </Badge>
            <span className="text-mut">No database records were modified during preview.</span>
          </div>

          <div className="max-h-56 overflow-y-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg text-mut">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Status / Errors</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-line">
                    <td className="px-3 py-2">{row.rowNumber}</td>
                    <td className="px-3 py-2">{row.studentEmail || '—'}</td>
                    <td className="px-3 py-2">{row.classCode || '—'} ({row.academicYear || '—'})</td>
                    <td className="px-3 py-2">
                      {row.status === 'valid' ? (
                        <Badge tone="success">Valid</Badge>
                      ) : (
                        <span className="text-red-700">{row.errors.join(' ')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
