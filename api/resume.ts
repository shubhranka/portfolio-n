// Vercel Edge Function behind /resume.pdf (see the rewrite in vercel.json).
// Serves the résumé as a PDF exported live from Google Docs, so editing the doc
// updates the site. If that fails for any reason, it serves public/resume-backup.pdf.
//
// RESUME_DOC_ID is the part of the doc's link between /d/ and /edit. The doc must be
// shared as "Anyone with the link: Viewer".
declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: 'edge' };

const LIVE_SECONDS = 300; // how long a visitor may see the previous version
const BACKUP_SECONDS = 60; // retry Google soon after a failure
const TIMEOUT_MS = 10_000;

async function fetchPdf(url: string | URL): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.arrayBuffer();
  // A doc that isn't shared answers 200 with a sign-in page, so check the bytes.
  if (new TextDecoder().decode(body.slice(0, 5)) !== '%PDF-') throw new Error('not a PDF');
  return body;
}

const pdf = (body: ArrayBuffer, seconds: number, source: string) =>
  new Response(body, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': 'inline; filename="Shubhranka-Varma-Resume.pdf"',
      'cache-control': `public, max-age=0, s-maxage=${seconds}`,
      'x-resume-source': source,
    },
  });

export default async function handler(req: Request) {
  const id = process.env.RESUME_DOC_ID;
  if (id) {
    try {
      const url = `https://docs.google.com/document/d/${encodeURIComponent(id)}/export?format=pdf`;
      return pdf(await fetchPdf(url), LIVE_SECONDS, 'google-docs');
    } catch (err) {
      console.error('Résumé export failed, serving the backup:', err instanceof Error ? err.message : err);
    }
  }
  try {
    return pdf(await fetchPdf(new URL('/resume-backup.pdf', req.url)), BACKUP_SECONDS, 'backup');
  } catch {
    return new Response('The résumé is unavailable right now. Please try again in a minute.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}
