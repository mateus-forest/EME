"use client"

import Link from "next/link"

import { portalFont } from "@/lib/portal-font"

export function AgencyPausedPage() {
  return (
    <main className={`broker-portal-scope ${portalFont.variable} min-h-[100dvh] px-5 py-10 text-[#17201b]`}>
      <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-xl flex-col justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/eme-logo-official.png" alt="EME" className="mb-10 h-7 w-auto self-start" />
        <h1 className="text-[2.25rem] font-light leading-[1.08] tracking-[-0.03em] sm:text-[2.75rem]">
          A área de imobiliárias ainda está sendo preparada.
        </h1>
        <p className="mt-5 text-base leading-7 text-[#636963]">
          Por enquanto, cada corretor da sua equipe usa o próprio acesso ao EME. Cadastre os corretores um a um e acompanhe a operação pelo portal do corretor.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/corretor"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#17201b] px-6 text-[15px] font-medium text-[#f6f6f3] hover:bg-[#138a3e]"
          >
            Ir para o portal do corretor
          </Link>
          <Link
            href="/cadastro/corretor"
            className="inline-flex h-12 items-center justify-center rounded-full border border-[#c9cdc7] px-6 text-[15px] font-medium hover:border-[#17201b]"
          >
            Cadastrar um corretor
          </Link>
        </div>
      </div>
    </main>
  )
}
