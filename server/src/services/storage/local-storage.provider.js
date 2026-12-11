import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_UPLOAD_DIR = path.resolve(moduleDir, '../../../uploads');
const NOFOLLOW = fs.constants.O_NOFOLLOW || 0;

function storageError(message, statusCode = 500) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertContained(root, target) {
  const relative = path.relative(root, target);
  if (!relative || relative === '.' || relative === '..' ||
      relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw storageError('Attachment storage path is not permitted.', 403);
  }
}

async function assertNoSymlinkComponents(root, target, { includeTarget = true } = {}) {
  const relative = path.relative(root, target);
  const segments = relative.split(path.sep).filter(Boolean);
  const count = includeTarget ? segments.length : Math.max(0, segments.length - 1);
  let current = root;
  for (const segment of segments.slice(0, count)) {
    current = path.join(current, segment);
    let stats;
    try {
      stats = await fsPromises.lstat(current);
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    if (stats.isSymbolicLink()) {
      throw storageError('Symbolic links are not permitted in attachment storage.', 403);
    }
  }
}

export class LocalStorageProvider {
  constructor(baseDir = process.env.LOCAL_STORAGE_DIR || DEFAULT_UPLOAD_DIR) {
    this.baseDir = path.resolve(baseDir);
  }

  resolveSafePath(key) {
    if (typeof key !== 'string' || !key.trim() || key.includes('\\0') || path.isAbsolute(key)) {
      throw storageError('Invalid attachment storage reference.', 400);
    }
    const normalized = key.replace(/\\/g, '/');
    const segments = normalized.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
      throw storageError('Invalid attachment storage reference.', 400);
    }
    const target = path.resolve(this.baseDir, ...segments);
    assertContained(this.baseDir, target);
    return target;
  }

  async ensureParent(target) {
    await fsPromises.mkdir(this.baseDir, { recursive: true, mode: 0o700 });
    await fsPromises.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    const realBase = await fsPromises.realpath(this.baseDir);
    const realParent = await fsPromises.realpath(path.dirname(target));
    assertContained(realBase, realParent);
    await assertNoSymlinkComponents(realBase, path.dirname(target));
  }

  async save({ key, buffer }) {
    const target = this.resolveSafePath(key);
    await this.ensureParent(target);
    try {
      const handle = await fsPromises.open(target, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | NOFOLLOW, 0o600);
      try {
        await handle.writeFile(buffer);
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (error.code === 'EEXIST') throw storageError('An attachment with this storage key already exists.', 409);
      if (error.code === 'ELOOP') throw storageError('Symbolic links are not permitted in attachment storage.', 403);
      throw error;
    }
    return { key };
  }

  async getBuffer(key) {
    const target = this.resolveSafePath(key);
    let handle;
    try {
      const realBase = await fsPromises.realpath(this.baseDir);
      await assertNoSymlinkComponents(realBase, target);
      const realTarget = await fsPromises.realpath(target);
      assertContained(realBase, realTarget);
      handle = await fsPromises.open(target, fs.constants.O_RDONLY | NOFOLLOW);
      const stats = await handle.stat();
      if (!stats.isFile()) throw storageError('Attachment file not found.', 404);
      return await handle.readFile();
    } catch (error) {
      if (error.code === 'ENOENT') throw storageError('Attachment file not found.', 404);
      if (error.code === 'ELOOP') throw storageError('Symbolic links are not permitted in attachment storage.', 403);
      throw error;
    } finally {
      await handle?.close();
    }
  }

  async delete(key) {
    const target = this.resolveSafePath(key);
    try {
      const realBase = await fsPromises.realpath(this.baseDir);
      await assertNoSymlinkComponents(realBase, target);
      const realTarget = await fsPromises.realpath(target);
      assertContained(realBase, realTarget);
      const stats = await fsPromises.lstat(target);
      if (stats.isSymbolicLink()) throw storageError('Symbolic links are not permitted in attachment storage.', 403);
      if (!stats.isFile()) throw storageError('Attachment file not found.', 404);
      await fsPromises.unlink(target);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }
}
