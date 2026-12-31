// The Marrow Institute, Site Kelder. Pure data: shared by renderer, simulation and tests.
import DIMS from './props.json' with { type: 'json' };
export { DIMS };
export const H = 3.2;
// id: [x, z, width, depth, theme, height?]
const R = {
  cellA: [0, 0, 4, 5, 'cell'], cellB: [4, 0, 4, 5, 'cell'], cell3: [8, 0, 4, 5, 'cell'], cell4: [12, 0, 4, 5, 'cell'], wash: [16, 0, 4, 5, 'wash'],
  block: [0, 5, 20, 4, 'hall'], canteen: [0, 9, 10, 8, 'cell'], guardpost: [10, 9, 6, 8, 'sec'],
  c1: [20, 5, 4, 30, 'hall'], obs1: [24, 5, 6, 6, 'lab'], ch1: [30, 3, 14, 12, 'test', 5], gallery: [24, 15, 20, 12, 'test', 5],
  ch3: [24, 27, 10, 8, 'test', 4], obs3: [34, 27, 8, 8, 'lab'],
  office: [0, 17, 8, 9, 'office'], lab: [8, 17, 12, 9, 'lab'], archive: [0, 26, 8, 9, 'office'], medbay: [8, 26, 12, 9, 'lab'],
  c2: [0, 35, 44, 4, 'hall'], gen: [0, 39, 16, 12, 'tech', 5], tunnel: [16, 39, 4, 20, 'tech'], cold: [0, 51, 16, 8, 'cold', 4],
  security: [20, 39, 10, 8, 'sec'], armory: [20, 47, 10, 6, 'sec'], broadcast: [20, 53, 10, 6, 'sec'], admin: [30, 39, 6, 20, 'admin', 3.6],
  council: [36, 39, 14, 10, 'admin', 4], director: [36, 49, 14, 10, 'admin', 4],
  core: [20, 59, 16, 10, 'test', 6], interlock: [14, 59, 6, 8, 'tech'], lift: [36, 61, 6, 5, 'tech', 4],
  home: [100, 60, 11, 8, 'home', 2.8], surface: [100, 0, 44, 44, 'snow', 0],
};
export const ROOMS = Object.fromEntries(Object.entries(R).map(([id, [x, z, w, d, theme, h]]) => [id, { id, x, z, w, d, theme, h: h ?? H }]));
export const DARK = ['cold', 'tunnel', 'archive', 'interlock']; // dead circuits: never lit by mains
// [id, axis ('x' = wall runs along x), x, z, roomA, roomB, lock]
export const DOORS = [
  ['cellA', 'x', 2, 5, 'cellA', 'block', 'seal'], ['cellB', 'x', 6, 5, 'cellB', 'block', 'seal'], ['cell3', 'x', 10, 5, 'cell3', 'block', 'seal'], ['cell4', 'x', 14, 5, 'cell4', 'block', 'seal'],
  ['wash', 'x', 18, 5, 'wash', 'block', ''], ['canteen', 'x', 5, 9, 'canteen', 'block', ''], ['guardpost', 'x', 13, 9, 'guardpost', 'block', 'L1'],
  ['block', 'z', 20, 7, 'block', 'c1', 'seal'], ['obs1', 'z', 24, 8, 'c1', 'obs1', ''], ['ch1', 'z', 30, 8, 'obs1', 'ch1', 'seal'],
  ['gallery', 'z', 24, 21, 'c1', 'gallery', 'seal'], ['ch3', 'z', 24, 31, 'c1', 'ch3', 'seal'], ['obs3', 'z', 34, 31, 'ch3', 'obs3', 'L2'],
  ['lab', 'z', 20, 21, 'lab', 'c1', 'L1'], ['office', 'z', 8, 21, 'office', 'lab', ''], ['medbay', 'z', 20, 30, 'medbay', 'c1', ''], ['archive', 'z', 8, 30, 'archive', 'medbay', 'L2'],
  ['c2', 'x', 22, 35, 'c1', 'c2', 'seal'], ['gen', 'x', 8, 39, 'gen', 'c2', ''], ['tunnel', 'x', 18, 39, 'tunnel', 'c2', ''], ['gen2', 'z', 16, 45, 'gen', 'tunnel', ''], ['cold', 'z', 16, 55, 'cold', 'tunnel', ''],
  ['security', 'x', 25, 39, 'security', 'c2', 'L2'], ['armory', 'x', 25, 47, 'armory', 'security', 'code'], ['admin', 'x', 33, 39, 'admin', 'c2', 'L3'],
  ['council', 'z', 36, 44, 'council', 'admin', ''], ['director', 'z', 36, 54, 'director', 'admin', 'glyph'], ['broadcast', 'z', 30, 56, 'broadcast', 'admin', 'L3'],
  ['core', 'x', 33, 59, 'core', 'admin', 'L4'], ['interlockN', 'x', 18, 59, 'interlock', 'tunnel', 'L3'], ['interlock', 'z', 20, 63, 'interlock', 'core', ''], ['lift', 'z', 36, 63, 'lift', 'core', 'seal'],
].map(([id, axis, x, z, a, b, lock]) => ({ id, axis, x, z, a, b, lock }));
export const DOOR = Object.fromEntries(DOORS.map((d) => [d.id, d])); export const DOOR_W = 1.7;
// props: room -> [model, dx, dz, rotationDeg, y?, scale?, noCollide?] (dx, dz relative to the room corner)
const desk = (x, z, r = 0, top = []) => [['metal_office_desk', x, z, r], ...top.map(([m, ox, oz, rr = 0]) => { const a = r * Math.PI / 180; return [m, x + ox * Math.cos(a) + oz * Math.sin(a), z - ox * Math.sin(a) + oz * Math.cos(a), r + rr, 0.79, 1, 1]; })];
export const PROPS = {
  cellA: [['old_bed_frame', 0.75, 1.5, 0], ['plastic_crate_02', 3.4, 0.5, 20], ['modified_thermos', 3.4, 0.5, 0, 0.25, 1, 1]],
  cellB: [['old_bed_frame', 0.75, 1.5, 0], ['cardboard_box_01', 3.4, 0.6, -15]],
  cell3: [['old_bed_frame', 0.75, 1.5, 0], ['metal_trash_can', 3, 0.5, 0]], cell4: [['old_bed_frame', 0.75, 1.5, 0]],
  wash: [['barrel_03', 3.4, 0.6, 0], ['plastic_crate_02', 0.5, 0.5, 0], ['utility_box_01', 1.8, 0.35, 0]],
  block: [['korean_fire_extinguisher_01', 7.3, 0.35, 0], ['metal_trash_can', 11.6, 3.5, 180], ['fire_alarm', 16.1, 0.12, 0, 1.4, 1, 1]],
  canteen: [...[2, 5, 8].flatMap((x) => [['metal_office_desk', x, 4.4, 0], ['SchoolChair_01', x - 0.5, 5.4, 180], ['SchoolChair_01', x + 0.5, 3.4, 0]]), ['steel_frame_shelves_03', 1.6, 7.5, 180], ['television_02', 9.4, 7.4, -135, 0.9, 1, 1], ['metal_stool_01', 9.4, 7.4, 0], ['wall_clock', 5, 7.88, 180, 2.3, 1, 1]],
  guardpost: [...desk(2.5, 5, 180, [['classic_laptop', 0, 0], ['clipboard', 0.7, 0.1, 15]]), ['modern_arm_chair_01', 2.5, 6.4, 180], ['worn_metal_rack', 5.3, 2, -90], ['worn_metal_rack', 5.3, 3.2, -90], ['drawer_cabinet', 0.4, 2.4, 90]],
  c1: [['hand_truck', 3.4, 9.5, -90], ['cardboard_box_01', 3.6, 10.4, 10], ['utility_box_02', 3.7, 19, -90], ['korean_fire_extinguisher_01', 0.35, 13, 90], ['old_military_crate', 0.6, 28.4, 90], ['power_box_01', 0.1, 5.5, 90, 1.4, 1, 1]],
  obs1: [...desk(5.3, 1.2, -90, [['classic_laptop', 0, 0], ['vintage_spacecraft_instrument', 0.7, -0.1]]), ['SchoolChair_01', 4.1, 1.2, 90], ['worn_metal_rack', 0.4, 5.2, 90], ['drawer_cabinet', 2.4, 0.4, 0], ['wall_clock', 3, 5.88, 180, 2.4, 1, 1]],
  ch1: [['old_military_crate', 4.5, 3, 25], ['old_military_crate', 7.5, 9, -10], ['barrel_03', 5, 8.2, 0], ['barrel_03', 5.7, 8.6, 40], ['utility_box_02', 9, 2.4, 90], ['industrial_storage_cart', 9.6, 7.2, 70], ['propane_tank', 3, 10.8, 0], ['barrel_03', 12.4, 6, 15]],
  gallery: [['industrial_storage_cart', 5, 3, 90], ['old_military_crate', 8, 8, 0], ['utility_box_02', 11, 2.2, 0], ['steel_frame_shelves_03', 13, 8.5, 90], ['barrel_03', 6.2, 9.6, 0], ['barrel_03', 16, 5, 0], ['old_military_compressor', 17, 13.6, 0], ['steel_frame_shelves_03', 9.6, 4.6, 0], ['old_military_crate', 15, 3, 80]],
  ch3: [['vintage_spacecraft_instrument', 9.6, 1.6, -90, 1.1], ['utility_box_01', 9.6, 1.6, -90], ['utility_box_01', 0.4, 7.2, 90]],
  obs3: [...desk(1.4, 1.2, 0, [['classic_laptop', 0, 0], ['vintage_spacecraft_instrument', -0.7, -0.1]]), ['modern_arm_chair_01', 1.4, 2.4, 180], ['drawer_cabinet', 7.5, 3, -90], ['steel_frame_shelves_03', 5, 7.5, 180]],
  office: [...desk(2.6, 2, 0, [['classic_laptop', 0, 0], ['binder_notebook', -0.7, 0.1], ['potted_plant_04', 0.85, -0.2]]), ['modern_arm_chair_01', 2.6, 0.75, 0], ...desk(2.6, 7, 180, [['classic_laptop', 0, 0]]), ['modern_arm_chair_01', 2.6, 8.2, 180], ['wooden_bookshelf_worn', 6.6, 0.4, 0], ['drawer_cabinet', 5.4, 8.6, 180], ['standing_chalkboard_01', 0.9, 4.6, 70]],
  lab: [...desk(4, 3, 0, [['chemistry_set', 0, 0]]), ...desk(4, 6, 0, [['industrial_microscope', -0.5, 0], ['bunsen_burner', 0.4, 0]]), ...desk(8, 3, 0, [['vintage_radio_transceiver', 0, 0]]), ['metal_stool_01', 4, 4.1, 0], ['metal_stool_01', 8.5, 4.1, 0], ['steel_frame_shelves_03', 3, 0.45, 0], ['worn_metal_rack', 6, 8.6, 180], ['worn_metal_rack', 7.2, 8.6, 180], ['small_lpg_tank', 11.5, 0.6, 0]],
  archive: [...[1.6, 3.6].flatMap((z) => [['wooden_bookshelf_worn', 1, z, 0], ['wooden_bookshelf_worn', 2.4, z, 0], ['wooden_bookshelf_worn', 5.4, z, 0]]), ['steel_frame_shelves_03', 2, 8.5, 180], ['cardboard_box_01', 4.4, 8.4, 30], ['cardboard_box_01', 5, 8.5, -8], ...desk(1.6, 6.3, 0, [['binder_notebook', 0, 0]])],
  medbay: [['old_bed_frame', 2, 1.3, 0], ['old_bed_frame', 4.4, 1.3, 0], ['old_bed_frame', 6.8, 1.3, 0], ['worn_metal_rack', 11.6, 1.6, -90], ['industrial_storage_cart', 3, 7.8, 0], ...desk(8.4, 8.2, 180, [['medical_box', 0, 0], ['clipboard', 0.7, 0]]), ['metal_stool_01', 8.4, 7, 0]],
  c2: [['barrel_03', 1, 3.4, 0], ['barrel_03', 1.7, 3.5, 0], ['old_military_crate', 12.5, 0.6, 0], ['utility_box_02', 28.5, 0.35, 0], ['hand_truck', 40, 0.6, 0], ['cardboard_box_01', 41, 0.6, 14], ['cardboard_box_01', 41.6, 0.7, -20], ['steel_frame_shelves_03', 42.6, 3.5, 180], ['korean_fire_extinguisher_01', 30.5, 3.6, 180], ['fire_alarm', 20.5, 3.88, 180, 1.4, 1, 1]],
  gen: [['old_military_compressor', 6, 8.6, 0], ['old_military_compressor', 9, 8.6, 0], ['portable_generator', 4, 9.5, 30], ['utility_box_02', 1, 3, 90], ['utility_box_02', 1, 4.2, 90], ['utility_box_02', 1, 5.4, 90], ['metal_tool_chest', 12.5, 11.4, 180], ['barrel_03', 15.3, 10, 0], ['barrel_03', 15.3, 11, 0], ['small_lpg_tank', 14.4, 11.3, 0], ['utility_box_01', 11, 0.4, 0]],
  tunnel: [['barrel_03', 0.5, 3, 0], ['cardboard_box_01', 3.5, 9, 0], ['old_military_crate', 0.6, 12, 90], ['propane_tank', 3.6, 14, 0]],
  cold: [['steel_frame_shelves_03', 3, 0.5, 0], ['steel_frame_shelves_03', 6, 0.5, 0], ['old_bed_frame', 3, 4.6, 90], ['old_bed_frame', 6, 4.6, 90], ['old_bed_frame', 9, 4.6, 90], ['old_military_crate', 12.5, 0.8, 0], ['worn_metal_rack', 0.4, 7, 90]],
  security: [...desk(3, 6.6, 180, [['television_02', -0.6, -0.1], ['television_02', 0, -0.1], ['television_02', 0.6, -0.1]]), ['modern_arm_chair_01', 3, 5.2, 0], ['drawer_cabinet', 9.6, 2.2, -90], ['worn_metal_rack', 9.6, 4.2, -90], ['utility_box_01', 0.4, 0.8, 90], ...desk(8, 7.3, 180, [['vintage_radio_transceiver', 0, 0]])],
  armory: [['worn_metal_rack', 1, 5.6, 180], ['worn_metal_rack', 2.2, 5.6, 180], ['worn_metal_rack', 3.4, 5.6, 180], ['old_military_crate', 8.6, 5.2, 0], ...desk(8, 1.6, 90, [['ammo_box', 0.5, 0], ['ammo_box', 0.2, 0.1, 30]])],
  broadcast: [...desk(3, 5.3, 180, [['vintage_radio_transceiver', -0.4, 0], ['vintage_spacecraft_instrument', 0.5, 0]]), ['modern_arm_chair_01', 3, 4, 0], ['utility_box_02', 7.4, 5.6, 180], ['utility_box_02', 8.6, 5.6, 180], ['steel_frame_shelves_03', 2, 0.45, 0]],
  admin: [['ClassicConsole_01', 5.6, 2, -90], ['marble_bust_01', 5.6, 2, -90, 0.95, 1, 1], ['Sofa_01', 0.5, 3, 90], ['Sofa_01', 0.5, 12, 90], ['ClassicConsole_01', 5.6, 9.8, -90], ['marble_bust_01', 5.6, 9.8, -90, 0.95, 1, 1]],
  council: [['metal_office_desk', 6, 5, 0], ['metal_office_desk', 8, 5, 0], ['metal_office_desk', 6, 5.95, 180], ['metal_office_desk', 8, 5.95, 180], ...[5.4, 7, 8.6].flatMap((x) => [['modern_arm_chair_01', x, 3.7, 0], ['modern_arm_chair_01', x, 7.3, 180]]), ['modern_arm_chair_01', 10.2, 5.5, -90], ['wooden_bookshelf_worn', 4, 0.4, 0], ['wooden_bookshelf_worn', 5.6, 0.4, 0], ['ClassicConsole_01', 13.6, 5.4, -90], ['Television_01', 13.6, 5.4, -90, 0.95, 1, 1]],
  director: [['metal_office_desk', 10, 5, -90], ['classic_laptop', 10, 5.2, -90 + 180, 0.79, 1, 1], ['modern_arm_chair_01', 11.6, 5, -90], ['modern_arm_chair_01', 7.6, 4.2, 90], ['modern_arm_chair_01', 7.6, 5.8, 90], ['GothicCommode_01', 6, 0.4, 0], ['marble_bust_01', 6, 0.4, 0, 1.21, 1, 1], ['wooden_bookshelf_worn', 9, 0.4, 0], ['wooden_bookshelf_worn', 10.5, 0.4, 0], ['wooden_bookshelf_worn', 12, 0.4, 0], ['Sofa_01', 6, 9.5, 180], ['CoffeeTable_01', 6, 8.2, 0], ['potted_plant_04', 6.3, 8.2, 0, 0.52, 1, 1]],
  core: [['utility_box_02', 1, 0.5, 0], ['utility_box_02', 2.2, 0.5, 0], ['old_military_compressor', 8, 7.4, 0], ['utility_box_01', 15.5, 9, -90], ['industrial_storage_cart', 2, 8.8, 0], ['barrel_03', 14.6, 9.4, 0]],
  interlock: [['utility_box_02', 0.4, 2, 90], ['utility_box_02', 0.4, 3.2, 90], ['portable_generator', 1, 7, 30], ['barrel_03', 5.4, 7.4, 0]],
  lift: [['cardboard_box_01', 5.4, 4.4, 10], ['plastic_crate_02', 5.4, 0.6, 0]],
  home: [['Sofa_01', 3, 7.3, 180], ['CoffeeTable_01', 3, 5.8, 0], ['ClassicConsole_01', 3, 0.5, 0], ['Television_01', 3, 0.5, 0, 0.95, 1, 1], ['old_bed_frame', 9.9, 1.4, 0], ['wooden_bookshelf_worn', 6, 0.4, 0], ...desk(9.6, 7.3, 180, []), ['SchoolChair_01', 9.2, 6.2, 0], ['SchoolChair_01', 10, 6.2, 0], ['cardboard_box_01', 7.4, 7.4, 20], ['wall_clock', 6, 7.88, 180, 2, 1, 1]],
  surface: [['old_military_crate', 25, 22, 20], ['barrel_03', 26.5, 20, 0], ['utility_box_02', 18, 17, 0], ['hand_truck', 17, 18.4, 60]],
};
// Interactables. type: hold | item | doc | tape | use | throwable | vent. hold = must be held down.
const I = [
  ['lampLever', 'hold', 'obs1', 5.3, 1.2, 1.0], ['coreA', 'item', 'ch1', 12.4, 6, 0.93], ['tray', 'use', 'obs1', 2.4, 0.7, 1.2],
  ['decoy', 'use', 'c1', 3.8, 14.2, 1.3], ['fork1', 'item', 'gallery', 9.6, 4.9, 1.0], ['fork2', 'item', 'gallery', 18, 2, 0.9], ['fork3', 'item', 'gallery', 13.3, 9.2, 1.0], ['analyzer', 'use', 'lab', 8, 3.3, 1.1],
  ['seat', 'use', 'ch3', 5, 4, 0.8], ['release', 'hold', 'ch3', 9.5, 1.6, 1.2], ['refuse', 'use', 'ch3', 0.3, 5.6, 1.4],
  ['breakerA', 'hold', 'gen', 1.4, 4.2, 1.2], ['breakerB', 'hold', 'gen', 11, 0.7, 1.2], ['cardL2', 'item', 'medbay', 4.4, 2, 0.75],
  ['cctv', 'use', 'security', 3, 6.2, 1.1], ['cardL3', 'item', 'security', 9.3, 2.2, 1.1], ['cellRelease', 'use', 'security', 8, 7, 1.1], ['pistol', 'item', 'armory', 2.2, 5.4, 1.2], ['ammo', 'item', 'armory', 8, 1.1, 0.95], ['ammo2', 'item', 'guardpost', 5.2, 2, 1.2],
  ['projector', 'hold', 'council', 13.3, 5.4, 1.2], ['vorn', 'use', 'director', 10.6, 5, 1.3], ['cardL4', 'item', 'director', 10, 4.4, 0.85],
  ['uplink', 'use', 'broadcast', 3, 5, 1.1], ['keyA', 'hold', 'core', 1.6, 0.9, 1.2], ['keyB', 'hold', 'core', 15.2, 9, 1.2], ['liftCall', 'use', 'core', 15.7, 5.6, 1.3],
  ['sorel', 'use', 'lab', 9.8, 6.4, 1.3],
  ['ventC2', 'vent', 'c2', 16, 0.2, 1.3], ['ventC2b', 'vent', 'c2', 34.6, 0.2, 1.3], ['ventGen', 'vent', 'gen', 15.8, 3, 1.3], ['ventTun', 'vent', 'tunnel', 0.2, 17, 1.3], ['ventCore', 'vent', 'core', 8, 0.2, 1.3],
  ['med1', 'item', 'medbay', 8.4, 7.9, 0.9], ['med2', 'item', 'security', 9.4, 4.2, 1], ['med3', 'item', 'council', 4, 0.8, 1.1],
  ['bat1', 'item', 'obs1', 0.7, 5.1, 1.0], ['bat2', 'item', 'lab', 6, 8.3, 1.0], ['bat3', 'item', 'gen', 12.5, 11, 0.7], ['bat4', 'item', 'broadcast', 2, 0.8, 1.0],
  ['can1', 'item', 'canteen', 1.6, 7.1, 1.1], ['can2', 'item', 'c1', 3.5, 10.4, 0.45], ['can3', 'item', 'cold', 3, 0.9, 1.0], ['can4', 'item', 'c2', 42.2, 3.2, 1.0],
  ['docRules', 'doc', 'canteen', 5, 4.4, 0.85], ['docTenant', 'doc', 'obs1', 5.2, 2, 0.85], ['docSkein', 'doc', 'office', 1.9, 2, 0.85], ['docChair', 'doc', 'obs3', 1.4, 1.6, 0.85], ['docColleague', 'doc', 'cold', 11.8, 1, 0.4],
  ['docGuard', 'doc', 'guardpost', 1.8, 5, 0.85], ['docCode', 'doc', 'medbay', 7.7, 8.1, 0.85], ['docHome', 'doc', 'cellB', 0.8, 2, 0.7],
  ['evIntake', 'doc', 'archive', 1.6, 6.5, 0.85], ['evCull', 'doc', 'cold', 6, 0.9, 1.0], ['evBudget', 'doc', 'office', 2.6, 6.9, 0.85], ['evCouncil', 'doc', 'council', 7, 5.4, 0.85], ['evZero', 'doc', 'director', 9, 0.8, 1.2],
  ['tape1', 'tape', 'wash', 1.8, 0.7, 1.2], ['tape2', 'tape', 'lab', 3.4, 5.9, 0.9], ['tape3', 'tape', 'gen', 4, 9.1, 0.7], ['tape4', 'tape', 'archive', 5.4, 4, 1.0], ['tape5', 'tape', 'broadcast', 8, 5.2, 1.2],
  ['hTable', 'use', 'home', 9.6, 7, 0.9], ['hTv', 'use', 'home', 3, 0.8, 1.2], ['hBox', 'use', 'home', 7.4, 7.2, 0.4], ['hBed', 'use', 'home', 9.9, 1.8, 0.6], ['hDoor', 'use', 'home', 0.15, 4, 1.2],
];
export const ITEMS = I.map(([id, type, room, dx, dz, y]) => ({ id, type, room, x: ROOMS[room].x + dx, z: ROOMS[room].z + dz, y }));
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const EVIDENCE = ['evIntake', 'evCull', 'evBudget', 'evCouncil', 'evZero'];
// Security cameras: [room, x, z, yaw, sweep]
export const CAMS = [['c1', 23.7, 12, -2.6, 0.7], ['c2', 26, 35.4, 0, 1.0], ['admin', 30.4, 48, 1.57, 0.9]].map(([room, x, z, yaw, sweep], i) => ({ id: i, room, x, z, yaw, sweep, y: 2.8 }));
export const PATROLS = [[[22, 37], [40, 37], [25, 42], [22, 37]], [[4, 37], [22, 37], [22, 20], [22, 8], [22, 30]], [[33, 42], [33, 57], [42, 44], [33, 50]], [[33, 57], [28, 64], [22, 66], [33, 45]]];
export const NAMES = { deniz: 'Deniz', kaya: 'Kaya', sorel: 'Dr. Sorel', vorn: 'Vorn' };
export function roomAt(x, z) { for (const r of Object.values(ROOMS)) if (x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d) return r.id; return null; }
