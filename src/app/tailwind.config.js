/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // ใช้ชื่อสั้นๆ ว่า itim เพื่อเรียกใช้ผ่าน class="font-itim"
        itim: ["var(--font-itim)", "sans-serif"], 
        noto: ["var(--font-noto-thai)", "sans-serif"],
      },
      // ... colors, borderRadius อื่นๆ
    },
  },
  plugins: [],
};