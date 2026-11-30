"use client"

import { PropertyCard } from "@/components/property-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { BrokerProperty } from "@/components/use-broker-properties"

type BrokerPropertiesProps = {
  properties: BrokerProperty[]
  onUpgradeClick: () => void
}

export function BrokerProperties({ properties, onUpgradeClick }: BrokerPropertiesProps) {
  const featuredProperties = properties.slice(0, 3)

  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="min-w-0 overflow-hidden rounded-[14px] border-black/[0.06] bg-white py-0">
        <CardHeader className="border-b border-black/[0.06] px-6 py-5">
          <div>
            <CardTitle className="text-xl text-[#17201b]">Imóveis em destaque</CardTitle>
            <p className="mt-1 text-sm text-[#636963]">
              Um preview visual dos imóveis que estão puxando sua vitrine agora.
            </p>
          </div>
        </CardHeader>

        <CardContent className="grid min-w-0 gap-4 p-4 sm:p-5 lg:grid-cols-2 2xl:grid-cols-3">
          {featuredProperties.length > 0 ? (
            featuredProperties.map((property, index) => {
              const badge =
                index === 0 ? "Mais acessado" : index === 1 ? "Mais visualizado" : "Mais recente"

              return (
                <PropertyCard
                  key={property.id}
                  title={property.title}
                  location={property.location}
                  price={property.price}
                  bedrooms={property.bedrooms}
                  bathrooms={property.bathrooms}
                  parking={property.parking}
                  image={property.images[0]}
                  imageSeed={property.id}
                  contentClassName="gap-3"
                  badges={
                    <span className="inline-flex items-center rounded-full border border-[#138a3e]/20 bg-white/85 px-2.5 py-1 text-[13px] font-medium text-[#138a3e]">
                      {badge}
                    </span>
                  }
                />
              )
            })
          ) : (
            <div className="rounded-[14px] border border-black/[0.06] bg-[#fafaf8] px-4 py-8 text-center text-sm text-[#636963] lg:col-span-2 2xl:col-span-3">
              Nenhum imóvel disponível para destaque.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-6">
        <Card className="min-w-0 overflow-hidden rounded-[14px] border-black/[0.06] bg-white py-0">
          <CardContent className="p-5 sm:p-6">
            <div className="inline-flex rounded-full border border-[#138a3e]/20 bg-[#138a3e]/10 px-3 py-1 text-[13px] font-medium text-[#138a3e]">
              Próxima ação
            </div>
            <h3 className="mt-5 text-xl font-semibold text-[#17201b]">
              Configure seu plano quando estiver pronto para escalar.
            </h3>
            <p className="mt-3 text-sm leading-6 text-[#636963]">
              Limites, assinatura, COS e créditos IA ficam organizados na tela Plano.
            </p>
            <Button
              type="button"
              onClick={onUpgradeClick}
              className="mt-6 h-11 w-full rounded-xl bg-[#17201b] text-sm font-semibold text-[#f6f6f3] transition-all hover:bg-[#138a3e]"
            >
              Ver plano e pacotes
            </Button>
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden rounded-[14px] border-black/[0.06] bg-white py-0">
          <CardHeader className="px-6 py-5">
            <CardTitle className="text-lg text-[#17201b]">Resumo rápido</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 p-5 pt-0 sm:p-6 sm:pt-0">
            <div className="min-w-0 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
              <p className="text-sm text-[#636963]">Imóvel em destaque</p>
              <p className="mt-2 truncate text-lg font-semibold text-[#17201b]">
                {featuredProperties[0]?.title ?? "Sem destaque"}
              </p>
            </div>
            <div className="min-w-0 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
              <p className="text-sm text-[#636963]">Imóveis publicados</p>
              <p className="mt-2 text-lg font-semibold text-[#17201b]">
                {featuredProperties.filter((property) => property.status === "Publicado").length}
              </p>
            </div>
            <div className="min-w-0 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
              <p className="text-sm text-[#636963]">Resumo</p>
              <p className="mt-2 text-lg font-semibold text-[#17201b]">Operação pronta</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
