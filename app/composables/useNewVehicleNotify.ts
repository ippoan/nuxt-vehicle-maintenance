import { ApiError, getNewVehicleNotify, putNewVehicleNotify, sendNotifyTest } from '~/utils/api'
import type { NewVehicleNotify, NewVehicleNotifyTargets } from '~/types'

/** 新しい車両の LINE WORKS の通知先 (NewVehicleNotifyModal.vue)。 */
export function useNewVehicleNotify() {
  const current = ref<NewVehicleNotify | null>(null)
  /** チェックの付いている宛先 (選択肢に在るものだけ) */
  const selected = reactive<NewVehicleNotifyTargets>({ lineworks_channel_ids: [], notify_recipient_ids: [] })
  const busy = ref(false)
  const message = ref<string | null>(null)
  const errorMessage = ref<string | null>(null)

  const none = computed(() => selected.lineworks_channel_ids.length + selected.notify_recipient_ids.length === 0)
  /** 保存してある宛先の中に、もう選べないものが在る (Bot が部屋を出た・個人が無効になった) */
  const missing = computed(() => {
    const c = current.value
    return c !== null && !(c.lineworks_channel_ids.every(id => c.channels.some(x => x.id === id))
      && c.notify_recipient_ids.every(id => c.recipients.some(x => x.id === id)))
  })
  const changed = computed(() => {
    const c = current.value
    const differ = (a: string[], b: string[]) => a.length !== b.length || a.some(id => !b.includes(id))
    return c !== null && (differ(selected.lineworks_channel_ids, c.lineworks_channel_ids)
      || differ(selected.notify_recipient_ids, c.notify_recipient_ids))
  })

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
    const c = await getNewVehicleNotify()
    current.value = c
    selected.lineworks_channel_ids = c.channels.map(x => x.id).filter(id => c.lineworks_channel_ids.includes(id))
    selected.notify_recipient_ids = c.recipients.map(x => x.id).filter(id => c.notify_recipient_ids.includes(id))
  }

  const fetchNotify = () => run('通知先を読み込めませんでした', async () => {
    await load()
    return null
  })

  const save = () => run('保存できませんでした', async () => {
    await putNewVehicleNotify({ ...selected })
    await load()
    return none.value ? '保存しました。通知は送りません' : '保存しました'
  })

  const sendTest = () => run('テスト送信に失敗しました', async () => {
    const { sent, failed } = await sendNotifyTest({ ...selected })
    if (failed > 0) throw new Error(`${sent + failed} 通のうち ${failed} 通が届きませんでした`)
    return `${sent} 通送りました。LINE WORKS を確認してください`
  })

  return { current, selected, none, missing, changed, busy, message, errorMessage, fetchNotify, save, sendTest }
}
