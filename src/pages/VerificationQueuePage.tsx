import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, WalkerVerification } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, XCircle, ZoomIn, User } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const STATUS_TABS = ["ALL", "PENDING", "NOT_VERIFIED", "REJECTED"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

function statusColor(s: string) {
  if (s === "APPROVED") return "bg-green-100 text-green-800";
  if (s === "REJECTED") return "bg-red-100 text-red-800";
  if (s === "PENDING") return "bg-amber-100 text-amber-800";
  return "bg-gray-100 text-gray-700";
}

export default function VerificationQueuePage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [selected, setSelected] = useState<WalkerVerification | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "verification-queue", tab],
    queryFn: () => adminApi.getVerificationQueue(tab === "ALL" ? undefined : tab),
  });

  const mutation = useMutation({
    mutationFn: adminApi.verifyWalker,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "verification-queue"] });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      setSelected(null);
      setRejecting(false);
      setReason("");
      toast.success("Decision recorded");
    },
    onError: (err: Error) => setError(err.message),
  });

  function handleApprove() {
    if (!selected) return;
    setError(null);
    mutation.mutate({ walker_id: selected.user_id, action: "APPROVE" });
  }

  function handleReject() {
    if (!selected || reason.trim().length < 10) {
      setError("Rejection reason must be at least 10 characters");
      return;
    }
    setError(null);
    mutation.mutate({ walker_id: selected.user_id, action: "REJECT", reason });
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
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
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : !data?.length ? (
        <div className="text-center py-16 text-gray-400">
          <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No walkers in this filter</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Walker</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Submitted</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.map((w) => (
                  <tr
                    key={w.user_id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => { setSelected(w); setRejecting(false); setReason(""); setError(null); }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {w.avatar_url ? (
                          <img src={w.avatar_url} className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                            <User className="w-4 h-4 text-gray-400" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-gray-900">{w.full_name}</p>
                          <p className="text-xs text-gray-500">{w.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{w.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {w.verification_submitted_at
                        ? format(new Date(w.verification_submitted_at), "MMM d, yyyy")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(w.verification_status)}`}>
                        {w.verification_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2">
            {data.map((w) => (
              <div
                key={w.user_id}
                className="bg-white rounded-xl border p-4 flex items-center gap-3 cursor-pointer active:bg-gray-50"
                onClick={() => { setSelected(w); setRejecting(false); setReason(""); setError(null); }}
              >
                {w.avatar_url ? (
                  <img src={w.avatar_url} className="w-10 h-10 rounded-full object-cover shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-gray-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{w.full_name}</p>
                  <p className="text-xs text-gray-500">{w.phone ?? w.email ?? "—"}</p>
                  {w.verification_submitted_at && (
                    <p className="text-xs text-gray-400">
                      {format(new Date(w.verification_submitted_at), "MMM d")}
                    </p>
                  )}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${statusColor(w.verification_status)}`}>
                  {w.verification_status}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Detail Sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setRejecting(false); setReason(""); setError(null); } }}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto p-0">
          {selected && (
            <div className="flex flex-col h-full">
              <SheetHeader className="px-6 py-4 border-b">
                <SheetTitle>{selected.full_name}</SheetTitle>
                <p className="text-sm text-gray-500">{selected.email}</p>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {selected.id_document_url && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase mb-2">ID Document</p>
                    <a href={selected.id_document_url} target="_blank" rel="noopener noreferrer">
                      <img
                        src={selected.id_document_url}
                        className="w-full rounded-lg border object-contain max-h-64 touch-pinch-zoom"
                        alt="ID Document"
                      />
                    </a>
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Tap to open full size
                    </p>
                  </div>
                )}
                {selected.selfie_url && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase mb-2">Selfie</p>
                    <a href={selected.selfie_url} target="_blank" rel="noopener noreferrer">
                      <img
                        src={selected.selfie_url}
                        className="w-full rounded-lg border object-contain max-h-64 touch-pinch-zoom"
                        alt="Selfie"
                      />
                    </a>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Status</p>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(selected.verification_status)}`}>
                      {selected.verification_status}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Joined</p>
                    <p className="font-medium">{selected.created_at ? format(new Date(selected.created_at), "MMM d, yyyy") : "—"}</p>
                  </div>
                </div>
                {selected.verification_rejection_reason && (
                  <div className="bg-red-50 rounded-lg p-3">
                    <p className="text-xs font-medium text-red-700 mb-1">Previous rejection reason</p>
                    <p className="text-sm text-red-700">{selected.verification_rejection_reason}</p>
                  </div>
                )}
                {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                {rejecting && (
                  <div className="space-y-2">
                    <Label htmlFor="reason">Rejection Reason (min 10 chars)</Label>
                    <Textarea
                      id="reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain why the document was rejected..."
                      rows={3}
                    />
                  </div>
                )}
              </div>
              <div className="border-t p-4 space-y-2">
                {!rejecting ? (
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      onClick={handleApprove}
                      disabled={mutation.isPending}
                    >
                      <CheckCircle className="w-4 h-4 mr-1.5" /> Approve
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => setRejecting(true)}
                      disabled={mutation.isPending}
                    >
                      <XCircle className="w-4 h-4 mr-1.5" /> Reject
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => { setRejecting(false); setReason(""); setError(null); }}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={handleReject}
                      disabled={mutation.isPending || reason.trim().length < 10}
                    >
                      Confirm Rejection
                    </Button>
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
