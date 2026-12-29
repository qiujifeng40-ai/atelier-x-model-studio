import type { Sku, StudioData, Rescue } from '../types/index.ts'
import { categories } from '../types/index.ts'
import { flatlay, hanger, looks, models } from './models.ts'
import { isoDay, pad } from '../utils/format.ts'

export const stores = ['唯品会·云栖羊绒女装店', '唯品会·素影法式轻奢馆', '天猫·星澜设计师旗舰店', '拼多多·织语高品质女装']
export const bands = ['399-699', '700-1199', '1200+']

// SKU, model no. (0 = unclaimed), listing age, impressions, CTR %, CVR %,
// return %, sale price, repeat launch, optional lookbook shot.
type Sample = [string, number, number, number, number, number, number, number, boolean?, string?]
export function sampleRows(): Sku[] {
  const rows: Sku[] = []
  function cohort(store: number, category: number, band: number, batch: number, samples: Sample[]) {
    for (const [sku, no, days, exposure, ctr, cvr, returns, price, repeat, photo] of samples) {
      const model = models[no - 1]
      const clicks = Math.round(exposure * ctr / 100)
      const orders = Math.round(clicks * cvr / 100)
      const image = photo ?? model?.photo ?? ''
      const issue = image === flatlay ? '平铺图' : image === hanger ? '衣架图' : ''
      rows.push({
        id: 'demo-' + sku, sku, store: stores[store], category: categories[category],
        priceBand: bands[band], launchBatch: '2026-AW-B' + batch, launchDate: isoDay(-days),
        firstLaunch: !repeat, exposure, clicks, orders, returnRate: returns / 100, gmv: orders * price,
        image, modelId: model?.id ?? null, issue, excluded: !!issue,
        faceId: issue ? '' : 'FC-' + pad(store + 1) + pad(no || rows.length + 11),
      })
    }
  }

  cohort(0, 1, 2, 1, [
    ['VP26W-C018', 1, 4, 62500, 4.8, 5.2, 18, 1599],
    ['VP26W-C021', 6, 8, 48300, 4.41, 4.74, 21, 1799],
    ['VP26W-C026', 8, 4, 102600, 2.43, 3.28, 30.5, 1399],
    ['VP26W-C030', 0, 9, 34520, 2.83, 3.93, 24.5, 1599, false, looks[0]],
  ])
  cohort(0, 2, 1, 2, [
    ['VP26K-105', 5, 11, 42900, 5.06, 5.73, 19, 899],
    ['VP26K-112', 1, 16, 38650, 4.1, 4.95, 21.8, 999, false, looks[1]],
    ['VP26K-116', 7, 3, 36120, 5.83, 5.61, 22, 759],
    ['VP26K-119', 8, 5, 87080, 2.61, 3.39, 32.2, 799],
    ['VP26K-127', 0, 9, 25100, 3.42, 4.02, 26, 799, false, looks[1]],
    ['VP26K-130', 0, 7, 18500, 1.23, 2.91, 28, 799, true, flatlay],
  ])
  cohort(1, 0, 2, 3, [
    ['VP26D-608', 2, 5, 58670, 5.73, 4.76, 20.3, 1499],
    ['VP26D-613', 6, 11, 35820, 4.21, 4.12, 23.2, 1699],
    ['VP26D-617', 7, 4, 43600, 6.82, 5.56, 19.5, 1399],
    ['VP26D-621', 8, 7, 115680, 2.57, 3.1, 32, 1299],
  ])
  cohort(1, 3, 1, 1, [
    ['VP26S-331', 4, 23, 52600, 4.8, 5.24, 18, 1099],
    ['VP26S-337', 1, 18, 43720, 5.21, 5.66, 16.1, 1099, false, looks[0]],
    ['VP26S-345', 7, 10, 38750, 6.08, 5.81, 17, 1199, true],
    ['VP26S-352', 8, 3, 102700, 2.63, 3.66, 29, 899],
    ['VP26S-358', 0, 4, 12360, 1.56, 3.23, 27, 999, false, hanger],
  ])
  cohort(2, 5, 2, 2, [
    ['TM26N-031', 3, 19, 65900, 5.42, 5.18, 18.6, 1999],
    ['TM26N-036', 2, 21, 41300, 4.05, 4.34, 24.2, 1799, true],
    ['TM26N-042', 8, 17, 76720, 2.94, 3.32, 29.6, 1499],
  ])
  cohort(3, 4, 0, 3, [
    ['PD26B-171', 4, 4, 71500, 5.67, 5.58, 16.7, 599, false, looks[4]],
    ['PD26B-172', 5, 6, 53800, 4.25, 4.82, 20.3, 499],
    ['PD26B-175', 7, 8, 68300, 6.28, 5.47, 21.1, 599],
    ['PD26B-181', 8, 10, 137500, 2.8, 3.79, 27, 459, true],
    ['PD26B-186', 0, 8, 34530, 3.57, 3.64, 23.8, 529, false, looks[4]],
  ])
  cohort(2, 0, 1, 2, [
    ['TM26D-221', 2, 15, 52950, 5.17, 4.82, 19.1, 999, false, looks[2]],
    ['TM26D-226', 3, 14, 44870, 4.87, 4.59, 21.5, 899, false, looks[3]],
    ['TM26D-230', 6, 18, 38500, 4.24, 4.43, 22.3, 1099, true],
    ['TM26D-232', 8, 23, 99500, 2.74, 3.61, 25.3, 899],
  ])
  cohort(3, 2, 0, 1, [
    ['PD26K-051', 5, 26, 68900, 5.12, 5.76, 15, 659, false, looks[5]],
    ['PD26K-057', 3, 25, 47800, 4.42, 5.17, 22.7, 579, true],
    ['PD26K-063', 8, 20, 115250, 2.56, 3.95, 26.3, 559],
  ])
  cohort(2, 1, 2, 3, [
    ['TM26C-083', 1, 10, 53100, 5.02, 4.67, 17.4, 1999],
    ['TM26C-088', 6, 9, 43250, 4.35, 5.03, 19.7, 2299],
    ['TM26C-094', 8, 11, 88400, 2.98, 3.37, 25, 1899, true],
  ])
  cohort(1, 4, 0, 2, [
    ['VP26B-720', 4, 16, 48720, 4.69, 5.71, 18, 699],
    ['VP26B-724', 2, 21, 53980, 4.27, 5.01, 21.2, 659],
    ['VP26B-728', 8, 20, 80570, 2.72, 3.46, 27.5, 569],
  ])
  // Single-SKU batch exercises the store + category fallback.
  cohort(0, 1, 1, 3, [['VP26W-C085', 1, 2, 18600, 5.23, 5.58, 17.5, 1199]])
  return rows
}

function sampleRescues(rows: Sku[]): Rescue[] {
  const records: [string, number, number, number][] = [
    ['VP26W-C018', 3.4, 4.1, 87945], ['VP26D-608', 4.21, 3.89, 158894],
    ['TM26N-031', 4.02, 3.95, 191904], ['VP26S-331', 3.85, 4.25, 84623],
    ['VP26K-105', 4.18, 4.6, 71021], ['TM26C-088', 3.46, 4.13, 121847],
  ]
  return records.map(([sku, ctr, cvr, gmv]) => {
    const row = rows.find(r => r.sku === sku)!
    return {
      id: 'rescue-' + sku, date: row.launchDate, store: row.store, sku, category: row.category,
      a: { modelId: null, ctr: ctr / 100, cvr: cvr / 100, gmv },
      b: { modelId: row.modelId, ctr: row.clicks / row.exposure, cvr: row.orders! / row.clicks, gmv: row.gmv },
    }
  }).sort((a, b) => b.date.localeCompare(a.date))
}

export function demoData(): StudioData {
  const rows = sampleRows()
  return {
    models, rows, inquiries: [], rescues: sampleRescues(rows),
    source: 'demo', firstOnly: false, favorites: [],
  }
}
