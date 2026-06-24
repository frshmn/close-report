"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { RotateCcw, Send, Loader2, CheckCircle2, AlertCircle, Moon } from "lucide-react"

// ====== LINE WORKS 報告設定 ======
const STORE_NAME = "TIGRE 草津"
const REPORT_ENDPOINT = "report.php"
const APP_SHARED_TOKEN = ""
const REPORT_TITLE = "クローズ業務報告"

// ====== チェック項目(ここを編集すれば項目を増減できます) ======
const CHECKLIST: { section: string; items: string[] }[] = [
  {
    section: "厨房",
    items: ["厨房清掃・機器の電源OFF", "食材の保管・廃棄処理", "翌日の仕込み・発注確認", "食器・調理器具の洗浄・片付け"],
  },
  {
    section: "バー・ドリンク",
    items: ["バー清掃", "ドリンクの補充", "コーヒーマシン洗浄", "ビール洗浄", "グラスの洗浄・片付け"],
  },
  {
    section: "清掃・客席",
    items: ["床・テーブル・椅子の清掃", "トイレ清掃", "ゴミ出し"],
  },
  {
    section: "レジ・金銭",
    items: ["レジ締め(売上確認)", "釣銭の整理・金庫保管", "売上金の保管・入金準備"],
  },
  {
    section: "設備・戸締り",
    items: ["火元・ガスの確認", "照明・空調OFF", "戸締り・施錠",],
  },
  {
    section: "その他",
    items: ["在庫の確認", "退勤打刻"],
  },
]

const buildInitialState = () => {
  const state: Record<string, boolean> = {}
  CHECKLIST.forEach((g, gi) => g.items.forEach((_, ii) => (state[`${gi}-${ii}`] = false)))
  return state
}

const todayStr = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export default function Component() {
  const [businessDate, setBusinessDate] = useState<string>(todayStr())
  const [reporterName, setReporterName] = useState<string>("")
  const [checked, setChecked] = useState<Record<string, boolean>>(buildInitialState())
  const [notes, setNotes] = useState<string>("")
  const [isSending, setIsSending] = useState(false)
  const [sendResult, setSendResult] = useState<{ ok: boolean; message: string } | null>(null)

  const toggle = (key: string) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))

  const totalItems = CHECKLIST.reduce((n, g) => n + g.items.length, 0)
  const doneItems = Object.values(checked).filter(Boolean).length

  const formatDate = (s: string) => (s ? s.replace(/-/g, "/") : "(未入力)")

  const getUndoneLabels = () => {
    const labels: string[] = []
    CHECKLIST.forEach((g, gi) =>
      g.items.forEach((label, ii) => {
        if (!checked[`${gi}-${ii}`]) labels.push(label)
      }),
    )
    return labels
  }

  const resetAll = () => {
    setBusinessDate(todayStr())
    setReporterName("")
    setChecked(buildInitialState())
    setNotes("")
    setSendResult(null)
  }

  const buildReportText = () => {
    const now = new Date()
    const dateStr = now.toLocaleString("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })

    const lines: string[] = []
    lines.push(`【${REPORT_TITLE}】${STORE_NAME}`)
    lines.push(`営業日: ${formatDate(businessDate)}`)
    lines.push(`報告者: ${reporterName.trim() || "(未入力)"}`)
    lines.push(`報告日時: ${dateStr}`)
    lines.push("──────────────")
    lines.push(`完了: ${doneItems} / ${totalItems} 項目`)

    CHECKLIST.forEach((g, gi) => {
      lines.push("──────────────")
      lines.push(`【${g.section}】`)
      g.items.forEach((label, ii) => {
        const mark = checked[`${gi}-${ii}`] ? "✅" : "⬜"
        lines.push(`${mark} ${label}`)
      })
    })

    const undone = getUndoneLabels()
    if (undone.length > 0) {
      lines.push("──────────────")
      lines.push(`⚠️ 未完了 (${undone.length}件): ${undone.join(" / ")}`)
    }

    if (notes.trim()) {
      lines.push("──────────────")
      lines.push("【備考・特記事項】")
      lines.push(notes.trim())
    }

    return lines.join("\n")
  }

  const sendReport = async () => {
    if (!reporterName.trim()) {
      setSendResult({ ok: false, message: "報告者名を入力してください。" })
      return
    }
    setIsSending(true)
    setSendResult(null)
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (APP_SHARED_TOKEN) headers["X-App-Token"] = APP_SHARED_TOKEN

      const res = await fetch(REPORT_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: buildReportText() }),
      })
      const data = await res.json().catch(() => ({ ok: false, message: "サーバー応答の解析に失敗しました。" }))
      if (res.ok && data.ok) {
        setSendResult({ ok: true, message: data.message || "LINE WORKS に報告を送信しました。" })
      } else {
        setSendResult({ ok: false, message: data.message || "送信に失敗しました。" })
      }
    } catch (e) {
      setSendResult({ ok: false, message: "通信エラーが発生しました。ネットワークを確認してください。" })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center justify-center gap-2">
            <Moon className="h-7 w-7 text-purple-500" />
            {REPORT_TITLE}
          </h1>
          <p className="text-gray-600 mt-2">閉店作業の各項目をチェックして報告してください。</p>
        </div>

        {/* 基本情報 */}
        <Card>
          <CardHeader className="bg-blue-50">
            <CardTitle className="text-blue-800">基本情報</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="businessDate" className="text-sm font-medium">
                  営業日
                </Label>
                <Input
                  id="businessDate"
                  type="date"
                  value={businessDate}
                  onChange={(e) => setBusinessDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reporter" className="text-sm font-medium">
                  報告者名
                </Label>
                <Input
                  id="reporter"
                  type="text"
                  placeholder="例: 山田"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 進捗 */}
        <Card className="border-2 border-purple-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">完了状況</span>
              <span className="font-mono text-lg font-bold text-purple-700">
                {doneItems} / {totalItems}
              </span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-gray-100">
              <div
                className="h-2 rounded-full bg-purple-500 transition-all"
                style={{ width: `${totalItems ? (doneItems / totalItems) * 100 : 0}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {/* チェックリスト */}
        {CHECKLIST.map((group, gi) => (
          <Card key={gi}>
            <CardHeader className="bg-purple-50">
              <CardTitle className="text-purple-800 text-base">{group.section}</CardTitle>
            </CardHeader>
            <CardContent className="p-3">
              <div className="divide-y">
                {group.items.map((label, ii) => {
                  const key = `${gi}-${ii}`
                  return (
                    <label
                      key={key}
                      htmlFor={key}
                      className="flex cursor-pointer items-center gap-3 px-3 py-3 hover:bg-purple-50/50 rounded-md"
                    >
                      <Checkbox id={key} checked={checked[key]} onCheckedChange={() => toggle(key)} />
                      <span className={`text-sm ${checked[key] ? "text-gray-400 line-through" : "text-gray-800"}`}>
                        {label}
                      </span>
                    </label>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ))}

        {/* 備考 */}
        <Card>
          <CardHeader className="bg-gray-100">
            <CardTitle className="text-gray-800 text-base">備考・特記事項</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <Textarea
              placeholder="例: 設備の不具合、引き継ぎ事項、翌日への申し送りなど"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </CardContent>
        </Card>

        {/* プレビュー & 送信 */}
        <Card className="border-2 border-green-200">
          <CardHeader className="bg-green-50">
            <CardTitle className="text-green-800 flex items-center justify-between">
              報告内容の確認
              <Button variant="outline" size="sm" onClick={resetAll} className="text-gray-600 hover:text-gray-800">
                <RotateCcw className="h-4 w-4 mr-2" />
                リセット
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <pre className="whitespace-pre-wrap rounded-md border bg-white p-4 text-sm text-gray-700 font-sans">
              {buildReportText()}
            </pre>

            <Button
              onClick={sendReport}
              disabled={isSending}
              className="bg-green-600 hover:bg-green-700 text-white w-full"
            >
              {isSending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  送信中...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  LINE WORKS に報告
                </>
              )}
            </Button>

            {sendResult && (
              <div
                className={`flex items-center gap-2 rounded-md p-3 text-sm ${
                  sendResult.ok
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {sendResult.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{sendResult.message}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
