#!/usr/bin/env python3
"""Generates the plant models (UV markers read by terrain.vsh) and zips the pack."""
import json, os, zipfile
ROOT = os.path.dirname(os.path.abspath(__file__))
PACK = os.path.join(ROOT, 'pack')
MODELS = os.path.join(PACK, 'assets/minecraft/models/block')
M = 0.125  # marker: 1/8 texel, must match uvMarker() in terrain.vsh

def write(name, data):
    os.makedirs(MODELS, exist_ok=True)
    with open(os.path.join(MODELS, name + '.json'), 'w') as f:
        json.dump(data, f, indent=2); f.write('\n')

# Leaves: every vertex marked on both axes, so the whole block moves.
write('leaves', {'parent': 'block/block', 'textures': {'particle': '#all'}, 'elements': [{
    'from': [0, 0, 0], 'to': [16, 16, 16],
    'faces': {d: {'uv': [M, M, 16 - M, 16 - M], 'texture': '#all', 'tintindex': 0, 'cullface': d}
              for d in ('down', 'up', 'north', 'south', 'west', 'east')}}]})

# Plants: only the top edge (v) is marked, so the roots stay in place.
def planes(specs, tex, tint=False, rotate=False):
    out = []
    for a, b, faces in specs:
        e = {'from': a, 'to': b}
        if rotate:
            e['rotation'] = {'origin': [8, 8, 8], 'axis': 'y', 'angle': 45, 'rescale': True}
        e['shade_direction_override'] = 'up'
        e['faces'] = {d: {'uv': [16, M, 0, 16] if flip else [0, M, 16, 16], 'texture': tex,
                          **({'tintindex': 0} if tint else {})} for d, flip in faces}
        out.append(e)
    return {'ambientocclusion': False, 'textures': {'particle': tex}, 'elements': out}

CROSS = [([0.8, 0, 8], [15.2, 16, 8], [('north', 0), ('south', 0)]),
         ([8, 0, 0.8], [8, 16, 15.2], [('west', 0), ('east', 0)])]
write('redmilite_cross', planes(CROSS, '#cross', rotate=True))
write('redmilite_tinted_cross', planes(CROSS, '#cross', tint=True, rotate=True))
write('crop', planes([
    ([4, -1, 0], [4, 15, 16], [('west', 0), ('east', 1)]),
    ([12, -1, 0], [12, 15, 16], [('west', 1), ('east', 0)]),
    ([0, -1, 4], [16, 15, 4], [('north', 0), ('south', 1)]),
    ([0, -1, 12], [16, 15, 12], [('north', 1), ('south', 0)])], '#crop'))

# Two-block plants: only *_top is listed; the lower half stays still so the halves never split.
TINTED = ['short_grass', 'fern', 'bush', 'tall_grass_top', 'large_fern_top']
PLAIN = '''allium azure_bluet blue_orchid cornflower dandelion golden_dandelion dead_bush lily_of_the_valley
orange_tulip pink_tulip red_tulip white_tulip oxeye_daisy poppy torchflower wither_rose closed_eyeblossom
short_dry_grass tall_dry_grass lilac_top peony_top rose_bush_top
sweet_berry_bush_stage0 sweet_berry_bush_stage1 sweet_berry_bush_stage2 sweet_berry_bush_stage3
acacia_sapling birch_sapling cherry_sapling dark_oak_sapling jungle_sapling oak_sapling
pale_oak_sapling poplar_sapling spruce_sapling'''.split()
for names, parent in ((TINTED, 'redmilite_tinted_cross'), (PLAIN, 'redmilite_cross')):
    for n in names:
        write(n, {'parent': 'minecraft:block/' + parent, 'textures': {'cross': 'minecraft:block/' + n}})

out = os.path.join(ROOT, 'RedmiLite-26.3.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in sorted(os.walk(PACK)):
        for f in sorted(fs):
            p = os.path.join(d, f)
            z.writestr(zipfile.ZipInfo(os.path.relpath(p, PACK), (2026, 1, 1, 0, 0, 0)), open(p, 'rb').read(), zipfile.ZIP_DEFLATED)
print(out, os.path.getsize(out))
