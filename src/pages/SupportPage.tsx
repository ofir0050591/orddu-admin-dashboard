import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { adminApi, SupportThread } from "@/lib/api";
import { SupportConversation } from "@/components/support/SupportConversation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, SlidersHorizontal, User, Search } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_TABS = ["ALL", "OPEN", "PENDING", "RESOLVED", "CLOSED"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

const STATUS_COLORS: Record<string, string> = {
  OPEN: "bg-blue-100 text-blue-800",
  PENDING: "bg-amber-100 text-amber-800",
  RESOLVED: "bg-green-100 text-green-800",
  CLOSED: "bg-gray-100 text-gray-600",
};

const PRIORITY_DOT: Record<string, string> = {
  LOW: "bg-gray-400",
  NORMAL: "bg-blue-500",
  HIGH: "bg-orange-500",
  URGENT: "bg-red-500",
};

type ThreadWithProfile = SupportThread & {
  profile: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
};

function ThreadRow({
  t,
  selected,
  onClick,
}: {
  t: ThreadWithProfile;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
        selected ? "bg-gray-50" : "hover:bg-gray-50"
      } border-b border-gray-100`}
      onClick={onClick}
    >
      <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] ?? "bg-gray-400"}`} />
      {t.profile?.avatar_url ? (
        <img src={t.profile.avatar_url} className="w-9 h-9 rounded-full object-cover shrink-0" />
      ) : (
        <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-gray-400" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-sm font-medium text-gray-900 truncate">
            {t.subject || "Support Request"}
          </p>
          {t.admin_unread_count > 0 && (
            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
          )}
        </div>
        <p className="text-xs text-gray-400 truncate mt-0.5">
          {t.profile?.full_name ?? "Unknown user"} ·{" "}
          {t.last_message_preview ?? "No messages"}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_COLORS[t.status]}`}>
          {t.status}
        </span>
        <span className="text-[10px] text-gray-400">
          {t.last_message_at
            ? formatDistanceToNow(new Date(t.last_message_at), { addSuffix: true })
            : ""}
        </span>
      </div>
    </div>
  );
}

function ThreadCard({ t, onClick }: { t: ThreadWithProfile; onClick: () => void }) {
  return (
    <div
      className="bg-white rounded-xl border p-4 flex items-center gap-3 cursor-pointer active:bg-gray-50"
      onClick={onClick}
    >
      <div className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ${PRIORITY_DOT[t.priority] ?? "bg-gray-400"}`} />
      {t.profile?.avatar_url ? (
        <img src={t.profile.avatar_url} className="w-10 h-10 rounded-full object-cover shrink-0" />
      ) : (
        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
          <User className="w-5 h-5 text-gray-400" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="font-medium text-gray-900 truncate text-sm">{t.subject || "Support Request"}</p>
          {t.admin_unread_count > 0 && <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />}
        </div>
        <p className="text-xs text-gray-400 truncate mt-0.5">
          {t.profile?.full_name ?? "Unknown"} · {t.last_message_preview ?? "—"}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_COLORS[t.status]}`}>
          {t.status}
        </span>
        <span className="text-[10px] text-gray-400">
          {t.last_message_at
            ? formatDistanceToNow(new Date(t.last_message_at), { addSuffix: true })
            : ""}
        </span>
      </div>
    </div>
  );
}

export default function SupportPage() {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const [priority, setPriority] = useState("");
  const [assignment, setAssignment] = useState("");
  const [q, setQ] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUserId(data.session?.user.id ?? null);
    });
  }, []);

  const { data: threads = [], isLoading } = useQuery({
    queryKey: ["admin", "support", { statusTab, priority, assignment, q }],
    queryFn: async () => {
      let query = supabase
        .from("support_thread")
        .select("*")
        .order("last_message_at", { ascending: false, nullsFirst: false });

      if (statusTab !== "ALL") query = query.eq("status", statusTab);
      if (priority) query = query.eq("priority", priority);
      if (assignment === "mine" && currentUserId)
        query = query.eq("assigned_admin_id", currentUserId);
      if (assignment === "unassigned") query = query.is("assigned_admin_id", null);

      const { data, error } = await query;
      if (error) throw error;

      const filtered = q
        ? (data as SupportThread[]).filter(
            (t) =>
              t.subject?.toLowerCase().includes(q.toLowerCase()) ||
              t.last_message_preview?.toLowerCase().includes(q.toLowerCase())
          )
        : (data as SupportThread[]);

      if (filtered.length === 0) return [];

      const userIds = [...new Set(filtered.map((t) => t.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url")
        .in("id", userIds);

      const pm = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]));
      return filtered.map((t) => ({ ...t, profile: pm[t.user_id] ?? null })) as ThreadWithProfile[];
    },
  });

  // Realtime: refresh list on any thread change
  useEffect(() => {
    const ch = supabase
      .channel("admin-support-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_thread" }, () => {
        qc.invalidateQueries({ queryKey: ["admin", "support"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  const unreadCount = threads.filter((t) => t.admin_unread_count > 0).length;

  return (
    <div className="flex h-full overflow-hidden">
      {/* Thread list panel */}
      <div className={`flex flex-col ${selectedId ? "hidden lg:flex" : "flex"} lg:w-80 xl:w-96 w-full border-r bg-white shrink-0`}>
        {/* Header */}
        <div className="px-4 pt-4 pb-3 border-b">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-semibold text-gray-900">Support</h2>
              {unreadCount > 0 && (
                <p className="text-xs text-blue-600">{unreadCount} unread</p>
              )}
            </div>
            <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="lg:hidden h-8 w-8">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl">
                <SheetHeader><SheetTitle>Filters</SheetTitle></SheetHeader>
                <div className="py-4 space-y-4">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700">Priority</p>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger><SelectValue placeholder="All priorities" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All priorities</SelectItem>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="NORMAL">Normal</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700">Assignment</p>
                    <Select value={assignment} onValueChange={setAssignment}>
                      <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All</SelectItem>
                        <SelectItem value="mine">Mine</SelectItem>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="w-full" onClick={() => setFilterOpen(false)}>Apply</Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input
              placeholder="Search threads…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>

          {/* Desktop priority + assignment filters */}
          <div className="hidden lg:flex gap-2 mt-2">
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger className="h-7 text-xs flex-1">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All priorities</SelectItem>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="NORMAL">Normal</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="URGENT">Urgent</SelectItem>
              </SelectContent>
            </Select>
            <Select value={assignment} onValueChange={setAssignment}>
              <SelectTrigger className="h-7 text-xs flex-1">
                <SelectValue placeholder="Assignment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="mine">Mine</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 px-3 py-2 border-b overflow-x-auto">
          {STATUS_TABS.map((t) => (
            <button
              key={t}
              onClick={() => setStatusTab(t)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                statusTab === t ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-0">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 border-b">
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <MessageSquare className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm font-medium">No threads</p>
            </div>
          ) : (
            <>
              {/* Desktop rows */}
              <div className="hidden lg:block">
                {threads.map((t) => (
                  <ThreadRow
                    key={t.id}
                    t={t}
                    selected={selectedId === t.id}
                    onClick={() => setSelectedId(t.id)}
                  />
                ))}
              </div>
              {/* Mobile cards */}
              <div className="lg:hidden p-3 space-y-2">
                {threads.map((t) => (
                  <ThreadCard
                    key={t.id}
                    t={t}
                    onClick={() => setLocation(`/support/${t.id}`)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Conversation pane (desktop only) */}
      <div className="hidden lg:flex flex-1 overflow-hidden">
        {selectedId ? (
          <SupportConversation threadId={selectedId} />
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 text-gray-400">
            <MessageSquare className="w-12 h-12 mb-3 opacity-20" />
            <p className="font-medium text-sm">Select a thread to view</p>
          </div>
        )}
      </div>
    </div>
  );
}
