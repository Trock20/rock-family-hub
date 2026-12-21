import AppShell from "@/components/shell/AppShell";

// Every route in this group is behind the household login (enforced in proxy.ts,
// and checked again wherever data is read on the server).
export default function HubLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
