import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { adminApi, SupportThread, SupportMessage } from "@/lib/api";
import { BookingInterventionCard, BookingSummary } from "@/components/bookings/BookingActions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, ChevronUp, ArrowLeft, Send, User, MessageSquare } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "bg-blue-100 text-blue-800",
  PENDING: "bg-amber-100 text-amber-800",
  RESOLVED: "bg-green-100 text-green-800",
  CLOSED: "bg-gray-100 text-gray-600",
};

const STATUSES = ["OPEN", "PENDING", "RESOLVED", "CLOSED"];

function SystemPill({ text }: { text: string }) {
  return (
    <div className="flex justify-center my-3">
      <span className="text-[11px] text-gray-400 bg-gray-100 px-3 py-1 rounded-full">{text}</span>
    </div>
  );
}

function MessageBubble({ msg, currentUserId }: { msg: SupportMessage; currentUserId: string | null }) {
  if (msg.sender_role === "SYSTEM") return <SystemPill text={msg.body ?? ""} />;
  const fromAdmin = msg.sender_role === "ADMIN";
  return (
    <div className={`flex ${fromAdmin ? "justify-end" : "justify-start"} mb-2`}>
      <div
        className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${
          fromAdmin
            ? "bg-gray-900 text-white rounded-br-sm"
            : "bg-white text-gray-900 border border-gray-100 rounded-bl-sm shadow-sm"
        }`}
      >
        {msg.body && <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.body}</p>}
        <p className={`text-[10px] mt-1 ${fromAdmin ? "text-gray-400" : "text-gray-400"} text-right`}>
          {format(new Date(msg.created_at), "HH:mm")}
          {fromAdmin && msg.read_at && " · Read"}
        </p>
      </div>
    </div>
  );
}

function DateDivider({ date }: { date: string }) {
  return (
    <div className="flex items-center gap-2 my-4">
      <div className="flex-1 h-px bg-gray-100" />
      <span className="text-[11px] text-gray-400 shrink-0">{date}</span>
      <div className="flex-1 h-px bg-gray-100" />
    </div>
  );
}

interface Props {
  threadId: string;
  onBack?: () => void;
}

export function SupportConversation({ threadId, onBack }: Props) {
  const qc = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [replyText, setReplyText] = useState("");
  const [userStripOpen, setUserStripOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUserId(data.session?.user.id ?? null);
    });
  }, []);

  const { data: thread, isLoading: threadLoading } = useQuery({
    queryKey: ["admin", "support-thread", threadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_thread")
        .select("*")
        .eq("id", threadId)
        .single();
      if (error) throw error;
      return data as SupportThread;
    },
  });

  const { data: messages = [], isLoading: msgsLoading } = useQuery({
    queryKey: ["admin", "support-messages", threadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_message")
        .select("*")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as SupportMessage[];
    },
  });

  const { data: userProfile } = useQuery({
    queryKey: ["admin", "support-user-profile", thread?.user_id],
    queryFn: async () => {
      if (!thread?.user_id) return null;
      const { data } = await supabase
        .from("profiles")
        .select("full_name, email, avatar_url, created_at")
        .eq("id", thread.user_id)
        .maybeSingle();
      return data;
    },
    enabled: !!thread?.user_id,
  });

  const { data: adminsData } = useQuery({
    queryKey: ["admin", "users", { role: "admin", page_size: 100 }],
    queryFn: () => adminApi.getUsers({ role: "admin", page_size: 100 }),
  });
  const admins = adminsData?.data ?? [];

  const { data: linkedBooking, refetch: refetchBooking } = useQuery({
    queryKey: ["admin", "support-booking", thread?.booking_id],
    queryFn: async () => {
      // booking.client_id / walker_id have no FK to profiles in the schema,
      // so the PostgREST embedded-join syntax (profiles!client_id) errors and
      // the whole query throws — leaving the card blank and the thread showing
      // only a bare booking id. Fetch the booking, then resolve the two party
      // names in a separate query instead.
      const { data, error } = await supabase
        .from("booking")
        .select("id, status, scheduled_start, duration_min, service_type, client_id, walker_id")
        .eq("id", thread!.booking_id!)
        .single();
      if (error) throw error;
      const b = data as Record<string, unknown>;

      const partyIds = [b.client_id, b.walker_id].filter(Boolean) as string[];
      const { data: parties } = partyIds.length
        ? await supabase.from("profiles").select("id, full_name").in("id", partyIds)
        : { data: [] as { id: string; full_name?: string }[] };
      const nameById = Object.fromEntries(
        (parties ?? []).map((p) => [p.id, p.full_name])
      );

      return {
        id: b.id as string,
        status: b.status as string,
        scheduled_start: b.scheduled_start as string,
        duration_min: b.duration_min as number,
        service_type: b.service_type as string | undefined,
        client_name: nameById[b.client_id as string],
        walker_name: nameById[b.walker_id as string],
      } satisfies BookingSummary;
    },
    enabled: !!thread?.booking_id,
  });

  useEffect(() => {
    if (!threadId) return;
    supabase.rpc("support_mark_read", { p_thread_id: threadId }).then(() => {
      qc.invalidateQueries({ queryKey: ["admin", "support"] });
    });
  }, [threadId, messages.length, qc]);

  useEffect(() => {
    const ch = supabase
      .channel(`support-conv-${threadId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_message", filter: `thread_id=eq.${threadId}` }, () => {
        qc.invalidateQueries({ queryKey: ["admin", "support-messages", threadId] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "support_thread", filter: `id=eq.${threadId}` }, () => {
        qc.invalidateQueries({ queryKey: ["admin", "support-thread", threadId] });
        qc.invalidateQueries({ queryKey: ["admin", "support"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [threadId, qc]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const replyMutation = useMutation({
    mutationFn: (body: string) => adminApi.replySupport({ thread_id: threadId, body }),
    onSuccess: () => {
      setReplyText("");
      qc.invalidateQueries({ queryKey: ["admin", "support-messages", threadId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => adminApi.setSupportStatus({ thread_id: threadId, status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "support-thread", threadId] });
      qc.invalidateQueries({ queryKey: ["admin", "support"] });
      toast.success("Status updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const assignMutation = useMutation({
    mutationFn: (admin_id: string | null) => adminApi.assignSupport({ thread_id: threadId, admin_id }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["admin", "support-thread", threadId] });
      qc.invalidateQueries({ queryKey: ["admin", "support"] });
      toast.success(variables ? "Thread assigned" : "Thread unassigned");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim() || replyMutation.isPending) return;
    replyMutation.mutate(replyText.trim());
  }

  const isClosed = thread?.status === "CLOSED";
  const assignedAdmin = admins.find((a) => a.id === thread?.assigned_admin_id);

  // Group messages by date
  const grouped: { date: string; msgs: SupportMessage[] }[] = [];
  for (const msg of messages) {
    const d = format(new Date(msg.created_at), "MMM d, yyyy");
    const last = grouped[grouped.length - 1];
    if (last?.date === d) last.msgs.push(msg);
    else grouped.push({ date: d, msgs: [msg] });
  }

  if (threadLoading) {
    return (
      <div className="flex flex-col h-full p-4 space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-6 w-3/4" />
        <div className="flex-1" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8">
        <MessageSquare className="w-12 h-12 mb-3 opacity-30" />
        <p className="font-medium">Thread not found</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-2 shrink-0">
        {onBack && (
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-gray-100 mr-1">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 truncate text-sm">
            {thread.subject || "Support Request"}
          </p>
          <p className="text-xs text-gray-400">
            {thread.last_message_at
              ? formatDistanceToNow(new Date(thread.last_message_at), { addSuffix: true })
              : format(new Date(thread.created_at), "MMM d")}
          </p>
        </div>
        {/* Status dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[thread.status] ?? "bg-gray-100 text-gray-600"}`}
              disabled={statusMutation.isPending}
            >
              {thread.status} <ChevronDown className="w-3 h-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {STATUSES.filter((s) => s !== thread.status).map((s) => (
              <DropdownMenuItem key={s} onClick={() => statusMutation.mutate(s)}>
                <span className={`w-2 h-2 rounded-full mr-2 ${STATUS_COLORS[s]?.split(" ")[0]}`} />
                {s}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Assign dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors">
              {assignedAdmin
                ? assignedAdmin.full_name.split(" ")[0]
                : "Assign"}
              <ChevronDown className="w-3 h-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {admins.map((a) => (
              <DropdownMenuItem
                key={a.id}
                onClick={() => assignMutation.mutate(a.id)}
                className={a.id === thread.assigned_admin_id ? "font-medium" : ""}
              >
                {a.full_name}
                {a.id === thread.assigned_admin_id && " ✓"}
              </DropdownMenuItem>
            ))}
            {thread.assigned_admin_id && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => assignMutation.mutate(null)} className="text-red-600">
                  Unassign
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Collapsible user strip */}
      <button
        className="bg-white border-b px-4 py-2.5 flex items-center gap-3 hover:bg-gray-50 transition-colors shrink-0 w-full text-left"
        onClick={() => setUserStripOpen((v) => !v)}
      >
        {userProfile?.avatar_url ? (
          <img src={userProfile.avatar_url} className="w-8 h-8 rounded-full object-cover shrink-0" />
        ) : (
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-gray-400" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">
            {userProfile?.full_name ?? "Loading…"}
          </p>
          <p className="text-xs text-gray-400 truncate">{userProfile?.email ?? thread.user_id}</p>
        </div>
        {userStripOpen ? (
          <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
        )}
      </button>
      {userStripOpen && (
        <div className="bg-white border-b px-4 py-3 grid grid-cols-2 gap-3 text-xs shrink-0">
          <div>
            <p className="text-gray-400 uppercase tracking-wide font-medium mb-0.5">Joined</p>
            <p className="text-gray-700">
              {userProfile?.created_at
                ? format(new Date(userProfile.created_at), "MMM d, yyyy")
                : "—"}
            </p>
          </div>
          <div>
            <p className="text-gray-400 uppercase tracking-wide font-medium mb-0.5">Priority</p>
            <p className="text-gray-700">{thread.priority}</p>
          </div>
          <div>
            <p className="text-gray-400 uppercase tracking-wide font-medium mb-0.5">Thread opened</p>
            <p className="text-gray-700">{format(new Date(thread.created_at), "MMM d, yyyy")}</p>
          </div>
          {thread.closed_at && (
            <div>
              <p className="text-gray-400 uppercase tracking-wide font-medium mb-0.5">Closed</p>
              <p className="text-gray-700">{format(new Date(thread.closed_at), "MMM d, yyyy")}</p>
            </div>
          )}
        </div>
      )}

      {/* Booking intervention card */}
      {linkedBooking && (
        <BookingInterventionCard
          booking={linkedBooking}
          onSuccess={() => refetchBooking()}
        />
      )}

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-0">
        {msgsLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
                <Skeleton className={`h-12 rounded-2xl ${i % 2 === 0 ? "w-48" : "w-36"}`} />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 py-16">
            <MessageSquare className="w-10 h-10 mb-2 opacity-20" />
            <p className="text-sm">No messages yet</p>
          </div>
        ) : (
          grouped.map(({ date, msgs }) => (
            <div key={date}>
              <DateDivider date={date} />
              {msgs.map((msg) => (
                <MessageBubble key={msg.id} msg={msg} currentUserId={currentUserId} />
              ))}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div className="bg-white border-t px-4 py-3 shrink-0">
        {isClosed ? (
          <div className="text-center text-sm text-gray-400 py-2">
            This thread is closed. Change the status to reply.
          </div>
        ) : (
          <form onSubmit={handleReply} className="flex gap-2 items-end">
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Type a reply…"
              rows={2}
              className="flex-1 resize-none text-sm min-h-[44px]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleReply(e as unknown as React.FormEvent);
                }
              }}
            />
            <Button
              type="submit"
              size="icon"
              className="h-10 w-10 shrink-0 bg-gray-900 hover:bg-gray-800"
              disabled={!replyText.trim() || replyMutation.isPending}
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
