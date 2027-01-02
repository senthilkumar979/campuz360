import { Button, DialogFormFooter, FormModal, Input, Label } from '@campuz360/ui';
import { formatAdminCapability } from '@/lib/admin-grants';
import { revokeAdminCapabilityAction } from './actions';

interface RevokeGrantDialogProps {
  grantId: string;
  granteeName: string;
  capability: string;
  scopeLabel: string;
}

export function RevokeGrantDialog({
  grantId,
  granteeName,
  capability,
  scopeLabel,
}: RevokeGrantDialogProps) {
  const inputId = `revoke-reason-${grantId}`;
  const capabilityLabel = formatAdminCapability(capability);

  return (
    <FormModal
      inline
      icon="none"
      label="Revoke"
      title="Revoke admin capability"
      description="Revocation takes effect on the next protected request. The final active administrator cannot be removed."
    >
      <div className="mb-4 rounded-2xl border border-danger/20 bg-[#fde8ee] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-danger">
          {scopeLabel}
        </p>
        <p className="mt-1 text-sm font-extrabold text-ink">
          {granteeName} · {capabilityLabel}
        </p>
      </div>
      <form action={revokeAdminCapabilityAction} className="space-y-4">
        <input type="hidden" name="grantId" value={grantId} />
        <div className="space-y-1.5">
          <Label htmlFor={inputId} className="block">
            Reason for revocation
          </Label>
          <Input
            id={inputId}
            name="reason"
            minLength={5}
            maxLength={500}
            required
            placeholder="e.g. Role rotation completed"
          />
        </div>
        <label className="flex items-start gap-2 rounded-2xl border border-line bg-bg px-3 py-2.5 text-xs text-ink">
          <input
            type="checkbox"
            name="confirmed"
            value="true"
            required
            className="mt-0.5 h-4 w-4 accent-[#e11d48]"
          />
          <span>
            I confirm revoking this capability immediately and recording the reason in the security audit log.
          </span>
        </label>
        <DialogFormFooter
          primary={
            <Button type="submit" variant="danger">
              Revoke capability
            </Button>
          }
        />
      </form>
    </FormModal>
  );
}
