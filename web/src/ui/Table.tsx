import type { HTMLAttributes, Key, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "./cn";
import { Skeleton } from "./Skeleton";

// 表格原语:外层卡片 + hairline 分隔 + 行悬停;列表页在 P2 用声明式 ListPage / DataTable 组合它们。
export function Table({
  className,
  tableClassName,
  footer,
  ...props
}: HTMLAttributes<HTMLTableElement> & { tableClassName?: string; footer?: ReactNode }) {
  return (
    <div className={cn("overflow-hidden rounded-md border border-line bg-surface shadow-card", className)}>
      <div className="w-full overflow-x-auto">
        <table className={cn("w-full border-collapse text-[13px]", tableClassName)} {...props} />
      </div>
      {footer && <div className="border-t border-line">{footer}</div>}
    </div>
  );
}

export function THead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("bg-canvas/60", className)} {...props} />;
}

export function TBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("[&_tr:hover]:bg-hover [&_tr:last-child_>td]:border-b-0", className)} {...props} />;
}

export function TR({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("transition-colors", className)} {...props} />;
}

export function TH({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "whitespace-nowrap border-b border-line px-3.5 py-2 text-left align-middle text-[11.5px] font-medium text-ink-3",
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn("whitespace-nowrap border-b border-line px-3.5 py-2.5 align-middle text-ink", className)} {...props} />
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T, index: number) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => Key;
  loading?: boolean;
  skeletonRows?: number;
  empty?: ReactNode;
  footer?: ReactNode;
  tableClassName?: string;
  className?: string;
  rowClassName?: (row: T) => string | undefined;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  skeletonRows = 5,
  empty,
  footer,
  tableClassName,
  className,
  rowClassName,
  onRowClick,
}: DataTableProps<T>) {
  return (
    <Table className={className} tableClassName={tableClassName} footer={footer}>
      <THead>
        <TR>
          {columns.map((col) => (
            <TH key={col.key} className={col.headerClassName}>
              {col.header}
            </TH>
          ))}
        </TR>
      </THead>
      <TBody>
        {loading &&
          Array.from({ length: skeletonRows }, (_, i) => (
            <TR key={`dt-skeleton-${i}`}>
              <TD colSpan={columns.length}>
                <Skeleton className="h-8" />
              </TD>
            </TR>
          ))}
        {!loading && data.length === 0 && empty && (
          <TR>
            <TD colSpan={columns.length} className="whitespace-normal">
              {empty}
            </TD>
          </TR>
        )}
        {!loading &&
          data.map((row, idx) => (
            <TR
              key={rowKey(row, idx)}
              className={cn(onRowClick && "cursor-pointer", rowClassName?.(row))}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((col) => (
                <TD key={col.key} className={col.cellClassName}>
                  {col.render(row, idx)}
                </TD>
              ))}
            </TR>
          ))}
      </TBody>
    </Table>
  );
}
