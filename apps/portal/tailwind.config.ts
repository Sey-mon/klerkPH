import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace']
      },
      colors: {
        surface: 'var(--k-surface)',
        elevated: 'var(--k-elevated)',
        muted: 'var(--k-muted)',
        ink: 'var(--k-ink)',
        subtle: 'var(--k-subtle)',
        line: 'var(--k-border)',
        brand: 'var(--k-brand)',
        'brand-hover': 'var(--k-brand-hover)'
      }
    }
  },
  plugins: []
};

export default config;
