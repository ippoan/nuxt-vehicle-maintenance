import {
  ApiError,
  assignNewVehicleDocument,
  deleteNewVehicleDocument,
  getNewVehicleDocumentUrl,
  getNewVehicleDocuments,
  uploadNewVehicleDocument,
} from '~/utils/api'
import type { NewVehicleDocument } from '~/types'

/** 取り込めなかった理由 (backend は status だけで返す)。 */
function importErrorText(e: unknown): string {
  const status = e instanceof ApiError ? e.status : null
  if (status === 409) return 'この PDF は取り込み済みです'
  if (status === 413) return 'ファイルが大きすぎます (20MB まで)'
  if (status === 415) return 'PDF ではありません'
  return e instanceof Error ? e.message : String(e)
}

/**
 * 新しい車両の記入済み書類 (PDF)。取り込みで車両が終了になるので、書けたら `onChanged` で車両の一覧も取り直してもらう。
 */
export function useNewVehicleDocuments(onChanged: () => Promise<void>) {
  const documents = ref<NewVehicleDocument[]>([])
  /** 取り込み中なら「何件目 / 全部」。 */
  const importing = ref<{ current: number, total: number } | null>(null)
  const busy = ref(false)
  const errors = ref<string[]>([])
  const message = ref<string | null>(null)

  const unassigned = computed(() => documents.value.filter(d => d.car_id === null))
  const byCar = computed(() => {
    const groups: Record<string, NewVehicleDocument[]> = {}
    for (const d of documents.value) if (d.car_id !== null) (groups[d.car_id] ??= []).push(d)
    return groups
  })

  async function fetchDocuments() {
    try {
      documents.value = await getNewVehicleDocuments()
    } catch (e) {
      errors.value.push(`書類の一覧を読み込めませんでした: ${importErrorText(e)}`)
    }
  }

  async function reload() {
    await Promise.all([fetchDocuments(), onChanged()])
  }

  /** 1 件ずつ送る (登録番号の読み取りを待つ)。`carId` があればその車両に付ける。1 件の失敗でほかを止めない。 */
  async function importFiles(files: File[], carId?: string) {
    errors.value = []
    message.value = null
    let assigned = 0
    let waiting = 0
    for (const [i, file] of files.entries()) {
      importing.value = { current: i + 1, total: files.length }
      try {
        const doc = await uploadNewVehicleDocument(file, carId)
        if (doc.car_id === null) waiting++
        else assigned++
      } catch (e) {
        errors.value.push(`${file.name}: ${importErrorText(e)}`)
      }
    }
    importing.value = null
    const parts = [
      ...(assigned ? [`${assigned} 件を車両に付けて終了にしました`] : []),
      ...(waiting ? [`${waiting} 件は車両が決まりませんでした。下の「未振り分けの書類」で車両を選んでください`] : []),
    ]
    message.value = parts.length ? `${parts.join('。')}。` : null
    await reload()
  }

  async function run(what: string, action: () => Promise<void>) {
    busy.value = true
    errors.value = []
    message.value = null
    try {
      await action()
      await reload()
    } catch (e) {
      errors.value.push(`${what}: ${importErrorText(e)}`)
    } finally {
      busy.value = false
    }
  }

  const assign = (id: string, carId: string) => run('車両に付けられませんでした', () => assignNewVehicleDocument(id, carId))
  const remove = (id: string) => run('削除できませんでした', () => deleteNewVehicleDocument(id))

  /** 別のタブで開く。タブは押した瞬間に開けておく (取得を待ってから開くと、スマホのブラウザが止める)。 */
  async function openDocument(id: string) {
    const tab = window.open('', '_blank')
    try {
      const url = await getNewVehicleDocumentUrl(id)
      if (tab) tab.location.href = url
    } catch (e) {
      tab?.close()
      errors.value = [`PDF を開けませんでした: ${importErrorText(e)}`]
    }
  }

  return { unassigned, byCar, importing, busy, errors, message, fetchDocuments, importFiles, assign, remove, openDocument }
}
