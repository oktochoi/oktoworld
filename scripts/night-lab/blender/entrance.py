"""CAM 08 경비실 입구. 안쪽에 내가 있다. 복도는 붉은 비상등 하나로 이어진다."""
from kit import *
from props import *

W, L, H = 3.1, 17.0, 2.7
AT = (-W / 2, 5.0, 0)
LEFT, RIGHT = (0, 0, 90), (0, 0, -90)


def guard_door(open_=0, text_=("경비실", "SECURITY"), pad="#FF3A22"):
    g = door(AT, LEFT, "#40545C", 1.0, 2.1, text_, window=True, open_=open_, lit=None if open_ else "#4F8F78", name="guard")
    box((0.13, 0.035, 0.2), (0.72, -0.018, 1.12), plastic("#16181A", 0.25), 0.008, parent=g)
    for i in range(12):
        box((0.022, 0.012, 0.018), (0.69 + i % 3 * 0.03, -0.038, 1.13 - i // 3 * 0.026), plastic("#5E6467", 0.4), 0.003, parent=g)
    box((0.09, 0.008, 0.026), (0.72, -0.038, 1.185), glow(pad, 4), 0.002, parent=g)
    return g


def sticker(word="CCTV 녹화 중", sub="24시간 촬영하고 있습니다", color="#D9B21C"):
    def draw(d, im):
        d.rectangle((0, 0, 460, 600), fill=color)
        d.rounded_rectangle((90, 110, 300, 230), 20, fill="#15130A")
        d.polygon([(300, 150), (370, 115), (370, 225), (300, 190)], fill="#15130A")
        d.ellipse((130, 135, 200, 205), fill=color)
        d.text((230, 350), word, font=font(66, "ExtraBold"), fill="#15130A", anchor="mm")
        d.text((230, 440), sub, font=font(32, "SemiBold"), fill="#15130A", anchor="mm")
    return sign(0.42, 0.55, (-W / 2, 3.55, 1.55), picture(f"cctv-{word}", 460, 600, draw), LEFT, 0.006, name="sticker")


def build():
    scene = reset()
    ambient((0.08, 0.05, 0.05), 0.05)
    room(W, L, H, tiles("#6B6A66", "#605F5B", 0.6, 0.09, 0.003, 0.6), wall("#8F9290", "#4A4F52", 1.1, "#8C2A20", 0.6), None)
    ceiling_grid(W, L, H, paint("#9A9B97", 0.9, 0.5, 0.2), paint("#777976", 0.4), missing={(1, 11)})
    box((W + 1, L + 1, 0.1), (0, L / 2, H + 0.5), concrete("#1E1F1F"), 0)
    skirting(W, L, paint("#17191B", 0.35), 0.13)
    guard_door()
    sticker()
    tube_light((-0.35, 4.6, H - 0.03), 1.2, 62, "#E4ECEF", name="tube0")
    for i, y in enumerate((9.0, 13.4)):
        tube_light((0, y, H - 0.03), 1.2, 0, on=False, name=f"dead{i}")
    # 비상등.
    e = group("alarm", (W / 2, 10.4, 2.25), RIGHT)
    box((0.16, 0.06, 0.16), (0, -0.03, 0), plastic("#26292C"), 0.01, parent=e)
    ball(0.06, (0, -0.08, 0), glow("#FF1E10", 26), (1, 1, 1), parent=e)
    point((W / 2 - 0.22, 10.4, 2.25), 62, "#FF2A18", 0.05, name="alarmlight")
    door((W / 2, 7.4, 0), RIGHT, "#59605F", label=("B", "보일러실"), window=False, handle=-1, name="boiler")
    door((0.0, L, 0), color="#4B5250", name="end", lit="#120606")

    def rule(d, im):
        d.rectangle((0, 0, 600, 800), fill="#D9D3BF")
        d.rectangle((0, 0, 600, 110), fill="#26343A")
        d.text((300, 58), "야간 근무 수칙", font=font(60), fill="#F0EEE4", anchor="mm")
        for i, t in enumerate(["1. 화면을 확인한다", "2. 다르면 신고한다", "3. 문을 잠근다", "4. 두드려도 열지", "    않는다"]):
            d.text((50, 200 + i * 105), t, font=font(50, "SemiBold"), fill="#26282B", anchor="lm")
    frame(0.62, 0.83, (W / 2, 3.6, 1.55), picture("rule", 600, 800, rule), RIGHT, "#202224", "rule")
    # 접이의자와 우산통.
    side_chair((1.18, 5.2, 0), -86, "#3C474C", name="seat")
    can = lathe([(0, 0), (0.12, 0), (0.12, 0.5), (0.114, 0.5), (0.11, 0.01), (0, 0.01)], (-1.35, 6.25, 0), metal("#5F6466"), name="umbrella")
    for i, (a, c) in enumerate(((6, "#17191B"), (-8, "#6A1512"))):
        cyl(0.028, 0.75, (-1.35 + i * 0.05, 6.25, 0.45), fabric(c), r2=0.008, rot=(a, a / 2, 0), parent=None, name="umbrella")
    vent(0.5, 0.3, (W / 2, 5.4, 2.35), RIGHT)
    camera((1.15, 0.15, 2.48), (-0.6, 6.0, 0.95), 20)
    setup(haze=0.013, exposure=0.9, haze_color=(1.0, 0.9, 0.88))
    return scene


def shadow():
    f = figure((0.25, 9.0, 0), 0, 1.75)
    for ob in everything(f):
        ob.visible_camera = ob.visible_glossy = False
    spot((0.35, 12.6, 1.9), (0.1, 4.0, 0), 850, "#FF3A22", 60, 0.8, 0.02)


VARIANTS = {
    "guard-open": lambda: (hide(find("guard")), guard_door(48, pad="#59F0A0")),
    "pad-green": lambda: (hide(find("guard")), guard_door(12, pad="#59F0A0")),
    "sticker-text": lambda: (hide(find("sticker")), sticker("너를 녹화 중", "계속 보고 있습니다", "#B3261E")),
    "rule-gone": lambda: hide(find("rule")),
    "seat-block": lambda: move("seat", (-0.75, 5.0, 0), -4),
    "boiler-open": lambda: (hide(find("boiler")), door((W / 2, 7.4, 0), RIGHT, "#59605F", label=("B", "보일러실"), window=False, handle=-1, open_=70)),
    "extra-guard": lambda: door((-W / 2, 7.6, 0), LEFT, "#40545C", 1.0, 2.1, ("경비실", "SECURITY"), lit="#4F8F78", name="twin"),
    "light-out": lambda: (hide(find("tube0")), gloom(W, L, H, 0.7)),
    "alarm-off": lambda: (hide(find("alarm")), hide(find("alarmlight"))),
    "shadow": shadow,
    "walled": lambda: box((W, 0.2, H), (0, 8.8, H / 2), wall("#8F9290", "#4A4F52", 1.1, "#8C2A20", 0.6), 0),
    "doll": lambda: doll((-0.85, 4.75, 0), 32, scale=1.7),
    "visitor-1": lambda: figure((0.15, 10.0, 0), 5, 2.15),
    "visitor-2": lambda: figure((-0.1, 7.6, 0), 8, 2.15, tilt=8),
    "visitor-3": lambda: figure((-0.86, 5.05, 0), -84, 2.12, pose="reach"),
    "visitor-4": lambda: figure((0.05, 2.35, 0), 18, 2.05, tilt=20),
    "umbrellas": lambda: [cyl(0.02, 0.9, (-1.0 + i * 0.4, 6.8, 0.45), fabric("#17191B"), r2=0.03, name="open") and lathe([(0, 0.98), (0.2, 0.93), (0.42, 0.78), (0.5, 0.66)], (-0.9 + i * 0.62, 6.6 + i * 0.4, 0.0), fabric(("#17191B", "#6A1512", "#17191B", "#17191B")[i]), smooth=180, seg=16) for i in range(4)],
    "flicker": lambda: hide(find("tube0")),
}
