import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RouteDetails } from './RouteDetails';
import { routes } from './data';

describe('route details', () => {
  it('shows the saved bus stops and calculated travel time', () => {
    const route = routes.find((item) => item.mode === 'bus')!;
    const html = renderToStaticMarkup(createElement(RouteDetails, { route }));
    for (const stop of route.stops!) expect(html).toContain(stop);
    expect(html).toContain(`≈ ${route.durationMinutes} мин`);
    expect(html).not.toContain('undefined');
  });

  it('shows the saved car duration', () => {
    const route = routes.find((item) => item.mode === 'car')!;
    const html = renderToStaticMarkup(createElement(RouteDetails, { route }));
    expect(html).toContain(`≈ ${route.durationMinutes} мин`);
    expect(html).toContain(route.summary);
  });
});
