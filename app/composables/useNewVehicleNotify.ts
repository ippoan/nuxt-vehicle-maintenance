import { ApiError, getNewVehicleNotify, putNewVehicleNotify, sendNotifyTest } from '~/utils/api'
import type { NewVehicleNotify, NewVehicleNotifyTarget } from '~/types'

const CHANNEL = 'channel:'
const RECIPIENT = 'recipient:'
/** 「通知しない」の選択値 (USelect は空文字の選択肢を受け付けない) */
export const NOTIFY_OFF = 'off'

function toSelected(t: NewVehicleNotifyTarget): string {
  if (t.lineworks_channel_id) return CHANNEL + t.lineworks_channel_id
  return t.notify_recipient_id ? RECIPIENT + t.notify_recipient_id : NOTIFY_OFF
}

function toTarget(selected: string): NewVehicleNotifyTarget {
  const pick = (prefix: string) => selected.startsWith(prefix) ? selected.slice(prefix.length) : null
  return { lineworks_channel_id: pick(CHANNEL), notify_recipient_id: pick(RECIPIENT) }
}

/** 新しい車両の LINE WORKS の通知先 (NewVehicleNotifyModal.vue)。 */
export function useNewVehicleNotify() {
  const current = ref<NewVehicleNotify | null>(null)
  const selected = ref(NOTIFY_OFF)
  const busy = ref(false)
  const message = ref<string | null>(null)
  const errorMessage = ref<string | null>(null)

  const items = computed(() => [
    { value: NOTIFY_OFF, label: '通知しない' },
    ...(current.value?.channels ?? []).map(c => ({ value: CHANNEL + c.id, label: `トークルーム: ${c.name}` })),
    ...(current.value?.recipients ?? []).map(r => ({ value: RECIPIENT + r.id, label: `個人: ${r.name}` })),
  ])
  /** 保存してある宛先が、もう選べない (Bot が部屋を出た・個人が無効になった) */
  const missing = computed(() =>
    current.value !== null && !items.value.some(i => i.value === toSelected(current.value!)))
  const changed = computed(() => current.value !== null && selected.value !== toSelected(current.value))

  async function run(failure: string, action: () => Promise<string | null>) {
    busy.value = true
    message.value = null
    errorMessage.value = null
    try {
      message.value = await action()
    } catch (e) {
      const forbidden = e instanceof ApiError && e.status === 403
      errorMessage.value = `${failure}: ${forbidden ? '管理者だけが変えられます' : e instanceof Error ? e.message : String(e)}`
    } finally {
      busy.value = false
    }
  }

  async function load() {
    current.value = await getNewVehicleNotify()
    selected.value = toSelected(current.value)
  }

  const fetchNotify = () => run('通知先を読み込めませんでした', async () => {
    await load()
    return null
  })

  const save = () => run('保存できませんでした', async () => {
    await putNewVehicleNotify(toTarget(selected.value))
    await load()
    return '保存しました'
  })

  const sendTest = () => run('テスト送信に失敗しました', async () => {
    await sendNotifyTest(toTarget(selected.value), '[テスト] 新規登録車両の通知の送信確認です。')
    return 'テストを送りました。LINE WORKS を確認してください'
  })

  return { current, selected, items, missing, changed, busy, message, errorMessage, fetchNotify, save, sendTest }
}
