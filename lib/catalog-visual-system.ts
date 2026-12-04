// Superfícies das páginas públicas (catálogo e Marketplace) no sistema visual premium do EME:
// papel frio, cartões brancos com linha fina, ações em tinta, sem vidro fosco nem sombras coloridas.
// Os nomes de classe eme-catalog-* ficam porque o tema escuro do catálogo se apoia neles.
export const CATALOG_PAGE_BACKGROUND_CLASS =
  "eme-broker-catalog min-h-screen overflow-x-hidden bg-[#f6f6f3] font-[family-name:var(--font-eme-portal)] text-[#17201b]"

export const CATALOG_GLASS_SURFACE_CLASS =
  "eme-catalog-glass-surface relative overflow-hidden rounded-[14px] border border-[#dfe2dc] bg-white"

export const CATALOG_DIALOG_SURFACE_CLASS =
  "eme-catalog-dialog-surface border-[#dfe2dc] bg-white text-[#17201b] shadow-[0_12px_32px_rgba(23,32,27,.10)] [&>button]:rounded-full [&>button]:border [&>button]:border-[#dfe2dc] [&>button]:bg-white [&>button]:p-2"

export const CATALOG_INPUT_CLASS =
  "eme-catalog-input rounded-[10px] border-[#c9cdc7] bg-white text-[#17201b] placeholder:text-[#636963] focus-visible:border-[#17201b] focus-visible:ring-0"

export const CATALOG_PRIMARY_CTA_CLASS =
  "rounded-full bg-[#17201b] font-medium text-[#f6f6f3] transition-colors hover:bg-[#138a3e]"

export const CATALOG_SECONDARY_CTA_CLASS =
  "eme-catalog-secondary-cta rounded-full border border-[#c9cdc7] bg-white font-medium text-[#17201b] transition-colors hover:border-[#17201b] hover:bg-white"

export const CATALOG_ICON_SURFACE_CLASS =
  "eme-catalog-icon-surface flex items-center justify-center rounded-full bg-[#eef0ec] text-[#17201b]"
