"""Audit selected bus edge directions against saved OSM way tags."""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
root = Path(__file__).resolve().parent.parent
snapshot = json.loads((root / 'src/data/street-routes.json').read_text(encoding='utf-8'))
for route in snapshot['routes']:
    if route['mode'] != 'bus':
        continue
    tree = ET.parse(root / route['source']['sourceFile'])
    path = list(zip(route['source']['nodeIds'], route['source']['nodeIds'][1:]))
    conflicts = []
    for way in tree.findall('way'):
        tags = {t.attrib['k']: t.attrib['v'] for t in way.findall('tag')}
        refs = [n.attrib['ref'] for n in way.findall('nd')]
        forward = set(zip(refs, refs[1:]))
        backward = {(b, a) for a, b in forward}
        one = tags.get('oneway:bus', tags.get('oneway:psv', tags.get('oneway', 'no')))
        illegal = backward if one in ('yes', '1', 'true') else forward if one == '-1' else set()
        if illegal.intersection(path):
            conflicts.append((way.attrib['id'], tags.get('name'), one, tags.get('bus:lanes:backward'), tags.get('lanes:psv:backward')))
    print(route['id'], 'oneway conflicts:', conflicts)
