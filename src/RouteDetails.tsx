import type { Route } from './data';

export function RouteDetails({ route }: { route: Route }) {
	return (
		<>
			<div className="route-detail">
				<div>
					<strong>{`≈ ${route.durationMinutes} мин`} · {route.distanceKm?.toFixed(1)} км</strong>
					<span>{route.summary}</span>
				</div>
				<span className={`route-dot route-dot--${route.mode}`} aria-hidden="true" />
			</div>
			{route.stops && (
				<details className="route-stops">
					<summary>{route.stops[0]} → {route.stops.at(-1)} · {route.stops.length - 1} перегонов</summary>
					<ol>{route.stops.map((stop, index) => <li key={`${index}-${stop}`}>{stop}</li>)}</ol>
				</details>
			)}
			<p className="demo-notice">
				{/* Геометрия: <a href={route.source.url} target="_blank" rel="noreferrer">{route.source.name}</a>.
				{' '}Снимок: {route.source.fetchedAt.slice(0, 10)}. © OpenStreetMap contributors, ODbL.
				{' '}Точки демо-офисов заданы у остановок; пеший подход к реальному зданию не рассчитывается.
				{route.mode === 'car' && ' Начало и конец автопути привязаны к дороге и могут отличаться от маркеров (до 60 м).'} */}
			</p>
		</>
	);
}
