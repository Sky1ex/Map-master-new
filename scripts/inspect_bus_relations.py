"""Inspect downloaded bus relations. Data is stored apart from executable scripts."""
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')
cache = Path(__file__).resolve().parent.parent / 'data-sources'
cache.mkdir(exist_ok=True)
for city, relation in [('kirov', 2324931), ('moscow', 3132034), ('kazan', 3409549)]:
    file = cache / f'{city}-bus-{relation}.osm'
    if not file.exists():
        request = urllib.request.Request(f'https://www.openstreetmap.org/api/0.6/relation/{relation}/full', headers={'User-Agent': 'VacancyMapDemo/1.0'})
        with urllib.request.urlopen(request, timeout=60) as response:
            file.write_bytes(response.read())
    tree = ET.parse(file)
    nodes = {n.attrib['id']: n for n in tree.findall('node')}
    rel = tree.find(f"relation[@id='{relation}']")
    print(city, relation, len(nodes), len(tree.findall('way')))
    print(json.dumps({t.attrib['k']: t.attrib['v'] for t in rel.findall('tag')}, ensure_ascii=False))
    for member in rel.findall('member'):
        if member.attrib['type'] == 'node':
            node = nodes[member.attrib['ref']]
            tags = {t.attrib['k']: t.attrib['v'] for t in node.findall('tag')}
            print(member.attrib['role'], member.attrib['ref'], node.attrib['lat'], node.attrib['lon'], tags.get('name', ''), tags.get('public_transport', ''))
