import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { adminApi } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare, AlertTriangle, Activity, Users, PawPrint, Ban, MessageSquare } from "lucide-react";

const STATS = [
  { key: "pending_verifications" as const, label: "Pending Verifications", icon: CheckSquare, href: "/verifications", color: "text-amber-600 bg-amber-50" },
  { key: "open_reports" as const, label: "Open Reports", icon: AlertTriangle, href: "/reports", color: "text-red-600 bg-red-50" },
  { key: "active_bookings" as const, label: "Active Bookings", icon: Activity, href: "/users", color: "text-blue-600 bg-blue-50" },
  { key: "total_users" as const, label: "Total Users", icon: Users, href: "/users", color: "text-gray-600 bg-gray-100" },
  { key: "total_walkers" as const, label: "Total Walkers", icon: PawPrint, href: "/users?role=walker", color: "text-green-600 bg-green-50" },
  { key: "suspended_accounts" as const, label: "Suspended Accounts", icon: Ban, href: "/users?suspended=true", color: "text-rose-600 bg-rose-50" },
];

export default function DashboardPage() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: adminApi.getDashboard,
    refetchInterval: 30_000,
  });

  const { data: openSupportCount } = useQuery({
    queryKey: ["admin", "open-support-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("support_thread")
        .select("*", { count: "exact", head: true })
        .eq("status", "OPEN");
      return count ?? 0;
    },
    refetchInterval: 30_000,
  });

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Overview</h2>
        <p className="text-sm text-gray-500 mt-0.5">Live platform metrics</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        {STATS.map(({ key, label, icon: Icon, href, color }) => (
          <Card
            key={key}
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => setLocation(href)}
          >
            <CardHeader className="pb-2 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</CardTitle>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-3xl font-bold text-gray-900">
                  {data?.[key]?.toLocaleString() ?? "—"}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setLocation("/support?status=OPEN")}
        >
          <CardHeader className="pb-2 pt-4 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                Open Support
              </CardTitle>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-indigo-600 bg-indigo-50">
                <MessageSquare className="w-4 h-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {openSupportCount === undefined ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <p className="text-3xl font-bold text-gray-900">
                {openSupportCount.toLocaleString()}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/verifications")}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900 text-sm">Review Verification Queue</p>
              <p className="text-xs text-gray-500">Approve or reject walker ID documents</p>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/reports")}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900 text-sm">Resolve Disputes</p>
              <p className="text-xs text-gray-500">Review and resolve open reports</p>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/support")}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900 text-sm">Support Inbox</p>
              <p className="text-xs text-gray-500">Reply to user support requests</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
