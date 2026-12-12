import { Switch, Route, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@workspace/replit-auth-web";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/app-layout";

import Login from "@/pages/login";
import Home from "@/pages/home";
import Trending from "@/pages/trending";
import Saved from "@/pages/saved";
import PostDetail from "@/pages/post-detail";
import ChatInbox from "@/pages/chat-inbox";
import ChatConversation from "@/pages/chat-conversation";
import AiChat from "@/pages/ai-chat";
import Flashcards from "@/pages/flashcards";
import FlashcardViewer from "@/pages/flashcard-viewer";
import Profile from "@/pages/profile";
import Leaderboard from "@/pages/leaderboard";
import AdminPanel from "@/pages/admin";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return (
    <AppLayout>
      <Component {...rest} />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        {(params) => <ProtectedRoute component={Home} params={params} />}
      </Route>
      <Route path="/trending">
        {(params) => <ProtectedRoute component={Trending} params={params} />}
      </Route>
      <Route path="/saved">
        {(params) => <ProtectedRoute component={Saved} params={params} />}
      </Route>
      <Route path="/post/:id">
        {(params) => <ProtectedRoute component={PostDetail} params={params} />}
      </Route>
      <Route path="/chat">
        {(params) => <ProtectedRoute component={ChatInbox} params={params} />}
      </Route>
      <Route path="/chat/:id">
        {(params) => <ProtectedRoute component={ChatConversation} params={params} />}
      </Route>
      <Route path="/ai">
        {(params) => <ProtectedRoute component={AiChat} params={params} />}
      </Route>
      <Route path="/flashcards">
        {(params) => <ProtectedRoute component={Flashcards} params={params} />}
      </Route>
      <Route path="/flashcards/:id">
        {(params) => <ProtectedRoute component={FlashcardViewer} params={params} />}
      </Route>
      <Route path="/profile/:id">
        {(params) => <ProtectedRoute component={Profile} params={params} />}
      </Route>
      <Route path="/leaderboard">
        {(params) => <ProtectedRoute component={Leaderboard} params={params} />}
      </Route>
      <Route path="/admin">
        {(params) => <ProtectedRoute component={AdminPanel} params={params} />}
      </Route>
      <Route>
        <AppLayout>
          <NotFound />
        </AppLayout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
