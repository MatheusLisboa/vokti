import { Logo } from "@/components/brand/logo";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F172A] px-4 text-center text-white">
      <Logo inverted product className="mb-6" />
      <h1 className="text-xl font-semibold">Você está offline</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        O VoktiERP precisa de conexão para sincronizar OS, financeiro e estoque.
        Algumas telas em cache ainda podem funcionar.
      </p>
    </div>
  );
}
