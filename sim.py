import pickle, math
from mazebox import *
d=pickle.load(open('maze.pkl','rb'))
edges=[frozenset(e) for e in d['edges']]; goal=d['goal']; entry=d['entry']
adj={}
for e in edges:
    a,b=tuple(e); adj.setdefault(a,[]).append(b); adj.setdefault(b,[]).append(a)
prev={goal:None}; q=[goal]
for c in q:
    for n in adj[c]:
        if n not in prev: prev[n]=c; q.append(n)
path=[entry]
while path[-1]!=goal: path.append(prev[path[-1]])
path=path[::-1]  # goal -> entry
inner=inner_part(edges,entry,goal); slv=sleeve(goal[0]*COL_ANG)
def pose(c,r):  # sleeve pose so that pin sits at cell (c,r) (continuous)
    return slv.rotate((0,0,(c-goal[0])*COL_ANG)).translate((0,0,FLANGE_H+GAP+(r-goal[1])*PITCH_Z))
worst=0; cc=float(goal[0])
pts=[]
for a,b in zip(path,path[1:]):
    dc=(b[0]-a[0]+COLS//2)%COLS-COLS//2
    for t in (0.25,0.5,0.75,1.0):
        pts.append((cc+dc*t, a[1]+(b[1]-a[1])*t))
    cc+=dc
for t in range(1,6): pts.append((cc, ROWS-1+t*0.6))
for i,p in enumerate(pts):
    v=(inner^pose(*p)).volume()
    if v>0: print('overlap at sample',i,p,round(v,3))
    worst=max(worst,v)
print("samples",len(pts),"max overlap mm3",round(worst,4),"final z lift",round(pts[-1][1]*PITCH_Z,1))
print("moves",len(path)-1)
