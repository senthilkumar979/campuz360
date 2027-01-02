import Link from 'next/link';
import { Button, CampusToastForm, ConfirmDelete, DialogFormFooter, FormModal, Input, Select } from '@campuz360/ui';
import { assignRoleAction, suspendUserAction } from '../actions';
import { unsuspendUserAction } from './actions';
import type { DirectoryProfile } from '@/lib/directory';

interface RoleOption {
  id: string;
  name: string;
}

interface DirectoryRowActionsProps {
  profile: DirectoryProfile;
  currentUserId: string;
  roles: RoleOption[];
  canManageUsers: boolean;
  canAssignRoles: boolean;
}

export function DirectoryRowActions({
  profile,
  currentUserId,
  roles,
  canManageUsers,
  canAssignRoles,
}: DirectoryRowActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {canAssignRoles && roles.length > 0 ? (
        <FormModal label={`Grant role to ${profile.display_name}`} title={`Grant role to ${profile.display_name}`} className="group">
          <CampusToastForm
            action={assignRoleAction}
            className="space-y-3"
            loading="Granting role..."
            success={{ title: 'Role granted', description: 'The directory and role list are updated.' }}
            error={{ title: 'Could not grant role', description: 'Please try again in a moment.' }}
          >
            <input type="hidden" name="userId" value={profile.id} />
            <Select name="roleId" aria-label={`Role for ${profile.display_name}`}>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </Select>
            <Input
              name="moduleScope"
              aria-label={`Module scope for ${profile.display_name}`}
              placeholder="Module scope (optional)"
            />
            <DialogFormFooter primary={<Button type="submit">Grant role</Button>} />
          </CampusToastForm>
        </FormModal>
      ) : null}
      <Link
        href={`/organisation/students?studentId=${encodeURIComponent(profile.id)}`}
        className="inline-flex h-8 items-center rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink hover:border-primary"
      >
        Placement
      </Link>
      {canManageUsers && profile.is_active ? (
        <ConfirmDelete
          action={suspendUserAction}
          fields={{ userId: profile.id }}
          triggerLabel="Suspend"
          triggerAriaLabel={`Suspend ${profile.display_name}`}
          title="Suspend account"
          description="This blocks the person from signing in."
          subject={profile.display_name}
          subjectMeta={profile.email ?? 'Campus account'}
          consequence="They stay suspended until an admin unsuspends the account."
          confirmLabel="Suspend account"
          headerKicker="Account access"
        />
      ) : canManageUsers && profile.id !== currentUserId ? (
        <CampusToastForm
          action={unsuspendUserAction}
          loading="Unsuspending account..."
          success={{ title: 'Account unsuspended', description: 'The person can sign in again.' }}
          error={{ title: 'Could not unsuspend account', description: 'Please try again in a moment.' }}
        >
          <input type="hidden" name="userId" value={profile.id} />
          <Button type="submit" size="sm" variant="outline" aria-label={`Unsuspend ${profile.display_name}`}>
            Unsuspend
          </Button>
        </CampusToastForm>
      ) : null}
    </div>
  );
}
