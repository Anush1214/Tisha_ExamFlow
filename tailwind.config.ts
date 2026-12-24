import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Trisha Group of Institutions Brand Palette
        navy: {
          DEFAULT: "#0B1F3A",
          hover: "#14325C",
          light: "#1E4273",
          muted: "#2C4C77",
          50: "#EEF2F7",
          100: "#D5DFEB",
          900: "#0B1F3A",
          950: "#061224",
        },
        gold: {
          DEFAULT: "#D98218",
          hover: "#BE6E10",
          soft: "#FFF8EB",
          tint: "#FEF3C7",
          border: "#F5D08A",
          dark: "#9A5B0D",
        },
        canvas: "#FAF8F5",
        surface: "#FFFFFF",
        // Semantic Status Colors
        status: {
          success: "#15803D",
          "success-bg": "#DCFCE7",
          warning: "#B45309",
          "warning-bg": "#FEF3C7",
          danger: "#B91C1C",
          "danger-bg": "#FEE2E2",
          info: "#1D4ED8",
          "info-bg": "#DBEAFE",
        },
        // shadcn/ui token bindings
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      fontFamily: {
        serif: ["var(--font-playfair)", "Playfair Display", "Georgia", "serif"],
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(11, 31, 58, 0.04), 0 1px 3px 0 rgba(11, 31, 58, 0.03)",
        elevated: "0 4px 12px -2px rgba(11, 31, 58, 0.08), 0 2px 4px -2px rgba(11, 31, 58, 0.04)",
      },
      backgroundImage: {
        "academic-grid":
          "radial-gradient(circle at 1px 1px, rgba(11, 31, 58, 0.045) 1px, transparent 0)",
      },
      backgroundSize: {
        "academic-grid": "24px 24px",
      },
    },
  },
  plugins: [],
};

export default config;
