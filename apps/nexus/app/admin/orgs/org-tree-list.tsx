import { Badge, Button, Card, ConfirmDelete, DialogFormFooter, EmptyState, FormModal, Select } from '@campuz360/ui';
import { assignMemberAction, removeMemberAction } from './actions';
import { formatProfileLabel, type FlatOrgNode, type OrgMemberProfile } from './org-tree';

interface OrgTreeListProps {
  nodes: FlatOrgNode[];
  profiles: OrgMemberProfile[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function OrgTreeList({ nodes, profiles }: OrgTreeListProps) {
  if (!nodes.length) {
    return (
      <EmptyState
        title="No organisational units yet"
        description="Create your first root unit above to start building the campus hierarchy."
      />
    );
  }

  return (
    <div className="space-y-2">
      {nodes.map(({ org, depth, parentName, members }) => {
        const indentPx = Math.min(depth, 6) * 28;
        const memberCountLabel = `${members.length} ${members.length === 1 ? 'member' : 'members'}`;

        return (
          <div
            key={org.id}
            style={depth > 0 ? { marginLeft: `${indentPx}px` } : undefined}
            className={depth > 0 ? 'relative border-l-2 border-line pl-4' : undefined}
          >
            <Card accent={depth === 0 ? '#00b3ee' : undefined} className="overflow-hidden p-0">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 transition hover:bg-bg/60 [&::-webkit-details-marker]:hidden">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="none"
                      className="h-4 w-4 shrink-0 text-mut transition-transform duration-150 group-open:rotate-90 group-open:text-primary-dark"
                    >
                      <path
                        d="M7.5 5l5 5-5 5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-bold text-ink">{org.name}</h3>
                      <Badge tone={parentName ? 'default' : 'success'}>
                        {parentName ? `Parent: ${parentName}` : 'Root unit'}
                      </Badge>
                    </div>
                  </div>
                  <Badge tone="default" className="shrink-0">
                    {memberCountLabel}
                  </Badge>
                </summary>

                <div className="border-t border-line bg-bg/30 px-4 py-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-mut">
                    Members ({members.length})
                  </span>

                  {members.length === 0 ? (
                    <p className="mt-1.5 text-mut">No members assigned yet.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-line">
                      {members.map((member) => (
                        <li
                          key={member.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary-dark"
                            >
                              {getInitials(member.displayName)}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-ink">
                                {member.displayName}
                              </span>
                              {member.email ? (
                                <span className="block truncate text-xs text-mut">
                                  {member.email}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <ConfirmDelete
                            action={removeMemberAction}
                            fields={{ membershipId: member.id, orgId: org.id }}
                            triggerLabel="Remove"
                            triggerAriaLabel={`Remove ${member.displayName} from ${org.name}`}
                            title="Remove member"
                            description="This takes the person out of the organisational unit."
                            subject={member.displayName}
                            subjectMeta={org.name}
                            consequence={`${member.displayName} loses membership in ${org.name}. Their campus account stays active.`}
                            confirmLabel="Remove member"
                          />
                        </li>
                      ))}
                    </ul>
                  )}

                  <FormModal label={`Assign member to ${org.name}`} title={`Assign member to ${org.name}`} className="group mt-3 border-t border-line pt-3">
                    <form action={assignMemberAction} className="space-y-3">
                      <input type="hidden" name="orgId" value={org.id} />
                      <label htmlFor={`assign-${org.id}`} className="sr-only">
                        Select user to assign to {org.name}
                      </label>
                      <Select id={`assign-${org.id}`} name="userId" required defaultValue="">
                        <option value="" disabled>
                          {profiles.length ? 'Select a user…' : 'No user profiles found'}
                        </option>
                        {profiles.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {formatProfileLabel(profile, profile.id)}
                          </option>
                        ))}
                      </Select>
                      <DialogFormFooter
                        primary={
                          <Button type="submit" disabled={!profiles.length}>
                            Assign member
                          </Button>
                        }
                      />
                    </form>
                  </FormModal>
                </div>
              </details>
            </Card>
          </div>
        );
      })}
    </div>
  );
}
