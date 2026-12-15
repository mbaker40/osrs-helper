import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, Skeleton } from '@mantine/core';
import { EmptyState } from './EmptyState';
import { ArrowDownIcon, ArrowUpIcon, SortIcon } from './icons';
import classes from './DataTable.module.css';

export type SortDirection = 'asc' | 'desc';
export interface DataTableSort {
  columnId: string;
  direction: SortDirection;
}

export interface DataTableColumn<Row> {
  /** Stable id; also the React key and what `defaultSort.columnId` refers to. */
  id: string;
  /** Column heading. Put the unit here ("Cost (gp)"), not in every cell. */
  header: string;
  /**
   * The cell's raw value. Used for sorting, and shown as is when there is no `render`
   * (numbers are grouped: 12,345). Null and undefined show a dash and always sort last.
   */
  accessor?: (row: Row) => string | number | null | undefined;
  /** Custom cell content. Sorting still uses `accessor`. */
  render?: (row: Row) => ReactNode;
  /** Right-aligns the column with tabular figures. Use for every number you would compare. */
  numeric?: boolean;
  /** Lets the header cycle ascending → descending → unsorted. Needs `accessor`. */
  sortable?: boolean;
  /** CSS width for the column, e.g. 120 or "30%". */
  width?: number | string;
}

export interface DataTableProps<Row> {
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string | number;
  /** Accessible name for the table (visually hidden caption). */
  caption: string;
  /** Shows skeleton rows instead of data. */
  loading?: boolean;
  /** How many skeleton rows to show while loading. Defaults to 8. */
  skeletonRows?: number;
  /** Replaces the whole table when there are no rows and it is not loading. */
  empty?: ReactNode;
  /** In-app path for a row. The first cell becomes a link that covers the whole row. */
  rowHref?: (row: Row) => string | null | undefined;
  /** Scrolls the body inside this height (number = px); the header stays stuck to the top. */
  maxHeight?: number | string;
  /** Initial sort. Without it rows keep the order they were given in. */
  defaultSort?: DataTableSort;
  /** Below this width the table scrolls sideways instead of squeezing. Defaults to 480. */
  minWidth?: number;
  /**
   * Called when a row is clicked anywhere except on a link, button or form control inside it.
   * Mouse-only by design: also offer the same choice through a real control (a Select, a button).
   */
  onRowClick?: (row: Row) => void;
  /** Marks rows: "selected" gets a gold edge and aria-current; "muted" dims the text. */
  rowState?: (row: Row) => 'selected' | 'muted' | null | undefined;
  /**
   * Render at most this many rows at first, with a "Show more" button for the next batch. Keeps
   * tables with hundreds of rows fast. Sorting applies to all rows, not only the visible ones.
   */
  pageSize?: number;
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

/**
 * A typed table: 32px rows, 40px sticky header, numbers right-aligned, three-state sorting.
 * No pagination; give long tables a `maxHeight`.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  loading,
  skeletonRows = 8,
  empty,
  rowHref,
  maxHeight,
  defaultSort,
  minWidth = 480,
  onRowClick,
  rowState,
  pageSize,
}: DataTableProps<Row>) {
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort ?? null);
  const [pages, setPages] = useState(1);

  const sorted = useMemo(() => {
    const column = sort && columns.find((c) => c.id === sort.columnId);
    if (!sort || !column?.accessor) return rows;
    const get = column.accessor;
    const sign = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((x, y) => {
      const a = get(x);
      const b = get(y);
      if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
      return sign * compare(a, b);
    });
  }, [rows, columns, sort]);

  if (!loading && rows.length === 0) {
    return <>{empty ?? <EmptyState title="Nothing to show" headingLevel={3} />}</>;
  }

  const visible = pageSize != null ? sorted.slice(0, pageSize * pages) : sorted;
  const hidden = sorted.length - visible.length;

  const cycle = (id: string) =>
    setSort((s) =>
      s?.columnId !== id
        ? { columnId: id, direction: 'asc' }
        : s.direction === 'asc'
          ? { columnId: id, direction: 'desc' }
          : null,
    );

  return (
    <div
      className={classes.wrap}
      style={{ maxHeight }}
      // A scrollable region must be reachable by keyboard.
      tabIndex={maxHeight != null ? 0 : undefined}
      role={maxHeight != null ? 'region' : undefined}
      aria-label={maxHeight != null ? caption : undefined}
    >
      <table className={classes.table} style={{ minWidth }} aria-busy={loading || undefined}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.columnId === c.id ? sort.direction : null;
              const canSort = c.sortable && !!c.accessor;
              return (
                <th
                  key={c.id}
                  scope="col"
                  className={classes.th}
                  data-numeric={c.numeric || undefined}
                  style={{ width: c.width }}
                  aria-sort={
                    !canSort
                      ? undefined
                      : active === 'asc'
                        ? 'ascending'
                        : active === 'desc'
                          ? 'descending'
                          : 'none'
                  }
                >
                  {canSort ? (
                    <button
                      type="button"
                      className={classes.sort}
                      data-active={active ?? undefined}
                      onClick={() => cycle(c.id)}
                    >
                      <span>{c.header}</span>
                      {active === 'asc' ? (
                        <ArrowUpIcon size={12} />
                      ) : active === 'desc' ? (
                        <ArrowDownIcon size={12} />
                      ) : (
                        <SortIcon size={12} className={classes.unsorted} />
                      )}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, r) => (
                <tr key={r} className={classes.tr}>
                  {columns.map((c, i) => (
                    <td key={c.id} className={classes.td} data-numeric={c.numeric || undefined}>
                      <Skeleton
                        height={12}
                        width={`${c.numeric ? 40 : 55 + ((r * 7 + i * 13) % 35)}%`}
                        ml={c.numeric ? 'auto' : undefined}
                      />
                    </td>
                  ))}
                </tr>
              ))
            : visible.map((row) => {
                const href = rowHref?.(row);
                const state = rowState?.(row) ?? undefined;
                return (
                  <tr
                    key={rowKey(row)}
                    className={classes.tr}
                    data-link={href ? true : undefined}
                    data-state={state}
                    data-clickable={onRowClick ? true : undefined}
                    aria-current={state === 'selected' ? 'true' : undefined}
                    onClick={
                      onRowClick
                        ? (e) => {
                            const el = e.target as Element;
                            if (el.closest('a, button, input, select, textarea, label')) return;
                            onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {columns.map((c, i) => {
                      const raw = c.accessor?.(row);
                      const content = c.render
                        ? c.render(row)
                        : raw == null
                          ? '—'
                          : typeof raw === 'number'
                            ? raw.toLocaleString('en-GB')
                            : raw;
                      return (
                        <td key={c.id} className={classes.td} data-numeric={c.numeric || undefined}>
                          {i === 0 && href ? (
                            <Link to={href} className={classes.rowLink}>
                              {content}
                            </Link>
                          ) : (
                            content
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
        </tbody>
      </table>
      {!loading && pageSize != null && hidden > 0 && (
        <div className={classes.more}>
          <Button onClick={() => setPages((n) => n + 1)}>
            Show {Math.min(pageSize, hidden).toLocaleString('en-GB')} more
          </Button>
          <span>
            Showing {visible.length.toLocaleString('en-GB')} of{' '}
            {sorted.length.toLocaleString('en-GB')}
          </span>
        </div>
      )}
    </div>
  );
}
