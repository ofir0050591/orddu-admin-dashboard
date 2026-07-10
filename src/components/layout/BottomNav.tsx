import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, CheckSquare, Users, AlertTriangle, MessageSquare, CalendarDays } from "lucide-react";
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
      .channel("bottomnav-support-unread")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_thread" }, fetch)
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, []);

  return count;
}

export function BottomNav() {
  const [location] = useLocation();
  const unread = useSupportUnread();

  const NAV_ITEMS = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, badge: 0 },
    { href: "/verifications", label: "Verify", icon: CheckSquare, badge: 0 },
    { href: "/users", label: "Users", icon: Users, badge: 0 },
    { href: "/bookings", label: "Bookings", icon: CalendarDays, badge: 0 },
    { href: "/reports", label: "Reports", icon: AlertTriangle, badge: 0 },
    { href: "/support", label: "Support", icon: MessageSquare, badge: unread },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="flex items-center justify-around">
        {NAV_ITEMS.map(({ href, label, icon: Icon, badge }) => {
          const isActive = href === "/" ? location === "/" : location.startsWith(href);
          return (
            <Link key={href} href={href}>
              <a
                className={cn(
                  "flex flex-col items-center gap-0.5 px-3 py-2 min-w-[44px] min-h-[56px] justify-center relative",
                  isActive ? "text-gray-900" : "text-gray-400"
                )}
              >
                <div className="relative">
                  <Icon className={cn("w-5 h-5", isActive && "fill-current")} strokeWidth={isActive ? 2.5 : 1.8} />
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium">{label}</span>
              </a>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
