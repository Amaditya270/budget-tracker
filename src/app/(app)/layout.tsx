import TopBar from "@/components/TopBar";
import BottomNav from "@/components/BottomNav";
import { CategoriesProvider } from "@/components/CategoriesProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <CategoriesProvider>
      <div className="min-h-full">
        <TopBar />
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-10">{children}</main>
        <BottomNav />
      </div>
    </CategoriesProvider>
  );
}
