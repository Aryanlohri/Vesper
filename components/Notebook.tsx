'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Modal } from './Instruments';
import { SecurityPanel } from './SecurityPanel';
import { notify } from '@/lib/feedback';
import { download } from '@/lib/download';
import { redactSecrets } from '@/lib/diffScan';
import {
  books,
  briefing,
  snapshots,
  stored,
  reportPath,
  type Investigation,
  type Snapshot,
} from '@/lib/notebook';
import { readHistory } from '@/lib/history';
import './notebook.css';

export function Notebook({ report }: { report?: { label: string; metric: string; href?:string } }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button className="wg-btn wg-btn--sm" onClick={() => toggle(true)}>
        {report ? 'Save to workspace' : 'Workspaces'}
      </button>
      {open && (
        <Modal wide label="Investigation workspaces" close={() => toggle(false)}>
          <Editor report={report} close={() => toggle(false)} />
        </Modal>
      )}
    </>
  );
}
function Editor({ report, close }: { report?: { label: string; metric: string; href?:string }; close: () => void }) {
  const [items, set] = useState(() => books(stored('workspaces')));
  const [index, choose] = useState(0);
  const [name, rename] = useState('');
  const [notes, draft] = useState(items[0]?.notes || '');
  const [message, say] = useState('');
  const current = items[index];
  const recent = readHistory().filter((r) => reportPath(r.href));
  function select(i: number) {
    choose(i);
    draft(items[i]?.notes || '');
    say('');
  }
  function persist(next: Investigation[], i = index) {
    try {
      localStorage.setItem('wg:workspaces', JSON.stringify(next));
      set(next);
      choose(i);
      draft(next[i]?.notes || '');
      say('Saved on this device.');
    } catch {
      say('Storage unavailable. Export before leaving.');
    }
  }
  function update(entries = current.entries) {
    persist(items.map((b, i) => (i === index ? { ...b, notes: redactSecrets(notes).text, entries } : b)));
  }
  function add(label: string, href: string, metric: string) {
    const path = reportPath(href);
    if (!path) return say('This page cannot be saved.');
    const rest = current.entries.filter((e) => e.href !== path);
    if (rest.length >= 32) return say('Remove an entry to make room.');
    update([
      { label: redactSecrets(label).text, href: path, metric: redactSecrets(metric).text, time: Date.now() },
      ...rest,
    ]);
  }
  return (
    <div className="vs-book">
      <p>
        Keep links, measurements and notes in this browser. Raw logs, diffs and URL query values from probe
        targets are excluded. Saving is explicit even in private mode.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (items.some((b) => b.name.toLowerCase() === name.trim().toLowerCase()))
            return say('Choose a different name.');
          persist(
            [...items, { name: redactSecrets(name.trim()).text, notes: '', entries: [] }],
            items.length,
          );
          rename('');
        }}
      >
        <input
          className="wg-input"
          aria-label="Workspace name"
          placeholder="Production readiness"
          maxLength={80}
          required
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        <button className="wg-btn wg-btn--sm" disabled={items.length >= 16}>
          Create workspace
        </button>
      </form>
      {current && (
        <>
          <div className="vs-tools">
            <select
              className="wg-input"
              aria-label="Current workspace"
              value={index}
              onChange={(e) => select(+e.target.value)}
            >
              {items.map((b, i) => (
                <option key={i} value={i}>
                  {b.name}
                </option>
              ))}
            </select>
            {report && (
              <button
                className="wg-btn wg-btn--primary wg-btn--sm"
                onClick={() => add(report.label, report.href??(location.pathname + location.search), report.metric)}
              >
                Add current report
              </button>
            )}
          </div>
          {current.entries.map((e) => (
            <div className="vs-row" key={e.href}>
              <Link prefetch={false} href={e.href} onClick={close}>
                {e.label}
                <small>
                  {e.metric} · {new Date(e.time).toLocaleDateString()}
                </small>
              </Link>
              <button onClick={() => update(current.entries.filter((x) => x !== e))}>Remove</button>
            </div>
          ))}
          {recent.length > 0 && (
            <details>
              <summary>Add from recent reports</summary>
              {recent.map((r) => (
                <button className="wg-chip" key={r.id} onClick={() => add(r.label, r.href, r.metric || '')}>
                  + {r.label}
                </button>
              ))}
            </details>
          )}
          <textarea
            maxLength={4000}
            className="wg-input"
            aria-label="Workspace notes"
            placeholder="Notes and next steps"
            rows={4}
            value={notes}
            onChange={(e) => draft(e.target.value)}
          />
          <div className="vs-tools">
            <button className="wg-btn wg-btn--sm" onClick={() => update()}>
              Save notes
            </button>
            <button
              className="wg-btn wg-btn--sm"
              onClick={() =>
                download('vesper-workspace.json', 'json', () => JSON.stringify({ ...current, notes }))
              }
            >
              Export JSON
            </button>
            <button
              onClick={() => {
                if (confirm('Delete this workspace and its notes?'))
                  persist(
                    items.filter((b) => b !== current),
                    0,
                  );
              }}
            >
              Delete workspace
            </button>
          </div>
        </>
      )}
      <span role="status">{message}</span>
    </div>
  );
}
export function Briefing({ pins }: { pins: string[] }) {
  const [rows, set] = useState<Snapshot[]>([]);
  useEffect(() => {
    const refresh = () => {
      try {
        set(localStorage.getItem('wg:private') === 'on' ? [] : snapshots(stored('snapshots')));
      } catch {
        set([]);
      }
    };
    refresh();
    window.addEventListener('wg-history', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('wg-history', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  if (!pins.length) return null;
  return (
    <section className="vs-brief">
      <span className="obs-label">Morning briefing · Saved observations</span>
      {pins.map((name) => {
        const { last, text } = briefing(name, rows);
        return (
          <div className="vs-row" key={name}>
            <strong>{name}</strong>
            <span>{text}</span>
            <small>
              {last ? last.grade + ' · ' + new Date(last.time).toLocaleString() : 'No saved scans'}
            </small>
          </div>
        );
      })}
    </section>
  );
}

const categories = ['history', 'snapshots', 'watchlist', 'workspaces'] as const;
export function PrivacyCenter({ signedIn }: { signedIn: boolean }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button className="wg-btn wg-btn--sm" onClick={() => toggle(true)}>
        Privacy center
      </button>
      {open && (
        <Modal label="Privacy center" close={() => toggle(false)}>
          <Storage signedIn={signedIn} />
        </Modal>
      )}
    </>
  );
}
function Storage({ signedIn }: { signedIn: boolean }) {
  const [, refresh] = useState(0);
  function clear(group?: string, index?: number) {
    if (
      !confirm(
        group
          ? 'Delete the selected local data?'
          : 'Erase all Vesper data and preferences on this browser? Your account stays signed in.',
      )
    )
      return;
    try {
      if (!group) {
        for (const store of [localStorage, sessionStorage])
          for (const key of Object.keys(store)) if (key.startsWith('wg:')) store.removeItem(key);
        location.reload();
        return;
      }
      const key = 'wg:' + group;
      const list = stored(group);
      if (index === undefined) localStorage.removeItem(key);
      else if (Array.isArray(list))
        localStorage.setItem(key, JSON.stringify(list.filter((_, i) => i !== index)));
      window.dispatchEvent(new Event('wg-history'));
      refresh((x) => x + 1);
    } catch {
      notify('Storage unavailable.');
    }
  }
  let hidden = false;
  try {
    hidden = localStorage.getItem('wg:private') === 'on';
  } catch {
    return <p>Storage unavailable.</p>;
  }
  return (
    <div className="vs-book">
      <p>
        Diff and log analysis stays in this tab. GitHub lookups send the target to Vesper and GitHub. Website
        probes send the URL to the worker and contact that site. Explicit pins and workspace saves remain
        local.
      </p>
      <label>
        <input
          type="checkbox"
          checked={hidden}
          onChange={(e) => {
            localStorage.setItem('wg:private', e.target.checked ? 'on' : 'off');
            window.dispatchEvent(new Event('wg-history'));
            refresh((x) => x + 1);
          }}
        />{' '}
        Pause history and snapshots
      </label>
      {categories.map((group) => {
        const value = stored(group),
          rows = Array.isArray(value) ? value : [];
        return (
          <details key={group}>
            <summary>
              {group} · {rows.length} · {new Blob([localStorage.getItem('wg:' + group) || '']).size} bytes
            </summary>
            {rows.map((r, i) => (
              <div className="vs-row" key={i}>
                <span>
                  {String(r?.name ?? r?.label ?? r)}{' '}
                  {group === 'snapshots' && new Date(r?.time).toLocaleString()}
                </span>
                <button onClick={() => clear(group, i)}>Delete</button>
              </div>
            ))}
            <button className="wg-btn wg-btn--sm" onClick={() => clear(group)}>
              Clear {group}
            </button>
          </details>
        );
      })}
      <div className="vs-tools">
        <button className="wg-btn wg-btn--sm" onClick={() => clear()}>
          Erase all local data
        </button>
        {signedIn ? (
          <SecurityPanel />
        ) : (
          <Link href="/login" prefetch={false}>
            Sign in to manage sessions
          </Link>
        )}
      </div>
    </div>
  );
}
