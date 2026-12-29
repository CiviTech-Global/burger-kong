import next from 'eslint-config-next/core-web-vitals';
const config = [
  { ignores: ['.next*/**', 'node_modules/**', 'studio/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts'] },
  ...next,
  { rules: { '@next/next/no-img-element': 'off', 'react/no-unescaped-entities': 'off',   // photos are sized ahead of time, so next/image has nothing to add
    'react-hooks/set-state-in-effect': 'off' } },   // saved carts and accounts can only be read after the page has hydrated
];
export default config;
