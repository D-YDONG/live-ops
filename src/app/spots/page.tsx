'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const PLATFORMS = ['抖音', '视频号', '淘宝直播', '快手', '其他']

type Spot = {
  id: string
  name: string
  platform: string
  is_active: boolean
}

type ModalMode = 'create' | 'edit' | null

export default function SpotsPage() {
  const router = useRouter()
  const supabase = createClient()

  const [spots, setSpots] = useState<Spot[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const [modal, setModal] = useState<ModalMode>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState('')
  const [formPlatform, setFormPlatform] = useState(PLATFORMS[0])
  const [formError, setFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Spot | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadSpots = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
      return
    }

    const { data, error } = await supabase
      .from('live_spots')
      .select('id, name, platform, is_active')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setSpots(data ?? [])
      setError('')
    }
    setLoading(false)
  }, [router, supabase])

  useEffect(() => {
    loadSpots()
  }, [loadSpots])

  const openCreate = () => {
    setModal('create')
    setEditingId(null)
    setFormName('')
    setFormPlatform(PLATFORMS[0])
    setFormError('')
  }

  const openEdit = (spot: Spot) => {
    setModal('edit')
    setEditingId(spot.id)
    setFormName(spot.name)
    setFormPlatform(spot.platform)
    setFormError('')
  }

  const closeModal = () => {
    setModal(null)
    setEditingId(null)
    setFormError('')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) {
      setFormError('请输入直播位名称')
      return
    }
    setSaving(true)
    setFormError('')

    try {
      if (modal === 'create') {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('登录已失效，请重新登录')

        // 新建默认不激活
        const { error } = await supabase.from('live_spots').insert({
          user_id: user.id,
          name: formName.trim(),
          platform: formPlatform,
          is_active: false,
        })
        if (error) throw error
      } else if (modal === 'edit' && editingId) {
        const { error } = await supabase
          .from('live_spots')
          .update({ name: formName.trim(), platform: formPlatform })
          .eq('id', editingId)
        if (error) throw error
      }

      closeModal()
      await loadSpots()
    } catch (err: any) {
      setFormError(err?.message || '保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (spot: Spot) => {
    const { error } = await supabase
      .from('live_spots')
      .update({ is_active: !spot.is_active })
      .eq('id', spot.id)
    if (error) {
      setError(error.message)
      return
    }
    await loadSpots()
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    // 逻辑删除：只打时间戳，数据仍保留在库里
    const { error } = await supabase
      .from('live_spots')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      setError(error.message)
      return
    }
    setDeleteTarget(null)
    await loadSpots()
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold">直播运营台</h1>
            <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700">
              退出登录
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">我的直播位</h2>
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            新建直播位
          </button>
        </div>

        {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

        {loading ? (
          <div className="text-center py-12 text-gray-500">加载中...</div>
        ) : spots.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">还没有直播位，点击右上角按钮创建第一个吧</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {spots.map((spot) => (
              <div
                key={spot.id}
                onClick={() => router.push(`/spots/${spot.id}`)}
                className="bg-white rounded-lg shadow p-5 flex flex-col cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <h3 className="text-lg font-medium text-gray-900">{spot.name}</h3>
                  <span
                    className={`ml-2 shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      spot.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {spot.is_active ? '已激活' : '未激活'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-gray-500">平台：{spot.platform}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleActive(spot)
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                      spot.is_active
                        ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                  >
                    {spot.is_active ? '取消激活' : '激活'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      openEdit(spot)
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100"
                  >
                    编辑
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteTarget(spot)
                    }}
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
          <div className="w-full max-w-md bg-white rounded-lg shadow-xl p-6">
            <h3 className="text-lg font-bold text-gray-900">
              {modal === 'create' ? '新建直播位' : '编辑直播位'}
            </h3>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">直播位名称</label>
                <input
                  autoFocus
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="例如：早 8 点场"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">平台</label>
                <select
                  value={formPlatform}
                  onChange={(e) => setFormPlatform(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              {modal === 'create' && (
                <p className="text-xs text-gray-500">新建后默认为「未激活」，可在列表中手动激活。</p>
              )}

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
              确定删除直播位「{deleteTarget.name}」吗？删除后将不再显示。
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
