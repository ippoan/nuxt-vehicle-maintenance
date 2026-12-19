import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { allStubs, UBadge } from '../helpers/nuxt-stubs'
import { makeNewVehicle } from '../helpers/test-data'

const getNewVehiclesMock = vi.fn()
const markNewVehicleMock = vi.fn()
const getNewVehicleDocumentsMock = vi.fn().mockResolvedValue([])

vi.mock('~/utils/api', async importOriginal => ({
  ...(await importOriginal<typeof import('~/utils/api')>()),
  getNewVehicles: (...args: unknown[]) => getNewVehiclesMock(...args),
  getNewVehicleDocuments: () => getNewVehicleDocumentsMock(),
  markNewVehicle: (...args: unknown[]) => markNewVehicleMock(...args),
}))

import NewVehiclesPage from '~/pages/new-vehicles.vue'

const pending = makeNewVehicle({ car_id: 'p', registration_number: 'PENDING-1' })
// 15:30 UTC = 翌日 00:30 JST
const accepted = makeNewVehicle({
  car_id: 'a', registration_number: 'ACCEPTED-1', accepted_at: '2026-12-01T15:30:00Z', accepted_by: 'a@example.com',
})
const excluded = makeNewVehicle({ car_id: 'x', registration_number: 'EXCLUDED-1', excluded_at: '2026-12-03T00:00:00Z' })

async function mountPage() {
  const wrapper = mount(NewVehiclesPage, { global: { stubs: allStubs } })
  await flushPromises()
  const click = async (label: string) => {
    await wrapper.findAll('button').find(b => b.text() === label)!.trigger('click')
    await flushPromises()
  }
  return { wrapper, click }
}

describe('new-vehicles page (新規登録車両)', () => {
  beforeEach(() => {
    getNewVehiclesMock.mockReset().mockResolvedValue([pending, accepted, excluded])
    markNewVehicleMock.mockReset().mockResolvedValue(undefined)
  })

  it('shows pending vehicles first, and accepts or excludes them', async () => {
    const { wrapper, click } = await mountPage()
    expect(wrapper.find('tbody').text()).toContain('PENDING-1')
    expect(wrapper.find('tbody').text()).not.toContain('ACCEPTED-1')
    await click('受付完了')
    expect(markNewVehicleMock).toHaveBeenLastCalledWith('p', { accepted: true })
    await click('除外')
    expect(markNewVehicleMock).toHaveBeenLastCalledWith('p', { excluded: true })
  })

  it('shows who accepted and when in JST, and can undo it', async () => {
    const { wrapper, click } = await mountPage()
    await click('受付完了 (1)')
    expect(wrapper.find('tbody').text()).toContain('2026/12/02 00:30 a@example.com')
    await click('受付を取り消す')
    expect(markNewVehicleMock).toHaveBeenLastCalledWith('a', { accepted: false })
  })

  it('shows the body type and sorts by a header', async () => {
    getNewVehiclesMock.mockResolvedValue([
      makeNewVehicle({ car_id: '1', registered_on: '2026-10-02', car_shape: 'ダンプ' }),
      makeNewVehicle({ car_id: '2', registered_on: '2026-12-07', car_shape: 'コンテナセミトレーラ' }),
    ])
    const { wrapper } = await mountPage()
    const dates = () => wrapper.findAll('tbody tr').map(r => r.find('td').text())
    expect(wrapper.find('tbody').text()).toContain('コンテナセミトレーラ')
    expect(wrapper.find('tbody').text()).toContain('試験運輸')
    expect(wrapper.find('tbody').text()).toContain('試験リース')
    expect(dates()).toEqual(['2026-12-07', '2026-10-02'])
    expect(wrapper.find('th').attributes('aria-sort')).toBe('descending')
    await wrapper.find('th button').trigger('click')
    expect(dates()).toEqual(['2026-10-02', '2026-12-07'])
    expect(wrapper.find('th').attributes('aria-sort')).toBe('ascending')
  })

  it('shows the last tachograph data, or why there is none', async () => {
    getNewVehiclesMock.mockResolvedValue([
      makeNewVehicle({ car_id: '1', registered_on: '2026-12-03' }),
      makeNewVehicle({ car_id: '2', registered_on: '2026-12-02', dtako_last_at: null }),
      makeNewVehicle({ car_id: '3', registered_on: '2026-12-01', dtako_last_at: null, dtako_registered: false }),
    ])
    const { wrapper } = await mountPage()
    const i = wrapper.findAll('th').findIndex(t => t.text().startsWith('デジタコ最終更新'))
    expect(wrapper.findAll('tbody tr').map(r => r.findAll('td')[i]!.text())).toEqual(['2026/12/18 15:37', '受信なし', '未登録'])
  })

  it('highlights only private-use vehicles', async () => {
    getNewVehiclesMock.mockResolvedValue([
      makeNewVehicle({ car_id: '1', private_business: '自家用' }),
      makeNewVehicle({ car_id: '2', private_business: '事業用' }),
    ])
    const { wrapper } = await mountPage()
    expect(wrapper.findAllComponents(UBadge).map(b => b.text())).toEqual(['自家用'])
    expect(wrapper.find('tbody').text()).toContain('事業用')
  })

  it('opens the notify settings', async () => {
    const { wrapper, click } = await mountPage()
    expect(wrapper.find('[data-testid="notify-modal"]').exists()).toBe(false)
    await click('通知先')
    expect(wrapper.find('[data-testid="notify-modal"]').exists()).toBe(true)
  })

  it('restores an excluded vehicle', async () => {
    const { wrapper, click } = await mountPage()
    await click('除外 (1)')
    expect(wrapper.find('tbody').text()).toContain('EXCLUDED-1')
    await click('一覧に戻す')
    expect(markNewVehicleMock).toHaveBeenLastCalledWith('x', { excluded: false })
  })

  it('shows the failure instead of an empty list', async () => {
    getNewVehiclesMock.mockRejectedValue(new Error('boom'))
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('一覧を読み込めませんでした: boom')
    expect(wrapper.find('table').exists()).toBe(false)
  })
})
