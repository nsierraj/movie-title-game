// What the group screens share (specs/010-family-groups/contracts/ui-screens.md).
import type { GroupReply, InviteView, MemberView, Player } from '../api/types.ts'
import { cleanCode, INVITE_LENGTH } from '../game/recovery.ts'
import type { MessageKey } from '../i18n/index.ts'

/** Calls /v1/groups/<action>. Resolves to the reply, or to what went wrong. */
export type GroupCall = {
  (action: 'invite', body: { code: string }): Promise<InviteView | MessageKey>
  (action: 'member', body: { id: string; ref: number }): Promise<MemberView | MessageKey>
  (action: 'create' | 'delete' | 'join' | 'leave' | 'remove' | 'rename' | 'replace' | 'view', body: Record<string, unknown>): Promise<GroupReply | MessageKey>
}

export const GROUP_ERRORS: Record<string, MessageKey> = {
  'invite-wrong': 'group.wrong',
  'code-tries': 'recovery.tries',
  'group-full': 'group.full',
  'too-many-groups': 'group.tooMany',
  'group-gone': 'group.gone',
  'member-gone': 'member.gone',
  'not-manager': 'group.notManager',
  'group-name-invalid': 'group.nameInvalid',
  'group-name-not-allowed': 'group.nameNotAllowed',
}

/** The invite in an address such as `…/#g=CDFH-3467`. Browsers don't send that part to the web host. */
export function inviteIn(hash: string): string | null {
  const typed = /^#g=([A-Za-z0-9-]{1,20})$/.exec(hash)?.[1]
  return typed ? cleanCode(typed, INVITE_LENGTH) : null
}

/** The page's own address, without ?seed or anything else after it. */
export const pageAddress = () => new URL(import.meta.env.BASE_URL, location.origin).href
export const inviteLink = (code: string) => `${pageAddress()}#g=${code}`

export const needsNickname = (player: Player | null) => player !== null && player.nickname === null
