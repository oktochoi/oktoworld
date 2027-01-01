import airport from "./covers/airport.jpg";
import buzzer from "./covers/buzzer.jpg";
import constellation from "./covers/constellation.jpg";
import corridor from "./covers/corridor.jpg";
import dontscream from "./covers/dontscream.jpg";
import echo from "./covers/echo.jpg";
import faces from "./covers/faces.jpg";
import gravity from "./covers/gravity.jpg";
import inkhero from "./covers/inkhero.jpg";
import laserescape from "./covers/laserescape.jpg";
import maze from "./covers/maze.jpg";
import monitors from "./covers/monitors.jpg";
import nemesis from "./covers/nemesis.jpg";
import sentinel from "./covers/sentinel.jpg";
import timethief from "./covers/timethief.jpg";
import walker from "./covers/walker.jpg";
import type { ArtworkId } from "@/lib/catalog/types";

/** 체험의 표지 사진. 장면을 만든 방법은 scripts/cover-lab에 있다. */
export const covers = {
  airport,
  buzzer,
  constellation,
  corridor,
  dontscream,
  echo,
  faces,
  gravity,
  inkhero,
  laserescape,
  maze,
  monitors,
  nemesis,
  sentinel,
  timethief,
  walker,
};

export type CoverId = keyof typeof covers;

export const hasCover = (id: ArtworkId): id is CoverId => id in covers;
