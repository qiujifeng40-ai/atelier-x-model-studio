import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeStudio, encodeStudio, loadStudio, reduceStudio, storageKey } from '../src/context/studioState.ts'
import { demoData } from '../src/data/demo.ts'
import { clustersFor, newModel, nextModelId } from '../src/utils/clusters.ts'
import { benchmark } from '../src/utils/quantEngine.ts'
import { modelAvailability, skuAlias, storeAlias, unique } from '../src/utils/format.ts'

test('merging across stores preserves original store, SKU and benchmark groups, then updates ownership', () => {
  const data = demoData()
  const waiting = clustersFor(data.rows).filter(c => !c.modelId)
  assert.equal(waiting.length, 3)
  const keys = waiting.map(c => c.id)
  const merged = reduceStudio(data, { type: 'clusters', keys, modelId: null, mergedId: 'MERGE-ONE' })
  assert.deepEqual(benchmark(merged.rows, false).cohorts, benchmark(data.rows, false).cohorts)
  const grouped = clustersFor(merged.rows).filter(c => !c.modelId)
  assert.equal(grouped.length, 1)
  assert.equal(grouped[0].stores.length, 2)
  const assigned = reduceStudio(merged, { type: 'clusters', keys: ['MERGE-ONE'], modelId: 'M01' })
  const result = benchmark(assigned.rows, false)
  const before = benchmark(data.rows, false)
  assert.equal(result.byModel.get('M01').count, before.byModel.get('M01').count + 3)
  assert.notEqual(result.byModel.get('M01').premium, before.byModel.get('M01').premium)
  assert.equal(clustersFor(assigned.rows).filter(c => !c.modelId).length, 0)
  assert.deepEqual(assigned.rows.map(r => r.store + r.sku), data.rows.map(r => r.store + r.sku))
})

test('a new model starts internal, uses its own photo and joins the leaderboard with the bound SKU', () => {
  const data = demoData()
  const cluster = clustersFor(data.rows)[0]
  const id = nextModelId(data.models)
  const model = newModel(id, '应晴', '极简都市', cluster.rows)
  const assigned = reduceStudio(data, { type: 'clusters', model, keys: [cluster.id], modelId: id })
  assert.equal(id, 'M09')
  assert.equal(assigned.models.length, 9)
  assert.equal(nextModelId(assigned.models), 'M10')
  assert.equal(model.photo, cluster.rows[0].image)
  assert.equal(model.status, 'candidate')
  assert.equal(benchmark(assigned.rows, false).byModel.get(id).count, 1)
  assert.equal(data.models.length, 8)
  assert.equal(modelAvailability(model), '可预约')
})

test('publication, withdrawal, watch and undo update the same roster membership', () => {
  const initial = demoData()
  const publish = { type: 'promotion', id: 'M07', time: 42 }
  const watch = { type: 'watch', id: 'M07' }
  const select = state => state.models.find(m => m.id === 'M07')
  const published = reduceStudio(initial, publish)
  assert.equal(select(published).promotedAt, 42)
  assert.equal(select(published).status, 'published')
  const paused = reduceStudio(published, watch)
  assert.equal(select(paused).status, 'watch')
  assert.equal(select(reduceStudio(paused, watch)).status, 'published')
  const withdrawn = reduceStudio(published, publish)
  assert.equal(select(withdrawn).status, 'candidate')
  assert.equal(select(withdrawn).promotedAt, undefined)
  assert.equal(select(reduceStudio(reduceStudio(withdrawn, watch), watch)).status, 'candidate')
  assert.equal(select(initial).status, 'candidate')
})

test('individual and bulk image filters are reversible, leaving unflagged model rows alone', () => {
  const data = demoData()
  const action = { type: 'filterImage', id: data.rows.find(r => r.excluded).id }
  const restored = reduceStudio(data, action)
  assert.equal(restored.rows.filter(r => r.excluded).length, 1)
  assert.equal(clustersFor(restored.rows).length, clustersFor(data.rows).length + 1)
  assert.deepEqual(reduceStudio(restored, action), data)
  const all = reduceStudio(data, { type: 'filterAll', excluded: false })
  assert.equal(benchmark(all.rows, false).comparisons.length, 41)
  assert.deepEqual(reduceStudio(all, { type: 'filterAll', excluded: true }), data)
})

test('imports replace the data and rescue log while retaining profiles and inquiries', () => {
  const demo = demoData()
  const inquiry = { id: 'AX-01', brand: 'A', contact: 'a@example.com', modelId: 'M01' }
  const saved = reduceStudio(demo, { type: 'inquiry', inquiry })
  const imported = reduceStudio(saved, { type: 'import', rows: demo.rows.slice(0, 2), fileName: 'my.xlsx' })
  assert.equal(imported.source, 'import')
  assert.equal(imported.rows.length, 2)
  assert.deepEqual(imported.rescues, [])
  assert.deepEqual(imported.models, demo.models)
  const log = reduceStudio(imported, { type: 'rescue', record: demo.rescues[0] })
  assert.equal(log.rescues.length, 1)
  assert.equal(log.rows, imported.rows)
  const reset = reduceStudio(log, { type: 'reset', demo })
  assert.deepEqual(reset.inquiries, [inquiry])
  assert.deepEqual(reduceStudio(reset, { type: 'removeInquiry', id: inquiry.id }), demo)
})

test('storage round trip, bad JSON and blocked storage all have deterministic outcomes', () => {
  const data = reduceStudio(demoData(), { type: 'favorite', id: 'M01' })
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: key => key === storageKey ? JSON.stringify(data) : null,
    } })
    assert.deepEqual(loadStudio(), data)
    globalThis.localStorage.getItem = () => '{'
    assert.equal(loadStudio().source, 'demo')
    globalThis.localStorage.getItem = () => { throw new Error('storage blocked') }
    assert.equal(loadStudio().source, 'demo')
  } finally { delete globalThis.localStorage }
})

test('external aliases keep only the SKU suffix and show a stable anonymized storefront', () => {
  const stores = unique(demoData().rows.map(r => r.store))
  assert.equal(skuAlias('VP26W-C018'), 'AX-SKU-•••18')
  assert.equal(storeAlias(stores[0], stores), '华东女装合作旗舰 A')
  assert.ok(!skuAlias('X9').includes('X9'))
  assert.equal(new Set(stores.map(s => storeAlias(s, stores))).size, stores.length)
})

test('compact browser persistence preserves all columns and merged clusters for 10,000 rows', () => {
  const data = demoData()
  data.rows = Array.from({ length: 10000 }, (_, i) => ({
    ...data.rows[i % data.rows.length], id: 'row-' + i, sku: 'SKU-' + i,
  }))
  data.rows[0].mergedId = 'MERGE-A'
  data.rows[2].orders = null
  const raw = encodeStudio(data)
  assert.ok(raw.length < JSON.stringify(data).length * .65)
  const restored = decodeStudio(raw)
  assert.deepEqual(restored, data)
  assert.equal(reduceStudio(demoData(), { type: 'receive', data: restored }), restored)
  assert.equal(decodeStudio('null'), null)
  assert.equal(decodeStudio(JSON.stringify({ ...data, rows: [null] })), null)
  assert.equal(decodeStudio(JSON.stringify({ ...data, cells: [[]] })), null)
})
