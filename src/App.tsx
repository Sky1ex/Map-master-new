import { type ReactNode, useEffect, useId, useMemo, useState } from 'react';
import { SheetHandle } from './SheetHandle';
import { Marker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { City, Coordinates, TransportMode, Vacancy } from './data';
import { cities, locations, routes, vacancies } from './data';
import { getRouteForMode } from './data/selectors';
import { RouteDetails } from './RouteDetails';
import { VacancyList } from './VacancyList';
import { selectedVacancyPin, userPin, vacancyPin } from './map-icons';
import { SurveyEntry, SurveyResult } from './SurveyPanels';
import { useSurvey } from './useSurvey';
import { Bus, Car } from 'lucide-react';

	const allVacancyCoordinates: Coordinates[] = vacancies.map(({ coordinates }) => coordinates);
	const modeCopy: Record<TransportMode, { label: string; icon: ReactNode }> = {
	car: { label: 'Автомобиль', icon: <Car size={16} /> },
	bus: { label: 'Автобус', icon: <Bus size={16} /> },
};

function MapViewport({ center, zoom, route, vacancyPoints, maxVacancyZoom, panelKey }: { center: Coordinates; zoom: number; route?: Coordinates[]; vacancyPoints: Coordinates[]; maxVacancyZoom: number; panelKey: string }) {
	const map = useMap();
	useEffect(() => {
		const update = () => {
			const mapElement = map.getContainer();
			if (getComputedStyle(mapElement).visibility === 'hidden') return;
			map.invalidateSize({ pan: false });
			if (route?.length) {
				const mobile = window.matchMedia('(max-width: 700px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)').matches;
				const mapRect = mapElement.getBoundingClientRect();
				const sheet = document.querySelector('.vacancy-sheet')?.getBoundingClientRect();
				const bottom = mobile && sheet ? Math.max(40, mapRect.bottom - sheet.top + 16) : 35;
				const right = !mobile && sheet ? Math.max(35, mapRect.right - sheet.left + 20) : 25;
				const toolbar = document.querySelector('.city-bar')?.getBoundingClientRect();
				const top = Math.max(80, (toolbar?.bottom ?? mapRect.top) - mapRect.top + 65);
				map.fitBounds(route, { paddingTopLeft: [35, top], paddingBottomRight: [right, bottom], maxZoom: 16, animate: false });
			} else {
				if (vacancyPoints.length) map.fitBounds(vacancyPoints, { padding: [36, 36], maxZoom: maxVacancyZoom, animate: false });
					else map.setView(center, zoom, { animate: false });
			}
		};
		const observer = new ResizeObserver(update);
		observer.observe(map.getContainer());
		const panel = document.querySelector('.vacancy-sheet, .vacancy-list');
		if (panel) observer.observe(panel);
		const toolbar = document.querySelector('.city-bar');
		if (toolbar) observer.observe(toolbar);
		update();
		return () => observer.disconnect();
	}, [center, route, vacancyPoints, maxVacancyZoom, map, zoom, panelKey]);
	return null;
}

function CitySwitcher({ selectedCityId, onChange, disabled }: { selectedCityId: string; onChange: (city: City) => void; disabled: boolean }) {
	return (
		<div className="city-switcher" role="group" aria-label="Выберите город">
			{cities.map((city) => (
				<button key={city.id} className={city.id === selectedCityId ? 'city-tab city-tab--active' : 'city-tab'}
					onClick={() => onChange(city)} disabled={disabled} aria-pressed={city.id === selectedCityId}>
					{city.name}
				</button>
			))}
		</div>
	);
}

function VacancyMarker({ vacancy, selected, onClick, disabled }: { vacancy: Vacancy; selected: boolean; onClick: () => void; disabled: boolean }) {
	return (
		<Marker position={vacancy.coordinates} icon={selected ? selectedVacancyPin : vacancyPin}
			zIndexOffset={selected ? 200 : 0} title={vacancy.title} alt={`Вакансия: ${vacancy.title}`}
			keyboard={!disabled} interactive={!disabled} eventHandlers={disabled ? {} : { click: onClick }}>
			<Tooltip direction="top">{vacancy.title}</Tooltip>
		</Marker>
	);
}

function UserMarker({ coordinates }: { coordinates: Coordinates }) {
	return (
		<Marker position={coordinates} icon={userPin} title="Демо-точка отправления" alt="Демо-точка отправления" zIndexOffset={100}>
			<Tooltip direction="top">Демо-точка отправления</Tooltip>
		</Marker>
	);
}

function VacancySheet({ vacancy, mode, onModeChange, onClose, onSubmit, locked, busy, error }: {
	vacancy: Vacancy; mode: TransportMode; onModeChange: (mode: TransportMode) => void;
	onClose: () => void; onSubmit: () => void; locked: boolean; busy: boolean; error: string;
}) {
	const route = getRouteForMode(routes, vacancy.id, mode);
	const availableModes = (['car', 'bus'] as const).filter((transport) => getRouteForMode(routes, vacancy.id, transport));
	const [sheetState, setSheetState] = useState<'collapsed' | 'default' | 'full'>('default');
		const isFull = sheetState === 'full';
	const bodyId = useId();
	return (
		<section className={`vacancy-sheet vacancy-sheet--interactive vacancy-sheet--${sheetState}${isFull ? ' mobile-sheet--full' : ''}`} aria-label="Подробности вакансии"
			onKeyDown={(event) => {
				if (event.key === 'Escape' && sheetState !== 'default') { event.stopPropagation(); setSheetState('default'); }
			}}>
			<SheetHandle full={isFull} onChange={(up) => setSheetState((current) => {
				if (up) return current === 'collapsed' ? 'default' : 'full';
				return current === 'full' ? 'default' : 'collapsed';
			})} controls={bodyId} />
			<div className="vacancy-sheet-body" id={bodyId}>
				<div className="sheet-heading">
					<div><span className="eyebrow">{locked ? 'Ваш выбор' : 'Открытая позиция'}</span><h2 tabIndex={-1}>{vacancy.title}</h2></div>
					{!locked && <button className="icon-button" onClick={onClose} aria-label="Вернуться к списку вакансий">×</button>}
				</div>
				<div className="company-row">
					<span className="company-mark" aria-hidden="true">{vacancy.company.slice(0, 1)}</span>
					<div><strong>{vacancy.variant}</strong><span>{vacancy.address}</span><span>{vacancy.schedule}</span></div>
				</div>
				<div className="salary-row"><strong>{vacancy.salary}</strong><span>{vacancy.experience}</span></div>
				{availableModes.length > 0 && <div className="route-block">
					<div className="section-label">Как добраться</div>
					<div className="mode-switch" role="group" aria-label="Вид транспорта">
						{availableModes.map((item) => (
							<button key={item} className={mode === item ? 'mode-button mode-button--active' : 'mode-button'}
								onClick={() => onModeChange(item)} aria-pressed={mode === item} disabled={locked}>
								<span aria-hidden="true">{modeCopy[item].icon}</span>{modeCopy[item].label}
							</button>
						))}
					</div>
					{route && <RouteDetails route={route} />}
				</div>}
				<details className="description-details">
					<summary>О вакансии</summary><p>{vacancy.description}</p>
					<ul>{vacancy.requirements.map((item) => <li key={item}>{item}</li>)}</ul>
				</details>
				<div className="choice-action">
					<p className="choice-note">{locked ? 'Выбор сохранён на телефоне. Ожидаем подтверждение записи в таблице.' : 'Можно выбрать только одну вакансию. После отправки изменить ответ нельзя.'}</p>
					{error && <p className="survey-error" role="alert">{error}</p>}
					<button className="primary-button choice-submit" onClick={onSubmit} disabled={busy} aria-busy={busy}>
						{busy ? 'Проверяем запись…' : locked ? 'Проверить запись' : 'Выбрать вакансию'}
					</button>
				</div>
			</div>
		</section>
	);
}

export function App() {
	const survey = useSurvey();
	const [browsingCity, setBrowsingCity] = useState(cities[0]);
	const [browsingVacancy, setBrowsingVacancy] = useState<Vacancy | null>(null);
	const [mode, setMode] = useState<TransportMode>('car');
	const [vacancyListOpen, setVacancyListOpen] = useState(false);
	const [mapScope, setMapScope] = useState<'all' | 'city'>('city');
	const locked = !!survey.state?.choice;
	const lockedVacancy = survey.state?.choice ? vacancies.find((vacancy) => vacancy.id === survey.state!.choice!.vacancyId)! : null;
	const selectedVacancy = lockedVacancy ?? browsingVacancy;
	const selectedCity = lockedVacancy ? cities.find((city) => city.id === lockedVacancy.cityId)! : browsingCity;
	const selectedMode = survey.state?.choice?.mode ?? mode;
	const userLocation = locations.find((location) => location.cityId === selectedCity.id);
	const cityVacancyCoordinates = useMemo(
		() => vacancies.filter((vacancy) => vacancy.cityId === selectedCity.id).map(({ coordinates }) => coordinates),
		[selectedCity.id],
	);
	const mapVacancyPoints = mapScope === 'city' ? cityVacancyCoordinates : allVacancyCoordinates;
	const selectedRoute = selectedVacancy ? getRouteForMode(routes, selectedVacancy.id, selectedMode) : undefined;
	const routeBoundsPoints = useMemo(() => selectedRoute?.geometrySegments?.flat() ?? selectedRoute?.geometry, [selectedRoute]);

	const closeVacancy = () => { if (!locked) setBrowsingVacancy(null); };
	useEffect(() => {
		if (selectedVacancy) document.querySelector<HTMLElement>('.vacancy-sheet h2')?.focus({ preventScroll: true });
	}, [selectedVacancy?.id, survey.state?.receipt]);
	useEffect(() => {
		if (!selectedVacancy || locked) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setBrowsingVacancy(null);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [selectedVacancy, locked]);

	if (survey.fatal) return <main className="survey-entry"><section className="survey-welcome"><h1>Не удалось открыть опрос</h1><p className="survey-error" role="alert">{survey.fatal}</p></section></main>;
	if (!survey.state) return <SurveyEntry onSubmit={survey.enter} error={survey.error} />;

	const selectCity = (city: City) => {
		if (locked) return;
		setBrowsingCity(city); setBrowsingVacancy(null); setMode('car'); setMapScope('city');
	};
	const selectVacancy = (vacancy: Vacancy) => {
		if (locked) return;
		setBrowsingVacancy(vacancy); setMode('car'); setVacancyListOpen(false);
	};
	return (
		<main className={`app-shell${selectedVacancy ? ' app-shell--details' : ''}`}>
			<section className="city-bar"><CitySwitcher selectedCityId={selectedCity.id} onChange={selectCity} disabled={locked} /></section>
			<section className="map-frame" aria-label={`Карта вакансий: ${selectedCity.name}`}>
				<MapContainer center={selectedCity.center} zoom={selectedCity.defaultZoom} zoomControl={false} className="map" attributionControl={false}>
					<TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
					<MapViewport center={selectedCity.center} zoom={selectedCity.defaultZoom} route={routeBoundsPoints} vacancyPoints={mapVacancyPoints} maxVacancyZoom={mapScope === 'city' ? selectedCity.defaultZoom : 6}
						panelKey={`${!!selectedVacancy}-${vacancyListOpen}-${!!survey.state.receipt}`} />
					{userLocation && <UserMarker coordinates={userLocation.coordinates} />}
					{vacancies.map((vacancy) => <VacancyMarker key={vacancy.id} vacancy={vacancy} selected={vacancy.id === selectedVacancy?.id} disabled={locked} onClick={() => selectVacancy(vacancy)} />)}
					{selectedRoute && !!routeBoundsPoints?.length && <Polyline positions={selectedRoute.geometrySegments ?? selectedRoute.geometry} pathOptions={{ color: selectedMode === 'car' ? '#3478f6' : '#f07167', weight: 6, opacity: 0.9, lineCap: 'round' }} />}
				</MapContainer>
				<div className="map-controls" aria-hidden="true">{userLocation && <span className="map-key"><i className="key-user" />Старт (демо)</span>}<span className="map-key"><i className="key-vacancy" />Вакансия</span></div>
				{!selectedVacancy && <VacancyList vacancies={vacancies} selectedVacancyId={undefined} open={vacancyListOpen}
					onToggle={() => setVacancyListOpen((open) => !open)} onSelect={selectVacancy} />}
			</section>
			{selectedVacancy && (survey.state.receipt
				? <SurveyResult state={survey.state} vacancy={selectedVacancy} cityName={selectedCity.name} route={selectedRoute} />
				: <VacancySheet key={selectedVacancy.id} vacancy={selectedVacancy} mode={selectedMode} onModeChange={setMode} onClose={closeVacancy}
					locked={locked} busy={survey.busy} error={survey.error} onSubmit={() => void survey.submit({ vacancyId: selectedVacancy.id, mode: selectedRoute?.mode ?? null })} />)}
		</main>
	);
}
