import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { allStubs } from '../helpers/nuxt-stubs'
import { makeNewVehicle, makeNewVehicleDocument } from '../helpers/test-data'

const api = vi.hoisted(() => ({
  getNewVehicles: vi.fn(),
  markNewVehicle: vi.fn(),
  getNewVehicleDocuments: vi.fn(),
  uploadNewVehicleDocument: vi.fn(),
  assignNewVehicleDocument: vi.fn(),
  deleteNewVehicleDocument: vi.fn(),
  getNewVehicleDocumentUrl: vi.fn(),
}))
vi.mock('~/utils/api', async importOriginal => ({ ...(await importOriginal<typeof import('~/utils/api')>()), ...api }))

import NewVehiclesPage from '~/pages/new-vehicles.vue'
import { ApiError } from '~/utils/api'

const vehicle = makeNewVehicle({ car_id: 'p', registration_number: 'PENDING-1' })
const finished = makeNewVehicle({
  car_id: 'f', registration_number: 'FINISHED-1', accepted_at: '2026-12-01T00:00:00Z',
  finished_at: '2026-12-01T15:30:00Z', finished_by: 'a@example.com',
})
const pdf = (name: string) => new File(['%PDF-'], name, { type: 'application/pdf' })

async function mountPage() {
  const wrapper = mount(NewVehiclesPage, { global: { stubs: allStubs } })
  await flushPromises()
  const button = (label: string) => wrapper.findAll('button').find(b => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const pick = async (files: File[]) => {
    const input = wrapper.get('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: files, configurable: true })
    await input.trigger('change')
    await flushPromises()
  }
  return { wrapper, button, click, pick }
}

describe('記入済み書類 (PDF) の取り込み', () => {
  beforeEach(() => {
    for (const f of Object.values(api)) f.mockReset().mockResolvedValue(undefined)
    api.getNewVehicles.mockResolvedValue([vehicle, finished])
    api.getNewVehicleDocuments.mockResolvedValue([])
  })
  afterEach(() => vi.unstubAllGlobals())

  it('imports files one by one, and tells what happened to each', async () => {
    api.uploadNewVehicleDocument
      .mockResolvedValueOnce(makeNewVehicleDocument({ car_id: 'p' }))
      .mockResolvedValueOnce(makeNewVehicleDocument())
      .mockRejectedValueOnce(new ApiError(409, ''))
      .mockRejectedValueOnce(new ApiError(413, ''))
      .mockRejectedValueOnce(new ApiError(415, ''))
      .mockRejectedValueOnce(new Error('切れた'))
      .mockRejectedValueOnce('謎')
    const { wrapper, click, pick } = await mountPage()
    await click('PDF 取り込み')
    await pick(['1', '2', '3', '4', '5', '6', '7'].map(n => pdf(`${n}.pdf`)))
    expect(api.uploadNewVehicleDocument.mock.calls.map(c => [c[0].name, c[1]])).toEqual(
      ['1', '2', '3', '4', '5', '6', '7'].map(n => [`${n}.pdf`, undefined]))
    expect(wrapper.text()).toContain('1 件を車両に付けて終了にしました。1 件は車両が決まりませんでした。')
    expect(wrapper.findAll('[role="alert"]').map(e => e.text())).toEqual([
      '3.pdf: この PDF は取り込み済みです',
      '4.pdf: ファイルが大きすぎます (20MB まで)',
      '5.pdf: PDF ではありません',
      '6.pdf: 切れた',
      '7.pdf: 謎',
    ])
    // 最初と取り込みの後
    expect(api.getNewVehicles).toHaveBeenCalledTimes(2)
    expect(api.getNewVehicleDocuments).toHaveBeenCalledTimes(2)
  })

  it('shows the progress while importing', async () => {
    let done!: (d: unknown) => void
    api.uploadNewVehicleDocument.mockReturnValue(new Promise((resolve) => { done = resolve }))
    const { wrapper, button, pick } = await mountPage()
    await pick([pdf('a.pdf')])
    expect(wrapper.text()).toContain('1 / 1 件目')
    expect(button('PDF 取り込み').attributes('disabled')).toBeDefined()
    done(makeNewVehicleDocument({ car_id: 'p' }))
    await flushPromises()
    expect(wrapper.text()).not.toContain('件目')
  })

  it('attaches to the chosen vehicle from its row, and does nothing when no file is picked', async () => {
    api.uploadNewVehicleDocument.mockRejectedValue(new ApiError(409, ''))
    const { wrapper, click, pick } = await mountPage()
    await click('PDF を付ける')
    await pick([])
    expect(api.uploadNewVehicleDocument).not.toHaveBeenCalled()
    await pick([pdf('a.pdf')])
    expect(api.uploadNewVehicleDocument.mock.calls[0]![1]).toBe('p')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('lets a person choose the vehicle of an undecided document, or delete it', async () => {
    api.getNewVehicleDocuments.mockResolvedValue([
      makeNewVehicleDocument({ id: 'd1' }),
      makeNewVehicleDocument({ id: 'd2', read_numbers: [] }),
      makeNewVehicleDocument({ id: 'd3', read_numbers: ['A', 'B'] }),
    ])
    const { wrapper, button, click } = await mountPage()
    expect(wrapper.text()).toContain('未振り分けの書類 (3)')
    for (const t of ['読み取れませんでした', '見つかりませんでした', '読み取った番号: A、B']) expect(wrapper.text()).toContain(t)
    expect(button('付ける').attributes('disabled')).toBeDefined()
    await wrapper.get('select').setValue('p')
    await click('付ける')
    expect(api.assignNewVehicleDocument).toHaveBeenCalledWith('d1', 'p')

    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
    vi.stubGlobal('confirm', confirm)
    window.confirm = confirm
    await click('削除')
    expect(api.deleteNewVehicleDocument).not.toHaveBeenCalled()
    api.deleteNewVehicleDocument.mockRejectedValue(new Error('切れた'))
    await click('削除')
    expect(api.deleteNewVehicleDocument).toHaveBeenCalledWith('d1')
    expect(wrapper.get('[role="alert"]').text()).toBe('削除できませんでした: 切れた')
  })

  it('shows finished vehicles with their documents, and can undo it', async () => {
    api.getNewVehicleDocuments.mockResolvedValue([
      makeNewVehicleDocument({ id: 'd1', car_id: 'f' }), makeNewVehicleDocument({ id: 'd2', car_id: 'f' }),
    ])
    const { wrapper, click } = await mountPage()
    await click('終了 (1)')
    expect(wrapper.find('tbody').text()).toContain('2026/12/02 00:30 a@example.com')

    const tab = { location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    api.getNewVehicleDocumentUrl.mockResolvedValueOnce('blob:1').mockResolvedValueOnce('blob:2').mockRejectedValue(new Error('切れた'))
    await click('書類を見る')
    expect(tab.location.href).toBe('blob:1')
    // タブを開けないブラウザでも落ちない
    open.mockReturnValue(null)
    await click('書類 2')
    expect(api.getNewVehicleDocumentUrl).toHaveBeenLastCalledWith('d2')
    await click('書類を見る')
    open.mockReturnValue(tab as unknown as Window)
    await click('書類を見る')
    expect(tab.close).toHaveBeenCalledOnce()
    expect(wrapper.get('[role="alert"]').text()).toBe('PDF を開けませんでした: 切れた')

    await click('終了を取り消す')
    expect(api.markNewVehicle).toHaveBeenLastCalledWith('f', { finished: false })
  })

  it('tells when the documents cannot be loaded', async () => {
    api.getNewVehicleDocuments.mockRejectedValue(new Error('切れた'))
    const { wrapper } = await mountPage()
    expect(wrapper.get('[role="alert"]').text()).toBe('書類の一覧を読み込めませんでした: 切れた')
    expect(wrapper.find('tbody').text()).toContain('PENDING-1')
  })
})
