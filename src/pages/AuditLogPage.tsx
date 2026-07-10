import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi, AuditLogRow } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FileText, SlidersHorizontal, Download, ChevronRight } from "lucide-react";
import { format } from "date-fns";

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [actionType, setActionType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [pendingFrom, setPendingFrom] = useState("");
  const [pendingTo, setPendingTo] = useState("");
  const [selected, setSelected] = useState<AuditLogRow | null>(null);
  const PAGE_SIZE = 50;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "audit-log", { page, actionType, fromDate, toDate }],
    queryFn: () =>
      adminApi.getAuditLog({
        page,
        page_size: PAGE_SIZE,
        action_type: actionType || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      }),
  });

  function applyFilters() {
    setActionType(pendingAction);
    setFromDate(pendingFrom);
    setToDate(pendingTo);
    setPage(1);
    setFilterOpen(false);
  }

  function handleExport() {
    const params = new URLSearchParams({
      format: "csv",
      ...(actionType ? { action_type: actionType } : {}),
      ...(fromDate ? { from_date: fromDate } : {}),
      ...(toDate ? { to_date: toDate } : {}),
    });
    const url = `${import.meta.env.VITE_API_BASE_URL}/api/admin/audit-log?${params}`;
    window.open(url, "_blank");
  }

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <SlidersHorizontal className="w-4 h-4" /> Filters
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl md:side-right">
              <SheetHeader><SheetTitle>Filter Audit Log</SheetTitle></SheetHeader>
              <div className="py-4 space-y-4">
                <div className="space-y-2">
                  <Label>Action Type</Label>
                  <Input
                    placeholder="e.g. APPROVE_WALKER"
                    value={pendingAction}
                    onChange={(e) => setPendingAction(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>From Date</Label>
                    <Input type="date" value={pendingFrom} onChange={(e) => setPendingFrom(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>To Date</Label>
                    <Input type="date" value={pendingTo} onChange={(e) => setPendingTo(e.target.value)} />
                  </div>
                </div>
                <Button className="w-full" onClick={applyFilters}>Apply Filters</Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5 hidden md:flex" onClick={handleExport}>
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      ) : !data?.data?.length ? (
        <div className="text-center py-16 text-gray-400">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No audit log entries</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Timestamp</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Action</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Target</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.data.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelected(row)}
                  >
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                      {format(new Date(row.created_at), "MMM d HH:mm:ss")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded font-mono text-xs bg-gray-100 text-gray-800">
                        {row.action_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs font-mono">
                      {row.target_entity} {row.target_id ? `· ${row.target_id.slice(0, 8)}…` : ""}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs font-mono">{row.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2">
            {data.data.map((row) => (
              <div
                key={row.id}
                className="bg-white rounded-xl border p-3 flex items-center gap-3 cursor-pointer active:bg-gray-50"
                onClick={() => setSelected(row)}
              >
                <div className="flex-1 min-w-0">
                  <span className="px-2 py-0.5 rounded font-mono text-xs bg-gray-100 text-gray-800">
                    {row.action_type}
                  </span>
                  <p className="text-xs text-gray-500 mt-1">{row.target_entity}</p>
                  <p className="text-xs text-gray-400">{format(new Date(row.created_at), "MMM d HH:mm")}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-gray-600 pt-2">
              <span>Page {page} of {totalPages} ({data.total} total)</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Detail Sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
          {selected && (
            <div className="space-y-4">
              <SheetHeader>
                <SheetTitle className="font-mono text-sm">{selected.action_type}</SheetTitle>
              </SheetHeader>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">Timestamp</p>
                  <p>{format(new Date(selected.created_at), "PPpp")}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">Target</p>
                  <p className="font-mono text-xs">{selected.target_entity} / {selected.target_id ?? "—"}</p>
                </div>
                {selected.ip && (
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">IP Address</p>
                    <p className="font-mono text-xs">{selected.ip}</p>
                  </div>
                )}
                {selected.note && (
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">Note</p>
                    <p>{selected.note}</p>
                  </div>
                )}
                {!!selected.before && (
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">Before</p>
                    <pre className="bg-gray-50 rounded p-2 text-xs overflow-x-auto">{JSON.stringify(selected.before, null, 2)}</pre>
                  </div>
                )}
                {!!selected.after && (
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-medium mb-0.5">After</p>
                    <pre className="bg-gray-50 rounded p-2 text-xs overflow-x-auto">{JSON.stringify(selected.after, null, 2)}</pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
