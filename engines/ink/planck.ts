/**
 * planck은 반드시 이 파일로 부른다. 부르는 차례가 뜻을 가진다.
 * 앞줄이 Math를 바꾸고, planck이 그것을 붙잡고, 뒷줄이 되돌린다. 셋은 한 번에 이어서 실행된다.
 */
import "./exact-on.ts";
import { Box, Chain, Circle, RevoluteJoint, Rot, World, type Body, type Contact, type Fixture } from "planck";
import "./exact-off.ts";

export { Box, Chain, Circle, RevoluteJoint, Rot, World, type Body, type Contact, type Fixture };
