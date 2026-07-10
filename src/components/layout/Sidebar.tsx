import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, CheckSquare, Users, AlertTriangle, Settings, FileText, Shield, MessageSquare, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

function useSupportUnread() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function fetch() {
      const { count: c } = await supabase
        .from("support_thread")
        .select("*", { count: "exact", head: true })
        .gt("admin_unread_count", 0)
        .in("status", ["OPEN", "PENDING"]);
      if (mounted) setCount(c ?? 0);
    }

    fetch();

    const ch = supabase
      .channel("sidebar-support-unread")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_thread" }, fetch)
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, []);

  return count;
}

export function Sidebar() {
  const [location] = useLocation();
  const unread = useSupportUnread();

  const NAV_ITEMS = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, badge: 0 },
    { href: "/verifications", label: "Verifications", icon: CheckSquare, badge: 0 },
    { href: "/users", label: "Users", icon: Users, badge: 0 },
    { href: "/bookings", label: "Bookings", icon: CalendarDays, badge: 0 },
    { href: "/reports", label: "Reports", icon: AlertTriangle, badge: 0 },
    { href: "/support", label: "Support", icon: MessageSquare, badge: unread },
    { href: "/config", label: "Config", icon: Settings, badge: 0 },
    { href: "/audit-log", label: "Audit Log", icon: FileText, badge: 0 },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col w-60 bg-white border-r border-gray-200 shrink-0">
      <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-200">
        <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center">
          <Shield className="w-4 h-4 text-white" />
        </div>
        <span className="font-semibold text-gray-900">Orddu Admin</span>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, badge }) => {
          const isActive = href === "/" ? location === "/" : location.startsWith(href);
          return (
            <Link key={href} href={href}>
              <a
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1">{label}</span>
                {badge > 0 && (
                  <span
                    className={cn(
                      "flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold",
                      isActive ? "bg-white text-gray-900" : "bg-blue-500 text-white"
                    )}
                  >
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </a>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
