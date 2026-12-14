// 场景装配：地表 + 山道 + 地物 + 两个角色 + 叙事循环。
import * as THREE from 'three';
import { U } from './env.js';
import { buildGround, buildRoad, SPOT } from './terrain.js';
import { buildProps, groundDetail, roadMap } from './props.js';
import { buildWusong, buildTiger } from './actors.js';
import { createNarrative } from './narrative.js';

export function buildScene({ env, hud }) {
  const group = new THREE.Group();
  group.add(buildGround(groundDetail()));
  group.add(buildRoad(roadMap()));

  // 这些位置不种树：打虎的空场、枯树、虎的藏身处、几个机位
  const S = SPOT.stone;
  const clear = [[S.x + 1.5, S.z, 6.5], [SPOT.deadTree.x, SPOT.deadTree.z, 2.4], [S.x - 9.5, S.z - 2, 3],
    [S.x + 11.5, S.z - 2.5, 6], [S.x + 7.5, S.z + 7.5, 4], [SPOT.tavern.x, SPOT.tavern.z, 8.5], [SPOT.shrine.x, SPOT.shrine.z, 5.5]];
  const props = buildProps(group, { clear });

  const wusong = buildWusong(); group.add(wusong.root);
  const tiger = buildTiger(); group.add(tiger.root);
  const story = createNarrative({ group, wusong, tiger, env, hud, stoneTop: props.stoneTop });

  return {
    group, story, wusong, tiger,
    center: new THREE.Vector3(0, 6, -10),
    update(now, dt) {
      story.update(dt);
      U.uWind.value = 0.45 + story.state.gust * 1.9;      // 虎来之前那阵狂风
      props.update(now, story.state.gust);
    },
  };
}
