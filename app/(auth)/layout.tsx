import type { ReactNode } from "react"

import { EmeAuthExperience } from "@/components/eme/eme-auth-experience"
import { portalFont } from "@/lib/portal-font"

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${portalFont.variable} min-h-screen`}>
      <EmeAuthExperience />
      <div className="hidden">{children}</div>
    </div>
  )
}
