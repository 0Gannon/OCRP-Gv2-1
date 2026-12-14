import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ClipboardCheck,
  MessageSquare,
  Bell,
  LogOut,
  RefreshCw,
  MapPin,
  Clock,
  CheckCircle2,
  Play,
  Send,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Wrench,
  CheckCheck,
  AlertCircle,
} from 'lucide-react';
import { useOps } from '../../context/OpsContext';
import { opsApi, OpsTask } from '../../services/opsService';
import { StaffAuthGate } from '../Operations/StaffAuthGate';

type StaffPortalTab = 'tasks' | 'calendar' | 'messaging' | 'notifications';

interface StaffPortalProps {
  onOpenAdminOperations?: () => void;
}

export const StaffPortal: React.FC<StaffPortalProps> = ({ onOpenAdminOperations }) => {
  const { opsToken, opsAccount, opsState, loadingOps, logoutStaff, refreshOpsState } = useOps();

  const [activeTab, setActiveTab] = useState<StaffPortalTab>('tasks');
  const [taskFilter, setTaskFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [notesByTask, setNotesByTask] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Calendar state
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState(
    today.toISOString().split('T')[0]
  );

  // Messaging state
  const [messageBody, setMessageBody] = useState('');
  const [messageTaskId, setMessageTaskId] = useState('');

  if (!opsToken || !opsAccount || opsAccount.role === 'admin') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {opsAccount && opsAccount.role === 'admin' && (
          <div className="max-w-3xl mx-auto mb-4 p-4 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-950">
            <span>
              Signed in as Property Manager <strong>{opsAccount.name}</strong>. Sign out to test a Cleaner or Maintenance Technician login, or return to the Operations Studio.
            </span>
            <div className="flex items-center gap-2">
              {onOpenAdminOperations && (
                <button
                  onClick={onOpenAdminOperations}
                  className="px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800"
                >
                  Open Operations Studio
                </button>
              )}
              <button
                onClick={logoutStaff}
                className="px-3 py-1.5 rounded-lg bg-white border border-sky-300 text-sky-900 font-semibold hover:bg-sky-100"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
        <StaffAuthGate
          allowedRoles={['cleaner', 'maintenance']}
          title="Cleaner & Maintenance Staff Portal"
          subtitle="Sign in to view your assigned Ocean City unit tasks, personal schedule calendar, Property Manager chat, and dispatch notifications."
        />
      </div>
    );
  }

  const tasks = opsState?.tasks || [];
  const messages = opsState?.messages || [];
  const notifications = opsState?.notifications || [];

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeTasksCount = tasks.filter((t) => t.status !== 'completed').length;

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'active') return t.status !== 'completed';
    if (taskFilter === 'completed') return t.status === 'completed';
    return true;
  });

  // Map tasks by YYYY-MM-DD for calendar view
  const tasksByDate = useMemo(() => {
    const map: Record<string, OpsTask[]> = {};
    for (const t of tasks) {
      if (!map[t.scheduledDate]) map[t.scheduledDate] = [];
      map[t.scheduledDate].push(t);
    }
    return map;
  }, [tasks]);

  // Build calendar grid cells
  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calendarCells: (string | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarCells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(calMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    calendarCells.push(`${calYear}-${mm}-${dd}`);
  }

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleUpdateTaskStatus = async (task: OpsTask, nextStatus: OpsTask['status']) => {
    try {
      await opsApi.updateTaskStatus(
        opsToken,
        task.id,
        nextStatus,
        notesByTask[task.id]?.trim() || undefined
      );
      await refreshOpsState();
      setBanner({
        type: 'success',
        text:
          nextStatus === 'completed'
            ? `Completed "${task.title}" and notified Property Manager.`
            : `Updated "${task.title}" status to ${nextStatus.replace('_', ' ')}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update task.',
      });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    try {
      await opsApi.sendMessage(opsToken, {
        body: messageBody.trim(),
        taskId: messageTaskId || undefined,
      });
      setMessageBody('');
      setMessageTaskId('');
      await refreshOpsState();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    }
  };

  const handleMarkRead = async (id: string) => {
    await opsApi.markNotificationRead(opsToken, id);
    await refreshOpsState();
  };

  const handleMarkAllRead = async () => {
    await opsApi.markAllNotificationsRead(opsToken);
    await refreshOpsState();
  };

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const selectedDayTasks = tasksByDate[selectedDateStr] || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Staff Profile Header */}
      <div className="bg-sky-950 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-800 flex items-center justify-center shrink-0">
            {opsAccount.role === 'cleaner' ? (
              <Sparkles className="w-6 h-6 text-[#ebd2ce]" />
            ) : (
              <Wrench className="w-6 h-6 text-amber-300" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-800 text-sky-200">
                {opsAccount.role === 'cleaner' ? 'Active Cleaner' : 'Maintenance Technician'}
              </span>
              {opsAccount.specialty && (
                <span className="text-xs text-sky-300">• {opsAccount.specialty}</span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold font-['Outfit'] mt-1">
              Welcome, {opsAccount.name}
            </h1>
            <p className="text-xs text-sky-200">
              {opsAccount.email} • {activeTasksCount} active task
              {activeTasksCount === 1 ? '' : 's'} • {unreadCount} unread notification
              {unreadCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refreshOpsState()}
            disabled={loadingOps}
            className="px-3.5 py-2 rounded-xl bg-sky-800 hover:bg-sky-700 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOps ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <button
            onClick={logoutStaff}
            className="px-3.5 py-2 rounded-xl bg-sky-900 hover:bg-sky-800 border border-sky-700 text-xs font-semibold text-sky-100 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{banner.text}</span>
          </div>
          <button onClick={() => setBanner(null)} className="text-slate-500 hover:text-slate-800">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-sky-100 pb-3">
        {[
          { id: 'tasks', label: 'My Tasks', icon: ClipboardCheck, count: activeTasksCount },
          { id: 'calendar', label: 'My Calendar', icon: CalendarIcon },
          { id: 'messaging', label: 'PM Messaging', icon: MessageSquare, count: messages.length },
          { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as StaffPortalTab)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                isActive
                  ? 'bg-sky-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-sky-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    isActive
                      ? 'bg-sky-900 text-sky-100'
                      : tab.id === 'notifications'
                      ? 'bg-[#cf7166] text-white'
                      : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: MY ASSIGNED TASKS                                          */}
      {/* ================================================================= */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-sky-950">
              Assigned Jobs ({filteredTasks.length})
            </h2>
            <div className="flex gap-1.5">
              {(['active', 'completed', 'all'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setTaskFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                    taskFilter === f
                      ? 'bg-sky-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No {taskFilter === 'all' ? '' : taskFilter} tasks assigned to you right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            task.priority === 'urgent' || task.priority === 'high'
                              ? 'bg-[#fbf1ef] text-[#b8594e]'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {task.priority} priority
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            task.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : task.status === 'in_progress'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {task.status.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-sky-900 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-sky-600" />
                        {task.scheduledDate} • {task.scheduledTime}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900">{task.title}</h3>
                    <p className="text-xs font-semibold text-sky-800 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {task.propertyName} — {task.propertyAddress}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{task.description}</p>
                    {task.bookingId && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Checkout Ref: {task.bookingId}
                      </p>
                    )}
                    {task.completionNotes && (
                      <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-2.5">
                        <strong>Completion Notes:</strong> {task.completionNotes}
                      </div>
                    )}
                  </div>

                  {task.status !== 'completed' && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <input
                        type="text"
                        placeholder="Add field notes (supplies needed, inspection check, etc.)"
                        value={notesByTask[task.id] || ''}
                        onChange={(e) =>
                          setNotesByTask((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                      />
                      <div className="flex gap-2">
                        {task.status !== 'in_progress' && (
                          <button
                            onClick={() => handleUpdateTaskStatus(task, 'in_progress')}
                            className="flex-1 py-2 px-3 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> Start Job
                          </button>
                        )}
                        <button
                          onClick={() => handleUpdateTaskStatus(task, 'completed')}
                          className="flex-1 py-2 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Complete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: PERSONAL SCHEDULE CALENDAR                                 */}
      {/* ================================================================= */}
      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-sky-950">{monthLabel}</h2>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={prevMonth}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const now = new Date();
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth());
                    setSelectedDateStr(now.toISOString().split('T')[0]);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  Today
                </button>
                <button
                  onClick={nextMonth}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500 pb-1">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((dateStr, idx) => {
                if (!dateStr) return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/40" />;
                const dayNum = Number(dateStr.split('-')[2]);
                const dayTasks = tasksByDate[dateStr] || [];
                const isSelected = selectedDateStr === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDateStr(dateStr)}
                    className={`h-20 p-2 rounded-xl border text-left flex flex-col justify-between transition cursor-pointer ${
                      isSelected
                        ? 'border-sky-700 bg-sky-50'
                        : dayTasks.length > 0
                        ? 'border-[#ebd2ce] bg-[#fbf1ef]/60 hover:bg-[#fbf1ef]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-800">{dayNum}</span>
                    {dayTasks.length > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-700 text-white truncate">
                        {dayTasks.length} job{dayTasks.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-sky-950">Schedule for {selectedDateStr}</h3>
              <p className="text-xs text-slate-500">
                {selectedDayTasks.length} scheduled job{selectedDayTasks.length === 1 ? '' : 's'}
              </p>
            </div>

            {selectedDayTasks.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No jobs scheduled on this date. Click any highlighted calendar date to inspect jobs.
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayTasks.map((t) => (
                  <div key={t.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-sky-800">{t.scheduledTime}</span>
                      <span className="uppercase font-bold text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900">{t.title}</div>
                    <div className="text-[11px] text-slate-600">{t.propertyName}</div>
                    <div className="text-[11px] text-slate-500">{t.propertyAddress}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick jump list of all upcoming task dates */}
            {tasks.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Your Upcoming Dates
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set(tasks.map((t) => t.scheduledDate)))
                    .sort()
                    .map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          const [yr, mo] = d.split('-').map(Number);
                          setCalYear(yr);
                          setCalMonth(mo - 1);
                          setSelectedDateStr(d);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-semibold text-sky-900 hover:bg-sky-100 cursor-pointer"
                      >
                        {d}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: DIRECT MESSAGING WITH PROPERTY MANAGER                     */}
      {/* ================================================================= */}
      {activeTab === 'messaging' && (
        <div className="bg-white rounded-2xl border border-slate-200 flex flex-col h-[520px] shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-sky-50/70">
            <h2 className="text-sm font-extrabold text-sky-950">
              Direct Messages with Property Manager (OC Rental Pro Dispatch)
            </h2>
            <p className="text-xs text-slate-500">
              Report supply needs, keypad issues, early turnovers, or repair updates directly to management.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.length === 0 ? (
              <div className="text-center text-xs text-slate-400 py-16">
                No messages yet. Send a message to the Property Manager below.
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.senderId === opsAccount.id;
                const linkedTask = m.taskId ? tasks.find((t) => t.id === m.taskId) : null;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-md rounded-2xl px-4 py-2.5 text-xs ${
                        isMine
                          ? 'bg-sky-700 text-white'
                          : 'bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      <div className="font-bold text-[10px] opacity-80 mb-0.5">
                        {m.senderName}
                      </div>
                      {linkedTask && (
                        <div className="text-[10px] font-semibold opacity-90 mb-1 underline">
                          Re: {linkedTask.title} ({linkedTask.propertyName})
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">
                      {new Date(m.createdAt).toLocaleString()}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-2"
          >
            <select
              value={messageTaskId}
              onChange={(e) => setMessageTaskId(e.target.value)}
              className="sm:w-56 text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white"
            >
              <option value="">General message (no task)</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  Re: {t.propertyName} ({t.scheduledDate})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write a message to the Property Manager..."
              className="flex-1 text-xs border border-slate-300 rounded-xl px-3.5 py-2 bg-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: PERSONAL NOTIFICATIONS                                     */}
      {/* ================================================================= */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-sky-950">
                My Dispatch & Assignment Notifications ({notifications.length})
              </h2>
              <p className="text-xs text-slate-500">
                {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold flex items-center gap-1.5 hover:bg-sky-100 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 sm:p-5 space-y-1.5 ${
                    n.read ? 'bg-white' : 'bg-[#fbf1ef]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#cf7166]" />}
                      <span className="text-xs font-extrabold text-slate-900">{n.subject}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-slate-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                      {!n.read && (
                        <button
                          onClick={() => handleMarkRead(n.id)}
                          className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {n.body}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
