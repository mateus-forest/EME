"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import Image from "next/image"
import { Hanken_Grotesk } from "next/font/google"
import styles from "./premium-landing.module.css"

const hanken = Hanken_Grotesk({ subsets: ["latin"], weight: ["300", "400", "500"], display: "swap" })

type RoomKey = "clientes" | "agenda" | "negocios" | "imoveis" | "catalogo"

const ROOMS: Record<RoomKey, { title: string; text: string }> = {
  clientes: { title: "Clientes", text: "Cada cliente com o que procura, quanto pode pagar e o próximo passo." },
  agenda: { title: "Agenda", text: "Visitas e retornos do dia, na ordem em que acontecem." },
  negocios: { title: "Negócios", text: "Propostas e contratos, com o preço pedido sempre à vista." },
  imoveis: { title: "Imóveis", text: "Sua carteira com fotos, preço e o que falta para publicar." },
  catalogo: { title: "Catálogo", text: "Um link com seus imóveis e o seu nome, para o cliente pedir a visita." },
}

const ROOM_SHAPES: Array<{ key: RoomKey; room: string; x: number; y: number; w: number; h: number }> = [
  { key: "clientes", room: "Sala", x: 22, y: 22, w: 276, h: 246 },
  { key: "agenda", room: "Cozinha", x: 300, y: 22, w: 148, h: 156 },
  { key: "negocios", room: "Escritório", x: 450, y: 22, w: 168, h: 156 },
  { key: "imoveis", room: "Suíte", x: 300, y: 180, w: 318, h: 148 },
  { key: "catalogo", room: "Varanda", x: 22, y: 270, w: 276, h: 148 },
]

const DAY = [
  { time: "09h10", title: "Clara chega pelo catálogo", text: "Procura casa com jardim e 3 dormitórios. Pode pagar até R$ 1 milhão." },
  { time: "11h00", title: "Ana sugere a Casa do Bosque", text: "A visita entra na agenda com endereço e horário." },
  { time: "14h30", title: "A visita acontece", text: "Ana anota o que Clara achou, ainda na calçada." },
  { time: "18h40", title: "A proposta fica pronta", text: "R$ 950.000, com os dados da ficha. Falta só revisar." },
]

// Perguntas que o Dot responde hoje no portal (lib/cos-launch/intent.ts), com dados do exemplo da Ana.
const DOT_CHAT = [
  { from: "you", text: "O que tenho hoje?" },
  { from: "dot", text: "Duas visitas: Casa do Bosque às 11h e Apartamento Mirante às 15h. A proposta da Clara espera sua revisão." },
  { from: "you", text: "Quanto recebi este mês?" },
  { from: "dot", text: "R$ 18.400 em duas comissões. Faltam R$ 9.500 da venda no Boa Vista." },
] as const

// Valores de lib/eme-plans.ts (Free 20, Pro 150, Scale 1.000 imóveis).
const PLANS = [
  { name: "Free", limit: "até 20", price: "R$ 0" },
  { name: "Pro", limit: "até 150", price: "R$ 129" },
  { name: "Scale", limit: "até 1.000", price: "R$ 389" },
]

function FloorPlan() {
  const [active, setActive] = useState<RoomKey | null>(null)
  const [stage, setStage] = useState<"idle" | "wait" | "draw">("idle")
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    setStage("wait")
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        setStage("draw")
        observer.disconnect()
      }
    }, { threshold: 0.35 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const onKey = (key: RoomKey) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      setActive(key)
    }
  }

  const stageClass = stage === "wait" ? styles.wait : stage === "draw" ? styles.draw : ""
  const legend = active ? ROOMS[active] : { title: "Passe pelos cômodos", text: "Toque em um cômodo para ver o que ele guarda." }

  return (
    <div>
      <svg ref={ref} className={`${styles.plan} ${stageClass}`} viewBox="0 0 640 440" role="group" aria-label="Planta do escritório EME. Cada cômodo é uma parte do sistema.">
        <path className={styles.dim} d="M20 14 V6 M620 14 V6 M20 10 H620" />
        <text className={styles.dimText} x="320" y="4" textAnchor="middle">um escritório, cinco cômodos</text>

        {ROOM_SHAPES.map((shape) => (
          <g
            key={shape.key}
            className={`${styles.room} ${active === shape.key ? styles.roomActive : ""}`}
            tabIndex={0}
            role="button"
            aria-label={ROOMS[shape.key].title}
            aria-pressed={active === shape.key}
            onMouseEnter={() => setActive(shape.key)}
            onFocus={() => setActive(shape.key)}
            onClick={() => setActive(shape.key)}
            onKeyDown={onKey(shape.key)}
          >
            <rect className={styles.area} x={shape.x} y={shape.y} width={shape.w} height={shape.h} />
            <text className={styles.roomName} x={shape.x + 22} y={shape.y + 30}>{shape.room}</text>
            <text className={styles.module} x={shape.x + 22} y={shape.y + 60}>{ROOMS[shape.key].title}</text>
          </g>
        ))}

        <g className={styles.furniture} aria-hidden="true">
          <rect x="150" y="150" width="120" height="56" rx="10" />
          <rect x="168" y="112" width="84" height="26" rx="4" />
          <rect x="520" y="104" width="78" height="44" rx="2" />
          <circle cx="500" cy="126" r="10" />
          <rect x="470" y="226" width="120" height="84" rx="4" />
          <path d="M320 120 H428 M320 150 H428 M320 120 V150 M428 120 V150" />
          <path d="M60 380 H260 M60 396 H260" />
          <circle cx="110" cy="350" r="14" />
          <circle cx="160" cy="350" r="14" />
        </g>

        <g className={styles.walls} aria-hidden="true">
          <path d="M20 20 H620 V330 H470 M420 330 H300 V420 H20 V20" />
          <path d="M298 20 V120 M298 170 V268" />
          <path d="M300 179 H360 M410 179 H448 V20" />
          <path d="M448 179 H500 M550 179 H620" />
          <path d="M22 269 H140 M190 269 H298" />
        </g>
        <g className={styles.doors} aria-hidden="true">
          <path d="M298 120 A50 50 0 0 1 248 170" />
          <path d="M360 179 A50 50 0 0 0 410 229" />
          <path d="M500 179 A50 50 0 0 0 550 229" />
          <path d="M140 269 A50 50 0 0 1 190 219" />
          <path d="M420 330 A50 50 0 0 1 470 380" />
        </g>

        <text className={styles.dimText} x="445" y="400" textAnchor="middle">entrada</text>
        <path className={styles.dim} d="M445 386 V352 M439 360 L445 352 L451 360" />
        <rect className={styles.curtain} x="10" y="14" width="620" height="420" />
      </svg>
      <div className={styles.legend} aria-live="polite">
        <b>{legend.title}</b>
        <p>{legend.text}</p>
      </div>
    </div>
  )
}

export function PremiumLanding() {
  return (
    <div className={`${styles.landing} ${hanken.className}`}>
      <header className={styles.top}>
        <a className={styles.brand} href="/" aria-label="EME, início">
          <Image src="/landing-2026/premium/eme-logo-claro.png" alt="EME" width={70} height={26} priority />
        </a>
        <nav aria-label="Navegação principal">
          <a className={styles.hideNarrow} href="#escritorio">O escritório</a>
          <a className={styles.hideNarrow} href="#dot">Pergunte ao Dot</a>
          <a className={styles.hideNarrow} href="/imoveis">Marketplace</a>
          <a href="/login">Entrar</a>
          <a className={styles.navPrimary} href="/cadastro">Criar conta</a>
        </nav>
      </header>

      <main>
        <section className={styles.cover} aria-labelledby="hero-title">
          <Image
            className={styles.coverImage}
            src="/landing-2026/premium/hero-b.webp"
            alt="Casa de vidro iluminada ao anoitecer, refletida em um espelho d'água"
            fill
            priority
            sizes="100vw"
          />
          <div className={styles.coverText}>
            <h1 id="hero-title">Da visita à&nbsp;chave.</h1>
            <p className={styles.lead}>O escritório do corretor. Clientes, imóveis, agenda e propostas em um só lugar.</p>
            <div className={styles.actions}>
              <a className={`${styles.btn} ${styles.btnLight}`} href="/cadastro">Criar conta grátis</a>
              <a className={`${styles.btn} ${styles.btnGhost}`} href="#escritorio">Conhecer o escritório</a>
            </div>
            <p className={styles.free}>Grátis para até 20 imóveis.</p>
          </div>
          <a className={styles.coverDot} href="#dot">
            <span className={styles.coverBubble}>Oi, sou o Dot. Pergunte o que quiser sobre seu dia.</span>
            <Image src="/dot/dot-eme.webp" alt="Dot, o assistente do EME" width={200} height={200} sizes="200px" priority />
          </a>
          <p className={styles.credit}>Imagem ilustrativa</p>
        </section>

        <section className={styles.office} id="escritorio" aria-labelledby="office-title">
          <div>
            <h2 id="office-title">Um escritório. Cinco cômodos.</h2>
            <p className={styles.muted}>Cada parte do EME guarda uma etapa do seu trabalho. Passe pelos cômodos para conhecer.</p>
          </div>
          <FloorPlan />
        </section>

        <section className={styles.dot} id="dot" aria-labelledby="dot-title">
          <div className={styles.dotIntro}>
            <Image className={styles.dotImage} src="/dot/dot-eme.webp" alt="Dot, o assistente do EME: um balão de conversa verde e felpudo, com fone de ouvido" width={360} height={360} sizes="(max-width: 900px) 220px, 320px" />
            <h2 id="dot-title">Pergunte ao Dot.</h2>
            <p className={styles.muted}>O Dot é o assistente do EME. Ele lê sua agenda, seus clientes e seu financeiro e responde em poucas linhas.</p>
          </div>
          <div className={styles.chat}>
            <p className={styles.chatHead}><span>Dot</span><span>Conversa de exemplo</span></p>
            <ol className={styles.chatList}>
              {DOT_CHAT.map((line, index) => (
                <li key={index} className={line.from === "you" ? styles.you : styles.dotLine}>
                  <span className="sr-only">{line.from === "you" ? "Você:" : "Dot:"} </span>
                  {line.text}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.day} aria-labelledby="day-title">
          <figure>
            <Image src="/landing-2026/premium/entrada.webp" alt="Porta de madeira entreaberta, com luz quente saindo da casa" width={832} height={1024} sizes="(max-width: 900px) 100vw, 50vw" />
          </figure>
          <div className={styles.dayText}>
            <h2 id="day-title">Um dia de Ana.</h2>
            <p className={styles.muted}>Ana é corretora em Porto Alegre. Veja o que fica registrado enquanto ela atende Clara.</p>
            <ol className={styles.timeline}>
              {DAY.map((item) => (
                <li key={item.time}>
                  <time>{item.time}</time>
                  <div><h3>{item.title}</h3><p>{item.text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.catalog} aria-labelledby="catalog-title">
          <div className={styles.showcase}>
            <div>
              <Image src="/landing-2026/premium/sala.webp" alt="Sala com piso de madeira e janelas para o jardim" width={832} height={1024} sizes="(max-width: 900px) 60vw, 35vw" />
              <div className={styles.tag}><b>Casa do Bosque</b><span>R$&nbsp;980.000</span></div>
            </div>
            <div>
              <Image className={styles.smaller} src="/landing-2026/premium/piscina.webp" alt="Casa com piscina longa e deck de madeira ao entardecer" width={832} height={1024} sizes="(max-width: 900px) 40vw, 24vw" />
              <div className={styles.tag}><b>Três Figueiras</b><span>R$&nbsp;1.850.000</span></div>
            </div>
          </div>
          <div>
            <h2 id="catalog-title">Seus imóveis, com o seu nome.</h2>
            <p className={styles.muted}>Envie um link. O cliente vê as fotos e o preço e pede a visita direto para você.</p>
            <a className={styles.link} href="/cadastro">Criar meu catálogo</a>
          </div>
        </section>

        <section className={styles.plans} aria-labelledby="plans-title">
          <h2 id="plans-title">Comece grátis. Cresça com a carteira.</h2>
          <table className={styles.table}>
            <thead>
              <tr><th scope="col">Plano</th><th scope="col" className={styles.hideNarrowCell}>Imóveis na carteira</th><th scope="col" className={styles.right}>Por mês</th></tr>
            </thead>
            <tbody>
              {PLANS.map((plan) => (
                <tr key={plan.name}>
                  <td className={styles.planName}>{plan.name}</td>
                  <td className={styles.hideNarrowCell}><span className={styles.mutedNum}>{plan.limit}</span></td>
                  <td className={styles.price}>{plan.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={styles.closing} aria-labelledby="closing-title">
          <Image className={styles.coverImage} src="/landing-2026/premium/hero-a.webp" alt="" fill sizes="100vw" />
          <div className={styles.closingText}>
            <h2 id="closing-title">Comece pelo primeiro cliente.</h2>
            <a className={`${styles.btn} ${styles.btnLight}`} href="/cadastro">Criar conta grátis</a>
            <a className={styles.closingLogin} href="/login">Já tenho uma conta</a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>EME, o escritório do corretor</span>
        <a href="/imoveis">Conhecer o Marketplace</a>
      </footer>
    </div>
  )
}
