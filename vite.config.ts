import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';

// One HTML entry per case study: work/<slug>/index.html
const caseStudies = Object.fromEntries(
  readdirSync(resolve(import.meta.dirname, 'work')).map((slug) => [slug, resolve(import.meta.dirname, 'work', slug, 'index.html')]),
);

// On Vercel, /resume.pdf is api/resume.ts. Locally there are no functions, so serve the backup.
const useBackup: Connect.NextHandleFunction = (req, _res, next) => {
  if (req.url?.split('?')[0] === '/resume.pdf') req.url = '/resume-backup.pdf';
  next();
};
const localResume: Plugin = {
  name: 'local-resume',
  configureServer: (server) => void server.middlewares.use(useBackup),
  configurePreviewServer: (server) => void server.middlewares.use(useBackup),
};

export default defineConfig({
  plugins: [localResume],
  build: {
    target: 'es2022',
    // three.js is one lazy-loaded chunk (~140 kB gzip), fetched after first paint.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play', 'index.html'),
        secret: resolve(import.meta.dirname, 'secret', 'index.html'),
        sketches: resolve(import.meta.dirname, 'sketches', 'index.html'),
        ...caseStudies,
      },
    },
  },
});
