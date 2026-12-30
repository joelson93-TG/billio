// app/(app)/layout.tsx
"use client";

import SidebarWrapper from "@/components/SidebarWrapper";
import PageShell from "@/components/PageShell";
import SubscriptionProvider from "@/components/SubscriptionProvider";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SubscriptionProvider>
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row">
        <SidebarWrapper />
        <PageShell>{children}</PageShell>
      </div>
    </SubscriptionProvider>
  );
}