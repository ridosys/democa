"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import {
  type ColumnDef,
  type RowSelectionState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkDeleteBar } from "@/components/data-table/bulk-delete-bar";
import { useLocale } from "@/i18n/locale-provider";

type DeleteResult = { error?: string } | void;

export function DataTable<TData extends { id: string }, TValue>({
  columns,
  data,
  onDeleteSelected,
  requireDeletePassword = false,
  bulkDeleteDescription,
}: {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onDeleteSelected?: (
    ids: string[],
    password?: string,
  ) => Promise<DeleteResult>;
  requireDeletePassword?: boolean;
  bulkDeleteDescription?: string;
}) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [compact, setCompact] = useState(false);
  const selectable = Boolean(onDeleteSelected);
  const { t } = useLocale();

  const selectionColumn: ColumnDef<TData, TValue> = {
    id: "__select__",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={
          !table.getIsAllPageRowsSelected() && table.getIsSomePageRowsSelected()
        }
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
        aria-label={t.common.selectAll}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(checked) => row.toggleSelected(checked)}
        aria-label={t.common.selectRow}
        onClick={(event) => event.stopPropagation()}
      />
    ),
  };

  const table = useReactTable({
    data,
    columns: selectable ? [selectionColumn, ...columns] : columns,
    getSortedRowModel: getSortedRowModel(),
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    enableRowSelection: selectable,
  });

  const selectedIds = table.getSelectedRowModel().rows.map((row) => row.id);
  const configurable = table
    .getAllLeafColumns()
    .filter(
      (column) =>
        typeof column.columnDef.header === "string" &&
        column.columnDef.header &&
        column.id !== "actions",
    );

  const settingsInActionsHeader =
    configurable.length > 0 &&
    table.getAllLeafColumns().some(
      (column) => column.id === "actions" && column.columnDef.header === "",
    );
  const settingsMenu = (
    <div className="flex justify-end print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant={settingsInActionsHeader ? "ghost" : "outline"}
              size={settingsInActionsHeader ? "icon-sm" : "sm"}
              aria-label={t.common.visibleColumns}
              title={t.common.visibleColumns}
            />
          }
        >
          <SlidersHorizontal />
          {!settingsInActionsHeader && t.common.visibleColumns}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="max-h-[65dvh] overflow-y-auto"
        >
          <DropdownMenuCheckboxItem
            checked={compact}
            onCheckedChange={setCompact}
            closeOnClick={false}
          >
            {t.common.compactRows}
          </DropdownMenuCheckboxItem>
          {configurable.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              closeOnClick={false}
              disabled={
                column.getIsVisible() &&
                configurable.filter((c) => c.getIsVisible()).length === 1
              }
              onCheckedChange={(checked) => column.toggleVisibility(checked)}
            >
              {String(column.columnDef.header)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div
      className="min-w-0 space-y-2"
      data-density={compact ? "compact" : "comfortable"}
    >
      {!settingsInActionsHeader && settingsMenu}
      {selectable && selectedIds.length > 0 && (
        <BulkDeleteBar
          count={selectedIds.length}
          onClearSelection={() => setRowSelection({})}
          requirePassword={requireDeletePassword}
          description={bulkDeleteDescription}
          onConfirm={async (password) => {
            const result = await onDeleteSelected!(selectedIds, password);
            if (!result?.error) setRowSelection({});
            return result;
          }}
        />
      )}
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    scope="col"
                    aria-sort={
                      header.column.getIsSorted() === "asc"
                        ? "ascending"
                        : header.column.getIsSorted()
                          ? "descending"
                          : undefined
                    }
                  >
                    {settingsInActionsHeader && header.column.id === "actions" ? (
                      settingsMenu
                    ) : header.column.getCanSort() &&
                    typeof header.column.columnDef.header === "string" &&
                    header.column.columnDef.header ? (
                      <button
                        type="button"
                        title={t.common.sortPage}
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 hover:text-primary"
                      >
                        {header.column.columnDef.header}
                        {header.column.getIsSorted() === "asc" ? (
                          <ArrowUp size={14} />
                        ) : header.column.getIsSorted() ? (
                          <ArrowDown size={14} />
                        ) : (
                          <ArrowUpDown className="sort-hint" size={13} />
                        )}
                      </button>
                    ) : (
                      <>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getVisibleLeafColumns().length}
                  className="h-32 text-center text-muted-foreground"
                >
                  {t.common.noResults}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
