import { useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import axios from 'axios';
import { IconMessage, IconPlus } from '../Icons';

const PRIORITY_BADGE = {
  urgent: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  normal: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  low: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
};

function KanbanCard({ task, onSelectTask }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelectTask?.(task.id)}
      className="cursor-grab rounded-xl border border-gray-200 bg-white p-3.5 shadow-xs transition hover:border-brand-300 active:cursor-grabbing dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-500/50"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.normal}`}>
          {task.priority}
        </span>
        {task.due_date && (
          <span className="text-[11px] text-gray-400">{task.due_date}</span>
        )}
      </div>

      <h4 className={`text-sm font-semibold ${task.completed_at ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
        {task.title}
      </h4>

      {(task.tags || []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-400 dark:border-gray-800">
        <div className="flex -space-x-1.5">
          {(task.assignees || []).slice(0, 3).map((u) => (
            <span
              key={u.id}
              title={u.name}
              className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-[10px] font-semibold text-white dark:border-gray-900"
            >
              {u.name?.charAt(0).toUpperCase()}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          {task.subtasks_count > 0 && (
            <span>
              {task.completed_subtasks_count}/{task.subtasks_count} sub
            </span>
          )}
          {task.comments_count > 0 && (
            <span className="inline-flex items-center gap-0.5">
              <IconMessage className="h-3.5 w-3.5" /> {task.comments_count}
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
      className={`flex shrink-0 flex-col rounded-2xl border border-gray-200 bg-gray-50/80 dark:border-gray-800 dark:bg-white/[0.02] ${
        collapsed ? 'w-14 items-center py-4' : 'w-80 p-3'
      }`}
    >
      <div className={`flex items-center justify-between ${collapsed ? 'flex-col gap-3' : 'mb-3 px-1'}`}>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-2 text-left"
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: status.color }} />
          {!collapsed && (
            <span className="text-sm font-semibold text-gray-800 dark:text-white">{status.name}</span>
          )}
        </button>
        <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          {tasks.length}
        </span>
      </div>

      {!collapsed && (
        <>
          <SortableContext items={tasks.map((t) => `task-${t.id}`)} strategy={verticalListSortingStrategy}>
            <div className="flex min-h-[120px] flex-1 flex-col gap-2.5">
              {tasks.map((task) => (
                <KanbanCard key={task.id} task={task} onSelectTask={onSelectTask} />
              ))}
            </div>
          </SortableContext>

          {onOpenCreate && (
            <button
              type="button"
              onClick={() => onOpenCreate(status.id)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 py-2 text-xs font-medium text-gray-500 transition hover:border-brand-400 hover:text-brand-500 dark:border-gray-700 dark:text-gray-400"
            >
              <IconPlus className="h-3.5 w-3.5" /> Add Task
            </button>
          )}
        </>
      )}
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
      <div className="flex gap-4 overflow-x-auto pb-4">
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
