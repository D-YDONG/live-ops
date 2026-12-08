import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { notFound } from 'next/navigation'

interface SpotDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function SpotDetailPage({ params }: SpotDetailPageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { id } = await params

  // 获取直播位详情，确保是当前用户的
  const { data: spot } = await supabase
    .from('live_spots')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!spot) {
    notFound()
  }

  // 获取该直播位下的所有任务
  const { data: tasks } = await supabase
    .from('live_tasks')
    .select('*')
    .eq('spot_id', id)
    .order('created_at', { ascending: false })

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/spots" className="text-gray-600 hover:text-gray-900">
                ← 返回列表
              </Link>
              <h1 className="text-xl font-bold">{spot.name}</h1>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                spot.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {spot.is_active ? '激活' : '未激活'}
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">平台：{spot.platform}</span>
              <form action="/auth/signout" method="post">
                <button type="submit" className="text-sm text-gray-500 hover:text-gray-700">
                  退出登录
                </button>
              </form>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">直播任务</h2>
            <Link
              href={`/spots/${id}/tasks/new`}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
            >
              新建任务
            </Link>
          </div>

          {tasks && tasks.length > 0 ? (
            <div className="bg-white shadow overflow-hidden sm:rounded-md">
              <ul className="divide-y divide-gray-200">
                {tasks.map((task) => (
                  <li key={task.id} className="px-4 py-4 sm:px-6 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">{task.title}</h3>
                        <div className="mt-1 text-sm text-gray-500">
                          {task.start_time && (
                            <span>开始：{new Date(task.start_time).toLocaleString('zh-CN')}</span>
                          )}
                          {task.end_time && task.start_time && <span className="mx-2">|</span>}
                          {task.end_time && (
                            <span>结束：{new Date(task.end_time).toLocaleString('zh-CN')}</span>
                          )}
                        </div>
                      </div>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        task.status === '进行中' ? 'bg-red-100 text-red-800' :
                        task.status === '待开始' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {task.status}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-500">还没有直播任务，点击上方按钮创建第一个吧</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
