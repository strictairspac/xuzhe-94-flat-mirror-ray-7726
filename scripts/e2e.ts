// 直接调用真实的 src/domain/analysis.ts（Node 22 类型剥离），验证两镜预设与单镜旧档
import { evaluate } from '../src/domain/analysis.ts'
import { seedRecords } from '../src/domain/records.ts'
import { scenarios, controls } from '../src/domain/controls.ts'
import { validateFields } from '../src/core/validation.ts'

const all = seedRecords
const allIds = all.map((r) => r.id)

for (const scenario of scenarios) {
  const validationError = validateFields(controls, scenario.values)
  const result = evaluate(all, scenario.values)
  const hit = result.metrics[0].value
  console.log(`\n【${scenario.name}】校验="${validationError || '通过'}" outcome=${result.outcome} 标题="${result.headline}" ${hit}`)
  console.log('  ', result.summary)
  const misses = result.findings.filter((f) => f.tone !== 'good')
  if (misses.length) console.log('  非命中项:', misses.map((f) => `${f.title}:${f.value}`).join('；'))
}

// 显式复核两套周四方案的逐条命中与偏移细节
for (const name of ['周四两班·长镜靠前', '周四两班·短镜靠前']) {
  const scenario = scenarios.find((s) => s.name === name)
  const result = evaluate(all, scenario.values)
  console.log(`\n===== ${name} 全中=${result.outcome === 'all-hit'} =====`)
  for (const f of result.findings) console.log('  ' + f.title + ' → ' + f.value + ' | ' + f.detail)
}

// 换轨失败用例：把靶宽设到极窄且偏移，制造“所有光路均未入靶”
const failScenario = { ...scenarios[3].values, screenWidth: 4, screenX: 120 }
const failResult = evaluate(all, failScenario)
console.log('\n换轨失败用例 outcome =', failResult.outcome, '（预期 no-hit，状态层将拒绝落库）')

// 单镜旧档（无远镜字段）仍可正常演算，且不被当作两镜
const legacy = evaluate(all, scenarios[0].values)
console.log('单镜旧档 outcome =', legacy.outcome, '摘要=', legacy.summary)
