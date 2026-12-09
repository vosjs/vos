/**
 * `vos list` — the videos on your vos.so account.
 *
 *   vos list                         the newest-edited fifty, one line each
 *   vos list --folder releases       one project's (a slug or an id; `none` = unfiled)
 *   vos list --q onboarding          by title (or the first characters of an id)
 *   vos list --visibility private    private | unlisted | public | shared
 *   vos list --all                   every page
 *
 * A read of the account this key belongs to, and nothing else: an id to
 * hand `vos fetch`, `vos pull` or `vos delete`, the title it carries, who
 * can see it, the project it is filed in and when it was last edited. So
 * the shelf can be checked before anything on it is changed, without a
 * browser.
 */
import { UsageError, numFlag, parseArgs, strFlag } from './args'
import { listFolders, resolveFolder } from './folder'
import { EXIT_OK, createReporter } from './output'
import {
  apiError,
  apiJson,
  credentialFlags,
  platformOrigin,
  requireCredential,
} from './platform'
import type { FolderRow } from './folder'

const BOOLEAN_FLAGS = new Set(['json', 'help', 'all'])

/** The API's page ceiling (`GET /api/vos`). */
export const LIST_PAGE = 50
/** The most `--all` reads, so a runaway account never pages for minutes. */
export const LIST_ALL_CAP = 2000

const VISIBILITIES = ['private', 'unlisted', 'public', 'shared'] as const
const SORTS = { updated: 'updated', newest: 'newest', title: 'title' } as const

export interface ListedVos {
  id: string
  title: string
  visibility: string
  folderId: string | null
  source: string | null
  createdAt: string | null
  updatedAt: string | null
  /** Who made the head version: `studio`, `agent` or `service`. */
  headOrigin: string | null
  /** The tool that pushed it, as it named itself. */
  headClient: string | null
}

/** A timestamp as the API may send it (ISO, seconds or ms), as ISO. */
export function isoOf(v: unknown): string | null {
  if (typeof v === 'string' && v) {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
    return new Date(v < 1e11 ? v * 1000 : v).toISOString()
  }
  return null
}

function rowOf(raw: Record<string, unknown>): ListedVos {
  const str = (k: string) =>
    typeof raw[k] === 'string' ? (raw[k] as string) : null
  return {
    id: String(raw.id ?? ''),
    title: str('title') ?? '',
    visibility: str('visibility') ?? 'private',
    folderId: str('folderId'),
    source: str('source'),
    createdAt: isoOf(raw.createdAt),
    updatedAt: isoOf(raw.updatedAt),
    headOrigin: str('headOrigin'),
    headClient: str('headClient'),
  }
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/**
 * The day of an edit, on this machine's own calendar: `28 Nov`, with the
 * year when it is not this one. An edit is read against the person's day,
 * so an evening's push is never dated tomorrow.
 */
export function editedDay(iso: string, now = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${d.getFullYear()}`
}

/** Who can see it, in the words the site uses. */
export function seenBy(visibility: string): string {
  return visibility === 'public'
    ? 'public'
    : visibility === 'unlisted'
      ? 'by link'
      : 'private'
}

/** One video as a line: id, title, who sees it, its project, its last edit. */
export function listLine(
  v: ListedVos,
  folders: ReadonlyMap<string, FolderRow>,
  now = new Date(),
): string {
  const project = v.folderId
    ? (folders.get(v.folderId)?.slug ?? v.folderId)
    : 'unfiled'
  const edited = v.updatedAt ?? v.createdAt
  const by =
    v.headOrigin === 'agent'
      ? `, last pushed by ${v.headClient ?? 'an agent'}`
      : ''
  return `  ${v.id}  "${v.title || 'Untitled'}"  ${seenBy(v.visibility)}, ${project}${edited ? `, edited ${editedDay(edited, now)}` : ''}${by}`
}

export interface ListQuery {
  folder?: string
  q?: string
  visibility?: string
  sort: keyof typeof SORTS
  limit: number
}

/** The query one page of the list is asked with. */
export function listPath(q: ListQuery, page: number, limit: number): string {
  const p = new URLSearchParams({
    owner: 'me',
    sort: SORTS[q.sort],
    page: String(page),
    limit: String(limit),
  })
  if (q.folder) p.set('folder', q.folder)
  if (q.q) p.set('q', q.q)
  if (q.visibility) p.set('visibility', q.visibility)
  return `/api/vos?${p.toString()}`
}

/** Read pages until `limit` rows are in hand or the list ends. */
export async function readList(
  ctx: { origin: string; key: string },
  q: ListQuery,
): Promise<{ rows: ListedVos[]; total: number }> {
  const rows: ListedVos[] = []
  let total = 0
  for (let page = 1; rows.length < q.limit; page++) {
    const want = Math.min(LIST_PAGE, q.limit - rows.length)
    // The page size is kept at the ceiling so page numbers stay aligned
    // whatever is left to read; the surplus is dropped.
    const res = await apiJson(ctx.origin, listPath(q, page, LIST_PAGE), {
      key: ctx.key,
    })
    if (res.status !== 200) throw new Error(apiError('list your videos', res))
    const got = ((res.body.voses ?? []) as Record<string, unknown>[]).map(rowOf)
    const pagination = (res.body.pagination ?? {}) as { total?: number }
    total = typeof pagination.total === 'number' ? pagination.total : total
    rows.push(...got.slice(0, want))
    if (got.length < LIST_PAGE || rows.length >= total) break
  }
  return { rows, total: Math.max(total, rows.length) }
}

const USAGE =
  'vos list [--folder <slug|id|none>] [--q <words>] [--visibility private|unlisted|public|shared] [--sort updated|newest|title] [--limit <n> | --all] [--json]'

/** `vos list` (alias `ls`). */
export async function cmdList(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  if (positionals.length)
    throw new UsageError(
      `vos list takes no "${positionals[0]}": ${USAGE}. One video’s facts are vos fetch <id> or vos info <take>; a project’s recipes and files are vos folder pull <slug>`,
    )
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  }).replace(/\/+$/, '')
  const key = requireCredential(credentialFlags(flags))

  const visibility = strFlag(flags, 'visibility')
  if (
    visibility !== undefined &&
    !(VISIBILITIES as readonly string[]).includes(visibility)
  )
    throw new UsageError(
      `--visibility ${visibility}: one of ${VISIBILITIES.join(', ')} (shared is public and by link together)`,
    )
  const sort = (strFlag(flags, 'sort') ?? 'updated') as keyof typeof SORTS
  if (!(sort in SORTS))
    throw new UsageError(
      `--sort ${sort}: one of ${Object.keys(SORTS).join(', ')}`,
    )
  const all = flags.all === true
  const limit = all ? LIST_ALL_CAP : numFlag(flags, 'limit', LIST_PAGE)
  if (!Number.isInteger(limit) || limit < 1)
    throw new UsageError(`--limit ${limit}: a whole number, 1 or more`)

  // Projects by id, so a row names its project and `--folder` takes a slug.
  const folderRows = await listFolders(origin, key)
  const folders = new Map(folderRows.map((f) => [f.id, f]))
  const folderRef = strFlag(flags, 'folder')
  const folder =
    folderRef === undefined
      ? undefined
      : folderRef === 'none'
        ? 'none'
        : resolveFolder(folderRows, folderRef).id

  const q = strFlag(flags, 'q')?.trim() || undefined
  const { rows, total } = await readList(
    { origin, key },
    { folder, q, visibility, sort, limit },
  )
  const more = total - rows.length
  const facts = {
    videos: rows.map((v) => ({
      ...v,
      folder: v.folderId ? (folders.get(v.folderId)?.slug ?? null) : null,
      url: `${origin}/vos/${v.id}`,
      studio: `${origin}/studio?vos=${v.id}`,
    })),
    count: rows.length,
    total,
  }
  if (r.json) {
    r.done(facts, '')
    return EXIT_OK
  }
  const scope = [
    folder === 'none'
      ? 'filed in no project'
      : folder
        ? `in ${folders.get(folder)?.slug ?? folder}`
        : '',
    q ? `matching "${q}"` : '',
    visibility ? (visibility === 'shared' ? 'shared' : seenBy(visibility)) : '',
  ]
    .filter(Boolean)
    .join(', ')
  if (rows.length === 0) {
    r.done(
      facts,
      scope
        ? `no videos ${scope}`
        : 'no videos on this account yet: vos push <take|config.json> puts one there',
    )
    return EXIT_OK
  }
  const order =
    sort === 'updated'
      ? 'newest edit first'
      : sort === 'newest'
        ? 'newest first'
        : 'by title'
  const head = `${more > 0 ? `${rows.length} of ${total}` : `${total}`} video${total === 1 ? '' : 's'}${scope ? ` ${scope}` : ''} (${order})`
  const tail =
    more > 0
      ? all
        ? `\n${more} more than --all reads (${LIST_ALL_CAP}): narrow with --q <words>, --folder <slug> or --visibility`
        : `\n${more} more: --all reads every one, or narrow with --q <words>, --folder <slug> or --visibility`
      : ''
  r.done(
    facts,
    `${head}\n${rows.map((v) => listLine(v, folders)).join('\n')}${tail}\nopen one: ${origin}/vos/<id>   fetch its program: vos fetch <id>   move one to Trash: vos delete <id>`,
  )
  return EXIT_OK
}
