// Tasks & Follow-ups page with overdue highlighting
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plus, CheckSquare, AlertCircle, Clock, ChevronRight } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const TYPE_ICONS: Record<string, string> = {
  call: "📞", email: "📧", visit: "🏠", follow_up: "🔔", meeting: "🤝",
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export default function Tasks() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [newTask, setNewTask] = useState({
    title: "", description: "", type: "follow_up",
    due_date: "", assigned_to: "", lead_id: "",
  });

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const params: any = { limit: 100 };
      if (statusFilter !== "all") params.status = statusFilter;
      if (typeFilter !== "all") params.type = typeFilter;
      const res = await api.get("/api/tasks", { params });
      setTasks(res.data.items);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => {
    fetchTasks();
    api.get("/api/leads", { params: { limit: 100 } }).then(r => setLeads(r.data.items)).catch(() => {});
  }, [user, statusFilter, typeFilter]);

  const handleComplete = async (taskId: string) => {
    try {
      await api.put(`/api/tasks/${taskId}/complete`);
      setTasks(prev => prev.map(t => t.task_id === taskId ? { ...t, status: "completed" } : t));
    } catch { toast({ title: "Failed to complete task", variant: "destructive" }); }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = { ...newTask };
      if (!body.assigned_to) body.assigned_to = user?.user_id;
      if (!body.lead_id) delete body.lead_id;
      if (!body.due_date) delete body.due_date;
      else body.due_date = new Date(body.due_date).toISOString();
      await api.post("/api/tasks", body);
      toast({ title: "Task created!" });
      setShowAdd(false);
      setNewTask({ title: "", description: "", type: "follow_up", due_date: "", assigned_to: "", lead_id: "" });
      fetchTasks();
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    }
  };

  const overdueCount = tasks.filter(t => t.status === "overdue").length;

  return (
    <Layout title={t("tasks.title")}>
      <div className="space-y-4">
        {/* Alert bar */}
        {overdueCount > 0 && (
          <div className="flex items-center gap-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3" data-testid="overdue-alert">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <span className="text-sm text-red-700 dark:text-red-400 font-medium">
              {overdueCount} overdue task{overdueCount > 1 ? "s" : ""} need your attention
            </span>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36" data-testid="task-status-filter"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("tasks.all_status")}</SelectItem>
              {["pending", "completed", "overdue"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-36" data-testid="task-type-filter"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("activities.all_types")}</SelectItem>
              {["call", "email", "visit", "follow_up", "meeting"].map(tp => <SelectItem key={tp} value={tp} className="capitalize">{tp.replace("_", " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" className="bg-accent hover:bg-accent/90 text-white ml-auto" onClick={() => setShowAdd(true)} data-testid="add-task-btn">
            <Plus className="w-4 h-4 mr-1.5" /> {t("tasks.add_task")}
          </Button>
        </div>

        {/* Task list */}
        {loading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />)}</div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <CheckSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t("tasks.no_tasks")}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tasks.map(task => (
              <Card
                key={task.task_id}
                className={`flex items-center gap-4 p-4 transition-all animate-fade-in ${task.status === "overdue" ? "border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/10" : ""}`}
                data-testid={`task-${task.task_id}`}
              >
                <button
                  onClick={() => task.status !== "completed" && handleComplete(task.task_id)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                    task.status === "completed" ? "bg-green-500 border-green-500" : "border-border hover:border-green-500"
                  }`}
                  data-testid={`complete-task-${task.task_id}`}
                >
                  {task.status === "completed" && <CheckSquare className="w-3.5 h-3.5 text-white" />}
                </button>

                <span className="text-xl flex-shrink-0">{TYPE_ICONS[task.type] || "📋"}</span>

                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-sm ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                    {task.title}
                  </p>
                  {task.description && <p className="text-xs text-muted-foreground truncate">{task.description}</p>}
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  {task.due_date && (
                    <div className={`flex items-center gap-1 text-xs ${task.status === "overdue" ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>
                      {task.status === "overdue" ? <AlertCircle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      {new Date(task.due_date).toLocaleDateString()}
                    </div>
                  )}
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_STYLES[task.status] || ""}`}>
                    {task.status}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add Task Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Task</DialogTitle></DialogHeader>
          <form onSubmit={handleAddTask} className="space-y-3 pt-2">
            <Input placeholder="Task title *" value={newTask.title} onChange={e => setNewTask(f => ({ ...f, title: e.target.value }))} required data-testid="task-title-input" />
            <div className="grid grid-cols-2 gap-3">
              <Select value={newTask.type} onValueChange={v => setNewTask(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["call", "email", "visit", "follow_up", "meeting"].map(t => <SelectItem key={t} value={t} className="capitalize">{t.replace("_", " ")}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="datetime-local" value={newTask.due_date} onChange={e => setNewTask(f => ({ ...f, due_date: e.target.value }))} />
            </div>
            <Select value={newTask.lead_id} onValueChange={v => setNewTask(f => ({ ...f, lead_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Link to lead (optional)" /></SelectTrigger>
              <SelectContent>
                {leads.map((l: any) => <SelectItem key={l.lead_id} value={l.lead_id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Notes" value={newTask.description} onChange={e => setNewTask(f => ({ ...f, description: e.target.value }))} />
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-task-btn">Create Task</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
