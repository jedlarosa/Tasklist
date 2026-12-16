import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Calendar } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import axios from 'axios';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import TaskCreateModal from '../../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../../Components/Tasks/TaskDetailDrawer';
import { IconPlus } from '../../Components/Icons';

const PRIORITY_COLORS = {
  urgent: '#e11d48',
  high: '#f59e0b',
  normal: '#5b4ee4',
  low: '#64748b',
};

export default function Index({
  tasks: initialTasks = [],
  projects = [],
  workspaceMembers = [],
  tags = [],
}) {
  const { auth, workspace } = usePage().props;
  const statuses = workspace?.current?.statuses || [];

  const [tasks, setTasks] = useState(initialTasks);
  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const [filterProject, setFilterProject] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDate, setCreateDate] = useState('');

  const calendarRef = useRef(null);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!t.due_date) return false;
      if (filterProject && String(t.project_id) !== filterProject) return false;
      if (filterStatus && String(t.status_id) !== filterStatus) return false;
      return true;
    });
  }, [tasks, filterProject, filterStatus]);

  useEffect(() => {
    if (!calendarRef.current) return undefined;

    const calendar = new Calendar(calendarRef.current, {
      plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
      initialView: 'dayGridMonth',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,timeGridDay',
      },
      editable: true,
      selectable: true,
      events: filteredTasks.map((t) => ({
        id: String(t.id),
        title: t.title,
        start: t.due_date,
        allDay: true,
        backgroundColor: PRIORITY_COLORS[t.priority] || '#5b4ee4',
        borderColor: PRIORITY_COLORS[t.priority] || '#5b4ee4',
      })),
      eventClick: (info) => {
        setSelectedTaskId(Number(info.event.id));
      },
      dateClick: (info) => {
        setCreateDate(info.dateStr);
        setCreateOpen(true);
      },
      eventDrop: async (info) => {
        const taskId = Number(info.event.id);
        const nextDate = info.event.startStr.slice(0, 10);
        try {
          const res = await axios.put(`/api/tasks/${taskId}`, { due_date: nextDate });
          setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...res.data.data } : t)));
        } catch {
          info.revert();
        }
      },
    });

    calendar.render();
    return () => calendar.destroy();
  }, [filteredTasks]);

  return (
    <AuthenticatedLayout>
      <Head title="Calendar" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Calendar</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drag tasks to reschedule due dates, or click any date to create a task.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-2 hidden items-center gap-3 text-[11px] font-medium text-slate-500 sm:flex">
              {Object.entries(PRIORITY_COLORS).map(([prio, color]) => (
                <span key={prio} className="inline-flex items-center gap-1 capitalize">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                  {prio}
                </span>
              ))}
            </div>
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCreateDate(new Date().toISOString().slice(0, 10));
                setCreateOpen(true);
              }}
              disabled={projects.length === 0}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#5b4ee4] px-3 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
            >
              <IconPlus className="h-3.5 w-3.5" /> Task
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625] dark:text-white">
          <div ref={calendarRef} />
        </div>
      </main>

      <TaskCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        defaultDueDate={createDate}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        onCreated={(newTask) => setTasks((prev) => [...prev, newTask])}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        currentUser={auth?.user}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={(updated) => setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)))}
        onTaskCreated={(newTask) => setTasks((prev) => [...prev, newTask])}
        onTaskDeleted={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
      />
    </AuthenticatedLayout>
  );
}
