import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";
import { Layers } from "lucide-react";

export default function Login() {
  const { login } = useAuth();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-card border rounded-2xl shadow-xl p-8 sm:p-12 text-center animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary/30">
          <Layers className="text-primary-foreground h-8 w-8" />
        </div>
        
        <h1 className="text-3xl font-extrabold tracking-tight mb-3">Welcome to StudentHub</h1>
        <p className="text-muted-foreground mb-10 text-lg">
          The go-to space for your class, your study group, and your late-night problem sets.
        </p>

        <div className="space-y-4">
          <Button 
            size="lg" 
            className="w-full h-14 text-lg font-medium rounded-xl"
            onClick={() => login()}
            data-testid="button-login"
          >
            Log in to continue
          </Button>
        </div>
      </div>
    </div>
  );
}
