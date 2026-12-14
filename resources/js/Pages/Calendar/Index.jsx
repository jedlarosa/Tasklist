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

const PRIORITY_COLORS = {
  urgent: '#ef4444',
  high: '#f97316',
  normal: '#465fff',
  low: '#64748b',
};

export default function Index({ tasks: initialTasks = [], projects = [] }) {
  const { auth, workspace } = usePage().props;
  const statuses = workspace?.current?.statuses || [];

  const [tasks, setTasks] = useState(initialTasks);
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
    if (!calendarRef.current) return;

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
        backgroundColor: PRIORITY_COLORS[t.priority] || '#465fff',
        borderColor: PRIORITY_COLORS[t.priority] || '#465fff',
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
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Calendar</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Drag tasks to reschedule deadlines, or click a date to create a task.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-3 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-3 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03] dark:text-white">
          <div ref={calendarRef} />
        </div>
      </main>

      <TaskCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        defaultDueDate={createDate}
        statuses={statuses}
        onCreated={(newTask) => setTasks((prev) => [...prev, newTask])}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        statuses={statuses}
        currentUser={auth?.user}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={(updated) => setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)))}
        onTaskDeleted={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
      />
    </AuthenticatedLayout>
  );
}
