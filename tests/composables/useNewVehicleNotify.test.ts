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

const channel = { lineworks_channel_id: 'c', notify_recipient_id: null }
const person = { lineworks_channel_id: null, notify_recipient_id: 'r' }
const off = { lineworks_channel_id: null, notify_recipient_id: null }
const choices = { channels: [{ id: 'c', name: '車両' }], recipients: [{ id: 'r', name: '担当' }] }

describe('useNewVehicleNotify', () => {
  beforeEach(() => {
    getMock.mockReset().mockResolvedValue({ ...off, ...choices })
    putMock.mockReset().mockResolvedValue(undefined)
    testMock.mockReset().mockResolvedValue(undefined)
  })

  it('lists the choices with "off" first', async () => {
    const d = useNewVehicleNotify()
    expect(d.items.value).toHaveLength(1)
    expect(d.missing.value).toBe(false)
    expect(d.changed.value).toBe(false)
    await d.fetchNotify()
    expect(d.items.value.map(i => i.label)).toEqual(['通知しない', 'トークルーム: 車両', '個人: 担当'])
    expect(d.selected.value).toBe('off')
    expect(d.missing.value).toBe(false)
  })

  it.each([['channel:c', channel], ['recipient:r', person], ['off', off]])('saves %s and reads it back', async (selected, target) => {
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    d.selected.value = selected
    expect(d.changed.value).toBe(selected !== 'off')
    getMock.mockResolvedValue({ ...target, ...choices })
    await d.save()
    expect(putMock).toHaveBeenCalledWith(target)
    expect(d.selected.value).toBe(selected)
    expect(d.changed.value).toBe(false)
    expect(d.message.value).toBe('保存しました')
    expect(d.busy.value).toBe(false)
  })

  it('tells when the saved destination is no longer a choice', async () => {
    getMock.mockResolvedValue({ ...channel, channels: [], recipients: [] })
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    expect(d.missing.value).toBe(true)
  })

  it('sends a test to the selected destination without saving', async () => {
    const d = useNewVehicleNotify()
    await d.fetchNotify()
    d.selected.value = 'recipient:r'
    await d.sendTest()
    expect(testMock).toHaveBeenCalledWith(person, expect.stringContaining('[テスト]'))
    expect(putMock).not.toHaveBeenCalled()
    expect(d.message.value).toContain('テストを送りました')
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
