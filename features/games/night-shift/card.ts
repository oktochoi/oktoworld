import { CAMERAS } from "@/engines/night/anomalies";

import { SIDE, paintCard, picture } from "../card-kit";
import { patchFor,src } from "./film";
import { ENDINGS } from "./records";
import type { Result } from "./session";
import { subject } from "./still";

/** 야간 근무 보고서. 위에는 놓친 것이 찍힌 화면, 없으면 가장 오래 본 화면을 붙인다. */
export function nightCard({ shift, report }: Result): Promise<Blob> {
  const ending = ENDINGS[shift.ending ?? "normal"];
  const missed = shift.history.find((h) => h.outcome === "missed" && subject(h.id, h.camera, h.frame,shift.theme).frame);
  const of = missed ? subject(missed.id, missed.camera, missed.frame,shift.theme) : null;
  const camera = of?.camera ?? report.favorite ?? "lobby";
  return paintCard(`${ending.name}${of?.name ?? ""}`, async (c, write) => {
    c.fillStyle = "#0B0F11";
    c.fillRect(0, 0, SIDE, SIDE);
    const [x, y, w] = [60, 150, SIDE - 120];
    const h = (w * 9) / 16;
    c.drawImage(await picture(src(camera, "base",shift.theme)), x, y, w, h);
    const patch = of?.frame ? patchFor(shift.theme,camera,of.frame) : undefined;
    if (patch && of?.frame) {
      const [px, py, pw, ph] = patch.box;
      c.drawImage(await picture(src(camera, of.frame,shift.theme)), x + px * w, y + py * h, pw * w, ph * h);
      const f = patch.focus;
      if (f && f[2] < 0.7) {
        c.strokeStyle = "#E6AD59";
        c.lineWidth = 5;
        c.beginPath();
        c.ellipse(x + (f[0] + f[2] / 2) * w, y + (f[1] + f[3] / 2) * h, (f[2] / 2 + 0.02) * w, (f[3] / 2 + 0.03) * h, 0, 0, 7);
        c.stroke();
      }
    }
    // 화면의 가로줄
    c.fillStyle = "rgba(0,0,0,.2)";
    for (let line = y; line < y + h; line += 5) c.fillRect(x, line, w, 1.5);
    write(`CAM ${String(CAMERAS[camera].no).padStart(2, "0")}`, x + 20, y + 44, 30, { weight: 900 });
    write("야간 근무 보고서", 60, 104, 40, { weight: 900, fill: "#F0F6F2" });
    write("NIGHT SHIFT", SIDE - 60, 104, 34, { weight: 900, fill: "#85E6BA", align: "right" });
    write(of ? `놓친 것: ${of.name}` : "놓친 것이 없어요", x, y + h + 48, 30, { fill: of ? "#E6AD59" : "#85E6BA" });
    write(ending.name, 60, 840, 76, { weight: 900, fill: "#F0F6F2", most: 660 });
    write(`막아 냄 ${report.found}   놓침 ${report.missed}   틀린 신고 ${report.wrong}`, 60, 900, 36, { fill: "#B8C7BE", most: 660 });
    write(`${report.score.toLocaleString("ko-KR")}점`, SIDE - 60, 906, 44, { weight: 900, align: "right", most: 300 });
    // 결재 도장
    c.save();
    c.translate(SIDE - 126, 788);
    c.rotate(-0.16);
    c.strokeStyle = "#FF6F61";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(0, 0, 58, 0, 7);
    c.stroke();
    write(report.grade, 0, 26, 74, { weight: 900, fill: "#FF6F61", align: "center", most: 100 });
    c.restore();
    write("OKTO WORLD", 60, 1012, 28, { weight: 900, fill: "#8FA197" });
    write(`${location.host}/games/night-shift`, SIDE - 60, 1012, 26, { fill: "#8FA197", align: "right", most: 600 });
  });
}
