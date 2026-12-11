import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TaskActivityTimeline from '../activity/TaskActivityTimeline.jsx';
import { fetchProjectTaskActivity } from '../activity/activityApi.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  API_TASK_STATUS_OPTIONS,
  assignTaskMember,
  deleteProjectTask,
  getCurrentUser,
  getOrganizationMembers,
  updateTaskStatus,
} from '../projects/projectService.js';
import TaskCollaborationPanel from './TaskCollaborationPanel.jsx';
import './task-drawer.css';

export default function TaskDetailDrawer({ project, task, onClose, onTaskChanged }) {
  const [members, setMembers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');
  const [activityVersion, setActivityVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getOrganizationMembers(project.organization.id),
      getCurrentUser(),
    ]).then(([membersResult, userResult]) => {
      if (!active) return;
      if (membersResult.status === 'fulfilled') setMembers(membersResult.value);
      if (userResult.status === 'fulfilled') setCurrentUser(userResult.value);
    });
    return () => { active = false; };
  }, [project.organization.id]);

  if (!task) return null;

  const currentApiStatus = task.apiStatus || 'TODO';
  const allowedNext = new Set([currentApiStatus, ...(ALLOWED_STATUS_TRANSITIONS[currentApiStatus] || [])]);
  const currentMember = members.find((member) => member.id === currentUser?.id);
  const canModerate = ['OWNER', 'ADMIN'].includes(String(currentMember?.role || '').toUpperCase());

  async function handleStatusChange(event) {
    const nextStatus = event.target.value;
    if (!nextStatus || nextStatus === currentApiStatus) return;
    setBusyAction('status');
    setError('');
    try {
      await updateTaskStatus(task.id, nextStatus);
      setActivityVersion((value) => value + 1);
      onTaskChanged?.();
    } catch (reason) {
      setError(reason?.message || 'Could not update task status.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleAssigneeChange(event) {
    const nextAssigneeId = event.target.value || null;
    if (nextAssigneeId === (task.assigneeId || null)) return;
    setBusyAction('assignee');
    setError('');
    try {
      await assignTaskMember(task.id, nextAssigneeId);
      setActivityVersion((value) => value + 1);
      onTaskChanged?.();
    } catch (reason) {
      setError(reason?.message || 'Could not update task assignee.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setBusyAction('delete');
    setError('');
    try {
      await deleteProjectTask(task.id);
      onClose?.();
      onTaskChanged?.();
    } catch (reason) {
      setError(reason?.message || 'Could not delete task.');
    } finally {
      setBusyAction('');
    }
  }

  return (
    <div className="task-drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="task-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="task-drawer-header">
          <div>
            <p className="eyebrow">{task.id.slice(0, 8).toUpperCase()}</p>
            <h2 id="task-drawer-title">{task.title}</h2>
          </div>
          <button type="button" className="secondary task-drawer-close" onClick={onClose}>
            Close
          </button>
        </header>

        {task.description && <p className="task-drawer-description">{task.description}</p>}

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="task-drawer-controls">
          <label>
            Status
            <select
              value={currentApiStatus}
              disabled={busyAction !== ''}
              onChange={handleStatusChange}
            >
              {API_TASK_STATUS_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={!allowedNext.has(option.value)}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Assignee
            <select
              value={task.assigneeId || ''}
              disabled={busyAction !== ''}
              onChange={handleAssigneeChange}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({member.role})
                </option>
              ))}
            </select>
          </label>

          <div className="task-drawer-meta">
            <span>Priority: <strong>{task.priority || 'Unspecified'}</strong></span>
            <span>Due: <strong>{task.dueDate || 'No due date'}</strong></span>
          </div>
        </div>

        <div className="task-drawer-actions">
          <Link
            className="secondary"
            to={`/projects/${encodeURIComponent(project.id)}/tasks/${encodeURIComponent(task.id)}/activity`}
          >
            Open full activity page →
          </Link>
          <button
            type="button"
            className="secondary task-delete-button"
            disabled={busyAction !== ''}
            onClick={handleDelete}
          >
            {busyAction === 'delete' ? 'Deleting…' : 'Delete task'}
          </button>
        </div>

        <TaskCollaborationPanel
          taskId={task.id}
          currentUserId={currentUser?.id || ''}
          canModerate={canModerate}
        />

        <div className="task-drawer-activity" key={`${task.id}-${activityVersion}`}>
          <TaskActivityTimeline
            projectId={project.id}
            taskId={task.id}
            fetchActivity={fetchProjectTaskActivity}
            initialLimit={20}
          />
        </div>
      </aside>
    </div>
  );
}
