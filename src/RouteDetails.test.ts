import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RouteDetails } from './RouteDetails';
import { routes } from './data';

describe('route details', () => {
  it('shows the actual bus stops and source instead of saying its geometry is fictional', () => {
    const route = routes.find((item) => item.mode === 'bus')!;
    const html = renderToStaticMarkup(createElement(RouteDetails, { route }));
    for (const stop of route.stops!) expect(html).toContain(stop);
    expect(html).toContain(route.source.url);
    expect(html).toContain(route.source.fetchedAt.slice(0, 10));
    expect(html).toContain('Путь до остановки посадки');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('не учитывают дороги');
  });

  it('shows the saved car duration with its no-traffic disclaimer', () => {
    const route = routes.find((item) => item.mode === 'car')!;
    const html = renderToStaticMarkup(createElement(RouteDetails, { route }));
    expect(html).toContain(`≈ ${route.durationMinutes} мин`);
    expect(html).toContain('без пробок');
    expect(html).toContain('OSRM');
  });
});
