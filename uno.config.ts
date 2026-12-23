import type { TypographyOptions } from '@unocss/preset-typography'
import { defineConfig, presetMini, presetTypography, type Rule } from 'unocss'

import { integ } from './src/site.config.ts'

const typographyCustom = integ.typography || {}

const fg = 'hsl(var(--foreground) / var(--un-text-opacity, 1))'
const fgMuted = 'hsl(var(--muted-foreground) / var(--un-text-opacity, 1))'
const primary = 'hsl(var(--primary) / var(--un-text-opacity, 1))'
const bgMuted = 'hsl(var(--muted) / var(--un-bg-opacity, 1))'
const border = 'var(--un-default-border-color)'
const radius = 'var(--radius)'

const typographyConfig: TypographyOptions = {
  colorScheme: {
    body: fg,
    headings: fg,
    links: primary,
    bold: fg,
    counters: 'hsl(var(--muted-foreground) / 0.65)',
    bullets: 'hsl(var(--muted-foreground) / 0.45)',
    hr: border,
    quotes: fgMuted,
    kbd: fg,
    code: fg,
    'pre-code': fgMuted,
    'th-borders': border,
    'td-borders': border
  },
  cssExtend: {
    'h2,h3,h4,h5,h6': {
      'scroll-margin-top': '5rem',
      'font-weight': '600'
    },
    'h1>a,h2>a,h3>a,h4>a,h5>a,h6>a': {
      'margin-inline-start': '0.5rem',
      color: fgMuted,
      'text-decoration': 'none',
      transition: 'opacity 0.18s ease',
      opacity: '0',
      'user-select': 'none'
    },
    'h1>a:focus,h2>a:focus,h3>a:focus,h4>a:focus,h5>a:focus,h6>a:focus': {
      opacity: 1
    },
    'h1:hover>a,h2:hover>a,h3:hover>a,h4:hover>a,h5:hover>a,h6:hover>a': {
      opacity: 1
    },
    'h1:target>a,h2:target>a,h3:target>a,h4:target>a,h5:target>a,h6:target>a': {
      opacity: 1
    },
    p: {
      'margin-top': '1.15em',
      'margin-bottom': '1.15em'
    },
    a: {
      'text-decoration': 'underline',
      'text-decoration-color': 'hsl(var(--primary) / 0.32)',
      'text-underline-offset': '3px',
      'word-wrap': 'break-word',
      'overflow-wrap': 'anywhere'
    },
    'a:hover': {
      'text-decoration-color': primary
    },
    ':not(pre) > code': {
      'white-space': 'pre-wrap',
      'word-break': 'break-word',
      'font-size': '0.875em'
    },
    ...(typographyCustom.inlineCodeBlockStyle === 'modern' && {
      ':not(pre) > code': {
        padding: '0.18em 0.42em',
        border: `1px solid ${border}`,
        'border-radius': '0.35rem',
        'background-color': bgMuted
      },
      ':not(pre)>code::before': {
        content: 'none'
      },
      ':not(pre)>code::after': {
        content: 'none'
      }
    }),
    blockquote: {
      'border-inline-start': `2px solid hsl(var(--primary) / 0.55)`,
      'padding-inline-start': '1.15rem',
      'padding-block': '0.15rem',
      margin: '1.5rem 0',
      'font-style': 'normal',
      color: fgMuted
    },
    table: { display: 'block', 'font-size': '.9em', 'overflow-x': 'auto' },
    'table tr': { 'border-bottom-width': '1px' },
    'tbody tr:last-child': { 'border-bottom-width': '0' },
    'thead th': { 'font-weight': '600', color: fg },
    'td, th': { border: 'inherit', 'text-align': 'start', padding: '0.6em' },
    'thead th:first-child,tbody td:first-child,tfoot td:first-child': {
      'padding-inline-start': '0'
    },
    'ol, ul': { 'padding-inline-start': '1.5em' },
    'ol>li, ul>li': { 'padding-inline-start': '.35em' },
    li: { 'margin-top': '.45em', 'margin-bottom': '.45em' },
    img: { 'border-radius': radius, margin: '1.25rem auto' },
    kbd: {
      'border-color': border,
      'box-shadow': '0 0 0 1px hsl(var(--card) / 1), 0 2px 0 hsl(var(--border) / 1)'
    },
    'sup>a': { 'scroll-margin-top': '5rem' }
  }
}

const themeColors = {
  primary: 'hsl(var(--primary) / <alpha-value>)',
  foreground: 'hsl(var(--foreground) / <alpha-value>)',
  background: 'hsl(var(--background) / <alpha-value>)',
  muted: {
    DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
    foreground: 'hsl(var(--muted-foreground) / <alpha-value>)'
  },
  card: 'hsl(var(--card) / <alpha-value>)',
  border: 'hsl(var(--border) / <alpha-value>)',
  input: 'hsl(var(--input) / <alpha-value>)',
  ring: 'hsl(var(--ring) / <alpha-value>)'
}

const rules: Rule<object>[] = [
  [
    'sr-only',
    {
      position: 'absolute',
      width: '1px',
      height: '1px',
      padding: '0',
      margin: '-1px',
      overflow: 'hidden',
      clip: 'rect(0,0,0,0)',
      'white-space': 'nowrap',
      'border-width': '0'
    }
  ],
  ['object-cover', { 'object-fit': 'cover' }],
  ['bg-cover', { 'background-size': 'cover' }],
  [
    /^line-clamp-(\d+)$/,
    ([, d]) => ({
      overflow: 'hidden',
      display: '-webkit-box',
      '-webkit-box-orient': 'vertical',
      '-webkit-line-clamp': d
    })
  ]
]

export default defineConfig({
  presets: [presetMini(), presetTypography(typographyConfig)],
  rules,
  theme: {
    colors: themeColors
  },
  safelist: ['rounded-t-2xl', 'rounded-b-2xl', 'text-base', 'prose']
})
