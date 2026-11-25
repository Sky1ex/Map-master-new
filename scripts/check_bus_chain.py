import sys
import xml.etree.ElementTree as ET
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
for file in Path('D:/WorkDir/Map/data-sources').glob('*-bus-*.osm'):
    tree = ET.parse(file)
    ways = {w.attrib['id']: w for w in tree.findall('way')}
    rel = tree.findall('relation')[-1]
    path = []
    gaps = []
    edges = [([n.attrib['ref'] for n in ways[m.attrib['ref']].findall('nd')], m.attrib) for m in rel.findall('member') if m.attrib['type']=='way' and m.attrib.get('role','') not in ['platform','platform_entry_only','platform_exit_only']]
    for i, (nodes, meta) in enumerate(edges):
        if not path:
            nextnodes = edges[1][0] if len(edges)>1 else []
            if nodes[0] in (nextnodes[:1]+nextnodes[-1:]):
                nodes = nodes[::-1]
            path = nodes
        elif path[-1] == nodes[0]:
            path.extend(nodes[1:])
        elif path[-1] == nodes[-1]:
            path.extend(nodes[-2::-1])
        else:
            gaps.append((i, path[-1], nodes[0], nodes[-1]))
            path = nodes
    print(file.name, 'ways', len(edges), 'gaps', len(gaps), gaps[:5])
