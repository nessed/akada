import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: 'var(--bg)',
          tint: 'var(--bg-tint)',
        },
        paper: {
          DEFAULT: 'var(--paper)',
          2: 'var(--paper-2)',
        },
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
          soft: 'var(--line-soft)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          soft: 'var(--ink-soft)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          soft: 'var(--muted-soft)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          contrast: 'var(--primary-contrast)',
          tint: 'var(--primary-tint)',
        },
        // Course pastel palette as Tailwind utilities (text-sage, bg-sage-tint, …)
        sage: { DEFAULT: 'var(--sage)', tint: 'var(--sage-tint)' },
        rose: { DEFAULT: 'var(--rose)', tint: 'var(--rose-tint)' },
        lav: { DEFAULT: 'var(--lav)', tint: 'var(--lav-tint)' },
        peach: { DEFAULT: 'var(--peach)', tint: 'var(--peach-tint)' },
        sky: { DEFAULT: 'var(--sky)', tint: 'var(--sky-tint)' },
        clay: { DEFAULT: 'var(--clay)', tint: 'var(--clay-tint)' },
        butter: { DEFAULT: 'var(--butter)', tint: 'var(--butter-tint)' },
        mint: { DEFAULT: 'var(--mint)', tint: 'var(--mint-tint)' },
        slate: { DEFAULT: 'var(--slate)', tint: 'var(--slate-tint)' },
        mauve: { DEFAULT: 'var(--mauve)', tint: 'var(--mauve-tint)' },
        warn: 'var(--warn)',
        warnSoft: 'var(--warn-soft)',
        warnTint: 'var(--warn-tint)',
        priority: 'var(--priority)',
        priorityTint: 'var(--priority-tint)',
        prioritySoft: 'var(--priority-soft)',
      },
      fontFamily: {
        // Default serif points at the user's --font-serif preference (Fraunces
        // by default; Cormorant/Lora/Merriweather selectable in Appearance).
        serif: ['var(--font-serif)', 'var(--font-fraunces)', 'Fraunces', 'Iowan Old Style', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
        hand: ['var(--font-hand)', 'Caveat', 'Patrick Hand', 'cursive'],
      },
      animation: {
        'slide-up': 'slideUp 0.26s cubic-bezier(0.2, 0.7, 0.2, 1)',
        'fade-in': 'fadeIn 0.22s ease-out',
        tick: 'tick 2.4s ease-in-out infinite',
        settle: 'settle 0.34s cubic-bezier(0.2, 0.7, 0.2, 1) both',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        settle: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        tick: {
          '0%': { opacity: '0.55' },
          '50%': { opacity: '1' },
          '100%': { opacity: '0.55' },
        },
      },
    },
  },
  plugins: [
    /* A finger or a cursor, as lib/input.ts writes it on <html>. `touch:` and
       `mouse:` style for one or the other, and `hover:` stands down under a
       finger, which would otherwise leave the hover stuck on whatever it last
       tapped. :where() keeps each at the specificity it had without it. */
    plugin(({ addVariant }) => {
      addVariant('touch', ':where(:root[data-input="touch"]) &');
      addVariant('mouse', ':where(:root:not([data-input="touch"])) &');
      addVariant('hover', ':where(:root:not([data-input="touch"])) &:hover');
      /* A phone on its side: wide, and too short to stack a page down. */
      addVariant('turned', '@media (orientation: landscape) and (max-height: 500px)');
    }),
  ],
};

export default config;
