import { defineConfig, envField } from 'astro/config';
import agentDocs from './integrations/agent-docs.mjs';
import headingLinks from './integrations/heading-links.mjs';

const site = new URL(process.env.SITE_URL || 'https://ansinfo.ai/');
const base = site.pathname.replace(/\/$/, '');
const analyticsId = process.env.SITE_ANALYTICS_ID;
if (analyticsId && !/^[a-z0-9-]+$/i.test(analyticsId)) {
  throw new Error(
    `SITE_ANALYTICS_ID must be a GoatCounter site code, received "${analyticsId}"`,
  );
}

export default defineConfig({
  site: site.origin,
  base: site.pathname,
  output: 'static',
  trailingSlash: 'always',
  // Order matters: the Markdown copies are written before headings become links.
  integrations: [agentDocs(), headingLinks()],
  redirects: {
    '/frameworks': `${base}/ecosystem/`,
    '/contact': `${base}/community/`,
    '/for-business': `${base}/about/#use-cases`,
  },
  env: {
    schema: {
      SITE_ANALYTICS_ID: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
      }),
    },
  },
});
