"""Build the library via blender --background --factory-startup -P modeling/bake.py"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import defense
import facilities
import industry
import transport
import valley
from details import flag, lookout, searchlamp
from kit import export, prepare
from settlement import command, farm, glass, mill, shelter

prepare()
lookout()
searchlamp()
flag()
command()
shelter()
farm()
glass()
mill()
defense.rifle()
for tier in (1, 2):
    defense.watch(tier)
for joint in defense.JOINTS:
    for tier in (1, 2):
        defense.wall(5, tier, joint)
        defense.gate(40, tier, joint)
    defense.gate(17, 1, joint)
    defense.wall(18, 1, joint)
    defense.entanglement(joint)
for steel in (False, True):
    defense.shutter(steel)
    defense.shutter(steel, bend=True)
defense.mines()
defense.guns()
for k in (22, 23, 28, 41):
    defense.emplacement(k)
defense.emplacement(23, 2)
defense.utilities()
industry.dynamo()
industry.quarry()
industry.solar()
industry.boiler()
industry.repeater()
industry.signal()
industry.forge()
industry.forge(2)
industry.ammunition()
industry.ammunition(2)
industry.pump()
industry.refinery()
facilities.depot()
facilities.trading()
facilities.barracks()
facilities.hospital()
for k in range(1, 4):
    facilities.tenement(k)
    if k > 1:
        shelter(level=k)
for region in range(1, 4):
    command(region)
    shelter(region)
    farm(region)
farm(level=2)
mill(level=2)
transport.staghound()
transport.workshop()
transport.flight()
valley.valley()
valley.loot()
export()
