import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { adminApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, User, Ban, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { BookingActionMenu } from "@/components/bookings/BookingActions";

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [suspendError, setSuspendError] = useState<string | null>(null);

  const { data: user, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "user", id],
    queryFn: () => adminApi.getUserDetail(id!),
    enabled: !!id,
  });

  const mutation = useMutation({
    mutationFn: adminApi.suspendUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "user", id] });
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      setSuspendOpen(false);
      setReason("");
      toast.success("User status updated");
    },
    onError: (err: Error) => setSuspendError(err.message),
  });

  function handleSuspendAction() {
    if (!user || reason.trim().length < 5) {
      setSuspendError("Reason must be at least 5 characters");
      return;
    }
    setSuspendError(null);
    mutation.mutate({
      user_id: id!,
      action: user.is_suspended ? "REINSTATE" : "SUSPEND",
      reason,
    });
  }

  if (isLoading) {
    return (
      <div className="p-4 md:p-6 space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !user) {
    return (
      <div className="p-4 md:p-6 space-y-3 max-w-2xl">
        <Button variant="ghost" size="sm" onClick={() => setLocation("/users")} className="gap-1.5 -ml-2">
          <ArrowLeft className="w-4 h-4" /> Users
        </Button>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center space-y-1">
          <p className="font-medium text-red-800">Failed to load user</p>
          <p className="text-sm text-red-600 font-mono break-all">
            {(error as Error)?.message ?? "User not found"}
          </p>
          <p className="text-xs text-red-400">User ID: {id}</p>
        </div>
      </div>
    );
  }

  const isSuspended = user.is_suspended;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-2xl">
      <Button variant="ghost" size="sm" onClick={() => setLocation("/users")} className="gap-1.5 -ml-2">
        <ArrowLeft className="w-4 h-4" /> Users
      </Button>

      {/* Profile Card */}
      <div className="bg-white rounded-xl border p-4 flex flex-col sm:flex-row gap-4">
        {user.avatar_url ? (
          <img src={user.avatar_url} className="w-16 h-16 rounded-full object-cover shrink-0" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
            <User className="w-8 h-8 text-gray-400" />
          </div>
        )}
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-semibold text-gray-900">{user.full_name}</h2>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isSuspended ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
              {isSuspended ? "Suspended" : "Active"}
            </span>
          </div>
          <p className="text-sm text-gray-500">{user.email}</p>
          {user.phone && <p className="text-sm text-gray-500">{user.phone}</p>}
          {user.city && <p className="text-sm text-gray-500">{user.city}</p>}
          <p className="text-xs text-gray-400">Joined {user.created_at ? format(new Date(user.created_at), "MMMM d, yyyy") : "—"}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">{user.role}</span>
            {user.verification_status && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                {user.verification_status}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Bookings", value: user.recent_bookings?.length ?? 0 },
          { label: "Strikes", value: user.strike_count ?? 0 },
          { label: "Devices", value: user.device_count ?? 0 },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl border p-3 text-center">
            <p className="text-xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="bookings">
        <TabsList className="w-full overflow-x-auto">
          <TabsTrigger value="bookings" className="flex-1">Bookings</TabsTrigger>
          <TabsTrigger value="strikes" className="flex-1">Strikes</TabsTrigger>
        </TabsList>
        <TabsContent value="bookings" className="mt-3 space-y-2">
          {user.recent_bookings?.length ? (
            user.recent_bookings.map((b) => (
              <div key={b.id} className="bg-white rounded-lg border p-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {format(new Date(b.scheduled_start), "MMM d, yyyy HH:mm")}
                  </p>
                  <p className="text-xs text-gray-500">
                    {b.service_type ? `${b.service_type} · ` : ""}{b.duration_min} min
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${
                  b.status === "COMPLETED" ? "bg-green-100 text-green-800" :
                  b.status.includes("CANCEL") ? "bg-red-100 text-red-800" :
                  b.status === "ACTIVE" ? "bg-blue-100 text-blue-800" :
                  "bg-gray-100 text-gray-700"
                }`}>{b.status}</span>
                <BookingActionMenu
                  booking={b}
                  onSuccess={() => qc.invalidateQueries({ queryKey: ["admin", "user", id] })}
                />
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">No bookings found</p>
          )}
        </TabsContent>
        <TabsContent value="strikes" className="mt-3">
          <div className="bg-white rounded-lg border p-4 text-center text-gray-400">
            <p className="text-2xl font-bold text-gray-900 mb-1">{user.strike_count ?? 0}</p>
            <p className="text-sm">strikes on record</p>
          </div>
        </TabsContent>
      </Tabs>

      {/* Suspend / Reinstate */}
      <Button
        variant={isSuspended ? "outline" : "destructive"}
        className="w-full md:w-auto"
        onClick={() => { setSuspendOpen(true); setSuspendError(null); setReason(""); }}
      >
        {isSuspended ? <><CheckCircle className="w-4 h-4 mr-1.5" /> Reinstate Account</> : <><Ban className="w-4 h-4 mr-1.5" /> Suspend Account</>}
      </Button>

      {/* Suspend/Reinstate Sheet */}
      <Sheet open={suspendOpen} onOpenChange={setSuspendOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{isSuspended ? "Reinstate" : "Suspend"} {user.full_name}</SheetTitle>
          </SheetHeader>
          <div className="py-4 space-y-4">
            {suspendError && <Alert variant="destructive"><AlertDescription>{suspendError}</AlertDescription></Alert>}
            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={isSuspended ? "Why are you reinstating this account?" : "Why are you suspending this account?"}
                rows={3}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSuspendOpen(false)}>Cancel</Button>
              <Button
                className={`flex-1 ${isSuspended ? "" : "bg-red-600 hover:bg-red-700 text-white"}`}
                onClick={handleSuspendAction}
                disabled={mutation.isPending || reason.trim().length < 5}
              >
                {mutation.isPending ? "Saving..." : isSuspended ? "Reinstate" : "Suspend"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
