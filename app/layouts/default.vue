<script setup lang="ts">
import { AuthToolbar } from '~/composables/useAuth'

const route = useRoute()
const _darkMode = ref(false)
let _colorMode: { value: string; preference: string } | null = null
try {
  _colorMode = useColorMode()
  _darkMode.value = _colorMode.value === 'dark'
} catch { /* test environment */ }

const isDark = computed({
  get: () => _colorMode ? _colorMode.value === 'dark' : _darkMode.value,
  set: (v) => {
    if (_colorMode) _colorMode.preference = v ? 'dark' : 'light'
    _darkMode.value = v
  },
})

// スマホ幅 (md 未満) の引き出し式のメニュー。md 以上では開閉に関係なく常に出ている
const menuOpen = ref(false)
watch(() => route.path, () => { menuOpen.value = false })

const navigation: { label: string; icon: string; to: string; description: string }[] = [
  {
    label: '車両一覧',
    icon: 'i-lucide-truck',
    to: '/',
    description: '登録済み車両の一覧・検索・車検証の紐づけ状態確認',
  },
  {
    label: '新規登録車両',
    icon: 'i-lucide-clipboard-check',
    to: '/new-vehicles',
    description: '2026年10月1日以降に新しく登録された車両の受付状況',
  },
]
</script>

<template>
  <div class="flex max-md:flex-col h-dvh overflow-hidden" @keydown.esc="menuOpen = false">
    <header class="md:hidden shrink-0 flex items-center gap-2 px-2 h-12 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <button
        type="button"
        class="flex items-center justify-center size-10 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
        aria-label="メニューを開く"
        aria-controls="app-menu"
        :aria-expanded="menuOpen"
        @click="menuOpen = true"
      >
        <UIcon name="i-lucide-menu" class="size-6" />
      </button>
      <span class="font-bold">車両整備記録</span>
    </header>
    <div v-if="menuOpen" data-testid="menu-backdrop" class="md:hidden fixed inset-0 z-40 bg-black/50" @click="menuOpen = false" />

    <!-- シェルはビューポート高に固定する。min-h-screen だと中身に応じて画面より下へ伸び、
         main の overflow-auto が効かなくなる (Refs ippoan/rust-alc-api#666) -->
    <!-- Sidebar -->
    <!-- 閉じているときは invisible にして、画面の外のリンクへ Tab で移らないようにする -->
    <aside
      id="app-menu"
      class="max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:transition-[translate,visibility] max-md:duration-200 w-60 shrink-0 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col"
      :class="menuOpen ? '' : 'max-md:-translate-x-full max-md:invisible'"
    >
      <div class="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
        <h1 class="text-lg font-bold">車両整備記録</h1>
        <button
          type="button"
          class="md:hidden flex items-center justify-center size-10 -my-2 -mr-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="メニューを閉じる"
          @click="menuOpen = false"
        >
          <UIcon name="i-lucide-x" class="size-5" />
        </button>
      </div>

      <nav class="flex-1 min-h-0 overflow-y-auto p-2">
        <UTooltip
          v-for="item in navigation"
          :key="item.to"
          :text="item.description"
          :content="{ side: 'right', sideOffset: 12 }"
          :delay-duration="150"
          :ui="{ content: 'max-w-md text-lg px-5 py-3 leading-relaxed font-medium ring-2 ring-blue-500 dark:ring-blue-400 shadow-xl' }"
        >
          <NuxtLink
            :to="item.to"
            :title="item.description"
            @click="menuOpen = false"
            class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors"
            :class="route.path === item.to || (item.to !== '/' && route.path.startsWith(item.to))
              ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-medium'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'"
          >
            <UIcon :name="item.icon" class="size-5" />
            {{ item.label }}
          </NuxtLink>
        </UTooltip>
      </nav>

      <!-- Dark mode toggle + AuthToolbar (Apps / Settings / Logout) -->
      <div class="p-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs text-gray-500 dark:text-gray-400">ダークモード</span>
          <USwitch v-model="isDark" size="xs" />
        </div>
        <AuthToolbar
          class="flex flex-col items-stretch gap-1
                 [&>*]:w-full [&>button]:justify-start
                 [&>button]:px-3 [&>button]:py-1.5 [&>button]:text-sm"
          :show-copy-url="false"
          :show-qr="false"
        />
      </div>
    </aside>

    <!-- Main content -->
    <!-- min-h-0 が無いと flex の子は内容より小さくなれず、overflow-auto が効かない -->
    <main class="flex-1 min-h-0 min-w-0 p-3 md:p-6 bg-gray-50 dark:bg-gray-950 overflow-auto">
      <slot />
    </main>
  </div>
</template>
