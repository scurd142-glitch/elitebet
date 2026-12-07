/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        app: "var(--app-bg)",
        surface: "var(--app-surface)",
        "surface-2": "var(--app-surface-2)",
        border: "var(--app-border)",
        primary: "var(--app-primary)",
        "primary-hover": "var(--app-primary-hover)",
        accent: "var(--app-accent)",
        warn: "var(--app-warn)",
        info: "var(--app-info)",
        danger: "var(--app-danger)",
        text: "var(--app-text)",
        "text-muted": "var(--app-text-muted)",
      },
      borderRadius: {
        card: "1rem",
        control: "0.75rem",
      },
    },
  },
};
