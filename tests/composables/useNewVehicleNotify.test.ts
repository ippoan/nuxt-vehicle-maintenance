import { describe, it, expect, vi, beforeEach } from 'vitest'

const getMock = vi.fn()
const putMock = vi.fn()
const testMock = vi.fn()

vi.mock('~/utils/api', async importOriginal => ({
  ...(await importOriginal<typeof import('~/utils/api')>()),
  getNewVehicleNotify: (...args: unknown[]) => getMock(...args),
  putNewVehicleNotify: (...args: unknown[]) => putMock(...args),
  sendNotifyTest: (...args: unknown[]) => testMock(...args),
}))

import { ApiError } from '~/utils/api'
import { useNewVehicleNotify } from '~/composables/useNewVehicleNotify'

const off = { lineworks_channel_ids: [] as string[], notify_recipient_ids: [] as string[] }
const both = { lineworks_channel_ids: ['c'], notify_recipient_ids: ['r', 's'] }
const choices = { channels: [{ id: 'c', name: '車両' }], recipients: [{ id: 'r', name: '担当' }, { id: 's', name: '副担当' }] }

describe('useNewVehicleNotify', () => {
  beforeEach(() => {
    getMock.mockReset().mockResolvedValue({ ...off, ...choices })
    putMock.mockReset().mockResolvedValue(undefined)
    testMock.mockReset().mockResolvedValue({ sent: 2, failed: 0 })
  })

  it('saves several destinations and reads them back', async () => {
    const d = useNewVehicleNotify()
    expect([d.missing.value, d.changed.value, d.none.value]).toEqual([false, false, true])
    await d.fetchNotify()
    expect([d.missing.value, d.changed.value, d.none.value]).toEqual([false, false, true])
    d.selected.lineworks_channel_ids = ['c']
    expect(d.changed.value).toBe(true)
    d.selected.notify_recipient_ids = ['s', 'r']
    getMock.mockResolvedValue({ ...both, ...choices })
    await d.save()
    expect(putMock).toHaveBeenCalledWith({ lineworks_channel_ids: ['c'], notify_recipient_ids: ['s', 'r'] })
    expect(d.selected).toEqual(both)
    expect([d.changed.value, d.none.value, d.message.value]).toEqual([false, false, '保存しました'])
    expect(d.busy.value).toBe(false)
  })

  it('notices a swap of the same size, and says so when nobody is left', async () => {
    getMock.mockResolvedValue({ ...off, notify_recipient_ids: ['r'], ...choices })
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    d.selected.notify_recipient_ids = ['s']
    expect(d.changed.value).toBe(true)
    d.selected.notify_recipient_ids = []
    getMock.mockResolvedValue({ ...off, ...choices })
    await d.save()
    expect(d.message.value).toBe('保存しました。通知は送りません')
  })

  it.each([
    { lineworks_channel_ids: ['gone', 'c'], notify_recipient_ids: [] },
    { lineworks_channel_ids: ['c'], notify_recipient_ids: ['gone'] },
  ])('drops a destination that is no longer a choice, and lets you save (%j)', async (saved) => {
    getMock.mockResolvedValue({ ...saved, ...choices })
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    expect([d.missing.value, d.changed.value]).toEqual([true, true])
    expect(d.selected).toEqual({ lineworks_channel_ids: ['c'], notify_recipient_ids: [] })
  })

  it('sends a test to the selected destinations without saving', async () => {
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    d.selected.notify_recipient_ids = ['r', 's']
    await d.sendTest()
    expect(testMock).toHaveBeenCalledWith({ lineworks_channel_ids: [], notify_recipient_ids: ['r', 's'] })
    expect(putMock).not.toHaveBeenCalled()
    expect(d.message.value).toBe('2 通送りました。LINE WORKS を確認してください')
    testMock.mockResolvedValue({ sent: 1, failed: 2 })
    await d.sendTest()
    expect(d.errorMessage.value).toBe('テスト送信に失敗しました: 3 通のうち 2 通が届きませんでした')
  })

  it.each([
    [new ApiError(403, 'Forbidden'), '管理者だけが変えられます'], [new Error('boom'), 'boom'], ['raw', 'raw'],
  ])('reports a save failure (%s)', async (reason, text) => {
    putMock.mockRejectedValue(reason)
    const d = useNewVehicleNotify()
    await d.save()
    expect(d.errorMessage.value).toBe(`保存できませんでした: ${text}`)
    expect(d.message.value).toBeNull()
  })
})
