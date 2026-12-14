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

import { verwerkLive } from '../src/lib/chats.js'
test('live meelezen: zijbalk vult het overzicht, open gesprek krijgt je vragen, niets verandert zonder nieuws', () => {
  const nu = '2026-12-14T09:00:00.000Z'
  const snap = { host: 'claude.ai', open: 'aaaa-1111-bbbb-2222', titel: 'Scriptie opzet - Claude', lijst: [{ id: 'aaaa-1111-bbbb-2222', titel: 'Scriptie opzet' }, { id: 'cccc-3333-dddd-4444', titel: 'Brouwshop' }], prompts: ['Help met scriptie', 'En de deelvragen?'] }
  const a = verwerkLive([], 'claude', snap, nu)
  assert.deepEqual(a.map((x) => [x.id, x.naam, x.aantal, x.gewijzigd, x.url]), [
    ['c-claude-aaaa-1111-bbbb-2222', 'Scriptie opzet', 2, nu, 'https://claude.ai/chat/aaaa-1111-bbbb-2222'],
    ['c-claude-cccc-3333-dddd-4444', 'Brouwshop', 0, null, 'https://claude.ai/chat/cccc-3333-dddd-4444'],
  ])
  assert.equal(verwerkLive(a, 'claude', snap, '2026-12-14T09:05:00.000Z'), a) // niets nieuws: zelfde lijst, dus geen sync
  const b = verwerkLive(a, 'claude', { ...snap, prompts: [...snap.prompts, 'Nog een vraag'] }, '2026-12-14T10:00:00.000Z')
  assert.deepEqual([b[0].aantal, b[0].gewijzigd, b[0].prompts.length], [3, '2026-12-14T10:00:00.000Z', 3])
})
test('live meelezen: jouw keuzes blijven, weggehaald komt niet terug, verkeerde site wordt genegeerd', () => {
  const mijn = [{ id: 'c-chatgpt-conv-0000-1111-2222', soort: 'chat', bron: 'chatgpt', naam: 'Oud', status: 'klaar', project: 'p1', aantal: 4, prompts: ['a'], weg: false }, { id: 'c-chatgpt-weg-0000-1111-2222', soort: 'chat', bron: 'chatgpt', naam: '', weg: true }]
  const snap = { host: 'chatgpt.com', open: null, titel: 'ChatGPT', lijst: [{ id: 'conv-0000-1111-2222', titel: 'Nieuwe naam' }, { id: 'weg-0000-1111-2222', titel: 'Terug?' }], prompts: [] }
  const r = verwerkLive(mijn, 'chatgpt', snap)
  assert.deepEqual([r[0].naam, r[0].status, r[0].project, r[0].aantal], ['Nieuwe naam', 'klaar', 'p1', 4])
  assert.deepEqual([r[1].weg, r[1].naam, r.length], [true, '', 2])
  assert.equal(verwerkLive(mijn, 'chatgpt', { ...snap, host: 'evil.example' }), mijn)
  assert.equal(verwerkLive(mijn, 'claude', snap), mijn)
  assert.equal(verwerkLive(mijn, 'chatgpt', null), mijn)
  // nieuw gesprek zonder zijbalk: titel van het tabblad, algemene titels tellen niet
  const n = verwerkLive([], 'chatgpt', { host: 'chatgpt.com', open: 'nieuw-0000-1111-2222', titel: 'ChatGPT', lijst: [], prompts: ['Verzin een naam voor mijn crawler'] }, 'x')
  assert.deepEqual([n[0].naam, n[0].aantal], ['Verzin een naam voor mijn crawler', 1])
})

import { chatsVoorProject } from '../src/lib/chats.js'
test('gesprekken bij een project: gekoppeld, voorstel op naam, verworpen en algemene woorden tellen niet', () => {
  const chats = [
    { id: 1, naam: 'Pitch schrijven', project: 'g' }, { id: 2, naam: 'Grobuz logo ideeën' }, { id: 3, naam: 'Vraag', prompts: ['hoe maak ik voor grobuz een landingspagina'] },
    { id: 4, naam: 'Grobuz oud', nietBij: ['g'] }, { id: 5, naam: 'Grobuz weg', weg: true }, { id: 6, naam: 'Grobuz elders', project: 'x' }, { id: 7, naam: 'Escape characters in regex' }, { id: 8, naam: 'Scriptie over secrep hoofdstuk' },
  ]
  const g = chatsVoorProject({ id: 'g', naam: 'Grobuz' }, chats)
  assert.deepEqual([g.vast.map((c) => c.id), g.voorstel.map((c) => c.id).sort()], [[1], [2, 3]])
  assert.deepEqual(chatsVoorProject({ id: 'e', naam: 'Escape Room Designer' }, chats).voorstel, [])
  assert.deepEqual(chatsVoorProject({ id: 's', naam: 'Afstuderen SecRep' }, chats).voorstel.map((c) => c.id), [8])
})
