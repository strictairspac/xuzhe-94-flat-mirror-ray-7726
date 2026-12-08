import type { Field, InputValue, Item, Parameters } from './types'

// 远镜字段可留空：留空时按单镜布置演算，填写后启用第二面镜。
const optionalFields = new Set(['farMirrorX', 'farMirrorY', 'farMirrorAngle', 'farMirrorWidth'])

export function validateFields(fields: Field[], values: Parameters) {
  for (const field of fields) {
    const value = values[field.key]
    const absent = value === undefined || value === null || value === ''
    if (optionalFields.has(field.key) && absent) continue
    if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return field.label + '需要填写有效数值。'
      if (field.min !== undefined && value < field.min) return field.label + '应至少为 ' + field.min + '。'
      if (field.max !== undefined && value > field.max) return field.label + '应至多为 ' + field.max + '。'
    } else if (typeof value !== 'string' || !value.trim()) {
      return '请填写' + field.label + '。'
    } else if (field.type === 'select' && !field.options?.includes(value)) {
      return '请重新选择' + field.label + '。'
    }
  }
  const farKeys = [...optionalFields]
  const farFilled = farKeys.filter(key => {
    const value = values[key]
    return value !== undefined && value !== null && value !== ''
  })
  if (farFilled.length > 0 && farFilled.length < farKeys.length) {
    return '启用第二面镜时，远镜中心、转角和长度需全部填写。'
  }
  return ''
}

export function emptyRecord(fields: Field[]): Item {
  const values: Record<string, InputValue> = {}
  for (const field of fields) {
    values[field.key] = field.type === 'select' ? (field.options?.[0] ?? '') : ''
  }
  return { id: '', name: '', group: '', values, note: '' }
}

export function fieldValue(raw: string, field: Field): InputValue {
  return field.type === 'number' && raw.trim() !== '' ? Number(raw) : raw
}
