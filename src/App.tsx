import { useEffect, useMemo, useState } from 'react';
import {
	Marker,
	MapContainer,
	Polyline,
	TileLayer,
	Tooltip,
	useMap,
} from 'react-leaflet';
import type { City, Coordinates, TransportMode, Vacancy } from './data';
import { cities, locations, routes, vacancies } from './data';
import { getCityVacancies, getRouteForMode } from './data/selectors';
import { RouteDetails } from './RouteDetails';
import { VacancyList } from './VacancyList';
import { selectedVacancyPin, userPin, vacancyPin } from './map-icons';

const modeCopy: Record<TransportMode, { label: string; icon: string }> = {
	car: { label: 'Автомобиль', icon: '↗' },
	bus: { label: 'Автобус', icon: '▣' },
};

function MapViewport({ center, zoom, route }: { center: Coordinates; zoom: number; route?: Coordinates[] }) {
	const map = useMap();

	useEffect(() => {
		const update = () => {
			map.invalidateSize({ pan: false });
			if (route?.length) {
				const mobile = window.matchMedia('(max-width: 700px)').matches;
				const mapRect = map.getContainer().getBoundingClientRect();
				const sheet = document.querySelector('.vacancy-sheet')?.getBoundingClientRect();
				const bottom = mobile && sheet ? Math.max(40, mapRect.bottom - sheet.top + 16) : 35;
				const right = !mobile && sheet ? Math.max(35, mapRect.right - sheet.left + 20) : 25;
				const toolbar = document.querySelector('.city-bar')?.getBoundingClientRect();
				const top = Math.max(80, (toolbar?.bottom ?? mapRect.top) - mapRect.top + 65);
				map.fitBounds(route, { paddingTopLeft: [35, top], paddingBottomRight: [right, bottom], maxZoom: 16, animate: false });
			} else {
				map.setView(center, zoom, { animate: false });
			}
		};
		const observer = new ResizeObserver(update);
		observer.observe(map.getContainer());
		const sheet = document.querySelector('.vacancy-sheet');
		if (sheet) observer.observe(sheet);
		const toolbar = document.querySelector('.city-bar');
		if (toolbar) observer.observe(toolbar);
		update();
		return () => observer.disconnect();
	}, [center, route, map, zoom]);

	return null;
}

function CitySwitcher({ selectedCityId, onChange }: { selectedCityId: string; onChange: (city: City) => void }) {
	return (
		<div className="city-switcher" role="tablist" aria-label="Выберите город">
			{cities.map((city) => (
				<button
					key={city.id}
					className={city.id === selectedCityId ? 'city-tab city-tab--active' : 'city-tab'}
					onClick={() => onChange(city)}
					role="tab"
					aria-selected={city.id === selectedCityId}
				>
					{city.name}
				</button>
			))}
		</div>
	);
}

function VacancyMarker({ vacancy, selected, onClick }: { vacancy: Vacancy; selected: boolean; onClick: () => void }) {
	return (
		<Marker
			position={vacancy.coordinates}
			icon={selected ? selectedVacancyPin : vacancyPin}
			zIndexOffset={selected ? 200 : 0}
			title={vacancy.title}
			alt={`Вакансия: ${vacancy.title}`}
			eventHandlers={{ click: onClick }}
		>
			<Tooltip direction="top">{vacancy.title}</Tooltip>
		</Marker>
	);
}

function UserMarker({ coordinates }: { coordinates: Coordinates }) {
	return (
		<Marker position={coordinates} icon={userPin} title="Вы здесь" alt="Ваше местоположение" zIndexOffset={100}>
			<Tooltip direction="top">Вы здесь</Tooltip>
		</Marker>
	);
}

function RouteLegend({ mode, route }: { mode: TransportMode; route?: ReturnType<typeof getRouteForMode> }) {
	if (!route) return null;
	return (
		<div className={`route-summary route-summary--${mode}`}>
			<span className="route-line" aria-hidden="true" />
			<span>{modeCopy[mode].label}</span>
			<strong>{route.durationMinutes} мин</strong>
			{route.distanceKm && <small>{route.distanceKm.toFixed(1)} км</small>}
		</div>
	);
}

function VacancySheet({
	vacancy,
	mode,
	onModeChange,
	onClose,
}: {
	vacancy: Vacancy;
	mode: TransportMode;
	onModeChange: (mode: TransportMode) => void;
	onClose: () => void;
}) {
	const route = getRouteForMode(routes, vacancy.id, mode);

	return (
		<section className="vacancy-sheet" aria-label="Подробности вакансии">
			<div className="sheet-grabber" aria-hidden="true" />
			<div className="sheet-heading">
				<div>
					<span className="eyebrow">Открытая позиция</span>
					<h2>{vacancy.title}</h2>
				</div>
				<button className="icon-button" onClick={onClose} aria-label="Закрыть карточку вакансии">×</button>
			</div>

			<div className="company-row">
				<span className="company-mark">{vacancy.company.slice(0, 1)}</span>
				<div>
					<strong>{vacancy.company}</strong>
					<span>{vacancy.address}</span>
				</div>
			</div>

			<div className="salary-row">
				<strong>{vacancy.salary}</strong>
				<span>{vacancy.experience}</span>
			</div>

			<div className="route-block">
				<div className="section-label">Как добраться</div>
				<div className="mode-switch" role="tablist" aria-label="Вид транспорта">
					{(['car', 'bus'] as TransportMode[]).map((item) => (
						<button
							key={item}
							className={mode === item ? 'mode-button mode-button--active' : 'mode-button'}
							onClick={() => onModeChange(item)}
							role="tab"
							aria-selected={mode === item}
						>
							<span>{modeCopy[item].icon}</span>{modeCopy[item].label}
						</button>
					))}
				</div>
				{route && <RouteDetails route={route} />}
			</div>

			<details className="description-details">
				<summary>О вакансии</summary>
				<p>{vacancy.description}</p>
				<ul>{vacancy.requirements.map((item) => <li key={item}>{item}</li>)}</ul>
			</details>

			<button className="primary-button" onClick={() => window.alert('Отклик доступен в полной версии демо')}>Выбрать</button>
		</section>
	);
}

export function App() {
	const [selectedCity, setSelectedCity] = useState(cities[0]);
	const [selectedVacancy, setSelectedVacancy] = useState<Vacancy | null>(null);
	const [mode, setMode] = useState<TransportMode>('car');
	const [vacancyListOpen, setVacancyListOpen] = useState(false);

	const userLocation = locations.find((location) => location.cityId === selectedCity.id)!;
	const cityVacancies = useMemo(() => getCityVacancies(vacancies, selectedCity.id), [selectedCity.id]);
	const selectedRoute = selectedVacancy ? getRouteForMode(routes, selectedVacancy.id, mode) : undefined;

	const selectCity = (city: City) => {
		setSelectedCity(city);
		setSelectedVacancy(null);
		setMode('car');
	};

	const selectVacancy = (vacancy: Vacancy) => {
		setSelectedVacancy(vacancy);
		setMode('car');
		setVacancyListOpen(false);
	};

	return (
		<main className="app-shell">

			<section className="city-bar">
				<CitySwitcher selectedCityId={selectedCity.id} onChange={selectCity} />
			</section>

			<section className="map-frame" aria-label={`Карта вакансий: ${selectedCity.name}`}>
				<MapContainer center={selectedCity.center} zoom={selectedCity.defaultZoom} zoomControl={false} className="map" attributionControl={false}>
					<TileLayer
						attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
						url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
					/>
					<MapViewport center={selectedCity.center} zoom={selectedCity.defaultZoom} route={selectedRoute?.geometry} />
					<UserMarker coordinates={userLocation.coordinates} />
					{cityVacancies.map((vacancy) => (
						<VacancyMarker
							key={vacancy.id}
							vacancy={vacancy}
							selected={vacancy.id === selectedVacancy?.id}
							onClick={() => selectVacancy(vacancy)}
						/>
					))}
					{selectedRoute && (
						<Polyline
							positions={selectedRoute.geometry}
							pathOptions={{ color: mode === 'car' ? '#3478f6' : '#f07167', weight: 6, opacity: 0.9, lineCap: 'round' }}
						/>
					)}
				</MapContainer>
				<div className="map-controls" aria-hidden="true">
					<span className="map-key"><i className="key-user" />Вы здесь</span>
					<span className="map-key"><i className="key-vacancy" />Вакансия</span>
				</div>
				<VacancyList
						cityName={selectedCity.name}
						vacancies={cityVacancies}
						selectedVacancyId={selectedVacancy?.id}
						open={vacancyListOpen}
						onToggle={() => setVacancyListOpen((open) => !open)}
						onSelect={selectVacancy}
					/>
			</section>

			{selectedVacancy && (
				<VacancySheet vacancy={selectedVacancy} mode={mode} onModeChange={setMode} onClose={() => setSelectedVacancy(null)} />
			)}
		</main>
	);
}
