import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

// Which version the site serves at its root.
//
// 0.9.5 is frozen as its own version, and serves the root until 0.9.6 ships:
// `current` then holds the 0.9.6 pages, under /next/ with an "unreleased"
// banner. Flip this to 'current' the day 0.9.6 ships: the root then serves
// 0.9.6, and 0.9.5 moves to /0.9.5/ with an "unmaintained" banner, as 0.9.4
// did on 2026-08-22.
//
// `lastVersion`, the version entries and the CI's Markdown export all follow
// from this constant — one line to change, and scripts/check-urls.mjs checks
// the result against the generated files.
//
// (The assertion keeps the comparison below legal: TypeScript narrows a const
// to its initializer.)
type RootVersion = '0.9.5' | 'current';
const ROOT_VERSION = '0.9.5' as RootVersion;
const SHIPPED = ROOT_VERSION === 'current';

const config: Config = {
  title: 'Hortval',
  tagline: 'ACME connector for your internal ADCS',
  favicon: 'img/favicon.ico',

  url: 'https://docs.hortval.com',
  baseUrl: '/',

  organizationName: 'hortval',
  projectName: 'hortval',

  trailingSlash: false,

  // The entry document IS the root: it carries `slug: /`, so `/` serves real
  // server-rendered content and there is no redirect, no intermediate page and
  // no second URL holding the same text. Whichever version sits at the root
  // must be the one carrying the slug — moving `lastVersion` means moving that
  // line too.
  //
  // docsHome stays so scripts/check-urls.mjs keeps a single declared entry
  // point to assert against.
  customFields: {
    docsHome: '/',
  },

  onBrokenLinks: 'throw',
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          // Which version sits here is decided by ROOT_VERSION, at the top of
          // this file, along with everything else that depends on it.
          lastVersion: ROOT_VERSION,
          versions: {
            current: SHIPPED
              ? { label: 'Hortval 0.9.6' }
              : {
                  label: 'Hortval 0.9.6 (unreleased)',
                  path: 'next',
                  banner: 'unreleased' as const,
                  // Not indexed while unreleased: these pages duplicate the
                  // ones at the root and document commands no release ships.
                  noIndex: true,
                },
            // Versions are named after the binary, so readers can pick the one
            // they installed. No banner while it is the shipping release:
            // Docusaurus would otherwise mark it unmaintained, which it is not.
            '0.9.5': SHIPPED
              ? {
                  label: 'Hortval 0.9.5',
                  path: '0.9.5',
                  banner: 'unmaintained' as const,
                  // Only the version at the root is indexed; superseded pages
                  // would compete with their own replacements. Still reachable
                  // through the version menu.
                  noIndex: true,
                }
              : { label: 'Hortval 0.9.5', path: '/', banner: 'none' as const },
            '0.9.4': {
              label: 'Certeasy 0.9.4',
              path: '0.9.4',
              banner: 'unmaintained' as const,
              noIndex: true,
            },
          },
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.7,
          ignorePatterns: ['/tags/**'],
          filename: 'sitemap.xml',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    [
      '@docusaurus/plugin-client-redirects',
      {
        // The identity page is the only one whose file name differs between the
        // two versions, so it is the only URL the swap moves.
        //
        // Both entries point at `/`: that is where the entry document lives,
        // whichever version serves the root. `/intro/what-is-hortval` was the
        // canonical URL for a few hours on 2026-08-23, so it is carried too
        // rather than left to 404.
        redirects: [
          { from: '/intro/what-is-certeasy', to: '/' },
          { from: '/intro/what-is-hortval', to: '/' },
        ],
      },
    ],
  ],

  themeConfig: {
    // The rename notice. Docs are reached through deep links — a bookmark, a
    // search result, a URL pasted in a ticket — so it has to show on every page
    // rather than on one entry point.
    //
    // Dismissal is stored in the browser; changing the `id` brings it back for
    // everyone. Remove it once the rename stops being news.
    announcementBar: {
      id: 'rename-certeasy-hortval-v2',
      // Sizing is inline, inside the content: `content` is injected as raw HTML,
      // so a stylesheet rule would have to outrank the theme's own hashed class.
      content:
        // Both marks, light-ink versions, straight on the indigo background.
        '<span style="display:inline-flex;align-items:center;gap:.55rem;' +
        'vertical-align:-0.5rem;margin-right:.8rem">' +
        '<img src="/img/certeasy-mark-white.png" alt="Certeasy logo" aria-hidden="true" ' +
        'style="height:1.5rem;width:auto;display:block;opacity:.75"/>' +
        '<span style="opacity:.6;font-size:1.1rem;line-height:1">&rarr;</span>' +
        '<img src="/img/logo-white.png" alt="Hortval logo" aria-hidden="true" ' +
        'style="height:1.5rem;width:auto;display:block"/>' +
        '</span>' +
        '<span style="display:inline-block;font-size:1.35rem;line-height:1.5;font-weight:600">' +
        'Certeasy is now <b>Hortval</b> — same product, same team, new name. ' +
        '<a href="https://hortval.com/certeasy" style="color:#fff;text-decoration:underline">What changed</a>' +
        '</span>',
      // Colours go through the config rather than CSS: the component applies
      // them inline, so nothing in the theme can override them.
      backgroundColor: '#4f46e5',
      textColor: '#ffffff',
      isCloseable: true,
    },
    // Social preview card, shared with the main site so a single file serves
    // both. Absolute on purpose: Docusaurus leaves URLs with a protocol
    // untouched. Not copied into static/img, which would be a second file to
    // keep in step.
    image: 'https://hortval.com/og-hortval-indigo.png',
    colorMode: {
      defaultMode: 'light',
    },
    navbar: {
      title: 'Hortval',
      logo: {
        alt: 'Hortval Logo',
        src: 'img/logo-black.png',
        srcDark: 'img/logo-white.png',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'tutorialSidebar',
          position: 'left',
          label: 'Docs',
        },
        {
          type: 'docsVersionDropdown',
          position: 'right',
        },
        {
          href: 'https://hortval.com',
          label: 'Product site',
          position: 'right',
        },
        {
          href: 'https://github.com/hortval/hortval/releases',
          label: 'Download',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            {label: 'Quick Start', to: '/getting-started/installation'},
            {label: 'Configuration', to: '/configuration/overview'},
            {label: 'Full Example', to: '/reference/full-example'},
          ],
        },
        {
          title: 'Product',
          items: [
            {label: 'Official site', href: 'https://hortval.com'},
            {label: 'Plans & pricing', to: '/intro/plans'},
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Safe Pic Technologies. All rights reserved. Hortval® is a registered trademark of Safe Pic Technologies.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'yaml', 'powershell'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
