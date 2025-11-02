'use client';
import React, { useState } from 'react';
import { formatISO } from 'date-fns';

type Props = {
  defaultDate?: Date;
  onClose?: () => void;
};

export default function EventModal({ defaultDate = new Date(), onClose }: Props) {
  const startIso = formatISO(new Date(defaultDate.getFullYear(), defaultDate.getMonth(), defaultDate.getDate(), 9, 0, 0));
  const endIso = formatISO(new Date(defaultDate.getFullYear(), defaultDate.getMonth(), defaultDate.getDate(), 10, 0, 0));

  const [title, setTitle] = useState('');
  const [start, setStart] = useState(startIso.slice(0, 16));
  const [end, setEnd] = useState(endIso.slice(0, 16));
  const [allDay, setAllDay] = useState(false);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }
    setLoading(true);
    try {
      const body = {
        title,
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        allDay,
        description,
      };

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err?.error || 'Failed to create event');
      }

      onClose?.();
    } catch (err: any) {
      console.error(err);
      alert('Failed to save event: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={() => onClose?.()} />
      <div className="relative bg-white rounded shadow-lg w-[480px] p-4 z-10">
        <div className="flex items-center justify-between mb-4">
          <div className="text-lg font-semibold">Create event</div>
          <button onClick={() => onClose?.()} className="text-gray-600">✕</button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border rounded px-2 py-1" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium">Start</label>
              <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className="w-full border rounded px-2 py-1" />
            </div>
            <div>
              <label className="block text-xs font-medium">End</label>
              <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} className="w-full border rounded px-2 py-1" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input id="allday" type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
            <label htmlFor="allday" className="text-sm">All day</label>
          </div>

          <div>
            <label className="block text-xs font-medium">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border rounded px-2 py-1" rows={3} />
          </div>

          <div className="flex justify-end gap-2">
            <button onClick={() => onClose?.()} className="px-3 py-1 rounded border">Cancel</button>
            <button onClick={handleSave} disabled={loading} className="px-4 py-1 rounded bg-blue-600 text-white">
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
