import type { APIRoute, GetStaticPaths } from 'astro';
import {
  loadCatalogBadges,
  renderBadgeSvg,
  type RepoBadge,
} from '../../../data/badges';

export const getStaticPaths: GetStaticPaths = async () => {
  const badges = await loadCatalogBadges(
    import.meta.env.ANS_SYNC_CATALOG === 'true',
  );
  return badges.map((badge) => ({
    params: { owner: badge.owner, repo: badge.repo },
    props: { badge },
  }));
};

export const GET: APIRoute = ({ props }) => {
  const { badge } = props as { badge: RepoBadge };
  return new Response(
    renderBadgeSvg({
      label: badge.label,
      value: badge.value,
      accent: badge.accent,
    }),
    {
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
      },
    },
  );
};
