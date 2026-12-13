function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    initials: row.initials,
    title: row.title,
    organization: row.organization,
    studentId: row.student_id,
    email: row.email,
    phone: row.phone,
    color: row.color,
    score: row.score,
    ratingCount: row.rating_count,
    bio: row.bio,
    joinedAt: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function publicProject(row, members = [], milestones = []) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    color: row.color,
    mark: row.mark,
    status: row.status,
    ownerId: row.owner_id,
    startDate: row.start_date,
    endDate: row.end_date,
    tags: parseJson(row.tags, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    members,
    memberIds: members.map((member) => member.userId),
    milestones
  };
}

export function publicMembership(row) {
  if (!row) return null;
  return {
    projectId: row.project_id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

export function publicTask(row, subtasks = [], comments = []) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeId: row.assignee_id,
    creatorId: row.creator_id,
    startDate: row.start_date,
    dueDate: row.due_date,
    progress: row.progress,
    tags: parseJson(row.tags, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    subtasks,
    comments
  };
}

export function publicSubtask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    done: Boolean(row.done),
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function publicComment(row, user) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    author: user ? { id: user.id, name: user.name, initials: user.initials } : null,
    text: row.text,
    createdAt: row.created_at
  };
}

export function publicMilestone(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    status: row.status,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function publicNotification(row) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    route: row.route,
    taskId: row.task_id,
    projectId: row.project_id,
    read: Boolean(row.read_at),
    readAt: row.read_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function publicActivity(row, user) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    taskId: row.task_id,
    userId: row.user_id,
    user: user ? { id: user.id, name: user.name, initials: user.initials } : null,
    type: row.type,
    text: row.text,
    createdAt: row.created_at
  };
}

export function publicRating(row, fromUser) {
  if (!row) return null;
  return {
    id: row.id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    projectId: row.project_id,
    score: row.score,
    comment: row.comment,
    createdAt: row.created_at,
    fromUser: fromUser ? { id: fromUser.id, name: fromUser.name, initials: fromUser.initials } : null
  };
}
