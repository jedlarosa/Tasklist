"use client";

import { useAuth } from "@/context/AuthContext";
import { TimeTrackerProvider } from "@/context/TimeTrackerContext";
import AuthScreen from "@/components/AuthScreen";
import TaskApp from "@/components/TaskApp";

export default function HomePage() {
  const { loading, user } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] dark:bg-[#090d16]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-11 w-11 animate-pulse items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-sm font-black text-white">
            CW
          </div>
          <p className="text-xs font-medium text-slate-400">Loading CyberWrath Tasks...</p>
        </div>
      </div>
    );
  }

  return user ? (
    <TimeTrackerProvider>
      <TaskApp />
    </TimeTrackerProvider>
  ) : (
    <AuthScreen />
  );
}
