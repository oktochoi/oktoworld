"""Wonder Park · entrance, rides, arcade and parade grounds."""
from fair import *
from school_rooms import locker,portrait,bones,palm,blueglass
def balloons(x,y,z,n):
    for i in range(n):
        p=(x+.48*cos(i*2.4),y+.38*sin(i*2.4),z+1.81+i*.133)
        line((x,y,z),p,.008,cream)
        E(p,(.254,.247,.321),plastic(colors[i%6],.22))
def booth(x,y):
    B((x,y,.51),(2.68,1.86,1.02),red)
    for s in [-1,1]:
        for j in [-1,1]:C((x+s*1.26,y+.87*j,1.96),.074,2,gold)
    B((x,y+.85,1.91),(2.5,.08,1.86),teal)
    B((x,y,2.96),(2.94,2.11,.44),red)
    label("TICKETS",(x,y-1.08,3),.398,gold)
    B((x,y-.92,1.05),(2.78,.51,.11),cream)
    B((x-.76,y-.87,1.29),(.57,.31,.44),ink)
    B((x-.76,y-1.04,1.29),(.42,.025,.06),cream)
def p_gate(v):
    park((-2.8,.76,4.23),(0,8.81,1.93),21,warm=[(-4.2,8.6,2.5,60),(4.2,8.6,2.5,60),(0,10.2,3.9,190),(-.4,4.6,4.6,120)])
    for s in [-1,1]:
        x=4.19*s
        booth(x,8.4)
        C((s*3,11.32,2.3),.26,4.6,blue)
        g=group("gate",(2.88*s,11,0),(0,0,s*68 if v=="open" else 0))
        for i in range(13):C((-s*.226*i,0,1.37),.043,2.7,ink,g)
        for z in [.3,2.41]:B((-s*1.46,0,z),(2.93,.085,.11),gold,g=g)
        C((1.34*s,6, .81),.155,1.62,teal)
        for i in range(3):
            a=i*tau/3+(.87 if v=="turn" else 0)
            line((1.34*s,6,1),(1.34*s+cos(a),6+sin(a),1),.073,metal())
    for i in range(36):
        a=pi*i/35
        E((3.38*cos(a),11.21,4.12+1.42*sin(a)),(.22,.21,.32),red)
        E((3.38*cos(a),10.99,4.12+1.42*sin(a)),(.079,)*3,glow("#FFE3A7",6))
    B((0,11.02,4.11),(7.51,.23,.97),blue)
    label("퐁이왔다" if v=="sign" else "퐁이랜드",(0,10.88,4.14),.86,glow("#FFE49A",1.4))
    B((0,10.93,3.13),(2.33,.26,.81),ink)
    label("0001" if v=="count" else "0000",(0,10.73,3.12),.74,glow("#FF6241",3))
    if v=="seller":shadeperson(-4.2,8.24,.41)
    if v=="print":
        for i in range(7):B((-4.95,7.14-i*.08,1.23-i*.14),(.36,.12,.18),cream,(-26,0,0))
    if v!="gone":balloons(3.26,5.6,0,7)
    if v=="close":pong(-1.42,3.35,1.11,1.28)
    pong(-2.79,5.5,.91,.87,-18 if v=="stand" else 78)
    board(4.91,6.46,1.14,2.1,1.3,"입장  5000")
    C((-5.32,5.4,.55),.41,1.1,teal)
    for i in range(14):B((2*cos(i),4+sin(i*22),.009),(.28,.13,.01),palette[i%7],i*19)
def wheel(x,y,k,v):
    g=group("wheel",(x,y,0));g.scale=(k,)*3
    for s in [-1,1]:
        for j in [-1,1]:line((4*j,1.27*s,0),(0,s*.71,7),.21,cream,g)
        for r in [5.38,4.81]:
            tube([(r*sin(i*.0491),s*.55,7-r*cos(i*.0491)) for i in range(128)],.079,paint(red),g,cyclic=True)
    C((0,0,7),1.01,2.4,gold,g,(90,0,0))
    if v=="eye":
        E((0,-1.31,7),(1.4,.17,.74),glow(cream,3),g)
        E((0,-1.54,7),(.61,.18,.61),ink,g)
    else:star(0,-1.28,7,.82,blue,g)
    for i in range(12):
        a=tau*i/12+(.24 if v=="spin" else .416 if v=="spin2" else 0)
        u,z=5.38*sin(a),7-5.38*cos(a)
        for j in [-1,1]:
            line((0,.55*j,7),(u,.55*j,z),.069,cream,g)
            line((u,.55*j,z),(4.81*sin(a+pi/6),.55*j,7-4.81*cos(a+pi/6)),.048,blue,g)
        if v=="gone" and i==3:continue
        q=group("car",(u-(2.22 if v=="loose" and i==9 else 0),-.74,z),(0,55 if v=="swing" and i==8 else -44 if v=="swing2" and i==8 else 0,0),g)
        c=glow("#FF1E37",4) if v=="color" and i==2 else colors[i%6]
        B((0,0,-.91),(1.43,1.28,.63),c,g=q,b=.19)
        B((0,0,.16),(1.59,1.43,.26),c,g=q,b=.108)
        for j in [-1,1]:
            for s in [-1,1]:B((j*.633,s*.56,-.31),(.081,.088,.9),cream,g=q)
        E((0,-.72,.161),(.088,)*3,glow("#FFD98C",5),q)
        if i==10 and v=="rider":
            E((0,-.6,-.12),(.2,.18,.27),"#CFC6B4",q)
            E((0,-.52,-.58),(.4,.26,.36),ink,q)
            point((0,-1.1,.05),16,"#FFD08A",.1,parent=q)
def p_wheel(v):
    park((4.48,.06,4.83),(0,16,6.14),21,warm=[(0,13.4,6.9,420),(1,9.4,3.6,150),(-7.5,11,2.5,60)])
    wheel(0,16,1,v)
    B((0,12,.41),(12,4,.82),wood())
    for i in range(5):B((.55,8+i*.42,.088+i*.16),(3,.43,.17),metal())
    rail(-6,10,.85,5);rail(2.25,10,.85,4);rail(-8,6,0,4,90)
    booth(-7.51,11)
    board(4.91,9.41,2.46,3.71,.98,"SKY  WHEEL")
    lamp(-4.94,7)
    if v=="shadow":shadeperson(-1.9,11.4,.83)
def indoors(w,d,eye,target,c,light,name):
    reset();random.seed(9);ambient((.05,.06,.12),.07)
    look=mood.PARK[name];n=0
    room(w,d,3.89,tiles("#3B3340","#6A6370",.58,.12,checker=True,scuff=.75),wall(c,navy,1.04,gold,.75),paint(ink))
    abandoned(w,d,3.89,len(name)+3,False)
    for s in [-1,1]:web((s*(w/2-.02),d-.02,3.84),s,1)
    gloom(w,d,3.89,look.get("gloom",1.1),look["fill"])
    for x in [-w*.26,w*.26]:
        for y in [d*.29,d*.72]:
            tube_light((x,y,3.67),watt=46,color=look["tube"],on=n in look["lit"]);n+=1
    camera(eye,target,19);setup(exposure=look["exposure"],haze=.012,haze_color=(.85,.88,1))
def p_claw(v):
    indoors(6.8,10,(0,.12,2.64),(0,6,1.07),"#824866","#BD90FF","p_claw")
    for s in [-1,1]:
        for i in range(3):
            x,y=s*2.39,3.49+i*2.01
            g=group("arcade",(x,y,0),(0,0,-s*56))
            c=colors[(i+s)%6]
            B((0,0,.52),(1.54,1.26,1.04),c,g=g)
            B((0,0,2.71),(1.56,1.28,.37),c,g=g)
            label("LUCKY",(0,-.66,2.73),.34,glow(cream,2),g)
            for k in [-1,1]:
                for j in [-1,1]:C((.71*k,.55*j,1.77),.032,1.63,metal(),g)
            B((0,.57,1.8),(1.48,.08,1.58),navy,g=g)
            B((0,-.75,.92),(1.34,.48,.138),cream,g=g)
            C((-.31,-.82,1.1),.024,.24,ink,g)
            E((-.31,-.82,1.22),(.072,)*3,red,g)
            C((.35,-.81,1.03),.08,.072,glow("#FF9F43",3),g)
            B((.27,-.66,.53),(.17,.066,.21),ink,g=g)
            B((0,0,2.46),(1.4,.111,.096),metal(),g=g)
            u=.45 if v=="claw" else -.15
            C((u,-.25,2.22),.04,.49,metal(),g)
            for j in [-1,1]:line((u,-.25,2.04),(u+.21*j,-.25,1.77),.035,metal(),g)
            point((x*.86,y,2.33),14,"#FF1729" if v=="red" and i==0 and s==1 else "#A6D6FF")
            if v!="gone" or i!=0 or s==1:
                for j in range(4):
                    a=-.51+.34*j
                    E((a,-.39,1.29),(.189,.146,.21),fabric(colors[(i+j)%6]),g)
                    for t in [-1,1]:
                        E((a+t*.117,-.39,1.47),(.077,)*3,cream,g)
                        E((a+t*.064,-.519 if v=="faces" else -.26,1.31),(.035,)*3,ink,g)
            if v=="palm" and i==0 and s==1:palm(1.87,3,1.6,-48)
    pong(-2.48,5.46,1.41,.38,55)
    if v=="pong":pong(-2.14,3.41,1.62,.583,43)
    if v=="out":pong(.55,4,.5,.53)
    B((0,9,.99),(1.44,1,1.98),yellow);board(0,8.43,1.56,1.34,.5,"환전")
    for i in range(93 if v=="coins" else 6):C((sin(i),7.97-i*.057,.019),.086,.033,metal(gold))
    label("PRIZE",(0,9.85,2.81),.66,glow("#FF67A8",3))
def p_maze(v):
    indoors(8,9,(-1.23,.1,3.14),(.12,5.33,1.46),"#493063","#7243FE","p_maze")
    for i in range(8):
        x,y=[(-3.16,3.75),(-2.84,5.99),(-2.89,8.4),(-1.03,8.61),(.99,8.6),(2.82,7.28),(2.76,4.96),(3.53,2.61)][i]
        a=[55,75,28,0,-32,-44,-39,-67][i]
        if v=="long" and i==4:continue
        B((x,y,1.57),(1.93,.19,3.14),metal(),a)
        B((x+.111*sin(D(a)),y-.111*cos(D(a)),1.57),(1.76,.072,2.92),ink if v=="black" and i==3 else metal("#BDCADE",.04),a)
        if v=="all" or i==5 and v in ("pong","shift"):pong(x-.31,y-.37,1.27 if v!="shift" else 1.91,.67,a)
        if v=="crack" and i==3:
            for j in range(8):line((x,y-.18,1.56),(x+.81*sin(j),y-.18,1.51+1.4*cos(j)),.024,cream)
    for i in range(8):
        E((.27,2+i*.77,3.61),(.093,)*3,glow("#BC63FF",6))
        label("➜" if i%2 else "↑",(.27,2+i*.77,.014),.48,gold,rot=(0,0,0))
    board(0,7.69,3.14,2.34,.61,"EXIT  ←" if v=="exit" else "EXIT  →")
    if v=="exit":
        B((0,7.57,3.14),(2.53,.05,.75),rust)
        label("← EXIT",(0,7.52,3.14),.54,glow(cream,2))
    point((.71,6.28,2.46),146,"#FF3326" if v=="lights" else "#8044FF")
    area((.8,.8),(-.7,1.3,2.9),(-2.1,3,1.2),30,"#C9A6FF",90).visible_glossy=False
    pong(-2.1,3,.94,.73,36,True)
    board(-2.14,2.72,.48,1.46,.56,"천천히")


def suit(x,y,z,c,a=0):
    g=group("costume",(x,y,z),(0,0,a))
    E((0,0,1.06),(.47,.346,.61),fabric(c),g)
    for s in [-1,1]:
        E((s*.504,0,1.16),(.164,.17,.45),fabric(c),g,(0,s*25,0))
        E((s*.245,0,.426),(.205,.246,.398),fabric(c),g)
        E((s*.246,-.18,.126),(.23,.34,.145),cream,g)
    E((0,0,1.97),(.568,.44,.5),fabric(c),g)
    for s in [-1,1]:
        E((s*.206,-.405,2.03),(.065,.052,.087),ink,g)
        E((s*.382,0,2.28),(.207,.145,.215),fabric(c),g)
    E((0,-.415,1.82),(.18,.126,.121),cream,g)
def wall_locker(x,y,opening):
    """오른쪽 벽에 붙은 사물함."""
    before=set(bpy.data.objects)
    locker(0,0,opening=opening)
    g=group("wall-locker",(x,y,0),(0,0,-90))
    for o in set(bpy.data.objects)-before-{g}:
        if o.parent is None:o.parent=g
def p_dressing(v):
    indoors(8,8,(-2.58,.17,3.36),(.38,5,1.03),"#95776D","#C1C5FF","p_dressing")
    for i in range(2):
        wall_locker(3.7,3.5+i*.8,84 if v=="locker" and i==1 else 0)
    if v=="locker":pong(3.42,4.3,.95,.62,-75,True)
    for x in [-3.51,-.28]:C((x,6.94,1.48),.041,2.96,metal())
    line((-3.51,6.94,2.9),(-.28,6.94,2.9),.043,metal())
    for i in range(2):
        x=-2.81+1.71*i
        suit(*((.05,4.9,.02) if v=="rise" and i==1 else (x,6.82,.32)),[pink,teal][i],160 if v=="turn" else -24 if v=="rise" and i==1 else 0)
        line((x,6.82,2),(x,6.82,2.93),.025,ink)
    desk(3.01,loc=(1.59,5.23,0))
    B((1.67,5.81,1.88),(3.26,.14,1.94),metal("#B5AEB0",.095))
    for j in range(11):
        for z in [1.06,2.7]:E((.2+j*.291,5.69,z),(.078,)*3,glow("#FFDA99",4))
    area((3,1.6),(1.6,5.5,1.9),(-.6,2.6,.8),70,"#FFCB8A",150)
    point((-1.9,5.4,2.9),42,"#8FA0FF",.2);point((-2.6,2.2,3.2),26,"#FFC08A",.2)
    if v=="mirror":pong(2.11,5.46,1.64,.71)
    for x in [.72,2.36]:office_chair((x,4.07,0),155)
    portrait(.62,7.67,1.91)
    board(-2.31,4.25,1.22,2.3,1.34,"14:30   PARADE")
    B((-1.12,3.26,.426),(1.38,.96,.86),wood())
    if v not in ("gone","sit","close"):pong(-1.12,3.26,.881,.99,-38 if v=="eyes" else 0,True,v=="eyes")
    if v=="sit":pong(.71,4.11,1.04,.81)
    if v=="close":pong(-1.72,1.96,1.71,1.51)
    for s in [-1,1]:
        E((-.09+.21*s,3.33,.139),(.19,.31,.137),fabric(yellow))
        E((1.38+.17*s,5.23,.83),(.14,.215,.073),cream)
    fan(3.16,5,1.82)
def p_ghost(v):
    indoors(4.73,12.4,(-.42,.21,2.87),(.31,6.26,1.33),"#493630","#C7A5ED","p_ghost")
    for s in [-1,1]:
        B((.58*s,6,.042),(.074,12,.078),metal())
        for i in range(5):
            y=2.36+i*2.04
            C((s*2,y,1),.045,2,ink)
            C((s*2,y,2.12),.076,.34,cream)
            E((s*2,y,2.36),(.047,.047,.104),glow("#FFA422",8))
            point((s*1.91,y,2.47),7,"#FF8B4C")
            for j in range(4):line((s*2.3,y,3.84),(.46*s+.29*j*s,y+1,3.38-j*.22),.008,cream)
    point((.1,3.4,3.3),34,"#8C7BE6",.3);point((0,8.6,3.2),30,"#C74A4A",.2)
    curtain(-2.42,10,3.81,2.11,rust);curtain(.35,10,3.81,2,rust)
    if v=="pong":pong(.05,9.2,1.6,.9,0,True)
    skeleton(-1.33,4.33,turned=True)
    if v=="shade":shadeperson(-1.12,5.38,.45)
    B((1.41,4.86,1.23),(1.01,.62,2.46),wood())
    B((1.41,4.51,1.23),(.9,.05,2.22),ink)
    g=group("lid",(1.94,4.45,0),(0,0,74 if v=="coffin" else 0))
    B((-.51,0,1.23),(1.02,.13,2.43),wood(),g=g)
    for a,b in [(.14,1.21),(.62,.13)]:B((-.51,-.08,1.42),(a,.04,b),gold,g=g)
    portrait(.03,9.8,1.75,2 if v=="portrait" else 1);point((.03,8.7,2.6),20,"#FFC98A",.1)
    for i in range(5 if v=="ghosts" else 2):
        x=1.25*cos(i*3);y=5.26+sin(i)*1.58+i*.21
        z=2.66+.32*sin(i)
        line((x,y,z),(x,y,4),.009,ink)
        C((x,y,z),.33,.64,cream,top=.177)
        E((x,y,z+.27),(.21,.21,.21),cream)
        for k in [-1,1]:E((x+k*.083,y-.188,z+.22),(.038,.041,.06),ink)
    doll((.14,5.81 if v!="toy" else 3.01,0),scale=1.36)
    B((-1.97,3,.65),(.54,.48,1.3),navy);label("→",(-1.97,2.73,.95),.4)
    if v=="door":door((0,8.51,0),w=1.6,h=2.81)
    if v=="shadow":E((.1,4.21,.037),(.45,2.48,.01),ink)
def p_food(v):
    indoors(10,9,(-2.41,.13,3.65),(0,5.39,.82),"#C78864","#C7F7FE","p_food")
    B((0,7.42,.55),(8,.83,1.1),red)
    B((0,7.42,1.15),(8.11,.95,.12),cream)
    board(0,8.77,2.72,6.82,1.08,"BURGER  99999   COLA  000" if v=="menu" else "BURGER  4500   COLA  1500")
    for i in range(3):
        B((-3+i*.45,7.48,1.79),(.4,.48,1.14),colors[i])
        C((-3+i*.45,7.16,1.87),.049,.26,ink)
    for x in [-2,0,2]:point((x,8.2,2.1),13,"#FFB765",.1)
    point((-3.2,4.2,3.3),62,"#7FA6E8",.3)
    if v=="pong":pong(.53,8.18,1.56,.95)
    for j,(x,y) in enumerate([(-.66,3.36),(-3.12,5.35),(2.54,4.96),(2.89,2.16)]):
        C((x,y,.37),.115,.74,metal());C((x,y,.78),.94,.097,cream)
        for i in range(4):
            a=i*pi/2+.27
            u,w=x+1.26*sin(a),y-1.26*cos(a)
            side_chair((u,w,0),i*90+196,colors[(i+j)%6])
            if v=="party" and j==0:shadeperson(u,w,0,True,i*90+196)
            if v!="gone":
                t=x+.706*sin(a);r=y-.706*cos(a)
                if v=="cups":t,r=-.66+.69*sin(a+j*.35),3.36-.69*cos(a+j*.35)
                C((t,r,.845),.17,.023,teal)
                C((t,r,.966),.065,.22,red if i%2 else blue,top=.09)
        if j>0:C((x,y,1.05),.195,.45,colors[j],top=.009)
    if v!="gone":
        C((-.66,3.36,1.02),.426,.39,pink)
        C((-.66,3.36,1.21),.44,.09,cream)
        label("퐁이" if v=="name" else "HAPPY",(-.74,2.925,1.0),.21,cream,rot=(90,0,-14))
        point((-1.1,2,2.5),34,"#FFD9A8",.2)
        for i in range(7):
            x,y=-.66+.291*cos(i),3.36+.29*sin(i)
            C((x,y,1.41),.028,.33,colors[i%6])
            if v=="candles":E((x,y,1.64),(.04,.04,.098),glow("#FFAA37",11));point((x,y,1.71),2,"#FFB23F")
    balloons(-2.14,4.23,0,6)
    if v=="balloons":balloons(.56,5.14,0,9)
    pong(3.4,8.21,1.91,.79,0,True)
    for i in range(9):papers((1.09,2.81+i*.37,.018),1,i,34*i)
def p_square(v):
    park((5.18,.11,6.19),(0,11.56,2.16),20,warm=[(2.6,6.6,4.4,230),(5.6,18.6,2.6,170),(-4.6,8.6,3.4,120)])
    wheel(-10,23,.84,"base")
    C((5.6,19,3.63),3.55,2.49,red,top=.12)
    for i in range(16):
        x,y=5.6+3.18*sin(i*pi/8),19+3.18*cos(i*pi/8)
        C((x,y,1.28),.073,2.56,gold)
        E((x,y,2.58),(.143,)*3,glow("#FFF192",5))
    x=-3.33 if v=="move" else -1.54 if v=="move2" else .07
    B((x,10,.85),(6.56,3.13,1.47),blue,b=.22)
    for s in [-1,1]:
        C((x+s*2,8.5,.58),.59,.37,ink,rot=(90,0,0))
        star(x+s*1.86,8.38,1.64,.75,yellow)
        for i in range(5):E((x+s*2+.61*sin(i),9.21,1.85+.31*cos(i)),(.63,.46,.49),cream)
    pong(x,10,3.41,1.79,132 if v=="turn" else 15)
    if v=="pong":pong(x+2.61,9,2.76,.97)
    for j in range(4):
        lamp(j*5-7.5,13.51,v=="lamps")
        C((j*5-7.5,12.9,2.69),.05,5.39,metal())
        B((j*5-7.5+(-.77 if v=="flags" else .77),12.9,4.79),(1.56,.06,.99),fabric(colors[j]))
    rail(-8,6.31,0,15)
    if v=="crowd":
        for j in range(8):shadeperson(j*1.41-6.4,7.19)
    if v=="gather":
        for j in range(3):suit(-2+j*1.7,5.13,0,colors[j])
    C((5.91,8,.34),1.86,.68,cream)
    C((5.91,8,.69),1.68,.056,blueglass())
    if v=="water":
        for i in range(10):tube([(5.91,8,.69),(5.91+.55*cos(i),8+.55*sin(i),2.81),(5.91+1.36*cos(i),8+1.36*sin(i),.71)],.038,glow("#79BFFC",2))
    for i in range(65):B((7*cos(i),8+4*sin(i*12),.016),(.136,.08,.023),colors[i%6],i*11)
    for i in range(3):
        B((-5.91,8+i*1.66,.46),(2,.55,.17),wood())
        for k in [-1,1]:B((-5.91+k*.85,8+i*1.66,.22),(.09,.44,.44),ink)

