import { createProjectForUser } from '../services/workspace.service.js';
import { sendSuccess } from '../utils/api-response.js';

export async function createWorkspaceProject(req, res, next) {
  try {
    const data = await createProjectForUser(req.user.id, req.validated.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Project created successfully',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
