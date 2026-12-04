import { Hanken_Grotesk } from "next/font/google"

// Fonte do sistema visual premium do EME (portais logados e autenticação).
// Exposta como variável para os tokens em globals.css e para os diálogos do Radix,
// que renderizam fora da árvore do portal.
export const portalFont = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-eme-portal",
  display: "swap",
})
