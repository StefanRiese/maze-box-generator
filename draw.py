import pickle, math
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Polygon
from mazebox import *
d=pickle.load(open('maze.pkl','rb'))
edges=[tuple(e) for e in d['edges']]; goal=d['goal']; entry=d['entry']
adj={}
for a,b in edges: adj.setdefault(a,[]).append(b); adj.setdefault(b,[]).append(a)
prev={goal:None}; q=[goal]
for c in q:
    for n in adj[c]:
        if n not in prev: prev[n]=c; q.append(n)
path=[entry]
while path[-1]!=goal: path.append(prev[path[-1]])

CIRC=2*math.pi*R_MAZE; px=CIRC/(REPEAT*COLS); w=GROOVE_W
SHIFT=(3-goal[0])%COLS
X=lambda k,c: ((k*COLS+c+SHIFT)%(REPEAT*COLS))*px + px/2
Z=lambda r: Z0+r*PITCH_Z
def draw(ax, solution):
    ax.add_patch(Rectangle((0,FLANGE_H),CIRC,INNER_H-FLANGE_H,color='#f4ecd8'))
    ax.add_patch(Rectangle((0,0),CIRC,FLANGE_H,color='#c9bfa6'))
    g='#1f5c3a'
    for k in range(REPEAT):
        for c in range(COLS):
            for r in range(ROWS):
                ax.add_patch(Rectangle((X(k,c)-w/2,Z(r)-w/2),w,w,color=g,lw=0))
        for (c1,r1),(c2,r2) in edges:
            if r1==r2:
                dc=(c2-c1)%COLS
                a = c1 if dc==1 else c2
                x0=X(k,a)-w/2; ln=px+w
                # wrap of the last repeat goes off the right edge -> draw on both sides
                for xx in (x0, x0-CIRC, x0+CIRC):
                    ax.add_patch(Rectangle((xx,Z(r1)-w/2),ln,w,color=g,lw=0))
            else:
                ax.add_patch(Rectangle((X(k,c1)-w/2,Z(min(r1,r2))-w/2),w,abs(r2-r1)*PITCH_Z+w,color=g,lw=0))
        ec,er=entry
        ax.add_patch(Rectangle((X(k,ec)-w/2,Z(er)),w,INNER_H-Z(er)+0.01,color=g,lw=0))
        ax.annotate('START', (X(k,ec),INNER_H+0.5),(X(k,ec),INNER_H+7),ha='center',fontsize=10,
                    color='#b3202a',weight='bold',arrowprops=dict(arrowstyle='->',color='#b3202a',lw=2))
        gc,gr=goal
        ax.add_patch(plt.Circle((X(k,gc),Z(gr)),1.6,color='#d9a400',zorder=5))
        ax.text(X(k,gc),Z(gr)-6.2,'closed\n(pin rests here)',ha='center',va='top',fontsize=7.5,color='#5a4a2a')
        # detent marks
        for n in adj[goal]:
            dc=(n[0]-gc+COLS//2)%COLS-COLS//2; dr=n[1]-gr
            xm=X(k,gc)+0.5*dc*px; zm=Z(gr)+0.5*dr*PITCH_Z
            if dr==0: ax.plot([xm,xm],[zm-w/2,zm+w/2],color='#b3202a',lw=2.2,zorder=6)
            else: ax.plot([xm-w/2,xm+w/2],[zm,zm],color='#b3202a',lw=2.2,zorder=6)
        if solution:
            pts=[(X(k,ec),INNER_H+0.5)]; xc=X(k,ec)
            for a,b in zip(path,path[1:]+[None]):
                pts.append((xc,Z(a[1])))
                if b is None: break
                dc=(b[0]-a[0]+COLS//2)%COLS-COLS//2
                xc+=dc*px
            xs=[p[0] for p in pts]; zs=[p[1] for p in pts]
            # split where it wraps
            segx=[xs[0]]; segz=[zs[0]]
            for i in range(1,len(xs)):
                segx.append(xs[i]); segz.append(zs[i])
            for shift in (0,CIRC,-CIRC):
                ax.plot([x+shift for x in segx],segz,color='#ffcc33',lw=1.8,zorder=4)
    ax.axvline(0,color='k',lw=0.6); ax.axvline(CIRC,color='k',lw=0.6)
    for k in range(REPEAT):
        ax.axvline(k*CIRC/REPEAT,color='#888',lw=0.6,ls=':')
    ax.set_xlim(0,CIRC); ax.set_ylim(-3,INNER_H+11); ax.set_aspect('equal')
    ax.set_xlabel('around the box (mm of circumference, unrolled; the left and right edges join)')
    ax.set_ylabel('height (mm)')
    ax.text(X(0,goal[0])+CIRC/4,2.6,'base flange',ha='center',va='center',fontsize=8,color='#5a4a2a')

for sol,fn,title in ((False,'Maze Box - Maze 2D.png','Maze box: unrolled maze (both halves are identical, one per pin)'),
                     (True,'Maze Box - Solution.png',f'Maze box: solution (gold line, {len(path)-1} moves); red bars = click-lock bumps')):
    fig,ax=plt.subplots(figsize=(13,8.4),dpi=150)
    draw(ax,sol); ax.set_title(title,fontsize=12)
    fig.tight_layout(); fig.savefig(fn); plt.close(fig)
print('ok')
