"""Generate static street paths. Run from a trusted directory with Python -I.

Inputs: saved OSM relation/full XML; OSRM route responses. Never fill a gap
between different OSM ways. Client has no dependency on these services.
"""
import json
import math
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def ordered_chains(ways):
    chains = []
    for index, original in enumerate(ways):
        nodes = list(original)
        if len(nodes) < 2:
            continue
        if not chains:
            following = ways[index + 1] if index + 1 < len(ways) else []
            if following and nodes[0] in (following[0], following[-1]) and nodes[-1] not in (following[0], following[-1]):
                nodes.reverse()
            chains.append(nodes)
        elif chains[-1][-1] == nodes[0]:
            chains[-1].extend(nodes[1:])
        elif chains[-1][-1] == nodes[-1]:
            chains[-1].extend(nodes[-2::-1])
        else:
            chains.append(nodes)
    return chains


def distance(a, b):
    return math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 111195 * math.cos(math.radians((a[0] + b[0]) / 2)))


def tags(element):
    return {tag.attrib['k']: tag.attrib['v'] for tag in element.findall('tag')}


def fetch(url, cache_file):
    if not cache_file.exists():
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={'User-Agent': 'VacancyMapDemo/1.0 (static route preparation)'})
        with urllib.request.urlopen(request, timeout=60) as response:
            cache_file.write_bytes(response.read())
        time.sleep(1)
    return cache_file.read_bytes()


CONFIG = [
    {'cityId': 'kirov', 'relationId': 2324931, 'origin': '443412018', 'destinations': ['443412019', '443412021', '443412024']},
    {'cityId': 'moscow', 'relationId': 3132034, 'origin': '1487452417', 'destinations': ['9457744059', '5166348219', '1487452439']},
    {'cityId': 'kazan', 'relationId': 3409549, 'origin': '9009726731', 'destinations': ['8982780506', '8982780504', '6343749551']},
]


def extract_bus(config):
    relation_id = config['relationId']
    # Existing research downloads are kept separate from executable scripts.
    legacy_file = ROOT / 'data-sources' / f"{config['cityId']}-bus-{relation_id}.osm"
    source_file = legacy_file if legacy_file.exists() else ROOT / 'data-sources' / f'osm-{relation_id}' / 'relation.osm'
    api_url = f'https://www.openstreetmap.org/api/0.6/relation/{relation_id}/full'
    tree = ET.fromstring(fetch(api_url, source_file))
    nodes = {node.attrib['id']: node for node in tree.findall('node')}
    ways = {way.attrib['id']: way for way in tree.findall('way')}
    relation = tree.find(f"relation[@id='{relation_id}']")
    relation_tags = tags(relation)
    if relation_tags.get('route') != 'bus' or relation_tags.get('type') != 'route':
        raise ValueError('Not a bus route relation')
    members = relation.findall('member')
    route_ways = [ways[m.attrib['ref']] for m in members if m.attrib['type'] == 'way' and not m.attrib.get('role', '').startswith('platform')]
    chains = ordered_chains([[n.attrib['ref'] for n in way.findall('nd')] for way in route_ways])
    coords = {ref: [float(node.attrib['lat']), float(node.attrib['lon'])] for ref, node in nodes.items()}
    stop_members = [m for m in members if m.attrib['type'] == 'node' and m.attrib.get('role', '').startswith(('stop', 'platform'))]
    ref_order = [m.attrib['ref'] for m in stop_members]
    if not all(ref in ref_order for ref in [config['origin'], *config['destinations']]):
        raise ValueError('Selected point is not a stop member')
    if [ref_order.index(ref) for ref in [config['origin'], *config['destinations']]] != sorted(ref_order.index(ref) for ref in [config['origin'], *config['destinations']]):
        raise ValueError('Wrong stop direction')
    # Pick a connected source component containing all selected stop areas.
    for chain in [oriented for component in chains for oriented in (component, component[::-1])]:
        positions = [min(range(len(chain)), key=lambda i: distance(coords[chain[i]], coords[ref])) for ref in [config['origin'], *config['destinations']]]
        offsets = [distance(coords[chain[pos]], coords[ref]) for pos, ref in zip(positions, [config['origin'], *config['destinations']])]
        if max(offsets) < 60 and positions == sorted(set(positions)):
            break
    else:
        raise ValueError(f"No connected directional bus path for {config['cityId']}")
    origin_index = positions[0]
    origin = {'coordinates': coords[chain[origin_index]], 'label': 'У остановки «' + tags(nodes[config['origin']]).get('name', '') + '»'}
    result = []
    for number, (destination_ref, end_index) in enumerate(zip(config['destinations'], positions[1:]), 1):
        path = chain[origin_index:end_index + 1]
        geometry = [coords[ref] for ref in path]
        length_m = sum(distance(a, b) for a, b in zip(geometry, geometry[1:]))
        stop_names = []
        for member in stop_members:
            ref = member.attrib['ref']
            # Restrict stops to source member order, then to selected path range.
            if ref_order.index(config['origin']) <= ref_order.index(ref) <= ref_order.index(destination_ref):
                name = tags(nodes[ref]).get('name', '')
                if name and (not stop_names or name != stop_names[-1]):
                    stop_names.append(name)
        estimate = max(1, math.ceil(length_m / 1000 / 20 * 60 + max(0, len(stop_names) - 1) * 0.5 + 5))
        source = {
            'name': 'OpenStreetMap', 'url': f'https://www.openstreetmap.org/relation/{relation_id}',
            'apiUrl': api_url, 'relationId': relation_id, 'relationVersion': int(relation.attrib['version']),
            'relationTimestamp': relation.attrib['timestamp'],
            'fetchedAt': datetime.fromtimestamp(source_file.stat().st_mtime, timezone.utc).isoformat(),
            'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors',
            'sourceFile': str(source_file.relative_to(ROOT)).replace('\\', '/'),
            'nodeIds': path,
        }
        result.append({
            'id': f"{config['cityId']}-vacancy-{number}-bus", 'vacancyId': f"{config['cityId']}-vacancy-{number}",
            'mode': 'bus', 'busRef': relation_tags['ref'], 'durationMinutes': estimate,
            'distanceKm': round(length_m / 1000, 2), 'summary': 'Автобус №' + relation_tags['ref'],
            'geometry': geometry, 'stops': stop_names, 'source': source,
            'durationNote': 'Оценка: средняя скорость 20 км/ч, 30 с на остановку и 5 мин ожидания; без расписания и пробок.',
        })
    return origin, result


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    snapshot = {'locations': [], 'destinations': [], 'routes': []}
    for config in CONFIG:
        origin, bus_routes = extract_bus(config)
        snapshot['locations'].append({'cityId': config['cityId'], **origin})
        for bus in bus_routes:
            destination = bus['geometry'][-1]
            snapshot['destinations'].append({'vacancyId': bus['vacancyId'], 'coordinates': destination, 'stopName': bus['stops'][-1]})
            route_coordinates = f"{origin['coordinates'][1]},{origin['coordinates'][0]};{destination[1]},{destination[0]}"
            url = f'https://router.project-osrm.org/route/v1/driving/{route_coordinates}?overview=full&geometries=geojson&steps=true&radiuses=50;50'
            car_file = ROOT / 'data-sources' / f"osrm-{bus['vacancyId']}" / 'response.json'
            data = json.loads(fetch(url, car_file))
            if data.get('code') != 'Ok':
                raise ValueError(data)
            route = data['routes'][0]
            geometry = [[lat, lon] for lon, lat in route['geometry']['coordinates']]
            if distance(geometry[0], origin['coordinates']) > 60 or distance(geometry[-1], destination) > 60:
                raise ValueError('OSRM snapped too far away')
            roads = list(dict.fromkeys(step.get('name') for leg in route['legs'] for step in leg['steps'] if step.get('name')))
            car = {
                'id': bus['vacancyId'] + '-car', 'vacancyId': bus['vacancyId'], 'mode': 'car',
                'durationMinutes': max(1, math.ceil(route['duration'] / 60)), 'distanceKm': round(route['distance'] / 1000, 2),
                'summary': ' → '.join(roads[:4]) or 'По дорожной сети OpenStreetMap', 'geometry': geometry,
                'durationNote': 'Расчёт OSRM без пробок; время сохранено при подготовке демонстрации.',
                'source': {'name': 'OSRM / OpenStreetMap', 'url': url, 'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors', 'fetchedAt': datetime.fromtimestamp(car_file.stat().st_mtime, timezone.utc).isoformat()},
            }
            snapshot['routes'].extend([car, bus])
            print(bus['vacancyId'], len(car['geometry']), 'car points;', len(bus['geometry']), 'bus points;', bus['stops'])
    output = ROOT / 'src/data/street-routes.json'
    output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
