/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'game-dark': '#0f0f23',
        'game-card': '#1a1a2e',
        'game-accent': '#16213e',
        'game-primary': '#0077b6',
        'game-success': '#00f5a0',
        'game-warning': '#ffd700',
        'game-danger': '#ff4757',
      }
    },
  },
  plugins: [],
}
