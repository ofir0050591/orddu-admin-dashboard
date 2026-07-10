import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, ReportRow } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const STATUS_TABS = ["ALL", "OPEN", "RESOLVED"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

const OUTCOMES = [
  { value: "NO_ACTION", label: "No Action" },
  { value: "FULL_REFUND", label: "Full Refund" },
  { value: "PARTIAL_REFUND", label: "Partial Refund" },
  { value: "RELEASE_TO_WALKER", label: "Release to Walker" },
  { value: "WALKER_STRIKE", label: "Walker Strike" },
  { value: "SUSPENSION", label: "Suspension" },
];

export default function ReportsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [partialPct, setPartialPct] = useState("50");
  const [error, setError] = useState<string | null>(null);
  const PAGE_SIZE = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "reports", { tab, page }],
    queryFn: () =>
      adminApi.getReports({
        status: tab === "ALL" ? undefined : tab,
        page,
        page_size: PAGE_SIZE,
      }),
  });

  const mutation = useMutation({
    mutationFn: adminApi.resolveReport,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reports"] });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      setSelected(null);
      setOutcome("");
      setNote("");
      toast.success("Report resolved");
    },
    onError: (err: Error) => setError(err.message),
  });

  function handleResolve() {
    if (!selected || !outcome) {
      setError("Please select an outcome");
      return;
    }
    if (!note.trim()) {
      setError("Please add a note");
      return;
    }
    if (outcome === "PARTIAL_REFUND") {
      const pct = Number(partialPct);
      if (isNaN(pct) || pct < 0 || pct > 100) {
        setError("Partial refund must be 0–100%");
        return;
      }
    }
    setError(null);
    mutation.mutate({
      report_id: selected.id,
      outcome,
      note,
      ...(outcome === "PARTIAL_REFUND" ? { partial_refund_pct: Number(partialPct) } : {}),
    });
  }

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((t) => (
          <button
            key={t}
            onClick={() => { setTab(t); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
      ) : !data?.data?.length ? (
        <div className="text-center py-16 text-gray-400">
          <AlertTriangle className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No reports found</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Reporter</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Opened</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.data.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => { setSelected(r); setOutcome(""); setNote(""); setError(null); }}
                  >
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                        {r.event_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{r.reporter_name}</td>
                    <td className="px-4 py-3 text-gray-500">{format(new Date(r.created_at), "MMM d, yyyy")}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.resolved_at ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                        {r.resolved_at ? "RESOLVED" : "OPEN"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2">
            {data.data.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-xl border p-4 flex items-center gap-3 cursor-pointer active:bg-gray-50"
                onClick={() => { setSelected(r); setOutcome(""); setNote(""); setError(null); }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">{r.event_type}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.resolved_at ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {r.resolved_at ? "RESOLVED" : "OPEN"}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 truncate">{r.reporter_name}</p>
                  <p className="text-xs text-gray-400">{format(new Date(r.created_at), "MMM d, yyyy")}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-gray-600 pt-2">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Resolve Sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setOutcome(""); setNote(""); setError(null); } }}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto p-0">
          {selected && (
            <div className="flex flex-col h-full">
              <SheetHeader className="px-6 py-4 border-b">
                <SheetTitle>Resolve Report</SheetTitle>
                <p className="text-sm text-gray-500">{selected.event_type} · {selected.reporter_name}</p>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                  <p className="font-medium text-gray-900 mb-1">Booking ID</p>
                  <p className="font-mono text-xs">{selected.booking_id}</p>
                </div>
                {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                <div className="space-y-2">
                  <Label>Outcome</Label>
                  <div className="grid grid-cols-1 gap-2">
                    {OUTCOMES.map(({ value, label }) => (
                      <button
                        key={value}
                        onClick={() => setOutcome(value)}
                        className={`min-h-[44px] px-4 py-2.5 rounded-lg border text-sm font-medium text-left transition-colors ${
                          outcome === value ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 hover:border-gray-400 text-gray-700"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {outcome === "PARTIAL_REFUND" && (
                  <div className="space-y-2">
                    <Label htmlFor="partial_pct">Refund Percentage (%)</Label>
                    <Input
                      id="partial_pct"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      value={partialPct}
                      onChange={(e) => setPartialPct(e.target.value)}
                      className="w-32"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="note">Note</Label>
                  <Textarea
                    id="note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Describe the resolution decision..."
                    rows={3}
                  />
                </div>
              </div>
              <div className="border-t p-4">
                <Button
                  className="w-full"
                  onClick={handleResolve}
                  disabled={mutation.isPending || !outcome || !note.trim()}
                >
                  {mutation.isPending ? "Resolving..." : "Resolve Report"}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
