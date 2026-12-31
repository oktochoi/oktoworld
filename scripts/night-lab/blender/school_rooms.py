"""School rooms 2–9. Each variant rebuilds the exact seeded scene."""
from campus import *

def locker(x,y,z=0,opening=0):
    B((x,y,z+.79),(.72,.52,1.58),navy)
    g=group("hinge",(x-.36,y-.275,z),(0,0,-opening))
    B((.35,0,.8),(.69,.06,1.54),teal,g=g)
    for i in range(4):B((.35,-.04,1.27+i*.045),(.36,.016,.017),ink,g=g)
    B((.58,-.05,.86),(.08,.061,.17),cream,g=g)
def wet():return plastic("#141C1B",.05)
def palm(x,y,z,rot=0,ink="#B4BDB8"):
    g=group("hand",(x,y,z),(0,0,rot))
    E((0,0,0),(.169,.025,.2),ink,g)
    for n in range(-2,3):E((.085*n,0,.21-.033*n*n),(.034,.027,.195),ink,g,(0,n*14,0))
def s_hall(v):
    school(4.8,19,3.45,(-.5,.08,2.78),(0,9,1.03),18,lights=False,name="s_hall")
    for i in range(5):
        y=3+i*3.27
        door((-2.32,y,0),(0,0,90),w=1.4,h=2.36)
        board(-1.92,y+.25,2.56,.94,.52,"0-0" if v=="number" and i==0 else "3-"+str(i+2))
        tube_light((0,y,3.3),on=i%2==0 and not(v=="dark" or v=="dim" and i<2),watt=34,color="#B9EBC4")
        if i<4:locker(1.64,y+1.3,opening=(86 if v=="locker" else 38 if v=="ajar" else 0) if i==0 else 0)
    if v!="fire":extinguisher((-1.47,2.86,0)).scale=(1.65,)*3
    B((-2.28,4.85,1),(.19,1.14,1.42),rust)
    label("소화전",(-2.17,4.85,1.26),.25,cream,rot=(90,0,90))
    B((-2.21,8.05,1.4),(.16,1.4,1),wood())
    for n in range(4):B((-2.12,7.61+n*.3,1.54),(.025,.26,.35),cream)
    B((1.8,6,.47),(.78,.76,.94),metal())
    C((1.8,6,1.22),.26,.56,blueglass())
    for i in range(8):B((0,15+i*.44,.1*i),(2.27,.45,.21),teal)
    exit_sign((0,16,2.6))
    if v=="door":door((0,10.33,0),w=1.45,h=2.55)
    if v=="hand":palm(2.21,3.85,1.87,-90)
    if v in ("student","near","bag"):
        y=4 if v=="near" else 8 if v=="bag" else 12
        pupil(.22,y)
        if v=="bag":bag(.53,y-.23,.61)
def blueglass():return plastic("#508C9D",.12)
def portrait(x,y,z,side=0):
    B((x,y,z),(1,.12,1.23),wood())
    B((x,y-.07,z),(.88,.032,1.1),"#5B4E3A")
    if side==2:return
    card(.86,1.08,(x,y-.0875,z),oil(int(abs(x*7)+z)%3,side<0))
def s_music(v):
    school(8,8,3.45,(-2.1,.16,2.94),(.24,5.12,.96),19,wooden=True,name="s_music")
    for i in range(15):B((-3.75+.51*i,7.91,1.56),(.45,.09,3),fabric(navy))
    for x in [-2.8,-1.39,0]:portrait(x,7.79,2.29,-1 if v=="portraits" else 1)
    area((3.9,.12),(-1.4,7.1,3.3),(-1.4,7.85,2.1),13,"#FFC98A",130).visible_glossy=False
    B((-1.4,6.25,.74),(2.6,.6,1.48),plastic(ink,.18))
    B((-1.4,5.79,.8),(2.66,.51,.16),ink)
    for i in range(35):
        x=-2.58+i*.069
        B((x,5.79,.898),(.066,.47,.047),ink if v=="keys" and i%5<3 else cream,b=.003)
        if i%7 not in (2,6):B((x+.03,5.89,.945),(.035,.27,.064),ink)
    C((-.35,6.2,1.62),.02,.26,gold);C((-.35,6.12,1.79),.1,.13,glow("#FFC46B",2.4),top=.06)
    point((-.35,5.95,1.7),26,"#FFB45E",.05)
    if v=="lid":B((-1.4,5.76,.99),(2.67,.59,.09),ink)
    B((-1.4,5,.49),(1.15,.46,.117),fabric(navy))
    for x in [-1.87,-.93]:
        for y in [4.86,5.14]:B((x,y,.23),(.067,.067,.46),ink)
    if v=="sit":pupil(-1.45,5,.1,True,180)
    area((1.2,.3),(-3.4,3.2,2.9),(-1.45,5,1.1),8,"#9FB4FF",60).visible_glossy=False
    for i in range(7):
        a=(i-3)*.41;x,y=2.99*sin(a),5.5-2.8*cos(a)
        side_chair((x,y,0),180+i*17-51,"#6E4633")
        if i%2==0:
            C((x*.83,y+.36,.55),.023,1.1,ink)
            B((x*.83,y+.36,1.11),(.59,.05,.44),ink,(-21,0,0 if v=="stands" else 180+i*17-51))
            if v=="stands":B((x*.83,y+.314,1.1),(.45,.021,.34),cream,(-21,0,0))
    if v!="gone":
        for i,x in enumerate([1.2,2.12,3]):
            E((x,7.59,1.35),(.336,.108,.36),wood())
            E((x,7.59,1.69),(.246,.1,.264),wood())
            E((x,7.48,1.57),(.105,.025,.104),ink)
            B((x,7.57,2.21),(.112,.087,1.16),gold)
            for j in range(5):B((x-.042+j*.021,7.451,1.89),(.004,.004,1.32),cream)
    desk(loc=(1.7,5.63,0))
    papers((1.33,5.62,.755))
    C((2,5.59,.995),.16,.48,wood(),top=.05)
    line((2,5.39,.81),(2+(.48 if v=="tempo" else -.48 if v=="tempo2" else -.14),5.39,1.43),.034,gold)
    for i in range(2):C((2.7+i*.47,5,.51),.22,.7,rust);C((2.7+i*.47,5,.87),.229,.04,cream)
    if v=="pages":
        for i in range(11):papers((i*.32-2.5,3.81+sin(i)*.47,.01),1,i,i*31)
def faucet(x,y,water=False):
    tube([(x,y,.89),(x,y,1.32),(x,y-.24,1.32),(x,y-.24,1.21)],.034,metal())
    if water:
        C((x,y-.24,.69),.027,1.05,glow("#BBDEFF",1))
        E((x,y-.4,.004),(.66,.567,.006),wet())
def bones(x,y,head=True,turn=False):
    C((x,y,.92),.04,1.84,cream)
    for i in range(7):E((x,y,1.12+i*.066),(.21-.014*abs(i-3),.11,.021),cream)
    for k in [-1,1]:
        line((x+.19*k,y,1.59),(x+.29*k,y,.79),.043,cream)
        line((x+.11*k,y,.97),(x+.12*k,y,.14),.05,cream)
        E((x+.117*k,y,.94),(.141,.094,.135),cream)
    if head:
        E((x,y,1.83),(.21,.18,.23),cream)
        for s in [-1,1]:E((x+.084*s,y-.153,1.86),(.057,.034,.073),ink)
        B((x,y-.13,1.71),(.16,.087,.072),ink)
        if not turn:E((x,y-.16,1.83),(.21,.13,.235),cream)
def cabinet(x,y,w=2.4):
    B((x,y,1.16),(w,.4,2.32),navy)
    for j in range(4):
        B((x,y-.32,.2+j*.53),(w,.46,.04),wood())
        for i in range(5):
            u=x-w*.42+i*w*.21
            C((u,y-.37,.39+j*.53),.104,.31,plastic(palette[(i+j)%7],.18))
            C((u,y-.37,.56+j*.53),.1,.04,cream)
    for s in [-1,0,1]:B((x+s*w*.5,y-.51,1.16),(.046,.06,2.32),teal)
def s_science(v):
    school(8.5,8,3.5,(.4,.18,3.18),(0,5,1),18,name="s_science")
    cabinet(.5,7.76,3.4)
    area((3.2,.1),(.5,6.9,2.75),(.5,7.6,1.1),12,"#BFE9FF",130).visible_glossy=False
    vent(1,.66,(-2.72,7.99,2.65))
    board(2.92,7.89,2.16,1.63,1.23,"H₂O")
    for x in [-1.82,1.82]:
        for y in [3.83,6.13]:
            B((x,y,.44),(2.16,1.04,.88),teal)
            B((x,y,.92),(2.35,1.18,.104),ink)
            faucet(x+.69,y+.35,v=="tap")
            B((x+.69,y,.982),(.61,.48,.027),metal())
            for i in range(4):
                u=x-.34+i*.159
                C((u,y-.3,1.116),.062,.3,plastic(rust if v=="liquid" else "#48B1BA",.12),top=.029)
                C((u,y-.3,1.3),.027,.09,cream)
            B((x,y-.31,1.07),(.82,.058,.044),wood())
            g=group("microscope",(x-.78,y,1),(0,0,0 if v=="scope" else x*34))
            B((0,0,0),(.41,.343,.058),cream,g=g)
            B((0,.11,.21),(.076,.07,.43),cream,g=g)
            C((0,-.034,.44),.085,.43,ink,g,(32 if v!="scope" else -66,0,0))
            stool((x,y-.92,0))
    C((-.05,4,.044),.31,.085,ink)
    if v!="bones":skeleton(-.05,4,turned=v=="skull").scale=(1.05,)*3
    x,y=(1.91,4) if v=="torso" else (-1.62,6)
    E((x,y,1.4),(.31,.18,.49),"#C49F78");E((x,y,2),(.155,.17,.19),cream)
    for k in [-1,1]:E((x+k*.104,y-.14,1.5),(.099,.055,.146),rust)
    if v=="jar":E((.5,7,1.55),(.37,.33,.53),gold)
    if v=="shade":pupil(.34,6.75,.3)
def basin(x,y,water=False):
    C((x,y,.417),.16,.82,cream)
    E((x,y,.85),(.49,.44,.18),cream)
    E((x,y-.06,.981),(.37,.35,.073),teal)
    faucet(x,y+.22,water)
def s_wash(v):
    school(7.3,7.6,3.31,(-3.21,.23,2.97),(.31,4.26,1.12),18,False,name="s_wash")
    B((-1.83,7.46,1.83),(3.47,.082,1.3),metal("#BBD0D1",.08))
    for i in range(3):
        if v!="sink" or i!=1:basin(-3+i*1.16,6.91,v=="water")
    for i in range(5 if v=="extra" else 4):
        y=6.91-i*1.16
        B((2.74,y,1.12),(1.68,1.159,2.24),navy)
        g=group("stall",(1.88,y+.54,0),(0,0,-58 if i==2 and v=="door" else 0))
        B((0,-.54,1.19),(.084,1.08,2.11),teal,g=g)
        B((-.06,-.87,1.34),(.09,.18,.22),glow("#FF3522" if v=="busy" else "#80DAC7",1.3),g=g)
    vent(.85,.42,(.72,7.51,2.64))
    C((-1.97,4,.23),.213,.46,gold,top=.275)
    line((-1.97,4,.16),(-2.56,4,1.87),.035,wood())
    C((-3.17,5.56,.34),.24,.68,navy)
    for i in range(7):E((.76+.34*sin(i*2.1),3.61+.5*cos(i*1.7),.002),(.2+.07*(i%3),.26+.06*(i%4),.005),wet(),rot=(0,0,i*37))
    if v=="mirror":pupil(-1.54,7.23,.7)
    if v=="palm":palm(-1.8,7.31,1.83)
    if v=="tracks":
        for i in range(9):E((.067+(-1)**i*.14,2.7+i*.44,.012),(.088,.18,.012),ink)


def s_gym(v):
    school(19,25,8,(-8.69,1,7.37),(1.54,12.6,1.91),19,False,False,True,name="s_gym")
    for y in [5,11,17,22]:
        for x in [-5,4]:area((3,2),(x,y,7.75),(x,y,0),171 if x<0 and y==17 else 0,"#FFE2B4")
        for x in [-9.37,9.37]:B((x,y,5.7),(.14,4,1.6),glow("#26374F",.5))
    for y in [5,11,17]:
        moon=area((3.8,1.5),(8.6,y,5.7),(1.5,y-2,0),150,"#8FB0F0",48);moon.visible_glossy=False
    for x in [-5,7]:B((x,12,.01),(.09,16,.01),cream)
    for y in [4,12,20]:B((1,y,.01),(12,.09,.01),cream)
    tube([(1+2.11*sin(i*.1),12+2.11*cos(i*.1),.02) for i in range(63)],.05,paint(cream),cyclic=True)
    B((0,23,.55),(18,4,1.1),wood())
    for s in [-1,1]:curtain(-7.55+(7.55 if s>0 else 0)+(1.9*s if v=="curtain" else 0),23.6,6.55,7.55,"#792B36")
    if v=="curtain":B((0,23.72,3.75),(3.9,.1,6.2),plastic("#030304",.9))
    board(0,22.7,6.6,12,1.12,"제 38 회   졸 업 식")
    board(8,22.6,4.65,2.66,1.66,"00:00")
    if v=="score":
        B((7.84,22.31,4.65),(3.23,.12,1.85),ink)
        label("88:88",(7.84,22.21,4.65),1.03,glow("#FF402A",5))
    wall_clock((-6,22.76,4.6),3+17/60 if v=="time" else 0,.89)
    if v=="time":point((-6,21.68,4.6),46,"#FF9634",.58)
    for x in [-5,7]:
        h=1.83 if v=="hoop" else 4
        B((x,12,h/2),(.17,.17,h),ink)
        B((x,12,h),(.15,2.74,1.71),cream)
        tube([(x+(.52 if x<0 else -.52)+.39*cos(i*.1),12+.39*sin(i*.1),h-.51) for i in range(63)],.06,paint(rust),cyclic=True)
    area((9,.4),(5.6,12,7.4),(8.9,12,.9),130,"#A9BEE8",120).visible_glossy=False
    for i in range(4):
        B((8.04+i*.4,12,.25+i*.43),(.42,15,.48),wood())
        if v=="crowd":
            for j in range(6):pupil(8.04+i*.4,7+j*1.69,i*.43,True,-90)
    for j in range(12):
        side_chair((-3+j*.69,17 if v=="chairs" else 16+sin(j)*1.28,0),180 if v=="chairs" else j*33)
    for i in range(4):B((-6.3,15,.12+i*.24),(2.4,1.65,.22),navy,b=.09)
    x,y,z=(2,22,1.1) if v=="cage" else (-3,8,0)
    for i in range(8):B((x+i*.22,y,z+.53),(.04,1,1.05),metal());E((x+i*.22,y,z+.84),(.24,)*3,rust)
    E((.44,9,2.18 if v=="ball" else 1.14 if v=="ball2" else .25),(.25,)*3,"#D05929")
    if v=="player":pupil(1,12)
def terminal(x,y,v):
    desk(loc=(x,y,0),w=2.2)
    B((x,y,1.16),(.96,.46,.79),cream)
    B((x,y-.24,1.18),(.85,.04,.66),navy)
    if v=="eye":
        E((x,y-.27,1.18),(.36,.031,.21),glow(cream,2))
        E((x,y-.32,1.18),(.15,.035,.18),ink)
    keyboard((x,y-.31,.76))
    papers((x+.75,y,.76))
def s_library(v):
    school(9,10,3.68,(-1.38,.1,3.4),(.17,5.66,.86),19,name="s_library")
    for j in range(4):
        x=-3.45+j*2.25+(.93 if v=="aisle" and j==1 else 0)
        h=5 if j!=2 else 4
        B((x,8,.235*h),(1.82,.21,h*.471),wood())
        for k in range(h):
            B((x,7.8,.05+.47*k),(1.9,.48,.062),wood())
            if v=="gone" and j==1 and k==3:continue
            for i in range(14):
                a=sin(i*14+k*3)
                B((x-.83+i*.126,7.69,.24+.47*k),(.11+.009*a,.23,.36+.08*a),palette[(i+k+j)%7],b=.002)
        board(x,7.72,h*.47+.21,1.72,.43,["100 철학","300 사회","500 기술","800 문학"][j])
    terminal(-1.5,3,v)
    B((-2.97,3,.52),(.7,.81,1.04),teal);label("반납",(-2.97,2.58,.83))
    for i in range(2):line((-3.49+i*.62,5,0),(-3.49+i*.62,5.66,2.73),.041,wood())
    for i in range(8):B((-3.18,5+i*.08,.3+i*.3),(.68,.13,.032),wood())
    for i in range(2):
        x=1.7;y=3.9+i*1.86
        desk(2.4,loc=(x,y,0))
        for j in range(3):
            u=x-.83+j*.83
            C((u,y,1.02),.021,.56,metal())
            C((u,y,1.29),.24,.21,glow("#FFDF69",6) if v=="lights" else teal,top=.13)
            if v=="lights":point((u,y,1.11),8,"#FFDE69")
            book(u,y-.24,.74,j)
            side_chair((u,y-.66,0),170,teal)
    for i in range(12):
        if v=="ring":book(.02+sin(i*pi/6),5.19+cos(i*pi/6),0,i,30*i)
        else:book(-2.61,4.98,i*.055,i,3*i)
    if v=="ladder":pupil(-3.17,5.49,1.47,True)
    if v=="float":book(-.23,4.26,1.96,0,16)
    if v=="face":pupil(-.12,6.3)
    for j in range(12):B((4.26,6,1.38+j*.143),(.15,4,.045),cream)
def s_nurse(v):
    school(8,8,3.4,(-3.58,.2,3.15),(.45,4.79,.92),18,name="s_nurse")
    for i in range(3):
        x=-2.55+i*2.49
        if i!=1 or v!="bed":
            B((x,6,.57),(1.77,3,.23),fabric("#EAE5D9"),b=.08)
            for s in [-.76,.76]:
                for y in [4.59,7.4]:C((x+s,y,.39),.04,.79,metal())
            B((x,6,.73),(1.7,2.28,.14),fabric("#C0D3CE"),b=.06)
            B((.78,4.25,.12) if i==1 and v=="pillow" else (x,7.08,.8),(1.13,.61,.23),fabric("#F4F2DD"),b=.11)
        if i<2:curtain(x+1.18,7.9,2.96,3.63 if v=="curtain" else 1.18,"#779487",-90)
    cabinet(-3.69,4.85,1.64)
    if v=="cabinet":B((-2.75,4.09,1.28),(1.41,.071,2.42),cream,-42)
    wall_clock((.1,7.91,2.41),3+17/60 if v=="time" else 0,.376)
    if v=="time":point((.1,7.41,2.41),11,"#FF9634",.28)
    board(2.5,7.89,1.93,1.73,1.36,"+ 보건실")
    terminal(-1.38,2.63,v)
    fan(-2.46,3.11,1.6)
    basin(3.46,3.7)
    B((1.33,2.77,.12),(.72,.73,.24),cream)
    B((1.33,3.02,1.25),(.104,.12,2.47),metal())
    B((1.33,3.02,2.47),(2.38 if v=="height" else .52,.24,.09),cream)
    C((1.33,2.96,1.3),.286,.08,cream,rot=(90,0,0))
    if v=="scale":point((1.33,2.64,1.29),6,"#FF582B",.12)
    line((1.33,2.9,1.3),(1.56 if v=="scale" else 1.1,2.9,1.46),.029,rust)
    if v=="quilt":E((-.06,5.96,.83),(.51,1.13,.47),fabric("#C0D3CE"))
    if v=="shade":pupil(1,5.85)
def s_radio(v):
    school(6,6,3,(-1.77,.08,2.73),(.11,4.07,1.07),20,False,name="s_radio")
    for i in range(14):B((-2.81+i*.43,5.92,1.5),(.37,.12,3),fabric(navy))
    for s in [-1,1]:
        B((s*2.27,5.67,1.78),(.98,.47,1.65),ink)
        for z in [1.47,2.12]:C((s*2.27,5.414,z),.27,.07,teal,rot=(90,0,0))
    area((1.9,.08),(0,5.2,2.9),(0,5.75,2.4),5,"#FFD6A0",130).visible_glossy=False
    area((3.2,.5),(0,5.1,1.56),(0,3,1.1),7,"#A9CBE0",150).visible_glossy=False
    board(0,5.74,2.45,2.2,.63,"")
    label("ON AIR",(0,5.641,2.45),.438,glow("#FF402B",7) if v in ("air","signal") else rust)
    if v in ("air","signal"):point((0,5,2.51),36,"#FF4126")
    for i in range(4):
        x=-1.28+i*.83
        B((x,5.51,1.56),(.817,.55,.71),ink)
        B((x,5.202,1.56),(.718,.06,.59),glow("#8AA6B2",.4 if v!="signal" else 2))
        if v=="monitor":label("3-0",(x,5.16,1.56),.31,ink)
        else:
            for k in range(4):B((x-.26+k*.167,5.168,1.52),(.115,.02,.23),navy)
    desk(4.47,1.3,.87,loc=(0,3.88,0))
    B((-.39,3.91,.964),(2.09,1.12,.15),navy)
    for i in range(14):
        x=-1.32+i*.14
        B((x,3.78,1.051),(.027,.66,.02),ink)
        B((x,4 if v in ("sliders","signal") else 3.58+.15*sin(i),1.09),(.106,.11,.081),cream)
        for j in range(3):C((x,4.21+j*.09,1.098),.039,.097,palette[j])
    for x in [-1.38,.6]:
        line((x,4.36,1.05),(x,3.57,1.32 if v=="mic" else 1.98),.025,metal())
        E((x,3.57,1.32 if v=="mic" else 1.98),(.1,.115,.19),fabric(ink))
    z=1.99 if v=="phones" else 1.05
    tube([(1.78+.21*cos(i*.1),3.67,z+.31*sin(i*.1)) for i in range(32)],.041,paint(ink))
    for i in [-1,1]:E((1.78+i*.21,3.67,z),(.08,.15,.15),navy)
    B((1.13,3.82,.93),(.67,.87,.053),cream)
    if v=="script":label("결석 1명",(1.13,3.8,.96),.2,"#7E1512",rot=(0,0,90))
    B((1.61,4.36,1.28),(.86,.33,.73),ink)
    for x in [1.47,1.74]:C((x,4.16,1.33),.099,.066,cream,rot=(90,0,0))
    keyboard((-1.81,3.7,.895),90)
    office_chair((-.16,2.57,0),34 if v=="chair" else 176)
    if v=="dj":pupil(-.16,2.6,0,True,180)

