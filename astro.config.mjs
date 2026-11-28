import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// lastmod reflects a real source date per page, not a build-time timestamp.
const root = process.cwd();
const stats = JSON.parse(readFileSync(resolve(root, 'src/data/generated/github-stats.json'), 'utf8'));
const fallback = new Date(`${stats.last_verified}T00:00:00Z`);

const projectDates = {};
const projectsSource = readFileSync(resolve(root, 'src/data/projects.ts'), 'utf8');
for (const block of projectsSource.split(/\n  \{\n/).slice(1)) {
  const slug = block.match(/slug: '([^']+)'/)?.[1];
  const verified = block.match(/lastVerified: '(\d{4}-\d\d-\d\d)'/)?.[1];
  if (slug && verified) projectDates[slug] = verified;
}

const articleDates = {};
for (const file of readdirSync(resolve(root, 'src/content/articles'))) {
  if (!file.endsWith('.md')) continue;
  const text = readFileSync(resolve(root, 'src/content/articles', file), 'utf8');
  const date = text.match(/^date:\s*(\d{4}-\d\d-\d\d)/m)?.[1];
  if (date) articleDates[file.replace(/\.md$/, '')] = date;
}

const toDate = (value) => {
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? fallback : d;
};

export default defineConfig({
  site: 'https://zhubao315.github.io',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        const noindexPaths = ['/tags/', '/categories/', '/archives/', '/2022/'];
        return !page.includes('/404') && !noindexPaths.some((prefix) => pathname.startsWith(prefix));
      },
      serialize: (item) => {
        const pathname = new URL(item.url).pathname;
        const work = pathname.match(/^\/work\/([^/]+)\/$/);
        const article = pathname.match(/^\/articles\/([^/]+)\/$/);
        const sourceDate =
          (work && projectDates[work[1]]) ||
          (article && articleDates[article[1]]) ||
          stats.last_verified;
        return { ...item, lastmod: toDate(sourceDate) };
      },
    }),
  ],
  vite: {
    build: {
      cssMinify: 'lightningcss',
    },
  },
});
