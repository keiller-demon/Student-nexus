import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  Home,
  TrendingUp,
  Bookmark,
  MessageCircle,
  BrainCircuit,
  Layers,
  User,
  LogOut,
  Menu,
  Trophy,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { NotificationsBell } from "@/components/notifications-bell";
import { useAdminStatus } from "@/hooks/use-admin-status";

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const isAdmin = useAdminStatus();

  const navItems = [
    { label: "Home", href: "/", icon: Home },
    { label: "Trending", href: "/trending", icon: TrendingUp },
    { label: "Saved", href: "/saved", icon: Bookmark },
    { label: "Messages", href: "/chat", icon: MessageCircle },
    { label: "AI Tutor", href: "/ai", icon: BrainCircuit },
    { label: "Flashcards", href: "/flashcards", icon: Layers },
    { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
  ];

  if (user) {
    navItems.push({ label: "Profile", href: `/profile/${user.id}`, icon: User });
  }

  if (isAdmin) {
    navItems.push({ label: "Admin", href: "/admin", icon: ShieldAlert });
  }

  const NavLinks = () => (
    <div className="space-y-1">
      {navItems.map((item) => {
        const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href}>
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className={`w-full justify-start ${
                item.href === "/admin"
                  ? isActive
                    ? "bg-primary/10 text-primary hover:bg-primary/20"
                    : "text-primary/80 hover:bg-primary/5 hover:text-primary"
                  : isActive
                  ? "bg-primary/10 text-primary hover:bg-primary/20"
                  : "hover:bg-muted"
              }`}
              data-testid={`link-${item.label.toLowerCase()}`}
            >
              <Icon className="mr-3 h-5 w-5" />
              {item.label}
            </Button>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r bg-card h-screen sticky top-0 px-4 py-6">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Layers className="text-primary-foreground h-5 w-5" />
          </div>
          <span className="font-bold text-xl tracking-tight text-foreground">StudentHub</span>
        </div>

        <nav className="flex-1 overflow-y-auto py-2">
          <NavLinks />
        </nav>

        {user && (
          <div className="mt-auto pt-4 border-t">
            <div className="flex items-center gap-3 px-2 py-3 mb-2">
              <Avatar className="h-10 w-10 border border-primary/20">
                <AvatarImage src={user.profileImageUrl || undefined} />
                <AvatarFallback className="bg-primary/10 text-primary font-medium">
                  {user.firstName?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-medium truncate">{user.firstName} {user.lastName}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
            <Button variant="outline" className="w-full justify-start text-muted-foreground hover:text-foreground" onClick={() => logout()} data-testid="button-logout">
              <LogOut className="mr-3 h-4 w-4" />
              Log out
            </Button>
          </div>
        )}
      </aside>

      {/* Mobile Header & Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden h-14 border-b bg-card flex items-center justify-between px-4 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center">
              <Layers className="text-primary-foreground h-4 w-4" />
            </div>
            <span className="font-bold text-lg">StudentHub</span>
          </div>
          <div className="flex items-center gap-1">
            <NotificationsBell />
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="-mr-2">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <div className="flex flex-col h-full px-4 py-6">
                  <div className="flex items-center gap-3 px-2 mb-8">
                    <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                      <Layers className="text-primary-foreground h-5 w-5" />
                    </div>
                    <span className="font-bold text-xl tracking-tight">StudentHub</span>
                  </div>

                  <nav className="flex-1 overflow-y-auto">
                    <NavLinks />
                  </nav>

                  {user && (
                    <div className="mt-auto pt-4 border-t">
                      <Button variant="outline" className="w-full justify-start" onClick={() => logout()}>
                        <LogOut className="mr-3 h-4 w-4" />
                        Log out
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {/* Desktop top bar with notifications */}
        <div className="hidden md:flex h-14 border-b bg-card items-center justify-end px-6 sticky top-0 z-10">
          <NotificationsBell />
        </div>

        <main className="flex-1 overflow-y-auto bg-gray-50/50">
          <div className="max-w-4xl mx-auto w-full p-4 sm:p-6 md:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
