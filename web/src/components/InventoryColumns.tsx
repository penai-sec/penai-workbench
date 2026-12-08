type InventoryColumn = number | "status" | "actions" | "services" | "findings" | "time";

/** Container units give table columns definite lengths; percentage calc widths
 * otherwise participate in the browser's intrinsic table sizing instead. */
export default function InventoryColumns({ columns }: { columns: InventoryColumn[] }) {
  const total = columns.reduce<number>((sum, column) => sum + (typeof column === "number" ? column : 0), 0);
  return <colgroup>{columns.map((column, index) => typeof column === "number"
    ? <col key={index} style={{ width: `calc((100cqw - var(--inventory-fixed-width)) * ${column} / ${total})` }} />
    : <col key={index} className={`inventory-col-${column}`} />)}</colgroup>;
}
