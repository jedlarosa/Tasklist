import { useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { AvatarGroup } from '../UI/Avatar';
import PriorityFlag from '../UI/PriorityFlag';
import { formatHMS, formatShortDuration, useTimeTracker } from '../../lib/TimeTrackerContext';
import { IconClock, IconMessage, IconPaperclip, IconPlus } from '../Icons';

function KanbanCard({ task, onSelectTask }) {
  const { activeTimer, elapsedSeconds, startTimer, stopTimer } = useTimeTracker();
  const isTrackingThis = activeTimer?.task_id === task.id;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const isOverdue = !task.completed_at && task.due_date && task.due_date < todayStr;
  const tags = Array.isArray(task.tags) ? task.tags : [];
  const subtasksPct = task.subtasks_count > 0 ? Math.round((task.completed_subtasks_count / task.subtasks_count) * 100) : 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelectTask?.(task.id)}
      className="group cursor-grab rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition hover:border-indigo-300 hover:shadow-sm active:cursor-grabbing dark:border-slate-800 dark:bg-[#131929] dark:hover:border-indigo-500/50"
    >
      {/* Project + List Breadcrumb */}
      {(task.project || task.list) && (
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
          {task.project && (
            <span className="inline-flex items-center gap-1 truncate">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: task.project.color || '#5b4ee4' }} />
              {task.project.name}
            </span>
          )}
          {task.list && <span className="truncate">/ {task.list.name}</span>}
        </div>
      )}

      <h4
        className={`text-[13px] font-semibold leading-snug group-hover:text-[#5b4ee4] dark:group-hover:text-indigo-300 ${
          task.completed_at ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
        }`}
      >
        {task.title}
      </h4>

      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      {task.subtasks_count > 0 && (
        <div className="mt-2.5">
          <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
            <span>Subtasks</span>
            <span>
              {task.completed_subtasks_count}/{task.subtasks_count}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${subtasksPct}%` }} />
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <PriorityFlag priority={task.priority} compact />
        {task.due_date && (
          <span
            className={`text-[11px] font-medium ${
              isOverdue ? 'font-semibold text-rose-500' : 'text-slate-400'
            }`}
          >
            {task.due_date}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-400 dark:border-slate-800/80">
        <AvatarGroup users={task.assignees} max={3} size="xs" />

        <div className="flex items-center gap-2.5">
          {((task.tracked_seconds ?? 0) > 0 || isTrackingThis) && (
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                isTrackingThis
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <IconClock className="h-2.5 w-2.5" />
              {isTrackingThis ? formatHMS(elapsedSeconds) : formatShortDuration(task.tracked_seconds)}
            </span>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (isTrackingThis) {
                void stopTimer().then(() => router.reload({ preserveScroll: true, preserveState: true }));
              } else {
                void startTimer(task.id);
              }
            }}
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
              isTrackingThis
                ? 'bg-rose-600 text-white'
                : 'opacity-0 group-hover:opacity-100 bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300'
            }`}
          >
            {isTrackingThis ? 'Stop' : '▶'}
          </button>
          {task.comments_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <IconMessage className="h-3 w-3" /> {task.comments_count}
            </span>
          )}
          {task.attachments_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <IconPaperclip className="h-3 w-3" /> {task.attachments_count}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({ status, tasks, collapsed, onToggleCollapse, onSelectTask, onOpenCreate }) {
  const { setNodeRef } = useDroppable({ id: `status-${status.id}` });

  return (
    <div
      ref={setNodeRef}
      className={`flex shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/90 dark:border-slate-800/80 dark:bg-[#0d111d] ${
        collapsed ? 'w-14 items-center py-4' : 'w-[300px]'
      }`}
    >
      {/* Top Colored Status Strip */}
      <div className="h-1 w-full" style={{ backgroundColor: status.color || '#64748b' }} />

      <div className={collapsed ? 'flex flex-col items-center gap-3 p-2' : 'flex flex-1 flex-col p-3'}>
        <div className={`flex items-center justify-between ${collapsed ? 'flex-col gap-3' : 'mb-3 px-0.5'}`}>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex items-center gap-2 text-left"
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: status.color }} />
            {!collapsed && (
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                {status.name}
              </span>
            )}
          </button>
          <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {tasks.length}
          </span>
        </div>

        {!collapsed && (
          <>
            <SortableContext items={tasks.map((t) => `task-${t.id}`)} strategy={verticalListSortingStrategy}>
              <div className="flex min-h-[140px] flex-1 flex-col gap-2.5">
                {tasks.map((task) => (
                  <KanbanCard key={task.id} task={task} onSelectTask={onSelectTask} />
                ))}
              </div>
            </SortableContext>

            {onOpenCreate && (
              <button
                type="button"
                onClick={() => onOpenCreate(status.id)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-500 transition hover:border-indigo-400 hover:bg-white hover:text-[#5b4ee4] dark:border-slate-700 dark:text-slate-400 dark:hover:bg-white/[0.03]"
              >
                <IconPlus className="h-3.5 w-3.5" /> Add Task
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function TaskKanbanView({
  tasks = [],
  statuses = [],
  onSelectTask,
  onTasksChange,
  onOpenCreate,
}) {
  const [collapsedIds, setCollapsedIds] = useState([]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const toggleCollapse = (statusId) => {
    setCollapsedIds((prev) => (prev.includes(statusId) ? prev.filter((id) => id !== statusId) : [...prev, statusId]));
  };

  const handleDragEnd = async ({ active, over }) => {
    if (!over) return;

    const activeTaskId = Number(String(active.id).replace('task-', ''));
    const activeTask = tasks.find((t) => t.id === activeTaskId);
    if (!activeTask) return;

    let targetStatusId = activeTask.status_id;
    let overTaskId = null;

    if (String(over.id).startsWith('status-')) {
      targetStatusId = Number(String(over.id).replace('status-', ''));
    } else if (String(over.id).startsWith('task-')) {
      overTaskId = Number(String(over.id).replace('task-', ''));
      const overTask = tasks.find((t) => t.id === overTaskId);
      if (overTask) targetStatusId = overTask.status_id;
    }

    const targetStatus = statuses.find((s) => s.id === targetStatusId);
    const columnTasks = tasks
      .filter((t) => t.status_id === targetStatusId && t.id !== activeTaskId)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    let insertIndex = columnTasks.length;
    if (overTaskId) {
      const idx = columnTasks.findIndex((t) => t.id === overTaskId);
      if (idx !== -1) insertIndex = idx;
    }

    const updatedActive = {
      ...activeTask,
      status_id: targetStatusId,
      status: targetStatus || activeTask.status,
      completed_at: targetStatus?.is_completed ? (activeTask.completed_at || new Date().toISOString()) : null,
    };

    const nextColumn = [...columnTasks];
    nextColumn.splice(insertIndex, 0, updatedActive);
    const orderedIds = nextColumn.map((t) => t.id);

    const nextAllTasks = tasks.map((t) => {
      if (t.id === activeTaskId) {
        return { ...updatedActive, position: orderedIds.indexOf(t.id) };
      }
      const pos = orderedIds.indexOf(t.id);
      return pos !== -1 ? { ...t, position: pos } : t;
    });

    onTasksChange?.(nextAllTasks);

    await axios.post('/api/tasks/reorder', {
      status_id: targetStatusId,
      ordered_ids: orderedIds,
    });
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="custom-scrollbar flex gap-4 overflow-x-auto pb-4">
        {statuses.map((status) => {
          const columnTasks = tasks
            .filter((t) => t.status_id === status.id)
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

          return (
            <KanbanColumn
              key={status.id}
              status={status}
              tasks={columnTasks}
              collapsed={collapsedIds.includes(status.id)}
              onToggleCollapse={() => toggleCollapse(status.id)}
              onSelectTask={onSelectTask}
              onOpenCreate={onOpenCreate}
            />
          );
        })}
      </div>
    </DndContext>
  );
}
