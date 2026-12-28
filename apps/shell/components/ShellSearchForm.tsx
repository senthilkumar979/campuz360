import { Search } from '@campuz360/ui';

interface ShellSearchFormProps {
  id: string;
  searchQuery?: string;
  className?: string;
}

export const ShellSearchForm = ({ id, searchQuery = '', className }: ShellSearchFormProps) => (
  <Search
    id={id}
    action="/search"
    label="Search communities and events"
    placeholder="Search communities, events…"
    defaultValue={searchQuery}
    className={className}
  />
);
