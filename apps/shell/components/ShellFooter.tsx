import { CampusFooter } from '@campuz360/ui';

interface ShellFooterProps {
  email?: string | null;
  permissions: string[];
}

export const ShellFooter = ({ email, permissions }: ShellFooterProps) => (
  <CampusFooter platformHref="/" permissions={permissions} email={email} signedIn={Boolean(email)} />
);
