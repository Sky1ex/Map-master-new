"""One-time OSRM snapshot for existing demonstration points; not used by the app."""
import json
import time
import urllib.request
from pathlib import Path

points = {
    'kirov': ((58.6036, 49.668), [(58.608, 49.678), (58.6049, 49.682), (58.5968, 49.671)]),
    'moscow': ((55.7443, 37.6176), [(55.751, 37.628), (55.758, 37.641), (55.731, 37.626)]),
    'kazan': ((55.7939, 49.1221), [(55.788, 49.132), (55.788, 49.106), (55.778, 49.131)]),
}
result = []
for city, (start, destinations) in points.items():
    for i, dest in enumerate(destinations, 1):
        coordinates = f'{start[1]},{start[0]};{dest[1]},{dest[0]}'
        url = f'https://router.project-osrm.org/route/v1/driving/{coordinates}?overview=full&geometries=geojson'
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'VacancyMapDemo/1.0'}), timeout=30) as response:
            data = json.load(response)
        if data['code'] != 'Ok':
            raise RuntimeError(data)
        route = data['routes'][0]
        result.append({'vacancyId': f'{city}-vacancy-{i}', 'geometry': [[lat, lon] for lon, lat in route['geometry']['coordinates']], 'durationMinutes': max(1, round(route['duration'] / 60)), 'distanceKm': round(route['distance'] / 1000, 1)})
        time.sleep(1)
Path(__file__).resolve().parent.parent.joinpath('src/data/car-routes.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
