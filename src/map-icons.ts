import { divIcon } from 'leaflet';

function createPin(kind: 'vacancy' | 'user', selected = false) {
	const symbol = kind === 'vacancy'
		? '<rect x="11" y="15" width="18" height="13" rx="2"/><path d="M16 15v-3h8v3M11 20h18M18 20v3h4v-3"/>'
		: '<circle cx="20" cy="17" r="4"/><path d="M12 29v-2a8 8 0 0 1 16 0v2"/>';

	return divIcon({
		className: `map-pin map-pin--${kind}${selected ? ' map-pin--selected' : ''}`,
		html: `<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true"><path class="map-pin-shape" d="M20 50S2 32 2 21a18 18 0 1 1 36 0c0 11-18 29-18 29Z"/><g class="map-pin-symbol">${symbol}</g></svg>`,
		iconSize: [40, 52],
		iconAnchor: [20, 50],
		tooltipAnchor: [0, -46],
	});
}

export const vacancyPin = createPin('vacancy');
export const selectedVacancyPin = createPin('vacancy', true);
export const userPin = createPin('user');
