"""Wonder Park · shared fairground models."""
from campus import *
red="#B03F44";blue="#396392";yellow="#E0A935";pink="#CB827E"
colors=[red,blue,teal,yellow,pink,"#704676"]
def pong(x,y,z,k=1,a=0,head=False,eyes=False):
    g=group("Pong",(x,y,z),(0,0,a));g.scale=(k,)*3
    fur=fabric("#E9D9AF");ribbon=fabric("#EFB524")
    E((0,0,.45),(.51,.42,.46),fur,g)
    for s in [-1,1]:
        E((s*.23,0,1.09),(.14,.11,.38),fur,g,(0,s*10,0))
        E((s*.23,-.077,1.1),(.075,.043,.27),fabric(pink),g,(0,s*10,0))
        E((s*.173+(.05 if eyes else 0),-.395,.49),(.049,.025,.068),ink,g)
        E((s*.18,-.137,-.028),(.2,.115,.13),ribbon,g,(0,-s*18,0))
    E((.316,-.166,1.21),(.16,.095,.27),fur,g,(32,-15,0))
    E((0,-.232,-.04),(.08,.096,.09),ribbon,g)
    E((0,-.433,.401),(.051,.03,.035),navy,g)
    tube([(-.096,-.416,.36),(0,-.428,.323),(.096,-.416,.36)],.013,paint(navy),parent=g)
    star(.295,-.348,.36,.079,navy,g)
    if not head:
        E((0,0,-.39),(.39,.315,.53),fur,g)
        for s in [-1,1]:
            E((s*.404,0,-.36),(.13,.15,.31),fur,g,(0,-s*21,0))
            E((s*.216,-.1,-.85),(.19,.27,.2),fur,g)
def rail(x,y,z,length,r=0):
    g=group("rail",(x,y,z),(0,0,r));m=metal("#988F82")
    for i in range(int(length/.44)+1):C((i*.44,0,.46),.022,.92,m,g)
    for h in [.45,.93]:line((0,0,h),(length,0,h),.036,m,g)
def lamp(x,y,on=True):
    C((x,y,1.75),.07,3.5,ink,top=.036)
    E((x,y,3.66),(.21,.21,.31),glow("#FFE1A1",5) if on else cream)
    C((x,y,4),.33,.2,ink,top=.04)
    if on:point((x,y,3.28),85,"#FFBF76",.36)
def park(eye,target,lens=22,fill=430,exposure=1.15,warm=()):
    reset();random.seed(22)
    sky()
    room(74,60,1,tiles("#5C5759","#6E6764",.66,rough=.14,scuff=.9),None,None,"")
    fog((70,44,9),(0,23,4.45),.011,(.72,.8,1))
    for i in range(32):
        x,y=random.uniform(-36,29),random.uniform(25,44)
        h=random.uniform(2,6)
        B((x,y,h*.5),(3,4,h),"#0D121C")
        C((x,y,h+1.6),2,3.2,["#2A1418","#121D2C","#12211F","#2B2111","#2A1A1B","#1C1424"][i%6],top=.05,n=8)
        if i%5==1:B((x,y-2.03,h*.62),(.34,.04,.5),glow("#C98A3C",1.6))
        if i%3==0:line((x,y,h+2),(x,y,h+5),.045,ink)
    for i in range(27):
        x=i*2.5-33
        C((x,21,1),.14,2,ink)
        for j in range(3):C((x,21,2+j*.86+sin(i)),1.46-j*.24,2.7,"#122420",top=.04,n=9)
    for i in range(5):lamp(i*6-13,19,i in(1,4))
    area((10,8),(-9,4,13),(0,11,1),fill,"#86A8F0",120)
    for x,y,z,k in warm:point((x,y,z),k,"#FFB061",.3)
    random.seed(5)
    for i in range(46):
        x,y=random.uniform(-9,9),random.uniform(2.4,15)
        box((.16,.1,.002),(x,y,.006),paint(["#B9B09A","#8E3A38","#5C6B7E","#A98B4A"][i%4],.8),0,(random.uniform(-5,5),random.uniform(-5,5),random.uniform(0,360)))
    camera(eye,target,lens);setup(exposure=exposure)
def horse(x,y,z,a,i,v):
    g=group("horse",(x,y,z),(0,0,a))
    coat=plastic([cream,"#C7B5A6",pink,"#9EB8BE","#AB7758",cream,cream,"#957560"][i%8])
    trim=colors[i%6]
    E((0,0,0),(.57,.213,.257),coat,g)
    E((.383,0,.275),(.2,.165,.41),coat,g,(0,28,0))
    h=group("head",(.59,0,.57),(0,0,-80 if v=="heads" else 0),parent=g)
    E((.06,0,0),(.268,.145,.173),coat,h,(0,22,0))
    E((.26,0,-.11),(.129,.113,.11),coat,h)
    for s in [-1,1]:
        E((-.067,s*.081,.161),(.054,.038,.11),coat,h,(0,-16,0))
        E((.073,s*.143,.052),(.037,.025,.04),glow("#FF390B",28) if v=="eyes" else ink,h)
        tube([(.302,s*.116,-.1),(.1,s*.26,-.42),(-.55,s*.23,-.45)],.018,paint(trim),parent=h)
        for j in [-1,1]:
            f=j*.35;dx=.21*s*j
            tube([(f,0,-.06),(f+dx,s*.126,-.32),(f+dx-.08,s*.126,-.57)],.066,coat,parent=g)
            E((f+dx-.08,s*.126,-.59),(.094,.076,.08),gold,g)
    E((0,0,.189),(.246,.248,.101),fabric(trim),g)
    for j in range(7):E((.184+j*.04,0,.19+j*.07),(.102,.184,.113),trim,g)
    tube([(-.45,0,.083),(-.72,.016,.018),(-.784,0,-.36),(-.93,0,-.53)],.086,paint(trim),parent=g)
def carousel(v):
    park((5.45,.45,3.45),(0,9.1,1.94),21)
    brass=metal("#CBA65B",.25)
    for z,r,h,c in [(.17,3.72,.32,red),(.36,3.8,.13,brass),(.46,3.7,.1,wood()),(2,.93,3,red),(3.55,3.9,.21,gold),(3.77,3.97,.28,red)]:
        C((0,9,z),r,h,c,n=80)
    for i in range(32):
        a=tau*i/32
        # two tapered radial ribs support each canvas panel
        for j in range(4):
            b=a+tau*j/128
            line((0,9,5.26),(3.95*sin(b),9-3.95*cos(b),3.94),.109,cream if i%2 else red)
        E((3.91*sin(a),9-3.91*cos(a),3.62),(.405,.088,.302),cream if i%2 else red,rot=(0,0,360*i/32))
        for j in range(2):
            b=a+j*tau/64
            E((3.98*sin(b),9-3.98*cos(b),3.86),(.066,)*3,glow("#FFE397",8 if v=="bulbs" or i%3==1 else .42))
    for i in range(10):
        a=tau*i/10+(.34 if v=="spin" else .58 if v=="spin2" else .05)
        x,y=2.69*sin(a),9-2.69*cos(a)
        C((x,y,1.98),.039,3,brass)
        B((.96*sin(a),9-.96*cos(a),1.99),(.52,.054,2.3),metal("#B9CEDB",.08),i*36)
        z=1.48+.195*cos(3*a)
        if i!=1 or v!="gone":horse(x,y,z,i*36+(180 if i==1 and v=="turn" else 0),i,v)
        if i==1 and v=="pong":pong(x,y-.12,z+.81,.63,8)
        if i%2==0:point((x,y,3.22),58,"#FFCE7D",.59)
    for i in range(3):B((1.4,4.58+i*.31,.075+i*.15),(2,.32,.15),wood())
    rail(-4.6,4.7,0,4.8);rail(2.7,4.7,0,3.1);rail(4.8,5,0,8,90)
    B((3.07,4.32,.52),(.68,.49,1.04),teal)
    for i in range(4):C((2.86+i*.14,4.32,1.061),.044,.04,colors[i])
    star(-.22,4.56,.26,.26,gold)
    if v=="shadow":shadeperson(.11,4.92,0,True)

