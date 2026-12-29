import test from 'node:test'
import assert from 'node:assert/strict'
import { demoData } from '../src/data/demo.ts'
import { benchmark, aggregate, performanceSeries, emptyFilters, uplift } from '../src/utils/quantEngine.ts'
import { signed, ageDays, isoDay } from '../src/utils/format.ts'

const asOf = '2026-05-01'
const sku = (id, overrides) => ({
  id, sku: id, modelId: 'M01', store: 'A', category: '连衣裙', priceBand: '700-1199',
  launchBatch: 'B1', launchDate: '2026-04-27', firstLaunch: true,
  exposure: 1000, clicks: 100, orders: 10, returnRate: .1, gmv: 8000, excluded: false,
  ...overrides,
})
const calc = (rows, first = false, filters) => benchmark(rows, first, filters, asOf)
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' differs from ' + expected)

test('strict baselines use impressions, measured clicks and orders, including pending images', () => {
  const { cohorts, comparisons, byModel } = calc([
    sku('1'), sku('2', { modelId: null, exposure: 3000, clicks: 120, orders: 6, returnRate: .3 }),
    sku('excluded', { exposure: 999999, excluded: true }), sku('zero', { exposure: 0, clicks: 0 }),
  ])
  assert.equal(cohorts.length, 1)
  const base = cohorts[0]
  assert.equal(base.kind, 'strict')
  assert.equal(base.count, 2)
  near(base.ctr, 220 / 4000)
  near(base.cvr, 16 / 220)
  near(base.returnRate, 2.8 / 16)
  near(comparisons[0].premium, (.1 - .055) / .055)
  near(comparisons[0].cvrIndex, 100 * .1 / (16 / 220))
  near(comparisons[0].returnDelta, -.075)
  assert.equal(byModel.get('M01').count, 1)
  assert.equal(byModel.size, 1)
})

test('each of the four dimensions isolates a cohort, singleton fallback stays within store and category', () => {
  const rows = [
    sku('1'), sku('2'), sku('3', { launchBatch: 'B2', clicks: 50 }),
    sku('4', { priceBand: '1200+', clicks: 150 }),
    sku('5', { category: '衬衫' }), sku('6', { store: 'B' }),
  ]
  const { cohorts, comparisons } = calc(rows)
  assert.deepEqual(cohorts.map(c => c.kind), ['strict', 'fallback', 'fallback', 'insufficient', 'insufficient'])
  assert.equal(cohorts[1].strictCount, 1)
  assert.equal(cohorts[1].count, 4)
  assert.equal(comparisons[4].premium, null)
  assert.equal(comparisons[5].cvrIndex, null)
  const filters = { ...emptyFilters(), launchBatch: ['B2'] }
  const narrowed = calc(rows, false, filters)
  assert.equal(narrowed.comparisons.length, 1)
  near(narrowed.comparisons[0].premium, -.5)
})

test('four multi-select filters intersect, first launches change both denominators and rankings', () => {
  const rows = [
    sku('a'), sku('b', { modelId: 'M02', clicks: 50 }), sku('c', { modelId: 'M03', firstLaunch: false, clicks: 200 }),
    sku('d', { store: 'B' }), sku('e', { category: '针织' }), sku('f', { launchBatch: 'B2' }),
  ]
  const filters = { store: ['A'], category: ['针织', '连衣裙'], priceBand: ['700-1199'], launchBatch: ['B1'] }
  const all = calc(rows, false, filters), first = calc(rows, true, filters)
  near(all.cohorts[0].ctr, 350 / 3000)
  near(first.cohorts[0].ctr, .075)
  assert.deepEqual(first.comparisons.map(c => c.row.sku), ['a', 'b', 'e'])
  assert.ok(all.byModel.get('M01').premium < 0)
  near(first.byModel.get('M01').premium, 1/3)
})

test('model totals weight the relative results within each matched cohort', () => {
  const rows = [
    sku('a'), sku('b', { modelId: 'M02', clicks: 50, orders: 10, returnRate: .3 }),
    sku('c', { category: '针织', launchDate: '2026-04-20', exposure: 3000, clicks: 200, orders: 30 }),
    sku('d', { category: '针织', modelId: 'M02', clicks: 100, orders: 10, returnRate: .5 }),
    sku('e', { store: 'B', gmv: null }),
  ]
  const { byModel } = calc(rows)
  const m = byModel.get('M01')
  assert.equal(m.count, 3)
  assert.equal(m.matched, 2)
  near(m.premium, (1/3 + (-1/9) * 3) / 4)
  near(m.cvrIndex, (75 + 112.5 * 2) / 3)
  near(m.returnDelta, -.1)
  assert.equal(m.gmv, 16000)
  const trend = performanceSeries(m.comparisons)
  near(trend[0], -1/9)
  near(trend.at(-1), m.premium)
})

test('fast tests use inclusive days 3–5 with strict uplift cutoffs, including exact boundary rates', () => {
  const samples = [[88,3],[115,4],[87,5],[116,3],[70,2],[124,6]]
  const { warnings, winners, cohorts } = calc(samples.map(([clicks, days], i) =>
    sku(String(i), { clicks, launchDate: isoDay(-days, Date.parse(asOf)) })))
  near(cohorts[0].ctr, .1)
  assert.deepEqual(warnings.map(c => c.row.sku), ['2'])
  assert.deepEqual(winners.map(c => c.row.sku), ['3'])
  assert.equal(isoDay(0, Date.parse('2026-12-31T16:30:00Z')), '2027-01-01')
  assert.equal(ageDays('2026-12-29', '2027-01-01'), 3)
})

test('large sparklines keep the first and final values and weight every launch', () => {
  const rows = Array.from({ length: 1234 }, (_, i) => sku(String(i), {
    exposure: 1000 + i, clicks: 20 + i % 48, modelId: i % 3 ? 'M02' : 'M01',
  }))
  const model = calc(rows).byModel.get('M01')
  const trend = performanceSeries(model.comparisons)
  assert.equal(trend.length, 120)
  near(trend[0], model.comparisons[0].premium)
  near(trend.at(-1), model.premium)
})

test('missing measurements are distinct from zero. Zero denominators never create artificial results', () => {
  const res = calc([sku('a'), sku('b', { orders: null, gmv: null, returnRate: null, clicks: 30 })])
  near(res.cohorts[0].cvr, .1)
  near(res.cohorts[0].returnRate, .1)
  assert.equal(res.comparisons[1].cvrIndex, null)
  const zeros = calc([sku('x', { clicks: 0, orders: 0 }), sku('y', { clicks: 0, orders: 0 })])
  assert.equal(zeros.byModel.get('M01').premium, null)
  assert.equal(zeros.byModel.get('M01').cvrIndex, null)
  assert.equal(aggregate([]).gmv, null)
  assert.equal(uplift(.3, 0), null)
  assert.equal(signed(null), '—')
})

test('the demo has a live winner, a watch alert, and the specified rescue uplifts', () => {
  const { rows, models, rescues } = demoData()
  const result = benchmark(rows, false)
  assert.equal(models.filter(m => m.status === 'published').length, 6)
  assert.equal(rows.filter(r => r.excluded).length, 2)
  assert.equal(rows.filter(r => !r.excluded && !r.modelId).length, 3)
  assert.equal(rows.filter(r => r.modelId).length, 36)
  assert.equal(new Set(rows.map(r => r.store)).size, 4)
  assert.equal(new Set(rows.map(r => r.category)).size, 6)
  assert.ok(result.winners.some(c => c.row.modelId === 'M07'))
  assert.ok(result.warnings.some(c => c.row.modelId === 'M08'))
  assert.ok(result.byModel.get('M07').premium > .15)
  assert.ok(result.byModel.get('M08').premium < -.12)
  const { a, b } = rescues.find(r => r.sku === 'VP26W-C018')
  assert.equal(b.modelId, 'M01')
  assert.equal(signed(uplift(b.ctr, a.ctr)), '+41.2%')
  assert.equal(signed(uplift(b.cvr, a.cvr)), '+26.8%')
})
