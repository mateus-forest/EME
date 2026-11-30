"use client"

import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"
import { Plus, Search } from "lucide-react"

import { AdminSidebar } from "@/components/admin-sidebar"
import { useAdminProfile } from "@/components/use-admin-profile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

type AdminPageShellProps = {
  title: string
  subtitle?: string
  searchPlaceholder?: string
  primaryActionLabel?: string
  primaryActionHref?: string
  primaryActionOnClick?: () => void
  headerControls?: ReactNode
  children: ReactNode
}

export function AdminPageShell({
  title,
  subtitle,
  searchPlaceholder,
  primaryActionLabel,
  primaryActionHref = "#",
  primaryActionOnClick,
  headerControls,
  children,
}: AdminPageShellProps) {
  const hasSearchArea = searchPlaceholder || headerControls
  const hasPrimaryAction = Boolean(primaryActionLabel)
  const { profile } = useAdminProfile()

  return (
    <SidebarProvider
      defaultOpen
      className="w-full min-w-0 max-w-none overflow-x-hidden"
      style={
        {
          "--sidebar-width": "15rem",
          "--sidebar-width-icon": "4.5rem",
        } as CSSProperties
      }
    >
      <div className="pwa-safe-shell relative min-h-screen w-full min-w-0 max-w-none overflow-x-hidden bg-[#f6f6f3] text-[#17201b]">

        <div className="relative z-0 flex min-h-screen w-full min-w-0 flex-col">
          <header className="sticky top-0 z-20 border-b border-black/[0.05] bg-[#f6f6f3] sm:border-[#dfe2dc] sm:bg-[#f6f6f3]">
            <div className="px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-8">
                <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
                  <div className="flex items-center gap-3">
                    <SidebarTrigger className="h-8.5 w-8.5 rounded-xl border border-black/[0.06] bg-white text-[#636963] hover:bg-white hover:text-[#17201b] md:hidden" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#636963]">
                        Admin EME
                      </p>
                      <h1 className="text-[1.75rem] font-light leading-none tracking-[-0.02em] text-[#17201b]">{title}</h1>
                      {profile.name ? (
                        <p className="mt-1 max-w-[16rem] truncate text-sm text-[#636963] sm:max-w-[22rem]">
                          {profile.name}
                        </p>
                      ) : null}
                      {subtitle ? <p className="mt-1 text-sm text-[#636963]">{subtitle}</p> : null}
                    </div>
                  </div>

                  {hasSearchArea ? (
                    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                      {searchPlaceholder ? (
                        <div className="relative w-full max-w-[18rem] lg:max-w-[19rem] xl:max-w-[20rem]">
                          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#636963]" />
                          <Input
                            placeholder={searchPlaceholder}
                            className="h-8.5 rounded-xl border-black/[0.06] bg-white pl-10 text-[#17201b] placeholder:text-[#636963] focus-visible:ring-[#138a3e]/20"
                          />
                        </div>
                      ) : null}

                      {headerControls}
                    </div>
                  ) : null}
                </div>

                {hasPrimaryAction ? (
                  primaryActionOnClick ? (
                    <Button
                      type="button"
                      onClick={primaryActionOnClick}
                      className="h-8.5 h-10 rounded-full bg-[#17201b] px-5 text-sm font-medium text-[#f6f6f3] hover:bg-[#138a3e]"
                    >
                      <Plus className="size-4" />
                      {primaryActionLabel}
                    </Button>
                  ) : (
                    <Button
                      asChild
                      className="h-8.5 h-10 rounded-full bg-[#17201b] px-5 text-sm font-medium text-[#f6f6f3] hover:bg-[#138a3e]"
                    >
                      <Link href={primaryActionHref}>
                        <Plus className="size-4" />
                        {primaryActionLabel}
                      </Link>
                    </Button>
                  )
                ) : null}
              </div>
            </div>
          </header>

          <div className="flex min-h-0 w-full min-w-0 flex-1 gap-0 px-0 py-0 sm:gap-3 sm:px-4 sm:py-3 lg:px-5">
            <AdminSidebar />

            <main className="w-full min-w-0 max-w-full flex-1 overflow-hidden rounded-none border-0 bg-transparent shadow-none sm:rounded-[0.875rem] sm:border sm:border-[#dfe2dc] sm:bg-white">
              <div className="h-full w-full min-w-0 max-w-full overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
                {children}
              </div>
            </main>
          </div>
        </div>
      </div>
    </SidebarProvider>
  )
}
