import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAdminStatus } from "@/hooks/use-admin-status";
import {
  ShieldAlert,
  Loader2,
  CheckCircle,
  XCircle,
  Trash2,
  Ban,
  UserX,
  UserCheck,
  Flag,
  Users,
  FileText,
} from "lucide-react";

interface Report {
  id: number;
  targetType: "post" | "comment" | "user";
  targetId: string;
  reason: string;
  status: "pending" | "resolved" | "dismissed";
  createdAt: string;
  reporter: { id: string; displayName: string };
}

interface UserItem {
  id: string;
  displayName: string;
  email: string | null;
  isAdmin: boolean;
  isBanned: boolean;
  createdAt: string;
}

function useReports(status: string) {
  return useQuery<Report[]>({
    queryKey: ["admin-reports", status],
    queryFn: async () => {
      const res = await fetch(`/api/admin/reports?status=${status}`);
      if (!res.ok) throw new Error("Failed to fetch reports");
      return res.json();
    },
    staleTime: 30 * 1000,
  });
}

function useAdminUsers() {
  return useQuery<UserItem[]>({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
    staleTime: 30 * 1000,
  });
}

const targetTypeColors: Record<string, string> = {
  post: "bg-blue-100 text-blue-800 border-blue-200",
  comment: "bg-purple-100 text-purple-800 border-purple-200",
  user: "bg-orange-100 text-orange-800 border-orange-200",
};

function ReportsTab({ statusFilter }: { statusFilter: string }) {
  const { data: reports, isLoading } = useReports(statusFilter);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmAction, setConfirmAction] = useState<{ reportId: number; action: "dismiss" | "delete" | "ban" } | null>(null);
  const [isActioning, setIsActioning] = useState(false);

  const handleResolve = async (reportId: number, action: "dismiss" | "delete" | "ban") => {
    setIsActioning(true);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({
        title:
          action === "dismiss"
            ? "Report dismissed"
            : action === "delete"
            ? "Content deleted"
            : "User banned",
      });
      setConfirmAction(null);
      queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch {
      toast({ title: "Action failed", variant: "destructive" });
    } finally {
      setIsActioning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!reports || reports.length === 0) {
    return (
      <div className="text-center p-12 bg-card border rounded-xl">
        <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
        <p className="text-muted-foreground font-medium">No {statusFilter} reports</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {reports.map((report) => (
          <div key={report.id} className="bg-card border rounded-xl p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className={`capitalize ${targetTypeColors[report.targetType]}`}>
                  {report.targetType}
                </Badge>
                <span className="text-xs text-muted-foreground font-mono">ID: {report.targetId}</span>
                {report.targetType === "post" && (
                  <Link href={`/post/${report.targetId}`}>
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-primary gap-1 px-2">
                      <FileText className="h-3 w-3" />
                      View
                    </Button>
                  </Link>
                )}
                {report.targetType === "user" && (
                  <Link href={`/profile/${report.targetId}`}>
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-primary gap-1 px-2">
                      <Users className="h-3 w-3" />
                      View
                    </Button>
                  </Link>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}
              </span>
            </div>

            <p className="text-sm text-foreground mb-2">
              <span className="font-medium">Reason: </span>
              {report.reason}
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              Reported by {report.reporter.displayName}
            </p>

            {report.status === "pending" && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 text-muted-foreground"
                  onClick={() => setConfirmAction({ reportId: report.id, action: "dismiss" })}
                >
                  <XCircle className="h-4 w-4" />
                  Dismiss
                </Button>
                {report.targetType !== "user" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setConfirmAction({ reportId: report.id, action: "delete" })}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Content
                  </Button>
                )}
                {report.targetType === "user" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-red-600 border-red-200 hover:bg-red-50"
                    onClick={() => setConfirmAction({ reportId: report.id, action: "ban" })}
                  >
                    <Ban className="h-4 w-4" />
                    Ban User
                  </Button>
                )}
                {report.targetType !== "user" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-red-600 border-red-200 hover:bg-red-50"
                    onClick={() => setConfirmAction({ reportId: report.id, action: "ban" })}
                  >
                    <Ban className="h-4 w-4" />
                    Delete & Ban Author
                  </Button>
                )}
              </div>
            )}

            {report.status !== "pending" && (
              <Badge
                variant="outline"
                className={
                  report.status === "resolved"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-muted text-muted-foreground"
                }
              >
                {report.status === "resolved" ? "Resolved" : "Dismissed"}
              </Badge>
            )}
          </div>
        ))}
      </div>

      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.action === "dismiss"
                ? "Dismiss this report?"
                : confirmAction?.action === "delete"
                ? "Delete this content?"
                : "Ban this user?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.action === "dismiss"
                ? "The report will be marked as dismissed and no action will be taken."
                : confirmAction?.action === "delete"
                ? "The reported content will be permanently deleted."
                : "The user will be banned and unable to participate. This action can be reversed from the Users tab."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={
                confirmAction?.action === "dismiss"
                  ? ""
                  : "bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              }
              onClick={() => confirmAction && handleResolve(confirmAction.reportId, confirmAction.action)}
              disabled={isActioning}
            >
              {isActioning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {confirmAction?.action === "dismiss"
                ? "Dismiss"
                : confirmAction?.action === "delete"
                ? "Delete Content"
                : "Ban User"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function UsersTab() {
  const { data: users, isLoading } = useAdminUsers();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [actionUserId, setActionUserId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<"ban" | "unban" | "make-admin" | null>(null);
  const [isActioning, setIsActioning] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = (users ?? []).filter(
    (u) =>
      u.displayName.toLowerCase().includes(search.toLowerCase()) ||
      (u.email ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const handleAction = async () => {
    if (!actionUserId || !actionType) return;
    setIsActioning(true);
    try {
      let url = "";
      let method = "POST";
      if (actionType === "ban") url = `/api/admin/users/${actionUserId}/ban`;
      else if (actionType === "unban") { url = `/api/admin/users/${actionUserId}/ban`; method = "DELETE"; }
      else if (actionType === "make-admin") url = `/api/admin/users/${actionUserId}/make-admin`;

      const res = await fetch(url, { method });
      if (!res.ok) throw new Error("Failed");
      toast({
        title:
          actionType === "ban"
            ? "User banned"
            : actionType === "unban"
            ? "User unbanned"
            : "User promoted to admin",
      });
      setActionUserId(null);
      setActionType(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch {
      toast({ title: "Action failed", variant: "destructive" });
    } finally {
      setIsActioning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      <div className="space-y-3">
        {filtered.map((user) => (
          <div key={user.id} className="bg-card border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium text-sm">{user.displayName}</p>
                {user.isAdmin && (
                  <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30 h-4 px-1.5">
                    Admin
                  </Badge>
                )}
                {user.isBanned && (
                  <Badge variant="outline" className="text-[10px] bg-red-50 text-red-700 border-red-200 h-4 px-1.5">
                    Banned
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate">{user.email ?? "No email"}</p>
              <p className="text-xs text-muted-foreground">
                Joined {formatDistanceToNow(new Date(user.createdAt), { addSuffix: true })}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!user.isBanned ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 text-red-600 border-red-200 hover:bg-red-50 text-xs h-8"
                  onClick={() => { setActionUserId(user.id); setActionType("ban"); }}
                >
                  <UserX className="h-3.5 w-3.5" />
                  Ban
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 text-emerald-600 border-emerald-200 hover:bg-emerald-50 text-xs h-8"
                  onClick={() => { setActionUserId(user.id); setActionType("unban"); }}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Unban
                </Button>
              )}
              {!user.isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 text-xs h-8"
                  onClick={() => { setActionUserId(user.id); setActionType("make-admin"); }}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Make Admin
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <AlertDialog
        open={!!actionUserId}
        onOpenChange={(open) => { if (!open) { setActionUserId(null); setActionType(null); } }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionType === "ban"
                ? "Ban this user?"
                : actionType === "unban"
                ? "Unban this user?"
                : "Promote to admin?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {actionType === "ban"
                ? "The user will be banned. You can reverse this from the Users tab."
                : actionType === "unban"
                ? "The user's ban will be lifted."
                : "This user will gain admin privileges. This cannot be undone from the panel."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={actionType === "ban" ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : ""}
              onClick={handleAction}
              disabled={isActioning}
            >
              {isActioning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default function AdminPanel() {
  const isAdmin = useAdminStatus();

  if (!isAdmin) {
    return (
      <div className="text-center p-16 max-w-md mx-auto">
        <ShieldAlert className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-40" />
        <h2 className="text-2xl font-bold mb-2">Access Restricted</h2>
        <p className="text-muted-foreground">You don't have admin privileges to view this page.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <ShieldAlert className="w-7 h-7 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-sm text-muted-foreground">Manage reports and users</p>
        </div>
      </div>

      <Tabs defaultValue="pending">
        <TabsList className="grid grid-cols-4 w-full">
          <TabsTrigger value="pending" className="gap-2">
            <Flag className="h-3.5 w-3.5" />
            Pending
          </TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
          <TabsTrigger value="dismissed">Dismissed</TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <Users className="h-3.5 w-3.5" />
            Users
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6">
          <ReportsTab statusFilter="pending" />
        </TabsContent>
        <TabsContent value="resolved" className="mt-6">
          <ReportsTab statusFilter="resolved" />
        </TabsContent>
        <TabsContent value="dismissed" className="mt-6">
          <ReportsTab statusFilter="dismissed" />
        </TabsContent>
        <TabsContent value="users" className="mt-6">
          <UsersTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
