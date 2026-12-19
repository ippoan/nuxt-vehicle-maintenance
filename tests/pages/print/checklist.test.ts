import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { makeNewVehicle } from '../../helpers/test-data'

const getNewVehicles = vi.hoisted(() => vi.fn())
vi.mock('~/utils/api', async importOriginal => ({ ...(await importOriginal<typeof import('~/utils/api')>()), getNewVehicles }))
vi.mock('#app/composables/router', () => ({ useRoute: () => ({ params: { carId: 'c1' } }), definePageMeta: vi.fn() }))

import ChecklistPage from '~/pages/print/checklist/[carId].vue'
import { plateText } from '~/utils/plate'

const print = vi.fn()

async function mountPage() {
  const wrapper = mount(ChecklistPage)
  await flushPromises()
  return wrapper
}

describe('車両手続きチェックリストの印刷', () => {
  beforeEach(() => {
    print.mockReset()
    window.print = print
  })

  it('登録番号を紙に書く形にする', () => {
    expect(plateText('試験　１００　か　４７２１')).toBe('試験 100 か 4721')
    expect(plateText('試験　８００　え　・・１２ ')).toBe('試験 800 え 12')
  })

  it('登録番号だけ入った用紙を出し、印刷の画面を開く', async () => {
    getNewVehicles.mockResolvedValue([
      makeNewVehicle({ car_id: 'c0', registration_number: '違う車両' }),
      makeNewVehicle({ car_id: 'c1', registration_number: '試験　１００　か　４７２１', accepted_at: '2026-12-01T00:00:00Z' }),
    ])
    const wrapper = await mountPage()
    expect(wrapper.get('.plate').text()).toBe('試験 100 か 4721')
    expect(wrapper.findAll('.items tbody tr')).toHaveLength(11)
    // ほかの欄は手書き
    expect(wrapper.text()).toContain('□ 新規登録　　□ 使用者変更')
    expect(wrapper.text()).not.toContain('☑')
    expect(document.title).toBe('車両手続きチェックリスト 試験 100 か 4721')
    expect(print).toHaveBeenCalledOnce()
    await wrapper.get('button').trigger('click')
    expect(print).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['車両が無い', () => getNewVehicles.mockResolvedValue([]), '車両が見つかりません。'],
    ['読み込めない', () => getNewVehicles.mockRejectedValue(new Error('切れた')), '車両を読み込めませんでした: 切れた'],
  ])('%s ときは印刷しない', async (_, setup, text) => {
    setup()
    const wrapper = await mountPage()
    expect(wrapper.get('[role="alert"]').text()).toBe(text)
    expect(print).not.toHaveBeenCalled()
  })
})
