import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeNewVehicle } from '../helpers/test-data'

const getNewVehiclesMock = vi.fn()
const markNewVehicleMock = vi.fn()

vi.mock('~/utils/api', async importOriginal => ({
  ...(await importOriginal<typeof import('~/utils/api')>()),
  getNewVehicles: (...args: unknown[]) => getNewVehiclesMock(...args),
  markNewVehicle: (...args: unknown[]) => markNewVehicleMock(...args),
}))

import { useNewVehicles } from '~/composables/useNewVehicles'

const at = '2026-12-01T00:00:00Z'
const pending = makeNewVehicle({ car_id: 'pending' })
const accepted = makeNewVehicle({ car_id: 'accepted', accepted_at: at })
const excluded = makeNewVehicle({ car_id: 'excluded', accepted_at: at, excluded_at: at })

describe('useNewVehicles', () => {
  beforeEach(() => {
    getNewVehiclesMock.mockReset().mockResolvedValue([pending, accepted, excluded])
    markNewVehicleMock.mockReset().mockResolvedValue(undefined)
  })

  it('groups vehicles by mark, exclusion first', async () => {
    const d = useNewVehicles()
    expect(d.loaded.value).toBe(false)
    await d.fetchVehicles()
    expect(d.loaded.value).toBe(true)
    expect(d.byTab.value).toEqual({ pending: [pending], accepted: [accepted], excluded: [excluded] })
  })

  it.each([[new Error('fail'), 'fail'], ['raw', 'raw']])('reports a list failure (%s)', async (reason, text) => {
    getNewVehiclesMock.mockRejectedValue(reason)
    const d = useNewVehicles()
    await d.fetchVehicles()
    expect(d.errorMessage.value).toBe(`一覧を読み込めませんでした: ${text}`)
    expect(d.loaded.value).toBe(false)
  })

  it('marks a vehicle and reloads the list', async () => {
    const d = useNewVehicles()
    const done = d.mark('pending', { accepted: true })
    expect(d.savingId.value).toBe('pending')
    await done
    expect(markNewVehicleMock).toHaveBeenCalledWith('pending', { accepted: true })
    expect(getNewVehiclesMock).toHaveBeenCalledTimes(1)
    expect(d.savingId.value).toBeNull()
  })

  it.each([[new Error('fail'), 'fail'], ['raw', 'raw']])('reports a save failure (%s)', async (reason, text) => {
    markNewVehicleMock.mockRejectedValue(reason)
    const d = useNewVehicles()
    await d.mark('pending', { excluded: true })
    expect(d.errorMessage.value).toBe(`保存できませんでした: ${text}`)
    expect(getNewVehiclesMock).not.toHaveBeenCalled()
    expect(d.savingId.value).toBeNull()
  })
})
