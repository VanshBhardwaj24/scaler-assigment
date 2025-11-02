'use client';
import React, { useEffect, useState } from 'react';
import { startOfMonth, endOfMonth, startOfWeek, addDays, format, isSameMonth, isSameDay, addMonths } from 'date-fns';
import EventModal from './EventModal';

type EventItem = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay?: boolean;
  color?: string | null;
  description?: string | null;
};

export default function MonthView({ initialDate }: { initialDate?: Date }) {
  const today = initialDate ?? new Date();
  const [currentMonth, setCurrentMonth] = useState<Date>(startOfMonth(today));
  const [gridStart, setGridStart] = useState<Date>(() => startOfWeek(startOfMonth(today), { weekStartsOn: 0 }));
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setGridStart(startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 }));
    fetchEventsForMonth(currentMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMonth]);

  async function fetchEventsForMonth(month: Date) {
    setLoading(true);
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
    const end = endOfMonth(addMonths(month, 1));
    try {
      const res = await fetch(`/api/events?start=${start.toISOString()}&end=${end.toISOString()}`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setEvents(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const cells: Date[] = [];
  for (let week = 0; week < 6; week++) {
    for (let day = 0; day < 7; day++) {
      const dayDate = addDays(gridStart, week * 7 + day);
      cells.push(dayDate);
    }
  }

  function eventsForDate(d: Date) {
    return events.filter((e) => {
      const s = new Date(e.start);
      const ed = new Date(e.end);
      return !(ed < startOfDay(d) || s > endOfDay(d));
    });
  }

  function startOfDay(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
  }
  function endOfDay(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  }

  function goPrev() {
    setCurrentMonth((m) => addMonths(m, -1));
  }
  function goNext() {
    setCurrentMonth((m) => addMonths(m, 1));
  }
  function goToday() {
    setCurrentMonth(startOfMonth(new Date()));
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="px-3 py-1 rounded hover:bg-gray-100">◀</button>
          <button onClick={goNext} className="px-3 py-1 rounded hover:bg-gray-100">▶</button>
          <button onClick={goToday} className="px-3 py-1 rounded bg-blue-600 text-white">Today</button>
        </div>
        <div className="text-lg font-semibold">
          {format(currentMonth, 'MMMM yyyy')}
        </div>
        <div />
      </div>

      <div className="grid grid-cols-7 gap-1 text-sm">
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d)=> <div key={d} className="text-center font-medium p-2">{d}</div>)}
        {cells.map((cellDate) => {
          const isThisMonth = isSameMonth(cellDate, currentMonth);
          const dayEvents = eventsForDate(cellDate);
          return (
            <div
              key={cellDate.toISOString()}
              onDoubleClick={() => { setSelectedDate(cellDate); setModalOpen(true); }}
              className={`min-h-[96px] border rounded p-2 cursor-pointer ${isThisMonth ? 'bg-white' : 'bg-gray-50 text-gray-400'}`}
            >
              <div className="flex justify-between items-center mb-1">
                <div className={`text-sm ${isSameDay(cellDate, new Date()) ? 'bg-blue-100 px-2 rounded' : ''}`}>
                  {format(cellDate, 'd')}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                {dayEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="truncate text-xs rounded px-2 py-1 shadow-sm"
                    style={{ backgroundColor: ev.color ?? '#e5e7eb' }}
                    title={`${ev.title} — ${new Date(ev.start).toLocaleTimeString()}`}
                  >
                    {ev.title}
                  </div>
                ))}

                {dayEvents.length > 3 && (
                  <div className="text-xs text-gray-500">+{dayEvents.length - 3} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && selectedDate && (
        <EventModal
          defaultDate={selectedDate}
          onClose={() => {
            setModalOpen(false);
            setSelectedDate(null);
            fetchEventsForMonth(currentMonth);
          }}
        />
      )}

      {loading && <div className="mt-2 text-sm text-gray-600">Loading events...</div>}
    </div>
  );
}
