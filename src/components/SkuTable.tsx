import { useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Comparison } from '../utils/quantEngine'
import { number, percent, money, signed, colorSign, skuAlias, storeAlias, unique } from '../utils/format'
import { Pagination } from './ui'

export function SkuTable({ comparisons }: { comparisons: Comparison[] }) {
  const { internal, data } = useStudio()
  const [page, setPage] = useState(0)
  const stores = unique(data.rows.map(r => r.store))
  const size = 10
  const current = Math.max(0, Math.min(page, Math.ceil(comparisons.length / size) - 1))
  return (
    <>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="SKU 实测明细">
        <table className="data-table">
          <thead>
            <tr>
              <th>店铺</th><th>SKU</th><th>二级类目</th><th>基准口径</th>
              {internal && <><th className="num">曝光</th><th className="num">点击</th><th className="num">CTR</th></>}
              <th className="num">点击率溢价</th>
              {internal && <><th className="num">支付</th><th className="num">CVR</th></>}
              <th className="num">转化指数</th>
              {internal && <th className="num">退货率</th>}
              <th className="num">退货率差</th>
              {internal && <th className="num">GMV</th>}
            </tr>
          </thead>
          <tbody>
            {comparisons.slice(current * size, (current + 1) * size).map(c => {
              const { row, cohort } = c
              return (
                <tr key={row.id}>
                  <td>{internal ? row.store : storeAlias(row.store, stores)}</td>
                  <td className="mono">{internal ? row.sku : skuAlias(row.sku)}</td>
                  <td>{row.category}</td>
                  <td className={cohort.kind === 'strict' ? 'muted' : 'watch'}>
                    {cohort.kind === 'strict' ? '严格同盘' : cohort.kind === 'fallback' ? '同店同类回退' : '样本不足'}
                  </td>
                  {internal && <><td className="num">{number(row.exposure)}</td><td className="num">{number(row.clicks)}</td><td className="num">{percent(c.ctr)}</td></>}
                  <td className={'num ' + colorSign(c.premium)}>{signed(c.premium)}</td>
                  {internal && <><td className="num">{number(row.orders)}</td><td className="num">{percent(c.cvr)}</td></>}
                  <td className="num">{number(c.cvrIndex, 1)}</td>
                  {internal && <td className="num">{percent(row.returnRate)}</td>}
                  <td className="num">{signed(c.returnDelta, ' pp')}</td>
                  {internal && <td className="num">{money(row.gmv)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Pagination page={current} size={size} total={comparisons.length} onPage={setPage} />
    </>
  )
}
