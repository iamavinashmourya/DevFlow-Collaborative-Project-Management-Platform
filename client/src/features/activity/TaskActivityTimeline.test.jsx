import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TaskActivityTimeline from './TaskActivityTimeline.jsx';
import { fetchProjectTaskActivity } from './activityApi.js';

describe('TaskActivityTimeline', () => {
  it('renders chronological event variants with accessible localized timestamps', async () => {
    const fetchActivity = vi.fn().mockResolvedValue({
      items: [
        {
          id: 'e2',
          taskId: 'task-1',
          action: 'STATUS_CHANGED',
          createdAt: '2026-12-10T10:00:00.000Z',
          actor: { name: 'Grace Hopper', isActive: true },
          metadata: { fromStatus: 'TODO', toStatus: 'IN_PROGRESS' }
        },
        {
          id: 'e1',
          taskId: 'task-1',
          action: 'TASK_CREATED',
          createdAt: '2026-12-10T08:00:00.000Z',
          actor: { name: 'Ada Lovelace', isActive: true }
        },
        {
          id: 'e3',
          taskId: 'task-1',
          action: 'TASK_ASSIGNED',
          createdAt: '2026-12-10T11:00:00.000Z',
          actor: { name: 'Ada Lovelace', isActive: true },
          metadata: { assignee: { name: 'Grace Hopper', isActive: true } }
        },
        {
          id: 'e4',
          taskId: 'task-1',
          action: 'TASK_UPDATED',
          createdAt: '2026-12-10T12:00:00.000Z',
          actor: { name: 'Grace Hopper', isActive: true },
          metadata: { fields: ['priority', 'dueDate'], internalSecretId: 'should-not-render' }
        },
        {
          id: 'e5',
          taskId: 'task-1',
          action: 'COMMENT_ADDED',
          createdAt: '2026-12-10T13:00:00.000Z',
          actor: { name: 'Alan Turing', isActive: true }
        }
      ],
      pagination: { page: 1, limit: 20, total: 5, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    });

    render(<TaskActivityTimeline projectId="proj-1" taskId="task-1" fetchActivity={fetchActivity} locale="en-US" />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading task activity/i);

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(5);

    expect(items[0]).toHaveTextContent('Ada Lovelace created this task');
    expect(items[1]).toHaveTextContent('Grace Hopper changed status from To Do to In Progress');
    expect(items[2]).toHaveTextContent('Ada Lovelace assigned this task to Grace Hopper');
    expect(items[3]).toHaveTextContent('Grace Hopper updated priority, due date');
    expect(items[4]).toHaveTextContent('Alan Turing commented on this task');

    expect(screen.queryByText(/should-not-render/i)).not.toBeInTheDocument();

    const times = items.map((item) => item.querySelector('time'));
    expect(times[0]).toHaveAttribute('dateTime', '2026-12-10T08:00:00.000Z');
    expect(times[0].getAttribute('aria-label')).toMatch(/^Occurred on /);
  });

  it('paginates activity events via Load more and prevents duplicate entries', async () => {
    const fetchActivity = vi
      .fn()
      .mockResolvedValueOnce({
        items: [
          { id: 'e1', taskId: 'task-1', action: 'TASK_CREATED', createdAt: '2026-12-10T08:00:00.000Z', actor: { name: 'Ada', isActive: true } }
        ],
        pagination: { page: 1, limit: 1, total: 2, totalPages: 2, hasNextPage: true, hasPrevPage: false }
      })
      .mockResolvedValueOnce({
        items: [
          { id: 'e1', taskId: 'task-1', action: 'TASK_CREATED', createdAt: '2026-12-10T08:00:00.000Z', actor: { name: 'Ada', isActive: true } },
          { id: 'e2', taskId: 'task-1', action: 'COMMENT_ADDED', createdAt: '2026-12-10T09:00:00.000Z', actor: { name: 'Grace', isActive: true } }
        ],
        pagination: { page: 2, limit: 1, total: 2, totalPages: 2, hasNextPage: false, hasPrevPage: true }
      });

    render(<TaskActivityTimeline projectId="proj-1" taskId="task-1" fetchActivity={fetchActivity} initialLimit={1} />);

    await screen.findByText(/Ada/);
    fireEvent.click(screen.getByRole('button', { name: /load more/i }));

    await screen.findByText(/Grace/);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
    expect(fetchActivity).toHaveBeenNthCalledWith(2, { projectId: 'proj-1', taskId: 'task-1', page: 2, limit: 1 });
  });

  it('renders deleted and deactivated actors safely', async () => {
    const fetchActivity = vi.fn().mockResolvedValue({
      items: [
        { id: 'e1', taskId: 'task-1', action: 'TASK_CREATED', createdAt: '2026-12-10T08:00:00.000Z', actor: { name: 'Old User', isActive: false } },
        { id: 'e2', taskId: 'task-1', action: 'COMMENT_ADDED', createdAt: '2026-12-10T09:00:00.000Z', actor: { name: 'Removed', isDeleted: true } },
        { id: 'e3', taskId: 'task-1', action: 'TASK_UPDATED', createdAt: '2026-12-10T10:00:00.000Z', actor: null }
      ],
      pagination: { page: 1, limit: 20, total: 3, totalPages: 1, hasNextPage: false, hasPrevPage: false }
    });

    render(<TaskActivityTimeline projectId="proj-1" taskId="task-1" fetchActivity={fetchActivity} />);

    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Deactivated user created this task');
    expect(items[1]).toHaveTextContent('Former user commented on this task');
    expect(items[2]).toHaveTextContent('Former user updated task details');
  });

  it('renders empty state when there are no events', async () => {
    const fetchActivity = vi.fn().mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false }
    });

    render(<TaskActivityTimeline projectId="proj-1" taskId="task-1" fetchActivity={fetchActivity} />);

    expect(await screen.findByText(/no activity yet/i)).toBeInTheDocument();
  });

  it('renders error state and recovers on retry', async () => {
    const fetchActivity = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        items: [
          { id: 'e1', taskId: 'task-1', action: 'TASK_CREATED', createdAt: '2026-12-10T08:00:00.000Z', actor: { name: 'Ada', isActive: true } }
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
      });

    render(<TaskActivityTimeline projectId="proj-1" taskId="task-1" fetchActivity={fetchActivity} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Network error');

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ada/)).toBeInTheDocument();
    });
  });
});

describe('fetchProjectTaskActivity', () => {
  it('calls /api/v1/projects/:projectId/activities and filters events to the requested task', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          items: [
            { id: 'e1', taskId: 'task-42', action: 'TASK_CREATED', createdAt: '2026-12-10T08:00:00.000Z' },
            { id: 'e2', taskId: 'other-task', action: 'COMMENT_ADDED', createdAt: '2026-12-10T09:00:00.000Z' }
          ],
          pagination: { page: 2, limit: 5, total: 6, totalPages: 2, hasNextPage: false, hasPrevPage: true }
        }
      })
    });

    const result = await fetchProjectTaskActivity({
      projectId: 'proj-9',
      taskId: 'task-42',
      page: 2,
      limit: 5,
      fetchImpl: mockFetch
    });

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/v1/projects/proj-9/activities?page=2&limit=5',
      expect.objectContaining({ method: 'GET' })
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('e1');
    expect(result.pagination.page).toBe(2);
  });
});
