import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { adminApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Calendar } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const COMPLETE_STATUSES = ["ACTIVE", "STALLED"];
const CANCEL_STATUSES = ["REQUESTED", "ACCEPTED", "ACTIVE", "STALLED"];
const RESCHEDULE_STATUSES = ["REQUESTED", "ACCEPTED"];
const TERMINAL_STATUSES = ["COMPLETED", "CANCELLED_BY_ADMIN", "CANCELLED_BY_CLIENT", "CANCELLED_BY_WALKER"];

const DURATIONS: Record<string, number[]> = {
  WALKING: [30, 45, 60, 90],
  SITTING: [240, 480, 720, 1440],
};

function formatDuration(min: number) {
  return min < 60 ? `${min} min` : `${min / 60}h`;
}

type BookingActionType = "FORCE_COMPLETE" | "FORCE_CANCEL" | "FORCE_RESCHEDULE";

export type BookingSummary = {
  id: string;
  status: string;
  scheduled_start: string;
  duration_min: number;
  service_type?: string;
  client_name?: string;
  walker_name?: string;
};

const ACTION_TITLE: Record<BookingActionType, string> = {
  FORCE_COMPLETE: "Force Complete Booking",
  FORCE_CANCEL: "Force Cancel Booking",
  FORCE_RESCHEDULE: "Force Reschedule Booking",
};
const ACTION_LABEL: Record<BookingActionType, string> = {
  FORCE_COMPLETE: "Force Complete",
  FORCE_CANCEL: "Force Cancel",
  FORCE_RESCHEDULE: "Reschedule",
};
const ACTION_CLASS: Record<BookingActionType, string> = {
  FORCE_COMPLETE: "bg-green-600 hover:bg-green-700 text-white",
  FORCE_CANCEL: "bg-red-600 hover:bg-red-700 text-white",
  FORCE_RESCHEDULE: "bg-gray-900 hover:bg-gray-800 text-white",
};

function BookingActionDialog({
  booking,
  action,
  open,
  onOpenChange,
  onSuccess,
}: {
  booking: BookingSummary;
  action: BookingActionType | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSuccess?: () => void;
}) {
  const [reason, setReason] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newDuration, setNewDuration] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const svcType = booking.service_type ?? "WALKING";
  const durationOptions = DURATIONS[svcType] ?? DURATIONS.WALKING;

  const overrideMutation = useMutation({
    mutationFn: () =>
      adminApi.adminOverrideBooking({
        booking_id: booking.id,
        action: action as "FORCE_COMPLETE" | "FORCE_CANCEL",
        reason,
      }),
    onSuccess: () => {
      toast.success(action === "FORCE_COMPLETE" ? "Booking force-completed" : "Booking force-cancelled");
      close();
      onSuccess?.();
    },
    onError: (e: Error) => setError(e.message),
  });

  const rescheduleMutation = useMutation({
    mutationFn: () =>
      adminApi.adminForceReschedule({
        booking_id: booking.id,
        new_scheduled_start: new Date(newStart).toISOString(),
        new_duration_min: Number(newDuration),
        reason,
      }),
    onSuccess: () => {
      toast.success("Booking rescheduled");
      close();
      onSuccess?.();
    },
    onError: (e: Error) => setError(e.message),
  });

  function close() {
    onOpenChange(false);
    setReason("");
    setNewStart("");
    setNewDuration("");
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reason.trim()) { setError("Reason is required"); return; }
    if (action === "FORCE_RESCHEDULE") {
      if (!newStart) { setError("New date & time is required"); return; }
      if (!newDuration) { setError("Duration is required"); return; }
      rescheduleMutation.mutate();
    } else {
      overrideMutation.mutate();
    }
  }

  const isPending = overrideMutation.isPending || rescheduleMutation.isPending;
  if (!action) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{ACTION_TITLE[action]}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3 space-y-0.5">
            <p>
              Date:{" "}
              <span className="font-medium">
                {format(new Date(booking.scheduled_start), "MMM d, yyyy HH:mm")}
              </span>
            </p>
            <p>Status: <span className="font-medium">{booking.status}</span></p>
            {booking.service_type && (
              <p>Service: <span className="font-medium">{booking.service_type}</span></p>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {action === "FORCE_RESCHEDULE" && (
            <>
              <div className="space-y-1.5">
                <Label>New Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration</Label>
                <Select value={newDuration} onValueChange={setNewDuration}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select duration…" />
                  </SelectTrigger>
                  <SelectContent>
                    {durationOptions.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {formatDuration(d)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label>
              Reason <span className="text-gray-400 font-normal">(required)</span>
            </Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this intervention is needed…"
              rows={3}
              maxLength={500}
            />
            <p className="text-xs text-gray-400 text-right">{reason.length}/500</p>
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              className={`flex-1 ${ACTION_CLASS[action]}`}
              disabled={isPending || !reason.trim()}
            >
              {isPending ? "Saving…" : ACTION_LABEL[action]}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BookingActionMenu({
  booking,
  onSuccess,
}: {
  booking: BookingSummary;
  onSuccess?: () => void;
}) {
  const [dialogAction, setDialogAction] = useState<BookingActionType | null>(null);

  const canComplete = COMPLETE_STATUSES.includes(booking.status);
  const canCancel = CANCEL_STATUSES.includes(booking.status);
  const canReschedule = RESCHEDULE_STATUSES.includes(booking.status);

  if (!canComplete && !canCancel && !canReschedule) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canComplete && (
            <DropdownMenuItem
              onClick={() => setDialogAction("FORCE_COMPLETE")}
              className="text-green-700 focus:text-green-700"
            >
              Force Complete
            </DropdownMenuItem>
          )}
          {canCancel && (
            <DropdownMenuItem
              onClick={() => setDialogAction("FORCE_CANCEL")}
              className="text-red-600 focus:text-red-600"
            >
              Force Cancel
            </DropdownMenuItem>
          )}
          {canReschedule && (
            <DropdownMenuItem onClick={() => setDialogAction("FORCE_RESCHEDULE")}>
              Force Reschedule
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <BookingActionDialog
        booking={booking}
        action={dialogAction}
        open={!!dialogAction}
        onOpenChange={(v) => !v && setDialogAction(null)}
        onSuccess={onSuccess}
      />
    </>
  );
}

export function BookingInterventionCard({
  booking,
  onSuccess,
}: {
  booking: BookingSummary;
  onSuccess?: () => void;
}) {
  const [dialogAction, setDialogAction] = useState<BookingActionType | null>(null);

  const canComplete = COMPLETE_STATUSES.includes(booking.status);
  const canCancel = CANCEL_STATUSES.includes(booking.status);
  const canReschedule = RESCHEDULE_STATUSES.includes(booking.status);
  const isTerminal = TERMINAL_STATUSES.includes(booking.status);

  const endTime = new Date(
    new Date(booking.scheduled_start).getTime() + booking.duration_min * 60_000
  );

  const svcLabel = booking.service_type
    ? booking.service_type.charAt(0) + booking.service_type.slice(1).toLowerCase()
    : "Booking";

  const statusColor =
    booking.status === "COMPLETED"
      ? "bg-green-100 text-green-800"
      : booking.status.includes("CANCEL")
      ? "bg-red-100 text-red-800"
      : booking.status === "ACTIVE"
      ? "bg-blue-100 text-blue-800"
      : "bg-gray-100 text-gray-700";

  return (
    <>
      <div className="mx-4 mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3.5 shrink-0">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-sm font-semibold text-amber-900 truncate">
              {svcLabel} · {format(new Date(booking.scheduled_start), "MMM d, HH:mm")}–
              {format(endTime, "HH:mm")}
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${statusColor}`}>
            {booking.status}
          </span>
        </div>

        {(booking.client_name || booking.walker_name) && (
          <div className="flex gap-3 text-xs text-amber-700 mb-2.5 flex-wrap">
            {booking.client_name && (
              <span>
                Client: <span className="font-medium">{booking.client_name}</span>
              </span>
            )}
            {booking.walker_name && (
              <span>
                Walker: <span className="font-medium">{booking.walker_name}</span>
              </span>
            )}
          </div>
        )}

        {!isTerminal && (canComplete || canCancel || canReschedule) && (
          <div className="flex gap-2 flex-wrap">
            {canComplete && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-green-300 text-green-700 hover:bg-green-50"
                onClick={() => setDialogAction("FORCE_COMPLETE")}
              >
                Force Complete
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-red-300 text-red-700 hover:bg-red-50"
                onClick={() => setDialogAction("FORCE_CANCEL")}
              >
                Force Cancel
              </Button>
            )}
            {canReschedule && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setDialogAction("FORCE_RESCHEDULE")}
              >
                Force Reschedule
              </Button>
            )}
          </div>
        )}
      </div>

      <BookingActionDialog
        booking={booking}
        action={dialogAction}
        open={!!dialogAction}
        onOpenChange={(v) => !v && setDialogAction(null)}
        onSuccess={onSuccess}
      />
    </>
  );
}
