import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'mirrorAngle', label: '近镜（前镜）转角', type: 'number', unit: '°', min: -45, max: 45, step: 0.5 },
  { key: 'mirrorWidth', label: '近镜（前镜）长度', type: 'number', unit: '格', min: 10, max: 100, step: 1 },
  { key: 'farMirrorX', label: '远镜（后镜）中心横坐标', type: 'number', unit: '格', min: 0, max: 160, step: 1 },
  { key: 'farMirrorY', label: '远镜（后镜）中心纵坐标', type: 'number', unit: '格', min: 0, max: 120, step: 1 },
  { key: 'farMirrorAngle', label: '远镜（后镜）转角', type: 'number', unit: '°', min: -45, max: 45, step: 0.5 },
  { key: 'farMirrorWidth', label: '远镜（后镜）长度', type: 'number', unit: '格', min: 10, max: 100, step: 1 },
  { key: 'screenX', label: '靶心横坐标', type: 'number', unit: '格', min: 5, max: 155, step: 1 },
  { key: 'screenY', label: '接收靶纵坐标', type: 'number', unit: '格', min: 1, max: 119, step: 1 },
  { key: 'screenWidth', label: '接收靶宽度', type: 'number', unit: '格', min: 2, max: 150, step: 1 },
]

// 单镜旧档不携带远镜字段，演算时按单面镜处理，保持历史快照口径不变。
// 两镜档共用一对固定工位：前镜（近镜）中心 (80,44)，后镜（远镜）中心约 (79.3,100)，两镜均水平；
// 两套“前后对调”方案只交换两块镜段的长度与靶位，镜位、转角不变。
export const scenarios: Scenario[] = [
  { name: '宽靶校样档', description: '单块水平镜，先确认课堂用的六条测试光线。', values: { mirrorAngle: 0, mirrorWidth: 100, screenX: 80, screenY: 107, screenWidth: 94 } },
  { name: '窄靶读数档', description: '单块水平镜，换成窄靶，读取超出靶面的光线。', values: { mirrorAngle: 0, mirrorWidth: 100, screenX: 80, screenY: 107, screenWidth: 20 } },
  { name: '旋镜示范档', description: '单块镜段向右下旋转 20°，把接收靶向左移近镜面。', values: { mirrorAngle: 20, mirrorWidth: 84, screenX: 40, screenY: 86, screenWidth: 64 } },
  {
    name: '周四两班·长镜靠前',
    description: '两折镜潜望式布置：96 格长镜放前镜工位、76 格短镜放后镜工位；落点更集中，靶留远轨，镜段余量宽。',
    values: { mirrorAngle: 0, mirrorWidth: 96, farMirrorX: 79.3, farMirrorY: 100, farMirrorAngle: 0, farMirrorWidth: 76, screenX: 80, screenY: 60, screenWidth: 56 },
  },
  {
    name: '周四两班·短镜靠前',
    description: '两块镜段前后对调：76 格短镜放前镜工位、96 格长镜放后镜工位；靶位下移靠近讲台，前镜余量更窄。',
    values: { mirrorAngle: 0, mirrorWidth: 76, farMirrorX: 79.3, farMirrorY: 100, farMirrorAngle: 0, farMirrorWidth: 96, screenX: 79, screenY: 80, screenWidth: 62 },
  },
]
