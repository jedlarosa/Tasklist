import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import Modal from '../../Components/UI/Modal';
import { Avatar } from '../../Components/UI/Avatar';
import { IconFolder, IconPlus } from '../../Components/Icons';

export default function Index({ projects = [], templates = [], showArchived = false }) {
  const [createOpen, setCreateOpen] = useState(false);

  const { data, setData, post, processing, reset } = useForm({
    name: '',
    description: '',
    color: '#5b4ee4',
    template_id: '',
    start_date: '',
    due_date: '',
  });

  const handleCreate = (e) => {
    e.preventDefault();
    post('/projects', {
      onSuccess: () => {
        reset();
        setCreateOpen(false);
      },
    });
  };

  return (
    <AuthenticatedLayout>
      <Head title="Projects" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Projects</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organize client work and team initiatives into independent lists, boards, and schedules.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href={showArchived ? '/projects' : '/projects?archived=1'}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
            >
              {showArchived ? 'Active Projects' : 'Show Archived'}
            </Link>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
            >
              <IconPlus className="h-3.5 w-3.5" /> New Project
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-[#111625] dark:hover:border-indigo-500/40"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-xs"
                      style={{ backgroundColor: project.color || '#5b4ee4' }}
                    >
                      <IconFolder className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#5b4ee4] dark:text-white dark:group-hover:text-indigo-300">
                        {project.name}
                      </h3>
                      <span
                        className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          project.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : project.status === 'on_hold'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                              : project.status === 'archived'
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                        }`}
                      >
                        {(project.status || 'active').replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  {project.owner && <Avatar user={project.owner} size="sm" />}
                </div>

                <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {project.description || 'No project brief added yet.'}
                </p>

                {/* List Chips */}
                {(project.lists || []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {project.lists.slice(0, 4).map((list) => (
                      <span
                        key={list.id}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {list.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {project.lists?.length || 0} lists • {project.total_tasks} tasks
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{project.progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${project.progress}%`, backgroundColor: project.color || '#5b4ee4' }}
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {projects.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-[#111625]">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No projects in this workspace yet.</p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-3 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white"
            >
              Create First Project
            </button>
          </div>
        )}
      </main>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Project"
        subtitle="Set up a new project space with lists and timeline."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Project Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={data.name}
              onChange={(e) => setData('name', e.target.value)}
              placeholder="e.g. Website Redesign"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              rows={2}
              value={data.description}
              onChange={(e) => setData('description', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Accent Color</label>
              <input
                type="color"
                value={data.color}
                onChange={(e) => setData('color', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-300 bg-transparent p-1 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Template</label>
              <select
                value={data.template_id}
                onChange={(e) => setData('template_id', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Default Lists</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Start Date</label>
              <input
                type="date"
                value={data.start_date}
                onChange={(e) => setData('start_date', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Due Date</label>
              <input
                type="date"
                value={data.due_date}
                onChange={(e) => setData('due_date', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
            >
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
