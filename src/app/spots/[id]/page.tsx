'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'

const STATUSES = ['待开始', '进行中', '已结束']

type Spot = {
  id: string
  name: string
  platform: string
  is_active: boolean
}

type Task = {
  id: string
  title: string
  status: string
  start_time: string | null
  end_time: string | null
}

type ModalMode = 'create' | 'edit' | null

function toInputValue(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function SpotDetailPage() {
  const params = useParams<{ id: string }>()
  const spotId = params?.id as string
  const router = useRouter()
  const supabase = createClient()

  const [spot, setSpot] = useState<Spot | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [modal, setModal] = useState<ModalMode>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState(STATUSES[0])
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    if (!spotId) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
      return
    }

    const { data: spotData, error: spotError } = await supabase
      .from('live_spots')
      .select('id, name, platform, is_active')
      .eq('id', spotId)
      .is('deleted_at', null)
      .single()

    if (spotError || !spotData) {
      setError('直播位不存在或已被删除')
      setLoading(false)
      return
    }
    setSpot(spotData)

    const { data: taskData, error: taskError } = await supabase
      .from('live_tasks')
      .select('id, title, status, start_time, end_time')
      .eq('spot_id', spotId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (taskError) setError(taskError.message)
    else setTasks(taskData ?? [])

    setLoading(false)
  }, [router, spotId, supabase])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    setModal('create')
    setEditingId(null)
    setTitle('')
    setStatus(STATUSES[0])
    setStartTime('')
    setEndTime('')
    setFormError('')
  }

  const openEdit = (task: Task) => {
    setModal('edit')
    setEditingId(task.id)
    setTitle(task.title)
    setStatus(task.status)
    setStartTime(toInputValue(task.start_time))
    setEndTime(toInputValue(task.end_time))
    setFormError('')
  }

  const closeModal = () => {
    setModal(null)
    setEditingId(null)
    setFormError('')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setFormError('请输入直播标题')
      return
    }
    if (startTime && endTime && new Date(endTime) < new Date(startTime)) {
      setFormError('结束时间不能早于开始时间')
      return
    }

    setSaving(true)
    setFormError('')

    const payload = {
      title: title.trim(),
      status,
      start_time: startTime ? new Date(startTime).toISOString() : null,
      end_time: endTime ? new Date(endTime).toISOString() : null,
    }

    try {
      if (modal === 'create') {
        const { error } = await supabase.from('live_tasks').insert({
          spot_id: spotId,
          ...payload,
        })
        if (error) throw error
      } else if (modal === 'edit' && editingId) {
        const { error } = await supabase
          .from('live_tasks')
          .update(payload)
          .eq('id', editingId)
        if (error) throw error
      }

      closeModal()
      await load()
    } catch (err: any) {
      setFormError(err?.message || '保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    // 逻辑删除
    const { error } = await supabase
      .from('live_tasks')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      setError(error.message)
      return
    }
    setDeleteTarget(null)
    await load()
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const statusClass = (s: string) =>
    s === '进行中'
      ? 'bg-red-100 text-red-800'
      : s === '待开始'
      ? 'bg-yellow-100 text-yellow-800'
      : 'bg-gray-100 text-gray-700'

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-4">
              <Link href="/spots" className="text-gray-600 hover:text-gray-900 text-sm">
                ← 返回列表
              </Link>
              <h1 className="text-xl font-bold">{spot?.name ?? '直播位'}</h1>
              {spot && (
                <>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                    spot.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {spot.is_active ? '已激活' : '未激活'}
                  </span>
                  <span className="text-sm text-gray-500">平台：{spot.platform}</span>
                </>
              )}
            </div>
            <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700">
              退出登录
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">直播任务</h2>
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            新建任务
          </button>
        </div>

        {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-500">加载中...</div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">还没有直播任务，点击右上角按钮创建第一个吧</p>
          </div>
        ) : (
          <div className="bg-white shadow rounded-lg divide-y divide-gray-200">
            {tasks.map((task) => (
              <div key={task.id} className="px-5 py-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-medium text-gray-900">{task.title}</h3>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusClass(task.status)}`}>
                      {task.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-500">
                    {task.start_time && <span>开始：{new Date(task.start_time).toLocaleString('zh-CN')}</span>}
                    {task.start_time && task.end_time && <span className="mx-2">|</span>}
                    {task.end_time && <span>结束：{new Date(task.end_time).toLocaleString('zh-CN')}</span>}
                    {!task.start_time && !task.end_time && <span>未设置时间</span>}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => openEdit(task)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100"
                  >
                    编辑
                  </button>
                  <button
                    onClick={() => setDeleteTarget(task)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100"
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg bg-white rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-bold text-gray-900">
              {modal === 'create' ? '新建直播任务' : '编辑直播任务'}
            </h3>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">直播标题</label>
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="这场播什么"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">状态</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">计划开始时间</label>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">计划结束时间</label>
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              {formError && <p className="text-sm text-red-600">{formError}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? '保存中...' : '保存'}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-2 rounded-md text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200"
                >
                  取消
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm bg-white rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-bold text-gray-900">确认删除</h3>
            <p className="mt-3 text-sm text-gray-600">
              确定删除任务「{deleteTarget.title}」吗？删除后将不再显示。
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? '删除中...' : '确认删除'}
              </button>
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 rounded-md text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
