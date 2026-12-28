import { LIST_PAGE_SIZES } from '../lib/list-query';
import { Select } from './Select';

interface ListToolbarProps {
  action?: string;
  pageSize: number;
  totalCount: number;
  noun?: string;
  hidden?: Record<string, string | undefined>;
}

export const ListToolbar = ({
  action,
  pageSize,
  totalCount,
  noun = 'items',
  hidden = {},
}: ListToolbarProps) => {
  const selectId = `page-size-${noun.replace(/\s+/g, '-')}`;

  return (
    <form
      action={action}
      method="get"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-sm"
    >
      {Object.entries(hidden).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      <p className="text-sm font-semibold text-ink">
        {totalCount} {noun}
      </p>
      <div className="flex items-center gap-2">
        <label htmlFor={selectId} className="text-sm text-mut">
          {noun} per page
        </label>
        <Select
          id={selectId}
          name="pageSize"
          defaultValue={String(pageSize)}
          wrapperClassName="w-[5.25rem]"
          className="h-9 bg-bg"
        >
          {LIST_PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </Select>
        <button
          type="submit"
          aria-label={`Apply ${noun} per page`}
          className="h-9 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:border-primary"
        >
          Apply
        </button>
      </div>
    </form>
  );
};
