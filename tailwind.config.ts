import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      colors: {
        ink: "#142238",
        muted: "#718096",
        mint: "#26b99a",
        canvas: "#f6f8fb"
      },
      boxShadow: {
        soft: "0 20px 55px rgba(18, 37, 63, 0.08)",
        card: "0 5px 18px rgba(19, 39, 66, 0.045)"
      }
    }
  },
  plugins: []
};

export default config;
