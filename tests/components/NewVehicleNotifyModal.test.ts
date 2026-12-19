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
  lineworks_channel_id: null, notify_recipient_id: null,
  channels: [{ id: 'c', name: '車両' }], recipients: [],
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

  it('lets you test and save only after choosing a destination', async () => {
    const { wrapper, button } = await openModal()
    expect(button('テスト送信').attributes('disabled')).toBeDefined()
    expect(button('保存').attributes('disabled')).toBeDefined()
    await wrapper.find('select').setValue('channel:c')
    await button('テスト送信').trigger('click')
    await flushPromises()
    expect(testMock).toHaveBeenCalledTimes(1)
    await button('保存').trigger('click')
    await flushPromises()
    expect(putMock).toHaveBeenCalledWith({ lineworks_channel_id: 'c', notify_recipient_id: null })
    expect(wrapper.text()).toContain('保存しました')
  })

  it('warns when the saved destination is gone', async () => {
    getMock.mockResolvedValue({ ...off, lineworks_channel_id: 'gone' })
    const { wrapper } = await openModal()
    expect(wrapper.text()).toContain('使えなくなっています')
  })
})
