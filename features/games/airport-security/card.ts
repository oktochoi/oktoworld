import type { Settled } from "@/engines/airport/career";
import { RANKS } from "@/engines/airport/economy";
import type { ItemId } from "@/engines/airport/items";
import { SIDE, paintCard, picture } from "../card-kit";

const won = (value: number) => `${value < 0 ? "-" : ""}₩${Math.abs(value).toLocaleString("ko-KR")}`;

/** 사원증과 그날의 급여명세서. 실제 급여로 읽히지 않게 게임 속 돈이라고 적는다. */
export function payCard({ slip, net, found, career }: Settled, thumb: (id: ItemId) => string): Promise<Blob> {
  const rank = RANKS[career.rank].name;
  const day = career.history.at(-1)?.day ?? career.day - 1;
  return paintCard(`${rank}${slip.map(({ name }) => name).join("")}`, async (c, write) => {
    c.fillStyle = "#BFD9EC";
    c.fillRect(0, 0, SIDE, SIDE);
    c.fillStyle = "#A9C8E0";
    for (let i = 0; i < 12; i++) c.fillRect(0, i * 96, SIDE, 3);
    // 사원증
    c.save();
    c.translate(70, 120);
    c.rotate(-0.035);
    c.fillStyle = "#326BEE";
    c.fillRect(150, -160, 26, 180);
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(0, 0, 330, 470, 26);
    c.fill();
    c.fillStyle = "#17304D";
    c.beginPath();
    c.roundRect(0, 0, 330, 92, [26, 26, 0, 0]);
    c.fill();
    write("OKTO INTERNATIONAL", 165, 58, 26, { weight: 900, align: "center", most: 290 });
    c.fillStyle = "#D8E8F4";
    c.beginPath();
    c.roundRect(75, 122, 180, 180, 20);
    c.fill();
    // 제복을 입은 사람
    c.fillStyle = "#F2BE97";
    c.beginPath();
    c.arc(165, 208, 44, 0, 7);
    c.fill();
    c.fillStyle = "#17304D";
    c.beginPath();
    c.roundRect(98, 252, 134, 50, [40, 40, 0, 0]);
    c.fill();
    c.fillRect(116, 158, 98, 32);
    c.fillRect(106, 186, 118, 10);
    c.fillStyle = "#FFD469";
    c.fillRect(156, 164, 18, 16);
    write(rank, 165, 366, 50, { weight: 900, fill: "#182D4A", align: "center", most: 290 });
    write(`${day}일째 근무`, 165, 416, 28, { fill: "#4C607C", align: "center", most: 290 });
    c.restore();
    // 급여명세서
    const [x, y, w] = [450, 90, 560];
    const h = 250 + slip.length * 52 + 130;
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w, y + h);
    for (let i = 0; i < 20; i++) c.lineTo(x + w - ((i + 0.5) * w) / 20, y + h + (i % 2 ? 0 : 14));
    c.lineTo(x, y + h);
    c.fill();
    write("급여명세서", x + w / 2, y + 76, 46, { weight: 900, fill: "#182D4A", align: "center", most: w });
    write("AIRPORT SECURITY", x + w / 2, y + 116, 24, { fill: "#4C607C", align: "center", most: w });
    slip.forEach((line, i) => {
      const at = y + 184 + i * 52;
      write(line.name, x + 36, at, 30, { fill: "#182D4A", most: 280 });
      write(won(line.amount), x + w - 36, at, 30, { fill: line.amount < 0 ? "#B42A2A" : "#182D4A", align: "right", most: 220 });
    });
    const end = y + 184 + slip.length * 52;
    c.fillStyle = "#182D4A";
    c.fillRect(x + 36, end, w - 72, 4);
    write("받는 돈", x + 36, end + 66, 32, { fill: "#182D4A" });
    write(won(net), x + w - 36, end + 70, 54, { weight: 900, fill: "#182D4A", align: "right", most: 360 });
    write("게임 속 돈이에요", x + w - 36, end + 112, 22, { fill: "#4C607C", align: "right" });
    // 새로 찾은 물건
    if (found.length) {
      write(`도감에 새로 담은 물건 ${found.length}`, 70, 700, 28, { weight: 900, fill: "#17304D", most: 340 });
      const seen = await Promise.all(found.slice(0, 6).map((id) => picture(thumb(id))));
      seen.forEach((image, i) => c.drawImage(image, 70 + (i % 3) * 116, 722 + Math.floor(i / 3) * 116, 104, 104));
    }
    write("OKTO WORLD", 70, 1030, 28, { weight: 900, fill: "#17304D" });
    write(`${location.host}/games/airport-security`, SIDE - 60, 1030, 26, { fill: "#17304D", align: "right", most: 640 });
  });
}
