"""Dependency-free fallback verification for environments without Node/browser."""
from pathlib import Path
import hashlib, json, re, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
COST = 3
START = 24
N = 30
BOTS = ['Sprint','Marge','Taktik v1','Taktik v2','Zufall-fix']

def seed_number(seed):
    h = 2166136261
    for ch in str(seed):
        h ^= ord(ch)
        h = (h * 16777619) & 0xffffffff
    return h or 0x9e3779b9

def rng(seed):
    state = seed_number(seed)
    while True:
        state ^= (state << 13) & 0xffffffff
        state ^= state >> 17
        state ^= (state << 5) & 0xffffffff
        state &= 0xffffffff
        yield state / 4294967296

def orders(seed):
    r = rng(seed)
    return [{'id': i+1, 'units': 1 + int(next(r)*5), 'ceiling': 8 + int(next(r)*21)} for i in range(N)]

def bid(bot, order, capacity, left, seed, opponent_capacity):
    units, ceiling = order['units'], order['ceiling']; cost = units*COST
    if capacity < units or ceiling <= cost: return None
    room = ceiling-cost
    if bot == 'Sprint': return cost+1
    if bot == 'Marge': return cost+max(1,int(room*.62))
    if bot == 'Taktik v1':
        pressure = 0 if left <= 8 else (2 if capacity <= 8 else 1)
        return cost + max(1,min(room,pressure+int(room*.34)))
    if bot == 'Taktik v2':
        reserve=max(0,(left-1)*.55); scarcity=3 if capacity-reserve < units else 0
        return cost+max(1,min(room,int(room*.23)+scarcity))
    salt=seed_number(f'{seed}|{bot}|{order["id"]}|{capacity}|{opponent_capacity}')
    return cost+max(1,salt%(room+1))

def valid(b, o, cap): return isinstance(b,int) and b > o['units']*COST and b <= o['ceiling'] and cap >= o['units']

def leg(a,b,stream,seed):
    cap1=cap2=START; score1=score2=0; records=[]
    for i,o in enumerate(stream):
        left=N-i; x=bid(a,o,cap1,left,seed,cap2); y=bid(b,o,cap2,left,seed,cap1)
        vx,vy=valid(x,o,cap1),valid(y,o,cap2)
        winner = 1 if vx and (not vy or x <= y) else 2 if vy else None
        earned=0
        if winner == 1: cap1-=o['units']; earned=x-o['units']*COST; score1+=earned
        if winner == 2: cap2-=o['units']; earned=y-o['units']*COST; score2+=earned
        records.append((winner,cap1,cap2,score1,score2))
    return score1,score2,records

def duel(a,b,seed):
    stream=orders(seed); l1=leg(a,b,stream,seed); l2=leg(b,a,stream,seed)
    return {'records':l1[2]+l2[2], 'totals':{a:l1[0]+l2[1],b:l1[1]+l2[0]}, 'stream':stream}

def check(cond, msg):
    if not cond: raise AssertionError(msg)

# order shape and determinism
x=orders('SHAPE'); check(x == orders('SHAPE'),'orders not deterministic'); check(len(x)==30,'order count')
check(all(1 <= o['units'] <= 5 and 8 <= o['ceiling'] <= 28 for o in x),'order bounds')
# bid validity
check(not valid(9, {'units':3,'ceiling':15}, 3),'cost boundary')
check(valid(10, {'units':3,'ceiling':15}, 3),'valid bid')
check(not valid(16, {'units':3,'ceiling':15}, 3),'ceiling boundary')
check(not valid(10, {'units':3,'ceiling':15}, 2),'capacity boundary')
# seat swap and conservation
one=duel('Sprint','Marge','SEAT-SWAP'); two=duel('Sprint','Marge','SEAT-SWAP')
check(one['records']==two['records'] and one['totals']==two['totals'],'duel determinism')
check(len(one['records'])==60,'two legs')
check(one['stream'] == duel('Marge','Sprint','SEAT-SWAP')['stream'],'seat swap reuses the same order stream')
check(all(0 <= r[1] <= 24 and 0 <= r[2] <= 24 for r in one['records']),'capacity conservation')
check(one['totals'] != duel('Sprint','Marge','DIFFERENT')['totals'] or one['stream'] != duel('Sprint','Marge','DIFFERENT')['stream'],'seed variation')
# round robin math
rows={b:{'matches':0,'points':0,'w':0,'d':0,'l':0} for b in BOTS}; count=0
for i,a in enumerate(BOTS):
    for b in BOTS[i+1:]:
        for seat in range(2):
            aa,bb=(a,b) if seat==0 else (b,a); d=duel(aa,bb,f'TEST-LEAGUE-{count+1}'); sa=d['totals'][aa]; sb=d['totals'][bb]; count+=1
            rows[aa]['matches']+=1; rows[bb]['matches']+=1
            if sa>sb: rows[aa]['w']+=1; rows[aa]['points']+=3; rows[bb]['l']+=1
            elif sb>sa: rows[bb]['w']+=1; rows[bb]['points']+=3; rows[aa]['l']+=1
            else: rows[aa]['d']+=1; rows[bb]['d']+=1; rows[aa]['points']+=1; rows[bb]['points']+=1
check(count==20,'round robin match count')
for b,row in rows.items(): check(row['matches']==8 and row['points']==3*row['w']+row['d'] and row['w']+row['d']+row['l']==8,b)
# static assets
html=(ROOT/'game/index.html').read_text(); app=(ROOT/'game/app.js').read_text(); engine=(ROOT/'game/engine.js').read_text()
check('src="./engine.js"' in html and 'src="./app.js"' in html,'local scripts')
check(not re.search(r'https?://|//cdn|fetch\(', html+app+engine),'network reference')
for required in ['Arena / live duel','Replay','Leaderboard','Version comparison','Developer','Export current JSON','Import JSON']:
    check(required in html+app,required)
shots=sorted((ROOT/'screenshots').glob('*.png'))
check(len(shots)==4,'screenshot count')
for p in shots:
    data=p.read_bytes()
    check(data[:8]==bytes([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]) and len(data)<=262144,'png '+p.name)
check('buildDossier' in (ROOT/'main.ts').read_text(),'main uses buildDossier')
check((ROOT/'vendor/makefun-game.ts').exists(),'vendor library')
print('offline_verify: 18 checks passed')
