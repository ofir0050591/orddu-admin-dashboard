import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { adminApi, BookingListRow } from "@/lib/api";
import { BookingActionMenu, BookingSummary } from "@/components/bookings/BookingActions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Search, SlidersHorizontal, CalendarDays, ArrowRight } from "lucide-react";
import { format } from "date-fns";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "REQUESTED", label: "Requested" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "ACTIVE", label: "Active" },
  { value: "STALLED", label: "Stalled" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_COLORS: Record<string, string> = {
  REQUESTED: "bg-blue-100 text-blue-800",
  ACCEPTED: "bg-indigo-100 text-indigo-800",
  ACTIVE: "bg-green-100 text-green-800",
  STALLED: "bg-yellow-100 text-yellow-800",
  COMPLETED: "bg-gray-100 text-gray-700",
  CANCELLED_BY_ADMIN: "bg-red-100 text-red-800",
  CANCELLED_BY_CLIENT: "bg-red-100 text-red-800",
  CANCELLED_BY_WALKER: "bg-red-100 text-red-800",
};

const STATUS_LABEL: Record<string, string> = {
  CANCELLED_BY_ADMIN: "Cancelled",
  CANCELLED_BY_CLIENT: "Cancelled",
  CANCELLED_BY_WALKER: "Cancelled",
};

function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? "bg-gray-100 text-gray-600";
  const label = STATUS_LABEL[status] ?? status.charAt(0) + status.slice(1).toLowerCase();
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

function ServiceLabel({ type }: { type: string | null }) {
  if (!type) return null;
  const map: Record<string, string> = { WALKING: "Dog Walk", SITTING: "Sitting" };
  return <span className="text-gray-500 text-xs">{map[type] ?? type}</span>;
}

function formatDuration(min: number) {
  return min < 60 ? `${min}min` : `${min / 60}h`;
}

function rowToSummary(row: BookingListRow): BookingSummary {
  return {
    id: row.id,
    status: row.status,
    scheduled_start: row.scheduled_start,
    duration_min: row.duration_min,
    service_type: row.service_type ?? undefined,
    client_name: row.client_name ?? undefined,
    walker_name: row.walker_name ?? undefined,
  };
}

export default function BookingsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const PAGE_SIZE = 25;

  const queryKey = ["admin", "bookings", { q, status, page }];

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () =>
      adminApi.getBookings({
        q: q || undefined,
        status: status === "ALL" ? undefined : status,
        page,
        page_size: PAGE_SIZE,
      }),
  });

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  function onActionSuccess() {
    queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            type="search"
            placeholder="Search client or walker name..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>

        {/* Desktop status filter */}
        <div className="hidden md:block">
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Mobile filter sheet */}
        <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl">
            <SheetHeader><SheetTitle>Filters</SheetTitle></SheetHeader>
            <div className="py-4 space-y-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={() => { setPage(1); setFilterOpen(false); }}>
                Apply
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Failed to load bookings</p>
          <p className="mt-1 font-mono text-xs break-all">{String(error)}</p>
        </div>
      ) : !data?.bookings?.length ? (
        <div className="text-center py-16 text-gray-400">
          <CalendarDays className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No bookings found</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">When</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Service</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Parties</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.bookings.map((b) => (
                  <tr
                    key={b.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => setLocation(`/users/${b.client_id}`)}
                  >
                    <td className="px-4 py-3 text-gray-900">
                      {format(new Date(b.scheduled_start), "MMM d, HH:mm")}
                    </td>
                    <td className="px-4 py-3">
                      <ServiceLabel type={b.service_type} />
                      <span className="ml-1 text-gray-500 text-xs">· {formatDuration(b.duration_min)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-gray-700">
                        <span>{b.client_name ?? "—"}</span>
                        <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                        <span>{b.walker_name ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <BookingActionMenu
                        booking={rowToSummary(b)}
                        onSuccess={onActionSuccess}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {data.bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-xl border p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex-1 cursor-pointer"
                    onClick={() => setLocation(`/users/${b.client_id}`)}
                  >
                    <p className="text-sm font-medium text-gray-900">
                      {format(new Date(b.scheduled_start), "MMM d, HH:mm")}
                      {b.service_type && (
                        <span className="ml-1.5 font-normal text-gray-500">
                          · <ServiceLabel type={b.service_type} /> · {formatDuration(b.duration_min)}
                        </span>
                      )}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-600">
                      <span>{b.client_name ?? "—"}</span>
                      <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                      <span>{b.walker_name ?? "—"}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={b.status} />
                    <div onClick={(e) => e.stopPropagation()}>
                      <BookingActionMenu
                        booking={rowToSummary(b)}
                        onSuccess={onActionSuccess}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-gray-600 pt-2">
              <span>Page {page} of {totalPages} ({data.total} total)</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
