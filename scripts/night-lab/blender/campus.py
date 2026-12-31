"""Expansion model kit. Same metre scale, negative Y front and Cycles pipeline as kit.py."""
from props import *
from mood import *
import mood
from math import sin,cos,pi,tau
cream="#D8D0AC"; ink="#191C23"; rust="#853D34"; teal="#376760"; gold="#DCAC52"; navy="#263751"
palette=[rust,teal,gold,navy,"#A06556","#A8B3AC","#625479"]
def B(p,s,c,r=0,g=None,b=.01):
    return box(s,p,paint(c) if isinstance(c,str) else c,b,(0,0,r) if isinstance(r,(float,int)) else r,parent=g)
def C(p,r,h,c,g=None,rot=(0,0,0),top=None,n=24):
    return cyl(r,h,p,paint(c) if isinstance(c,str) else c,r2=top,rot=rot,parent=g,seg=n,bevel=min(.004,r/6))
def E(p,s,c,g=None,rot=(0,0,0)):
    return ball(1,p,paint(c) if isinstance(c,str) else c,scale=s,parent=g,rot=rot,seg=20)
def line(a,b,r,c,g=None):
    tube([a,b],r,paint(c) if isinstance(c,str) else c,parent=g,bend=False,seg=3)
def label(t,p,size=.24,c=cream,g=None,rot=(90,0,0)):
    text(t,size,p,paint(c) if isinstance(c,str) else c,rot=rot,parent=g)
def shadeperson(x,y,z=0,sit=False,angle=0):
    """놀이공원의 손님. 얼굴이 없고 외투가 길다."""
    return figure((x,y,z-(.42 if sit else 0)),angle,1.78,coat="#0C0D10",skin="#9C9384",pose="sit" if sit else "stand")
def pupil(x,y,z=0,sit=False,angle=0,tilt=9):
    """학교의 침입자. 앞으로 늘어진 머리카락이 얼굴을 덮은 교복 차림."""
    g=figure((x,y,z-(.4 if sit else 0)),angle,1.68,coat="#0B0D14",skin="#B7AEA0",pose="sit" if sit else "stand",tilt=tilt)
    shirt=fabric("#A9ABA6")
    for s in [-1,1]:box((.085,.02,.13),(s*.055,-.112,1.5),shirt,.004,(8,0,s*-28),g)
    box((.035,.018,.24),(0,-.128,1.36),fabric("#5E1C20"),.004,(3,0,0),g)
    hair=plastic("#050506",.42)
    head=group("hair",(0,0,1.62),(tilt*.3,tilt,0),g)
    ball(.122,(0,.012,.185),hair,(.96,1.02,1.16),parent=head)
    rng=random.Random(11)
    for i in range(84):
        a=i/84*tau
        front=max(0,-cos(a))
        # 얼굴 앞에는 가는 틈만 남긴다.
        if abs(sin(a))<.12 and cos(a)<0 and i%2:continue
        r=.112+rng.uniform(-.006,.012)
        n=rng.uniform(.34,.47)-.05*front
        u,v=r*sin(a),r*cos(a)
        tube([(u*.62,v*.62+.01,.29),(u,v,.19),(u*1.04,v*1.05,.03),(u*1.1+rng.uniform(-.014,.014),v*(1.2 if front else 1.05)+rng.uniform(-.01,.01),.2-n)],.0085,hair,head,seg=4)
    return g
def star(x,y,z,r,c,g=None):
    for i in range(5):
        a=i*tau/5
        line((x+r*sin(a),y,z+r*cos(a)),(x+r*sin(a+tau*.4),y,z+r*cos(a+tau*.4)),r*.105,c,g)
def curtain(x,y,h,w,c,angle=0):
    g=group("fold",(x,y,h),(0,0,angle))
    for i in range(round(w/.105)):
        B((i*.105,.045*(i%2),-h*.45),(.143,.066,h*.89+.02*sin(i)),fabric(c),(-1,0,(-1)**i*27),g,.03)
def fan(x,y,z):
    C((x,y,z),.057,.35,ink)
    for a in range(0,360,120):
        B((x+.32*cos(D(a)),y+.32*sin(D(a)),z-.16),(.61,.12,.03),cream,(8,0,a))
def board(x,y,z,w,h,t):
    B((x,y,z),(w,.09,h),wood())
    B((x,y-.05,z),(w-.1,.035,h-.12),teal)
    label(t,(x,y-.077,z),min(h*.61,w/max(1,len(t))*.92))
def school(w,d,h,eye,target,lens=18,windows=True,lights=True,wooden=False,name="classroom"):
    reset();random.seed(8)
    look=mood.SCHOOL[name]
    ambient((.05,.08,.14),.06)
    top,low=look["wall"]
    room(w,d,h,wood("#94683C","#5E3820",.3) if wooden else tiles("#8E8D7C","#6F7870",.43,.13,.004,.7),wall(top,low,1.12,"#33463F",.7),paint("#5E615A"))
    if name!="s_gym":ceiling(w,d,h,len(name))
    abandoned(w,d,h,len(name),windows)
    for s in [-1,1]:web((s*(w/2-.02),d-.02,h-.05),s,.8)
    gloom(w,d,h,look.get("gloom",.9),"#6C86B4")
    skirting(w,d,wood())
    if windows:
        for j in range(1,int(d),2):
            for a in [-.47,.47]:
                B((w/2-.04,j+a,h*.56),(.04,.92,h*.51),wood())
                for k in [-.28,.25]:
                    B((w/2-.09,j+a,h*.56+k),(.035,.88,.027),ink)
            curtain(w/2-.2,j-.9,h*.87,.42,"#807D67",90)
        panes(w,d,h,look.get("moon",0),look.get("moonlight","#9DBBF2"))
    if lights:
        n=0
        for x in [-w*.22,w*.22]:
            for y in [d*.37,d*.79]:
                tube_light((x,y,h-.11),watt=look.get("watt",30),color=look.get("tube","#D8F2E0"),axis="x",on=n in look["lit"]);n+=1
    camera(eye,target,lens);setup(exposure=look["exposure"],haze=.012,haze_color=(.82,.93,1))
def book(x,y,z,i=0,a=0):
    g=group("book",(x,y,z),(0,0,a))
    B((0,0,.02),(.245,.316,.04),cream,g=g)
    B((0,0,.044),(.25,.32,.01),palette[i%7],g=g)
    B((0,.06,.051),(.16,.04,.002),"#DEDAD4",g=g)
def student(x,y,i,a,turned=False):
    w=wood("#CB9556","#815634")
    steel=metal("#576562")
    B((x,y,.735),(.75,.5,.054),w,b=.018)
    B((x,y+.06,.632),(.66,.34,.13),steel)
    B((x,y-.115,.64),(.6,.02,.087),ink)
    for k in [-.3,.3]:
        C((x+k,y,.36),.023,.69,steel)
        B((x+k,y,.035),(.047,.46,.05),steel)
    if i%3:book(x+.13,y,.766,i,i*7)
    if i%4==1:B((x-.2,y,.79),(.18,.09,.06),navy,13,b=.024)
    side_chair((x+.04*sin(i),y-.48-.07*cos(i),0),a+(0 if turned else 180),"#9B673F")
def bag(x,y,z):
    B((x,y,z+.22),(.31,.2,.42),fabric(navy),b=.07)
    B((x,y-.104,z+.14),(.27,.065,.18),fabric(rust),b=.026)
    tube([(x-.09,y,z+.38),(x,y,z+.49),(x+.09,y,z+.38)],.018,inkmat())
def inkmat():return fabric(ink)
def classroom(v):
    school(8.8,10,3.55,(-2.75,.17,3.26),(.57,6.28,.66),18)
    board(0,9.91,1.65,5.6,1.65,"출석 21명" if v=="late" else "출석 20명" if v in ("count","extra") else "3학년  2반")
    wall_clock((0,9.87,2.98),3+17/60 if v=="late" else 9 if v=="clock" else 0,.35)
    if v=="clock":point((0,9.32,2.96),16,"#FF462A",.28)
    B((-2.16,8.55,.5),(1.48,.73,1),wood())
    book(-2.2,8.55,1,1)
    if v=="roll":
        B((-2.16,8.55,1.07),(1.15,.57,.04),cream)
        label("출 석 부",(-2.16,8.54,1.1),.16,ink,rot=(0,0,0))
    for i in range(4):C((-2.7+i*.04,8.47,1.04),.014,.08,cream)
    B((-3.8,9.42,1.12),(.97,.85,2.24),teal)
    for i in range(3):B((-3.98+i*.13,8.97,1.3),(.08,.04,.45),cream)
    for j in range(5):
        for i in range(4):
            x,y=-2.55+1.63*i,3.35+j*1.09
            last=i==1 and j==0
            student(x,y+(.59 if last and v=="advance" else 0),0 if last else j*4+i,6*sin(i+j),v=="turn")
            if (i+j)%5==0 or last:
                if not(last and v=="missing"):bag(x+.46,y,0 if v=="drop" else .24)
            if last and v=="student" or v=="class" and i%2==j%2:pupil(x,y-.47,0,True,180)
    if v=="extra":student(3.25,4.1,0,0)
    if v=="window":pupil(3.86,5.47,.5,angle=-62)
    for y in [4,7]:fan(0,y,3.18)
    for j in range(5):
        B((-4.34,4+j*.76,1.7),(.06,.69,1),palette[j])
        label(str(2004+j),(-4.29,4+j*.76,1.9),.19,cream,rot=(90,0,90))
    if v=="late":area((3,2),(0,7,3),(0,6,0),160,"#FFFACD")

