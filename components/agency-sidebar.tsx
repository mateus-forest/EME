"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3,
  BookOpenText,
  Building2,
  ChevronLeft,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  UserRound,
  Users,
} from "lucide-react"

import { useAgencyProfile } from "@/components/use-agency-profile"
import { clearLegacyAuthState } from "@/lib/auth-client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

const menuItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/imobiliaria" },
  { label: "Corretores", icon: Users, href: "/imobiliaria/corretores" },
  { label: "Imóveis", icon: Building2, href: "/imobiliaria/imoveis" },
  { label: "Catálogo", icon: BookOpenText, href: "/imobiliaria/catalogo" },
  { label: "Analytics", icon: BarChart3, href: "/imobiliaria/analytics" },
  { label: "Plano", icon: CreditCard, href: "/imobiliaria/plano" },
  { label: "Suporte", icon: LifeBuoy, href: "/imobiliaria/suporte" },
  { label: "Conta", icon: UserRound, href: "/imobiliaria/conta" },
]

export function AgencySidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { profile } = useAgencyProfile()
  const { state, toggleSidebar, isMobile, openMobile, setOpenMobile } = useSidebar()
  const collapsed = state === "collapsed"
  const initials = profile.companyName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")

  async function handleLogout() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("eme-agency-profile")
      window.localStorage.removeItem("eme-agency-catalog-settings")
      window.localStorage.removeItem("eme-agency-brokers")
      window.localStorage.removeItem("eme-agency-properties")
    }
    clearLegacyAuthState()
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => null)

    if (isMobile) {
      setOpenMobile(false)
    }

    router.push("/login")
  }

  const sidebarInner = (
    <div className="flex h-full min-w-0 max-w-full flex-col overflow-hidden rounded-[1.5rem] border border-[#dfe2dc] bg-white shadow-none">
      <div className="flex items-center justify-between border-b border-[#dfe2dc] px-3 py-3">
        <Link
          href="/"
          className={`flex min-w-0 items-center rounded-2xl border border-[#dfe2dc] bg-[#fafaf8] transition-all ${collapsed && !isMobile ? "h-10 w-10 justify-center px-0" : "h-10 flex-1 px-3"}`}
        >
          <Image
            src="/images/eme-logo.png"
            alt="EME"
            width={96}
            height={36}
            className={`${collapsed && !isMobile ? "h-5" : "h-7"} w-auto`}
            priority
          />
        </Link>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className={`ml-2 rounded-xl border text-[#636963] transition-colors hover:bg-[#eef0ec] hover:text-[#17201b] ${collapsed && !isMobile ? "h-9 w-9 border-[#dfe2dc] bg-[#fafaf8]" : "h-8 w-8 border-transparent bg-transparent"}`}
        >
          <ChevronLeft className={`size-[15px] transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`} />
          <span className="sr-only">Recolher ou expandir menu</span>
        </Button>
      </div>

      <div className="flex-1 px-2.5 py-3">
        <SidebarMenu className="gap-1.5">
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.label}>
              <SidebarMenuButton
                asChild
                isActive={item.href !== "#" && pathname === item.href}
                tooltip={item.label}
                className={`h-10 rounded-xl border border-transparent text-[15px] text-[#636963] hover:border-[#dfe2dc] hover:bg-[#eef0ec] hover:text-[#17201b] data-[active=true]:border-[#138a3e]/20 data-[active=true]:bg-[#138a3e]/14 data-[active=true]:text-white ${collapsed && !isMobile ? "px-0" : "px-3"}`}
              >
                <Link
                  href={item.href}
                  className={`flex w-full items-center ${collapsed && !isMobile ? "justify-center gap-0" : "gap-3"}`}
                >
                  <item.icon className="size-[18px] shrink-0" />
                  <span className={collapsed && !isMobile ? "hidden" : "min-w-0 truncate"}>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </div>

      <div className="mt-auto px-3 pb-3">
        <div className={`rounded-2xl border border-[#dfe2dc] bg-[#fafaf8] p-2 ${collapsed && !isMobile ? "px-1.5" : ""}`}>
          <div className={`flex items-center gap-3 ${collapsed && !isMobile ? "justify-center" : ""}`}>
            <Avatar className={`${collapsed && !isMobile ? "size-7" : "size-10"} shrink-0 border border-[#dfe2dc] transition-all`}>
              <AvatarImage src={profile.logoUrl} alt={profile.companyName} />
              <AvatarFallback className="bg-[#138a3e]/15 font-semibold text-[#0f6e31]">
                {initials || "EP"}
              </AvatarFallback>
            </Avatar>

            {(!collapsed || isMobile) && (
              <div className="min-w-0 max-w-[8.25rem] flex-1 overflow-hidden">
                <p className="truncate text-sm font-medium text-[#17201b]">{profile.companyName || "Imobiliária"}</p>
              </div>
            )}

            {(!collapsed || isMobile) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                className="size-9 shrink-0 rounded-xl text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]"
              >
                <LogOut className="size-4" />
                <span className="sr-only">Logout</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          side="left"
          className="w-[18rem] border-[#dfe2dc] bg-[#f6f6f3] p-3 text-[#17201b] [&>button]:hidden"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Portal da imobiliária</SheetTitle>
            <SheetDescription>Navegação lateral do portal da imobiliária.</SheetDescription>
          </SheetHeader>
          {sidebarInner}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <aside
      className={`hidden shrink-0 grow-0 basis-auto overflow-hidden md:flex transition-[width] duration-200 ease-linear ${collapsed ? "w-[var(--sidebar-width-icon)] min-w-[var(--sidebar-width-icon)] max-w-[var(--sidebar-width-icon)]" : "w-[var(--sidebar-width)] min-w-[var(--sidebar-width)] max-w-[var(--sidebar-width)]"}`}
    >
      {sidebarInner}
    </aside>
  )
}
