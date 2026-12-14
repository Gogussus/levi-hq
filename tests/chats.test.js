import test from 'node:test'
import assert from 'node:assert/strict'
import { alsNotitie, groepeer, kort, leesExport, voegSamen, MAX_CHATS } from '../src/lib/chats.js'

const claude = [
  { uuid: 'aaaa1111-2222', name: 'Scriptie opzet', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-10T09:00:00Z', chat_messages: [
    { sender: 'human', text: 'oud veld', content: [{ type: 'text', text: 'Help me met de opzet van mijn scriptie' }], created_at: '2026-12-01T10:00:00Z' },
    { sender: 'assistant', text: 'Prima. Begin met de hoofdvraag.', content: [{ type: 'tool_use' }], created_at: '2026-12-01T10:00:05Z' },
    { sender: 'human', text: 'En de deelvragen?', content: [], created_at: '2026-12-01T10:01:00Z' },
  ] },
  { uuid: 'leeg', name: '', created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-02T10:00:00Z', chat_messages: [] },
]
const gpt = [{
  title: 'Brouwshop naam', create_time: 1796000000, update_time: 1796003600, conversation_id: 'conv-1', current_node: 'c',
  mapping: {
    root: { id: 'root', message: null, parent: null },
    s: { id: 's', parent: 'root', message: { author: { role: 'system' }, content: { content_type: 'text', parts: ['systeem'] } } },
    ctx: { id: 'ctx', parent: 's', message: { author: { role: 'user' }, content: { content_type: 'user_editable_context', user_profile: 'x' } } },
    a: { id: 'a', parent: 'ctx', message: { author: { role: 'user' }, create_time: 1796000001, content: { content_type: 'text', parts: ['Verzin namen voor mijn brouwshop'] } } },
    b: { id: 'b', parent: 'a', message: { author: { role: 'assistant' }, create_time: 1796000002, content: { content_type: 'text', parts: ['HopHuis'] } } },
    oud: { id: 'oud', parent: 'a', message: { author: { role: 'assistant' }, create_time: 1796000002, content: { content_type: 'text', parts: ['Verworpen tak'] } } },
    c: { id: 'c', parent: 'b', message: { author: { role: 'user' }, create_time: 1796000003, content: { content_type: 'multimodal_text', parts: [{ asset_pointer: 'x' }, 'Meer zoals deze'] } } },
  },
}]

test('Claude-export: titel, link, alleen tekst, lege gesprekken vallen weg', () => {
  const r = leesExport(claude)
  assert.equal(r.bron, 'claude'); assert.equal(r.chats.length, 1)
  const c = r.chats[0]
  assert.deepEqual(c.berichten.map((m) => [m.wie, m.tekst]), [['jij', 'Help me met de opzet van mijn scriptie'], ['ai', 'Prima. Begin met de hoofdvraag.'], ['jij', 'En de deelvragen?']])
  const k = kort(c)
  assert.deepEqual([k.id, k.naam, k.url, k.aantal, k.prompts.length, k.status], ['c-claude-aaaa1111-2222', 'Scriptie opzet', 'https://claude.ai/chat/aaaa1111-2222', 2, 2, 'bezig'])
})

test('ChatGPT-export: volgt de laatste tak, slaat systeem en verborgen context over', () => {
  const r = leesExport(gpt)
  assert.equal(r.bron, 'chatgpt')
  assert.deepEqual(r.chats[0].berichten.map((m) => m.tekst), ['Verzin namen voor mijn brouwshop', 'HopHuis', 'Meer zoals deze'])
  assert.equal(kort(r.chats[0]).url, 'https://chatgpt.com/c/conv-1')
  assert.equal(r.chats[0].gewijzigd, new Date(1796003600000).toISOString())
})

test('iets anders is geen export', () => {
  for (const x of [null, {}, [], [{ a: 1 }], 'tekst']) assert.equal(leesExport(x), null)
})

test('samenvoegen: jouw status blijft, weggehaald komt niet terug, nieuwer werkt bij, maximum geldt', () => {
  const k = kort(leesExport(claude).chats[0])
  const mijn = [{ ...k, status: 'klaar', project: 'p1' }, { id: 'c-claude-weg', soort: 'chat', weg: true, gewijzigd: '2026-01-01' }]
  const nieuw = [{ ...k, naam: 'Nieuwe titel', gewijzigd: '2026-12-12T00:00:00.000Z', aantal: 5 }, { id: 'c-claude-weg', soort: 'chat', naam: 'Terug?', gewijzigd: '2026-12-13' }, { id: 'c-claude-n', soort: 'chat', naam: 'Nieuw', gewijzigd: '2026-12-11' }]
  const r = voegSamen(mijn, nieuw)
  assert.deepEqual([r.erbij, r.bijgewerkt], [1, 1])
  const a = r.lijst.find((x) => x.id === k.id)
  assert.deepEqual([a.naam, a.status, a.project, a.aantal], ['Nieuwe titel', 'klaar', 'p1', 5])
  assert.equal(r.lijst.find((x) => x.id === 'c-claude-weg').weg, true)
  const veel = Array.from({ length: MAX_CHATS + 30 }, (_, i) => ({ id: 'c-x-' + i, soort: 'chat', gewijzigd: `2026-${String(1 + (i % 12)).padStart(2, '0')}-01` }))
  const v = voegSamen([], veel)
  assert.deepEqual([v.erbij, v.overgeslagen, v.lijst.length], [MAX_CHATS, 30, MAX_CHATS])
})

test('notitie voor Obsidian en groepen op tijd', () => {
  const n = alsNotitie({ ...leesExport(claude).chats[0], titel: 'Scriptie: opzet / v2?' })
  assert.equal(n.map, 'Claude'); assert.equal(n.naam, '2026-12-01 Scriptie opzet v2 aaaa11')
  assert.match(n.tekst, /^---\nbron: Claude\ndatum: 2026-12-01\nlink: https:\/\/claude\.ai\/chat\/aaaa1111-2222\n---\n# Scriptie opzet v2\n\n## Ik\n\nHelp me/)
  const nu = Date.parse('2026-12-14T12:00:00Z')
  const g = groepeer([{ id: 1, gewijzigd: '2026-12-13T00:00:00Z' }, { id: 2, gewijzigd: '2026-11-25T00:00:00Z' }, { id: 3, gewijzigd: '2026-05-01T00:00:00Z' }, { id: 4, gewijzigd: '2026-12-13T00:00:00Z', status: 'klaar' }, { id: 5, gewijzigd: '2026-12-13T00:00:00Z', weg: true }], nu)
  assert.deepEqual([g.week, g.maand, g.eerder, g.klaar].map((x) => x.map((c) => c.id)), [[1], [2], [3], [4]])
})
