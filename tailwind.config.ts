import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          cyan: '#06b6d4',
          fuchsia: '#d946ef',
          amber: '#fbbf24'
        }
      }
    }
  },
  plugins: []
};

export default config;
