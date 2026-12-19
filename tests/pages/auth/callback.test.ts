import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

// ログインの成否ごとの動きは @ippoan/auth-client の AuthCallback にある。ここは渡す値だけを固定する
vi.mock('@ippoan/auth-client', () => ({
  AuthCallback: {
    name: 'AuthCallback',
    props: { redirectTo: { type: String }, loginPath: { type: String } },
    template: '<div data-testid="auth-callback">{{ redirectTo }}|{{ loginPath }}</div>',
  },
}))

import CallbackPage from '~/pages/auth/callback.vue'

describe('auth/callback page', () => {
  it('AuthCallback に戻り先とログインの画面を渡す', () => {
    const wrapper = mount(CallbackPage)
    expect(wrapper.get('[data-testid="auth-callback"]').text()).toBe('/|/login')
  })
})
