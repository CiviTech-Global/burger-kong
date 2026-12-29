import localFont from 'next/font/local';
// One family does everything. Its width axis (62 to 125) is the brand's voice: narrow to talk, wide to roar.
export const archivo = localFont({ src: '../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', weight: '100 900', variable: '--font', display: 'swap', declarations: [{ prop: 'font-stretch', value: '62% 125%' }], fallback: ['Arial', 'Helvetica', 'sans-serif'] });
