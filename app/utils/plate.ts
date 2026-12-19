/** 車検証の登録番号 (全角。一連番号は「・」で桁をそろえてある) を、紙に書く形にする。例: 「試験　１００　か　・１２３」→「試験 100 か 123」 */
export function plateText(registrationNumber: string): string {
  return registrationNumber.normalize('NFKC').replaceAll('・', '').replace(/\s+/g, ' ').trim()
}
