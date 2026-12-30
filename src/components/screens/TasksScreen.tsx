import React, { useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Plus, Trash2 } from "lucide-react";
import type { SkyDiveTask } from "../../types/skydive";
import { formatDue } from "../../services/schedule";

interface TasksScreenProps {
  tasks: SkyDiveTask[];
  onBack: () => void;
  onAddTask: (task: Omit<SkyDiveTask, "id" | "createdAt">) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export const TasksScreen: React.FC<TasksScreenProps> = ({
  tasks,
  onBack,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const [tab, setTab] = useState<"pending" | "completed" | "all">("pending");
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [repeat, setRepeat] = useState<"none" | "daily" | "weekly">("none");
  const [action, setAction] = useState("");
  const [description, setDescription] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const visibleTasks = useMemo(() => {
    if (tab === "pending") return tasks.filter((t) => !t.completed);
    if (tab === "completed") return tasks.filter((t) => t.completed);
    return tasks;
  }, [tasks, tab]);

  const pendingCount = tasks.filter((t) => !t.completed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      description: description.trim(),
      dueAt: Date.parse(dueAt) || undefined,
      repeat,
      action: action.trim() || undefined,
      dueLabel: Date.parse(dueAt) ? formatDue(Date.parse(dueAt), repeat) : "Anytime",
      completed: false,
      source: "manual",
    });
    setTitle("");
    setDescription("");
    setDueAt("");
    setRepeat("none");
    setAction("");
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-[16px] font-bold tracking-tight">Tasks</h1>
          <p className="text-[11px] text-[#A3A3A3] font-mono-tabular">
            {pendingCount} pending
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          aria-label="New task"
          className="w-10 h-10 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center hover:bg-[#000000]"
        >
          <Plus className="w-4 h-4" />
        </button>
      </header>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="m-4 mb-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 space-y-2.5"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title..."
            className="w-full rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[13.5px] font-medium focus:outline-none focus:border-[#171717]"
          />
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input type="datetime-local" aria-label="Remind me at" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="w-full min-w-0 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12px] focus:outline-none focus:border-[#171717]" />
            <select aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)} className="w-full min-w-0 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12px] focus:outline-none focus:border-[#171717]">
              <option value="none">Once</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Notes (optional)" className="w-full min-w-0 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12px] focus:outline-none focus:border-[#171717]" />
          <textarea value={action} onChange={(e) => setAction(e.target.value)} rows={2} placeholder="Let AI do this at that time (optional), e.g. save a news briefing note" className="w-full min-w-0 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12px] focus:outline-none focus:border-[#171717]" />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#262626]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold"
            >
              Add Task
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E5E5E5]">
          {(["pending", "completed", "all"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-1.5 rounded-lg text-[12px] font-semibold capitalize transition-colors ${
                tab === t
                  ? "bg-[#FFFFFF] text-[#171717] shadow-xs"
                  : "text-[#262626]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2 skydive-scroll">
        {visibleTasks.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-6 text-center text-[13px] text-[#A3A3A3]">
            No {tab} tasks right now.
          </div>
        ) : (
          visibleTasks.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 flex items-start gap-3"
            >
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                aria-label={task.completed ? "Mark pending" : "Mark completed"}
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                  task.completed
                    ? "bg-[#171717] border-[#171717] text-[#FFFFFF]"
                    : "border-[#A3A3A3] bg-[#FFFFFF]"
                }`}
              >
                {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
              </button>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-[13.5px] font-semibold leading-snug ${
                    task.completed
                      ? "line-through text-[#A3A3A3]"
                      : "text-[#171717]"
                  }`}
                >
                  {task.title}
                </p>
                {task.description && (
                  <p className="text-[12px] text-[#262626]/80 mt-0.5">
                    {task.description}
                  </p>
                )}
                {task.action && <p className="text-[11.5px] text-[#525252] mt-1">AI will: {task.action}</p>}
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#A3A3A3]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {task.dueLabel}
                  </span>
                  <span>·</span>
                  <span>{task.source === "ai" ? "AI Task" : "Personal"}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                aria-label="Delete task"
                className="w-8 h-8 rounded-full text-[#A3A3A3] hover:text-[#171717] hover:bg-[#F5F5F5] flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
