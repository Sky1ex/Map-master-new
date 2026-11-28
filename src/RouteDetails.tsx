import type { Route } from './data';

export function RouteDetails({ route }: { route: Route }) {
	return (
		<>
			<div className="route-detail">
				<div>
					<strong>{route.durationMinutes === undefined ? route.summary : `≈ ${route.durationMinutes} мин${route.distanceKm === undefined ? '' : ` · ${route.distanceKm.toFixed(1)} км`}`}</strong>
					{route.durationMinutes !== undefined && <span>{route.summary}</span>}
				</div>
				<span className={`route-dot route-dot--${route.mode}`} aria-hidden="true" />
			</div>
			{route.stops && (
				<details className="route-stops">
					<summary>{route.stops[0]} → {route.stops.at(-1)} · {route.stops.length - 1} перегонов</summary>
					<ol>{route.stops.map((stop, index) => <li key={`${index}-${stop}`}>{stop}</li>)}</ol>
				</details>
			)}
			{/* <p className="demo-notice">
				{route.durationNote}{' '}
				Источник: <a href={route.source.url} target="_blank" rel="noreferrer">{route.source.name}</a>.
				{' '}Снимок: {route.source.fetchedAt.slice(0, 10)}. {route.source.attribution}.
			</p> */}
		</>
	);
}
