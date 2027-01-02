import { Button, DialogFormFooter, FormModal, Input, Label, Select } from '@campuz360/ui';
import { ADMIN_CAPABILITY_CATALOG } from '@/lib/admin-grants';
import { grantAdminCapabilityAction } from './actions';

export interface CandidateProfile {
  id: string;
  display_name: string;
  email: string | null;
}

interface GrantAdminFormProps {
  candidates: CandidateProfile[];
}

export function GrantAdminForm({ candidates }: GrantAdminFormProps) {
  return (
    <FormModal
      label="Grant admin capability"
      title="Grant Campuz Admin capability"
      description="Separate platform privilege from academic roles. A reason and explicit confirmation are recorded in the audit log."
    >
      <form action={grantAdminCapabilityAction} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="admin-grantee" className="block">
            Account
          </Label>
          <Select id="admin-grantee" name="granteeId" required defaultValue="">
            <option value="" disabled>
              Select an active campus account
            </option>
            {candidates.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.display_name || 'Unnamed user'}
                {profile.email ? ` (${profile.email})` : ''}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-capability" className="block">
            Capability
          </Label>
          <Select id="admin-capability" name="capability" required defaultValue="manage_users">
            {ADMIN_CAPABILITY_CATALOG.map((cap) => (
              <option key={cap.key} value={cap.key}>
                {cap.label} ({cap.key})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="admin-scope" className="block">
              Campus scope (optional)
            </Label>
            <Input
              id="admin-scope"
              name="campusScope"
              maxLength={80}
              placeholder="Leave blank for global scope"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-valid-from" className="block">
              Valid from (optional)
            </Label>
            <Input id="admin-valid-from" name="validFrom" type="datetime-local" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-valid-to" className="block">
              Valid until (optional)
            </Label>
            <Input id="admin-valid-to" name="validTo" type="datetime-local" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-reason" className="block">
            Reason for grant
          </Label>
          <Input
            id="admin-reason"
            name="reason"
            minLength={5}
            maxLength={500}
            required
            placeholder="e.g. Approved ticket #412 for staff onboarding"
          />
        </div>

        <label className="flex items-start gap-2 rounded-2xl border border-line bg-bg px-3 py-2.5 text-xs text-ink">
          <input
            type="checkbox"
            name="confirmed"
            value="true"
            required
            className="mt-0.5 h-4 w-4 accent-[#00b3ee]"
          />
          <span>
            I confirm this grants a high-risk administrative capability separately from any academic role and will be audited.
          </span>
        </label>

        <DialogFormFooter primary={<Button type="submit">Grant capability</Button>} />
      </form>
    </FormModal>
  );
}
