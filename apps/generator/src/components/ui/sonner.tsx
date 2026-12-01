"use client"

import { useEffect, useState } from "react"
import { useTheme } from "@/components/theme-provider"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Phones: notes come in at the top. At the bottom the browser's own bar and Android's "Copied." notice can cover them,
// and some phone browsers measure the bottom edge under their toolbar, so a note there was cut off.
const phone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const [top, setTop] = useState(phone)
  useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)")
    const on = () => setTop(m.matches)
    m.addEventListener("change", on)
    return () => m.removeEventListener("change", on)
  }, [])

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position={top ? "top-center" : "bottom-right"}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
