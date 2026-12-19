import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { allStubs } from '../helpers/nuxt-stubs'

const getMock = vi.fn()
const putMock = vi.fn()
const testMock = vi.fn()

vi.mock('~/utils/api', async importOriginal => ({
  ...(await importOriginal<typeof import('~/utils/api')>()),
  getNewVehicleNotify: (...args: unknown[]) => getMock(...args),
  putNewVehicleNotify: (...args: unknown[]) => putMock(...args),
  sendNotifyTest: (...args: unknown[]) => testMock(...args),
}))

import NewVehicleNotifyModal from '~/components/NewVehicleNotifyModal.vue'

const off = {
  lineworks_channel_ids: [], notify_recipient_ids: [],
  channels: [{ id: 'c', name: '車両' }], recipients: [{ id: 'r', name: '担当' }, { id: 's', name: '副担当' }],
}

async function openModal() {
  const wrapper = mount(NewVehicleNotifyModal, { props: { open: false }, global: { stubs: allStubs } })
  expect(getMock).not.toHaveBeenCalled()
  await wrapper.setProps({ open: true })
  await flushPromises()
  const button = (label: string) => wrapper.findAll('button').find(b => b.text() === label)!
  return { wrapper, button }
}

describe('NewVehicleNotifyModal', () => {
  beforeEach(() => {
    getMock.mockReset().mockResolvedValue(off)
    putMock.mockReset().mockResolvedValue(undefined)
    testMock.mockReset().mockResolvedValue(undefined)
  })

  it('lists every choice, and tests and saves the checked ones', async () => {
    const { wrapper, button } = await openModal()
    expect(wrapper.findAll('label').map(l => l.text())).toEqual(['車両', '担当', '副担当'])
    expect(button('テスト送信').attributes('disabled')).toBeDefined()
    expect(button('保存').attributes('disabled')).toBeDefined()
    const boxes = wrapper.findAll('input[type=checkbox]')
    await boxes[0]!.setValue(true)
    await boxes[2]!.setValue(true)
    const targets = { lineworks_channel_ids: ['c'], notify_recipient_ids: ['s'] }
    await button('テスト送信').trigger('click')
    await flushPromises()
    expect(testMock).toHaveBeenCalledWith(targets, expect.any(String))
    await button('保存').trigger('click')
    await flushPromises()
    expect(putMock).toHaveBeenCalledWith(targets)
    expect(wrapper.text()).toContain('保存しました')
  })

  it('warns when a saved destination is gone', async () => {
    getMock.mockResolvedValue({ ...off, lineworks_channel_ids: ['gone'] })
    const { wrapper } = await openModal()
    expect(wrapper.text()).toContain('使えなくなったものがあります')
  })

  it('says so when there is nothing to choose', async () => {
    getMock.mockResolvedValue({ ...off, channels: [], recipients: [] })
    const { wrapper } = await openModal()
    expect(wrapper.text()).toContain('選べる宛先がありません')
  })
})
