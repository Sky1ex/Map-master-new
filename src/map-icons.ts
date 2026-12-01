import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BriefcaseBusiness, type LucideIcon, UserRound } from 'lucide-react';
import { divIcon } from 'leaflet';

function renderSymbol(Icon: LucideIcon) {
	return renderToStaticMarkup(createElement(Icon, {
		className: 'map-pin-symbol', x: 10, y: 11, width: 20, height: 20, strokeWidth: 2.25,
	}));
}

function createPin(kind: 'vacancy' | 'user', selected = false) {
	const symbol = renderSymbol(kind === 'vacancy' ? BriefcaseBusiness : UserRound);
	return divIcon({
		className: `map-pin map-pin--${kind}${selected ? ' map-pin--selected' : ''}`,
		html: `<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true"><path class="map-pin-shape" d="M20 50S2 32 2 21a18 18 0 1 1 36 0c0 11-18 29-18 29Z"/>${symbol}</svg>`,
		iconSize: [40, 52],
		iconAnchor: [20, 50],
		tooltipAnchor: [0, -46],
	});
}

export const vacancyPin = createPin('vacancy');
export const selectedVacancyPin = createPin('vacancy', true);
export const userPin = createPin('user');
