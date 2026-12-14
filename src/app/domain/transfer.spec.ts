import { CURRENT_SCHEMA_VERSION, exportFileName, parseImport, QuestData, toExportFile } from './transfer';

const NOW = new Date(2026, 11, 14, 9, 30);

const data: QuestData = {
  goals: [
    {
      id: 'g', level: 'long', parentId: null, title: 'Run a marathon', notes: '', targetDate: '2027-12-14',
      color: '#a78bfa', icon: '🏃', completedAt: null, createdAt: '2026-12-14T08:00:00.000Z',
    },
  ],
  tasks: [
    {
      id: 't', parentId: null, title: 'Run 5k', notes: '', difficulty: 'medium', dueDate: null,
      repeat: { kind: 'weekdays', days: [1, 3], startDate: '2026-12-14' }, completedAt: null,
      createdAt: '2026-12-14T08:00:00.000Z',
    },
  ],
  completions: [{ id: 'c', taskId: 't', date: '2026-12-14', at: '2026-12-14T09:00:00.000Z' }],
  ledger: [{ id: 'l', at: '2026-12-14T09:00:00.000Z', xp: 25, gold: 5, reason: 'task', refId: 'c' }],
  rewards: [{ id: 'r', title: 'Movie', price: 50, cooldownDays: 7, oneTime: false, archived: false }],
  purchases: [],
};

describe('transfer', () => {
  it('round-trips an export', () => {
    const result = parseImport(JSON.stringify(toExportFile(data, NOW)));
    expect(result).toEqual({ ok: true, data });
  });

  it('stamps the schema version and export time', () => {
    const file = toExportFile(data, NOW);
    expect(file.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(file.exportedAt).toBe(NOW.toISOString());
  });

  it('rejects invalid JSON', () => {
    expect(parseImport('{nope')).toEqual({ ok: false, error: 'Not a valid JSON file' });
  });

  it('names a missing collection', () => {
    const { ledger: _ledger, ...rest } = toExportFile(data, NOW);
    const result = parseImport(JSON.stringify(rest));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('ledger');
  });

  it('rejects files from a newer version', () => {
    const result = parseImport(JSON.stringify({ ...toExportFile(data, NOW), schemaVersion: 2 }));
    expect(result).toEqual({ ok: false, error: 'This file was made by a newer version of Quest Log' });
  });

  it('rejects files without a schema version', () => {
    const { schemaVersion: _v, ...rest } = toExportFile(data, NOW);
    expect(parseImport(JSON.stringify(rest)).ok).toBe(false);
  });

  it('rejects a goal with an unknown level', () => {
    const file = toExportFile(data, NOW);
    const bad = { ...file, goals: [{ ...file.goals[0], level: 'epic' }] };
    expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
  });

  it('rejects a task with an unknown difficulty', () => {
    const file = toExportFile(data, NOW);
    const bad = { ...file, tasks: [{ ...file.tasks[0], difficulty: 'legendary' }] };
    expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
  });

  it('rejects a non-object top level', () => {
    expect(parseImport('[]').ok).toBe(false);
    expect(parseImport('null').ok).toBe(false);
  });

  it('names the export file by local date', () => {
    expect(exportFileName(NOW)).toBe('quest-log-2026-12-14.json');
  });
});
