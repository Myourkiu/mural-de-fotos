import { globSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

const SRC = join(import.meta.dirname, '..')

/** O que cada pasta não pode importar. É o que permite trocar uma peça local pela da AWS. */
const FORBIDDEN: Record<string, RegExp[]> = {
  photos: [/^src\/local\//, /^src\/aws\//, /^@aws-sdk\//],
  thumbnail: [/^src\/local\//, /^src\/aws\//, /^@aws-sdk\//, /^@nestjs\//],
}

/** Os imports de um arquivo, com os relativos já escritos a partir de `src/`. */
function importsOf(file: string, source: string): string[] {
  const names = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((match) => match[1])
  return names.map((name) => (name.startsWith('.') ? posix.join('src', posix.dirname(file), name) : name))
}

const violations = (folder: string, file: string, source: string) =>
  importsOf(file, source).filter((name) => FORBIDDEN[folder].some((rule) => rule.test(name)))

describe('arquitetura', () => {
  it.each(Object.keys(FORBIDDEN))('%s/ não depende de peça de infraestrutura', (folder) => {
    const files = globSync(`${folder}/**/*.ts`, { cwd: SRC })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => !file.endsWith('.spec.ts'))
    expect(files).not.toHaveLength(0)

    const found = files.flatMap((file) =>
      violations(folder, file, readFileSync(join(SRC, file), 'utf8')).map((name) => `${file} importa ${name}`),
    )
    expect(found).toEqual([])
  })

  it('a própria trava acusa os imports proibidos', () => {
    expect(violations('photos', 'photos/a.ts', "import { DiskStorage } from '../local/disk-storage'")).toHaveLength(1)
    expect(violations('photos', 'photos/a.ts', "import { S3Storage } from '../aws/s3-storage'")).toHaveLength(1)
    expect(violations('photos', 'photos/a.ts', "await import('@aws-sdk/client-s3')")).toHaveLength(1)
    expect(violations('thumbnail', 'thumbnail/a.ts', "import { Injectable } from '@nestjs/common'")).toHaveLength(1)
    expect(violations('photos', 'photos/a.ts', "import { Injectable } from '@nestjs/common'")).toHaveLength(0)
  })
})
