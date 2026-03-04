/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Primary palette — dark, modern, minimal
        primary: {
          DEFAULT: "#FF5A00",
          50: "#FFF2EC",
          100: "#FFE4D5",
          200: "#FFC9AA",
          300: "#FFAD7F",
          400: "#FF8040",
          500: "#FF5A00",
          600: "#CC4800",
          700: "#993600",
          800: "#662400",
          900: "#331200",
        },
        background: {
          DEFAULT: "var(--color-background)",
          card: "var(--color-surface)",
          elevated: "var(--color-surface-elevated)",
        },
        surface: {
          DEFAULT: "var(--color-surface)",
          elevated: "var(--color-surface-elevated)",
          border: "var(--color-surface-border)",
        },
        text: {
          primary: "var(--color-text-primary)",
          secondary: "var(--color-text-secondary)",
          muted: "var(--color-text-muted)",
        },
        success: "#22C55E",
        warning: "#F59E0B",
        error: "#EF4444",
      },
      fontFamily: {
        sans: ["System"],
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "24px",
      },
    },
  },
  plugins: [],
};
