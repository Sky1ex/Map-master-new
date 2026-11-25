import sys
sys.stdout.reconfigure(encoding='utf-8')
import json
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

root = Path(__file__).resolve().parent.parent / 'data-sources'
root.mkdir(exist_ok=True)
for city, bbox in [('kirov', '49.658,58.598,49.688,58.614'), ('moscow', '37.615,55.748,37.623,55.754'), ('kazan', '49.12,55.786,49.13,55.793')]:
    path = root / f'{city}-area.osm'
    if not path.exists():
        request = urllib.request.Request('https://www.openstreetmap.org/api/0.6/map?bbox=' + bbox, headers={'User-Agent': 'VacancyMapDemo/1.0 research'})
        with urllib.request.urlopen(request, timeout=60) as response:
            path.write_bytes(response.read())
    tree = ET.parse(path)
    for rel in tree.findall('relation'):
        tags = {t.attrib['k']: t.attrib['v'] for t in rel.findall('tag')}
        if tags.get('route') == 'bus':
            print(city, rel.attrib['id'], json.dumps(tags, ensure_ascii=False))
