export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: { DEFAULT: "#0A1F33", 700: "#0F3252", 100: "#DDE8F0" }, paper: "#F6F8FB", field: "#E4ECF2", gold: { DEFAULT: "#F2A93B", dark: "#8A5200" }, slate: { DEFAULT: "#1E2A38", 500: "#566474" } },
    fontFamily: { serif: ['"Anek Latin Variable"', "system-ui", "sans-serif"], sans: ['"Anek Latin Variable"', "system-ui", "sans-serif"] },
  } },
};
