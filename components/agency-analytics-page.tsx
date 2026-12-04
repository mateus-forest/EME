"use client"

import { BarChart3 } from "lucide-react"

import { AgencyPageShell } from "@/components/agency-page-shell"

export function AgencyAnalyticsPage() {
  return (
    <AgencyPageShell
      title="Analytics"
      subtitle="Desempenho da sua operação"
      searchPlaceholder="Buscar corretor ou imóvel"
      searchValue=""
      onSearchChange={() => {}}
    >
      <section className="rounded-[1.75rem] border border-[#dfe2dc] bg-white p-8 text-center shadow-none">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-[#138a3e]/20 bg-[#138a3e]/10 text-[#0f6e31]">
          <BarChart3 className="size-6" />
        </div>
        <h3 className="mt-4 text-2xl font-semibold text-[#17201b]">Analytics ainda sem métricas</h3>
        <p className="mt-3 text-sm leading-7 text-[#636963]">
          Quando houver indicadores da operação, gráficos e resumos aparecerão aqui.
        </p>
      </section>
    </AgencyPageShell>
  )
}
