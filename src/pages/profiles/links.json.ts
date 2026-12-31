import type { APIRoute } from 'astro';
import {
  buildProfileLinksExport,
  implementationProfiles,
} from '../../data/profiles';
import { url } from '../../data/site';

export const GET: APIRoute = ({ site }) => {
  const payload = buildProfileLinksExport(
    implementationProfiles,
    (path) => new URL(url(path), site).href,
  );
  return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
