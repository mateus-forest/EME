import type { ReactNode } from "react"

import { AuthSessionGuard } from "@/components/auth-session-guard"
import { portalFont } from "@/lib/portal-font"

export default function BrokerLayout({ children }: { children: ReactNode }) {
  return (
    <AuthSessionGuard allowedRole="BROKER">
      <div className={`broker-portal-scope ${portalFont.variable} min-h-[100dvh] w-full`}>{children}</div>
    </AuthSessionGuard>
  )
}
