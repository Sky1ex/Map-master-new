import json
from pathlib import Path
import xml.etree.ElementTree as ET
import unittest
from build_street_routes import ordered_chains


class BusGeometryTests(unittest.TestCase):
    def test_bus_snapshot_edges_exist_in_original_osm_ways(self):
        root = Path(__file__).resolve().parent.parent
        snapshot = json.loads((root / 'src/data/street-routes.json').read_text(encoding='utf-8'))
        for route in snapshot['routes']:
            if route['mode'] != 'bus':
                continue
            source = route['source']
            tree = ET.parse(root / source['sourceFile'])
            relation = tree.find(f"relation[@id='{source['relationId']}']")
            way_ids = {m.attrib['ref'] for m in relation.findall('member') if m.attrib['type'] == 'way' and not m.attrib.get('role', '').startswith('platform')}
            edges = set()
            for way in tree.findall('way'):
                if way.attrib['id'] not in way_ids:
                    continue
                refs = [n.attrib['ref'] for n in way.findall('nd')]
                edges.update((a, b) for a, b in zip(refs, refs[1:]))
                edges.update((b, a) for a, b in zip(refs, refs[1:]))
            refs = source['nodeIds']
            for edge in zip(refs, refs[1:]):
                self.assertIn(edge, edges, route['id'])
            nodes = {n.attrib['id']: [float(n.attrib['lat']), float(n.attrib['lon'])] for n in tree.findall('node')}
            self.assertEqual(route['geometry'], [nodes[ref] for ref in refs])

    def test_reverses_way_orientation_to_follow_member_order(self):
        self.assertEqual(ordered_chains([['1', '2'], ['3', '2'], ['3', '4']]), [['1', '2', '3', '4']])

    def test_keeps_disconnected_ways_separate_instead_of_inventing_edge(self):
        self.assertEqual(ordered_chains([['1', '2'], ['3', '4']]), [['1', '2'], ['3', '4']])

    def test_orients_first_way_using_its_next_neighbour(self):
        self.assertEqual(ordered_chains([['2', '1'], ['2', '3']]), [['1', '2', '3']])


if __name__ == '__main__':
    unittest.main()
