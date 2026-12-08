import type { Finding, Item, Parameters, PlotPath, Result } from '../core/types'

type Vec = [number, number]
const width = 160
const height = 120
const singleCenter: Vec = [80, 44]
const eps = 1e-8
const read = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN
const inRange = (value: number, min: number, max: number) => value >= min && value <= max
const plus = ([x, y]: Vec, [a, b]: Vec): Vec => [x + a, y + b]
const minus = ([x, y]: Vec, [a, b]: Vec): Vec => [x - a, y - b]
const scale = ([x, y]: Vec, value: number): Vec => [x * value, y * value]
const cross = ([x, y]: Vec, [a, b]: Vec) => x * b - y * a
const dot = ([x, y]: Vec, [a, b]: Vec) => x * a + y * b
const unit = (angle: number): Vec => [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)]
const pointText = ([x, y]: Vec) => `(${x.toFixed(1)}, ${y.toFixed(1)})`

type Segment = { start: Vec; end: Vec; tangent: Vec; normal: Vec }

function segmentFrom(center: Vec, angle: number, length: number): Segment {
  const tangent = unit(angle)
  const normal: Vec = [-tangent[1], tangent[0]]
  const half = scale(tangent, length / 2)
  return { start: minus(center, half), end: plus(center, half), tangent, normal }
}

function intersection(origin: Vec, direction: Vec, segment: Segment) {
  const span = minus(segment.end, segment.start)
  const determinant = cross(direction, span)
  if (Math.abs(determinant) <= eps) return undefined
  const difference = minus(segment.start, origin)
  return { ray: cross(difference, span) / determinant, segment: cross(difference, direction) / determinant }
}

// 只接受“射线前方、且落在镜段实体（含端点）内”的交点
function solidHit(origin: Vec, direction: Vec, segment: Segment) {
  const hit = intersection(origin, direction, segment)
  if (!hit || hit.ray <= eps || hit.segment < -eps || hit.segment > 1 + eps) return undefined
  return { point: plus(origin, scale(direction, hit.ray)), along: hit.segment, ray: hit.ray }
}

function viewportEnd(origin: Vec, direction: Vec): Vec {
  const limits = [width, height]
  const travels = direction.flatMap((velocity, axis) => {
    if (Math.abs(velocity) <= eps) return []
    const edge = velocity > 0 ? limits[axis] : 0
    return [(edge - origin[axis]) / velocity]
  })
  return plus(origin, scale(direction, Math.max(0, Math.min(...travels))))
}

function reflect(direction: Vec, normal: Vec): Vec {
  return minus(direction, scale(normal, 2 * dot(direction, normal)))
}

type MirrorSetting = { center: Vec; angle: number; length: number }
type Layout = { mirrors: MirrorSetting[]; screen: { center: Vec; width: number } }

function readLayout(parameters: Parameters): Layout | undefined {
  const mirrorAngle = read(parameters.mirrorAngle)
  const mirrorWidth = read(parameters.mirrorWidth)
  const screenX = read(parameters.screenX)
  const screenY = read(parameters.screenY)
  const screenWidth = read(parameters.screenWidth)
  if (![mirrorAngle, mirrorWidth, screenX, screenY, screenWidth].every(value => Number.isFinite(value))) return undefined
  const base: MirrorSetting = { center: singleCenter, angle: mirrorAngle, length: mirrorWidth }
  const farX = read(parameters.farMirrorX)
  const farY = read(parameters.farMirrorY)
  const farAngle = read(parameters.farMirrorAngle)
  const farWidth = read(parameters.farMirrorWidth)
  const dual = [farX, farY, farAngle, farWidth].every(value => Number.isFinite(value))
  const mirrors = dual
    ? [
        base,
        { center: [farX, farY] as Vec, angle: farAngle, length: farWidth },
      ]
    : [base]
  return { mirrors, screen: { center: [screenX, screenY], width: screenWidth } }
}

function layoutValid(layout: Layout) {
  const mirrorOk = layout.mirrors.every(mirror =>
    inRange(mirror.angle, -45, 45) && inRange(mirror.length, 10, 100) &&
    inRange(mirror.center[0], 0, width) && inRange(mirror.center[1], 0, height))
  const halfScreen = layout.screen.width / 2
  const screenOk = inRange(layout.screen.center[1], 1, height - 1) && inRange(halfScreen, 1, 75) &&
    layout.screen.center[0] - halfScreen >= 0 && layout.screen.center[0] + halfScreen <= width
  return mirrorOk && screenOk
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const layout = readLayout(parameters)
  const settingsValid = layout ? layoutValid(layout) : false
  const paths: PlotPath[] = []
  const findings: Finding[] = []
  const marks: Result['plot']['marks'] = []
  let hits = 0
  let bounced = 0
  let valid = 0
  const mirrorCount = layout?.mirrors.length ?? 0

  if (settingsValid && layout) {
    const segments = layout.mirrors.map(mirror => segmentFrom(mirror.center, mirror.angle, mirror.length))
    const halfScreen = layout.screen.width / 2
    const screenStart: Vec = [layout.screen.center[0] - halfScreen, layout.screen.center[1]]
    const screenEnd: Vec = [layout.screen.center[0] + halfScreen, layout.screen.center[1]]
    paths.push(...segments.map(segment => ({ points: [segment.start, segment.end], color: '#23254d' })))
    paths.push({ points: [screenStart, screenEnd], color: '#28705b' })

    for (const item of items) {
      const origin: Vec = [read(item.values.x), read(item.values.y)]
      const angle = read(item.values.angle)
      const base = { id: item.id, title: item.name }
      if (!(inRange(origin[0], 0, width) && inRange(origin[1], 0, height) && inRange(angle, -180, 180))) {
        findings.push({ ...base, detail: '核查起点坐标与入射方向。', value: '射线数据无效', tone: 'neutral' })
        continue
      }
      valid++
      let point = origin
      let direction = unit(angle)
      const bounces: Vec[] = []
      let failed = false

      // 按近镜、远镜次序逐面反射；前一面未在实体上命中，直接判负，不再跳去后镜
      for (let index = 0; index < segments.length; index++) {
        const segment = segments[index]
        const hit = solidHit(point, direction, segment)
        if (!hit) {
          const detail = index === 0
            ? '入射线延长后未在近镜实体上相交。'
            : `前镜反射线未在第 ${index + 1} 面镜段实体内相交，前镜未命中的线不跳向后镜。`
          paths.push({ points: [point, viewportEnd(point, direction)], tone: 'warn' })
          findings.push({ ...base, detail, value: index === 0 ? '未触及近镜' : '未触及下一面镜', tone: 'warn' })
          failed = true
          break
        }
        if (index === 0) bounced++
        bounces.push(hit.point)
        direction = reflect(direction, segment.normal)
        point = hit.point
      }
      if (failed) continue

      const target = intersection(point, direction, { start: screenStart, end: screenEnd, tangent: [1, 0], normal: [0, 1] })
      if (!target || target.ray <= eps) {
        const detail = !target ? '反射线与靶面平行或共线。' : '接收靶所在直线位于反射起点或后方。'
        paths.push({ points: [origin, ...bounces, viewportEnd(point, direction)], tone: 'warn' })
        findings.push({ ...base, detail: `末面镜交点 ${pointText(point)}。${detail}`, value: '未射向接收靶', tone: 'warn' })
        continue
      }
      const offset = layout.screen.width * (target.segment - 0.5)
      const targetHit = target.segment >= -eps && target.segment <= 1 + eps
      if (targetHit) hits++
      const landing = plus(point, scale(direction, target.ray))
      const last = landing[0] >= 0 && landing[0] <= width ? landing : viewportEnd(point, direction)
      paths.push({ points: [origin, ...bounces, last], tone: targetHit ? 'good' : 'warn' })
      const route = bounces.map(pointText).join(' → ')
      findings.push({
        ...base,
        detail: `镜面交点 ${route}，靶线交点 ${pointText(landing)}，横向偏移 ${offset.toFixed(1)} 格。`,
        value: targetHit ? '命中接收靶' : '偏出接收靶', tone: targetHit ? 'good' : 'warn',
      })
      marks.push({ label: item.name, value: Math.abs(offset), limit: halfScreen, group: item.group })
    }
  }

  const outcome: Result['outcome'] = !settingsValid ? 'invalid' : !valid ? 'no-valid' : !hits ? 'no-hit' : hits < valid ? 'partial' : findings.length > valid ? 'needs-data' : 'all-hit'
  const headline = !settingsValid ? '镜段或靶位需调整' : !valid ? '暂无有效射线' : !hits ? '所有光路均未入靶' : hits < valid ? '部分光路未入靶' : findings.length > valid ? '部分射线数据待补全' : '测试光路均命中接收靶'
  return {
    outcome, headline, summary: `登记 ${items.length} 条射线，其中 ${valid} 条可计算、${bounced} 条触及首面镜、${hits} 条在 ${mirrorCount} 面镜反射后命中接收靶。`,
    metrics: [
      { label: '命中接收靶', value: `${hits} 条`, detail: '接收靶的两个端点计入' },
      { label: '未触及镜面', value: `${valid - bounced} 条`, detail: '含平行、向后及超出镜段实体的射线' },
      { label: '最大落点偏移', value: marks.length ? `${Math.max(...marks.map(mark => mark.value)).toFixed(1)} 格` : '暂无落点', detail: '穿过靶所在直线的光线到靶心的横向距离' },
    ],
    findings,
    plot: { title: '纸面光路与靶心偏移', unit: '格', variant: 'bars', marks, layout: { width, height, paths } },
  }
}
