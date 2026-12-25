import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { OnApplicationShutdown } from '@nestjs/common'
import type { Photo, PhotoStatus } from '../photos/photo'
import type { PageStart, PhotosRepository } from '../photos/photos.repository'

const COLUMNS = 'id, owner_id AS ownerId, caption, content_type AS contentType, status, created_at AS createdAt'

/** Faz o papel do DynamoDB num arquivo do computador. */
export class SqlitePhotosRepository implements PhotosRepository, OnApplicationShutdown {
  private readonly db: DatabaseSync

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true })
    this.db = new DatabaseSync(join(dataDir, 'mural.db'))
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        caption TEXT NOT NULL,
        content_type TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS photos_by_date ON photos (created_at DESC, id DESC);
    `)
  }

  onApplicationShutdown() {
    this.db.close()
  }

  async create({ id, ownerId, caption, contentType, status, createdAt }: Photo): Promise<boolean> {
    const { changes } = this.db
      .prepare(
        `INSERT INTO photos (id, owner_id, caption, content_type, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .run(id, ownerId, caption, contentType, status, createdAt)
    return changes > 0
  }

  async findById(id: string): Promise<Photo | null> {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM photos WHERE id = ?`).get(id)
    return (row as unknown as Photo | undefined) ?? null
  }

  async list(limit: number, after?: PageStart): Promise<Photo[]> {
    // O id desempata as fotos do mesmo instante, para a página seguinte não pular nenhuma.
    const where = after ? 'WHERE (created_at, id) < (?, ?)' : ''
    const values = after ? [after.createdAt, after.id] : []
    const rows = this.db
      .prepare(`SELECT ${COLUMNS} FROM photos ${where} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(...values, limit)
    return rows as unknown as Photo[]
  }

  async updateStatus(id: string, status: PhotoStatus): Promise<boolean> {
    return this.db.prepare('UPDATE photos SET status = ? WHERE id = ?').run(status, id).changes > 0
  }

  async deleteOwned(id: string, ownerId: string): Promise<boolean> {
    return this.db.prepare('DELETE FROM photos WHERE id = ? AND owner_id = ?').run(id, ownerId).changes > 0
  }
}
