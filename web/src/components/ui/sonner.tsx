import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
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
          error: "!bg-[oklch(0.704_0.191_22_/_12%)] !text-[oklch(0.704_0.191_22)] !border-[oklch(0.704_0.191_22_/_25%)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
