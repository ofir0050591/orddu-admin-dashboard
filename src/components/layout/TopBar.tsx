import { useLocation } from "wouter";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { LogOut, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/verifications": "Walker Verifications",
  "/users": "Users & Walkers",
  "/reports": "Reports & Disputes",
  "/config": "System Configuration",
  "/audit-log": "Audit Log",
};

export function TopBar() {
  const { user } = useSession();
  const [location, setLocation] = useLocation();

  const title = Object.entries(PAGE_TITLES).find(([path]) =>
    path === "/" ? location === "/" : location.startsWith(path)
  )?.[1] ?? "Admin";

  async function handleSignOut() {
    await supabase.auth.signOut();
    setLocation("/login");
  }

  return (
    <header className="flex items-center justify-between h-14 px-4 bg-white border-b border-gray-200 shrink-0">
      <h1 className="font-semibold text-gray-900 text-base">{title}</h1>
      <div className="flex items-center gap-2">
        <span className="hidden sm:block text-sm text-gray-500 truncate max-w-[180px]">
          {user?.email}
        </span>
        <div className="hidden lg:block">
          <Button variant="ghost" size="sm" onClick={handleSignOut} className="gap-1.5">
            <LogOut className="w-4 h-4" />
            Sign out
          </Button>
        </div>
        <div className="lg:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="w-9 h-9">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleSignOut}>
                <LogOut className="w-4 h-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
