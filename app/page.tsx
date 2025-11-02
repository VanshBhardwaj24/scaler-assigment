"use client";
import React, { useEffect, useState } from "react";
import { format, startOfWeek, addDays, startOfDay, endOfDay, isSameDay, isToday, addWeeks, subWeeks, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, setHours, getHours, getMinutes } from "date-fns";
import "../style.css";

type CalendarView = "month" | "week" | "day" | "agenda";

type Event = {
  id: string;
  title: string;
  description?: string | null;
  start: string;
  end: string;
  allDay?: boolean | null;
  color?: string | null;
  reminderMinutesBefore?: number | null;
};

const API_BASE = "/api/events";

const EVENT_COLORS = [
  { name: "Blue", value: "#4285f4" },
  { name: "Green", value: "#34a853" },
  { name: "Yellow", value: "#fbbc04" },
  { name: "Red", value: "#ea4335" },
  { name: "Orange", value: "#ff9800" },
  { name: "Purple", value: "#9c27b0" },
  { name: "Pink", value: "#e91e63" },
  { name: "Teal", value: "#009688" },
];

// Store sent reminders to avoid duplicates
const sentReminders = new Set<string>();

function checkReminders(events: Event[]) {
  if (typeof window === "undefined" || Notification.permission !== "granted") return;
  
  const now = Date.now();
  
  events.forEach((event) => {
    if (!event.reminderMinutesBefore || event.reminderMinutesBefore <= 0) return;
    
    const eventTime = new Date(event.start).getTime();
    const reminderTime = eventTime - event.reminderMinutesBefore * 60 * 1000;
    const reminderKey = `${event.id}-${reminderTime}`;
    
    // Check if reminder should fire (within current minute window)
    const timeDiff = reminderTime - now;
    const oneMinute = 60 * 1000;
    
    // Fire reminder if it's time (within the current minute) and not already sent
    if (timeDiff >= 0 && timeDiff < oneMinute && !sentReminders.has(reminderKey)) {
      sentReminders.add(reminderKey);
      new Notification(`Reminder: ${event.title}`, {
        body: `Event starts at ${new Date(event.start).toLocaleTimeString()}`,
        icon: "/favicon.ico",
        tag: reminderKey,
      });
    }
  });
}

export default function Page() {
  const [view, setView] = useState<CalendarView>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>("09:00");
  const [eventForm, setEventForm] = useState({
    title: "",
    description: "",
    start: "",
    end: "",
    allDay: false,
    color: EVENT_COLORS[0].value,
    reminderMinutesBefore: "",
  });

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<{ name: string; email: string; avatar: string } | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [appsMenuOpen, setAppsMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [upcomingReminders, setUpcomingReminders] = useState<Event[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    fetchEvents();
    fetchUpcomingReminders();
  }, [currentDate, view]);

  // Refresh upcoming reminders every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchUpcomingReminders();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Check reminders every minute
  useEffect(() => {
    if (typeof window === "undefined" || Notification.permission !== "granted") return;
    
    // Clear old reminders from set (older than 1 hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    sentReminders.forEach((key) => {
      const timestamp = parseInt(key.split('-').pop() || '0');
      if (timestamp < oneHourAgo) {
        sentReminders.delete(key);
      }
    });

    // Check reminders immediately
    checkReminders(events);
    
    // Then check every minute
    const interval = setInterval(() => {
      checkReminders(events);
    }, 60000); // Check every minute
    
    return () => clearInterval(interval);
  }, [events]);

  // Fetch events from API
  async function fetchEvents() {
    setLoading(true);
    setError(null);
    
    let start: Date, end: Date;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const day = currentDate.getDate();

    // Calculate date range based on view
    if (view === "month") {
      start = startOfMonth(new Date(year, month, 1));
      end = endOfMonth(new Date(year, month, 1));
    } else if (view === "week") {
      start = startOfWeek(currentDate, { weekStartsOn: 0 });
      end = addDays(start, 6);
    } else {
      start = startOfDay(new Date(year, month, day));
      end = endOfDay(new Date(year, month, day));
    }

    end.setHours(23, 59, 59, 999);

    try {
      const res = await fetch(
        `${API_BASE}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`
      );
      
      if (!res.ok) {
        throw new Error(`Failed to fetch events: ${res.statusText}`);
      }
      
      const data = await res.json();
      setEvents(data || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch events";
      setError(errorMessage);
      console.error("Failed to fetch events:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchUpcomingReminders() {
    try {
      const now = new Date();
      const future = addDays(now, 7); // Get events in next 7 days
      const res = await fetch(
        `${API_BASE}?start=${encodeURIComponent(now.toISOString())}&end=${encodeURIComponent(future.toISOString())}`
      );
    if (res.ok) {
        const data: Event[] = await res.json();
        // Filter events with reminders that haven't passed yet
        const upcoming = data.filter((event) => {
          if (!event.reminderMinutesBefore || event.reminderMinutesBefore <= 0) return false;
          const eventTime = new Date(event.start).getTime();
          const reminderTime = eventTime - event.reminderMinutesBefore * 60 * 1000;
          return reminderTime > now.getTime();
        });
        // Sort by reminder time
        upcoming.sort((a, b) => {
          const aTime = new Date(a.start).getTime() - (a.reminderMinutesBefore || 0) * 60 * 1000;
          const bTime = new Date(b.start).getTime() - (b.reminderMinutesBefore || 0) * 60 * 1000;
          return aTime - bTime;
        });
        setUpcomingReminders(upcoming.slice(0, 5)); // Show top 5
      }
    } catch (err) {
      console.error("Failed to fetch upcoming reminders:", err);
    }
  }

  function openAddModal(date?: Date, time?: string) {
    const targetDate = date || currentDate;
    const targetTime = time || "09:00";
    const dateStr = format(targetDate, "yyyy-MM-dd");
    const endTime = addMinutes(timeToDate(targetDate, targetTime), 60);
    const endTimeStr = format(endTime, "HH:mm");

    setSelectedDate(targetDate);
    setSelectedTime(targetTime);
    setEventForm({
      title: "",
      description: "",
      start: `${dateStr}T${targetTime}`,
      end: `${dateStr}T${endTimeStr}`,
      allDay: false,
      color: EVENT_COLORS[0].value,
      reminderMinutesBefore: "",
    });
    setModalMode("add");
    setSelectedEvent(null);
    setModalOpen(true);
  }

  function openEditModal(event: Event) {
    const startDate = new Date(event.start);
    const endDate = new Date(event.end);
    const isAllDay = event.allDay || false;

    setSelectedEvent(event);
    setSelectedDate(startDate);
    setEventForm({
      title: event.title,
      description: event.description || "",
      start: isAllDay ? format(startDate, "yyyy-MM-dd") : format(startDate, "yyyy-MM-dd'T'HH:mm"),
      end: isAllDay ? format(endDate, "yyyy-MM-dd") : format(endDate, "yyyy-MM-dd'T'HH:mm"),
      allDay: isAllDay,
      color: event.color || EVENT_COLORS[0].value,
      reminderMinutesBefore: event.reminderMinutesBefore?.toString() || "",
    });
    setModalMode("edit");
    setModalOpen(true);
  }

  function timeToDate(date: Date, time: string): Date {
    const [hours, minutes] = time.split(":").map(Number);
    const result = new Date(date);
    result.setHours(hours, minutes, 0, 0);
    return result;
  }

  function addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * 60 * 1000);
  }

  async function handleSave() {
    if (!eventForm.title.trim()) {
      setError("Please enter an event title");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const startDate = eventForm.allDay
        ? startOfDay(new Date(eventForm.start))
        : new Date(eventForm.start);
      const endDate = eventForm.allDay
        ? endOfDay(new Date(eventForm.end))
        : new Date(eventForm.end);

      if (endDate <= startDate) {
        setError("End time must be after start time");
        setLoading(false);
        return;
      }

      const body = {
        title: eventForm.title.trim(),
        description: eventForm.description?.trim() || null,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        allDay: eventForm.allDay,
        color: eventForm.color || null,
        reminderMinutesBefore: eventForm.reminderMinutesBefore ? Number(eventForm.reminderMinutesBefore) : null,
      };

      let res: Response;
      if (modalMode === "add") {
        res = await fetch(API_BASE, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else if (modalMode === "edit" && selectedEvent) {
        res = await fetch(`${API_BASE}/${selectedEvent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        throw new Error("Invalid modal mode");
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to save event: ${res.statusText}`);
      }

      setModalOpen(false);
      setEventForm({
        title: "",
        description: "",
        start: "",
        end: "",
        allDay: false,
        color: EVENT_COLORS[0].value,
        reminderMinutesBefore: "",
      });
      await Promise.all([fetchEvents(), fetchUpcomingReminders()]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to save event";
      setError(errorMessage);
      console.error("Failed to save event:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedEvent) return;
    if (!confirm("Are you sure you want to delete this event?")) return;

    try {
      const res = await fetch(`${API_BASE}/${selectedEvent.id}`, { method: "DELETE" });
      
      if (!res.ok) {
        throw new Error("Failed to delete event");
      }

      setModalOpen(false);
      await fetchEvents();
    } catch (err) {
      console.error("Failed to delete event:", err);
      alert("Failed to delete event");
    }
  }

  function handleSignIn() {
    // Simulate Google sign-in
    const mockUser = {
      name: "User Name",
      email: "user@example.com",
      avatar: `https://ui-avatars.com/api/?name=User+Name&background=4285f4&color=fff&size=128`,
    };
    setUser(mockUser);
  }

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setUserMenuOpen(false);
      setSettingsMenuOpen(false);
      setAppsMenuOpen(false);
      setNotificationsOpen(false);
    };
    
    if (userMenuOpen || settingsMenuOpen || appsMenuOpen || notificationsOpen) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [userMenuOpen, settingsMenuOpen, appsMenuOpen, notificationsOpen]);

  function navigateToday() {
    setCurrentDate(new Date());
  }

  function navigatePrev() {
    if (view === "month") {
      setCurrentDate(subMonths(currentDate, 1));
    } else if (view === "week") {
      setCurrentDate(subWeeks(currentDate, 1));
    } else {
      setCurrentDate(addDays(currentDate, -1));
    }
  }

  function navigateNext() {
    if (view === "month") {
      setCurrentDate(addMonths(currentDate, 1));
    } else if (view === "week") {
      setCurrentDate(addWeeks(currentDate, 1));
    } else {
      setCurrentDate(addDays(currentDate, 1));
    }
  }

  function renderMonthView() {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
    const endDate = endOfDay(addDays(startDate, 41));
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return (
      <div className="calendar-month-view">
        <div className="calendar-weekdays">
          {weekDays.map((day) => (
            <div key={day} className="weekday-header">{day}</div>
          ))}
        </div>
        <div className="calendar-grid">
          {days.map((day) => {
            const dayEvents = events.filter((e) => {
              const eventStart = new Date(e.start);
              const eventEnd = new Date(e.end);
              return !(eventEnd < startOfDay(day) || eventStart > endOfDay(day));
            });

            const isCurrentMonth = day.getMonth() === monthStart.getMonth();
            const isTodayDate = isToday(day);

            return (
              <div
                key={day.toISOString()}
                className={`calendar-day ${!isCurrentMonth ? "other-month" : ""} ${isTodayDate ? "today" : ""}`}
                onClick={() => openAddModal(day)}
              >
                <div className="day-number">{format(day, "d")}</div>
                <div className="day-events">
                  {dayEvents.slice(0, 3).map((event) => {
                    const eventStart = new Date(event.start);
                    const isAllDay = event.allDay || false;
                    const timeStr = isAllDay ? "All day" : format(eventStart, "h:mm a");

                    return (
                      <div
              key={event.id}
                        className="calendar-event"
                        style={{ backgroundColor: event.color || EVENT_COLORS[0].value }}
                        onClick={(e) => {
                          e.stopPropagation();
                openEditModal(event);
              }}
                        title={`${event.title}${!isAllDay ? ` - ${timeStr}` : ""}`}
                      >
                        {!isAllDay && <span className="event-time">{timeStr}</span>}
                        <span className="event-title">{event.title}</span>
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <div className="more-events">+{dayEvents.length - 3} more</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderWeekView() {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const hours = Array.from({ length: 24 }, (_, i) => i);

    function getEventsForDay(day: Date) {
      return events.filter((e) => {
        const eventStart = new Date(e.start);
        const eventEnd = new Date(e.end);
        return !(eventEnd < startOfDay(day) || eventStart > endOfDay(day));
      });
    }

    function getEventPosition(event: Event, day: Date) {
      if (event.allDay) return { top: 0, height: 40 };

      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      const dayStart = startOfDay(day);
      const dayEnd = endOfDay(day);

      const startInDay = eventStart > dayStart ? eventStart : dayStart;
      const endInDay = eventEnd < dayEnd ? eventEnd : dayEnd;

      const startMinutes = getHours(startInDay) * 60 + getMinutes(startInDay);
      const endMinutes = getHours(endInDay) * 60 + getMinutes(endInDay);
      const duration = endMinutes - startMinutes;

      return {
        top: (startMinutes / 60) * 60,
        height: (duration / 60) * 60 || 30,
      };
    }

    return (
      <div className="calendar-week-view">
        <div className="week-header">
          <div className="week-time-column"></div>
          {days.map((day) => (
            <div key={day.toISOString()} className="week-day-header">
              <div className={`week-day-name ${isToday(day) ? "today" : ""}`}>
                {format(day, "EEE")}
              </div>
              <div className={`week-day-number ${isToday(day) ? "today" : ""}`}>
                {format(day, "d")}
              </div>
            </div>
          ))}
        </div>
        <div className="week-body">
          <div className="week-time-column">
            {hours.map((hour) => (
              <div key={hour} className="week-hour-cell">
                {hour > 0 && format(setHours(new Date(), hour), "h a")}
              </div>
            ))}
          </div>
          <div className="week-days-container">
            {days.map((day) => {
              const dayEvents = getEventsForDay(day);
              return (
                <div
                  key={day.toISOString()}
                  className="week-day-column"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickY = e.clientY - rect.top;
                    const hour = Math.floor(clickY / 60);
                    const minutes = Math.floor((clickY % 60) / 60) * 60;
                    const clickTime = `${String(hour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
                    openAddModal(day, clickTime);
                  }}
                >
                  {hours.map((hour) => (
                    <div key={hour} className="week-hour-cell"></div>
                  ))}
                  {dayEvents.map((event) => {
                    if (event.allDay) {
                      return (
                        <div
                          key={event.id}
                          className="week-all-day-event"
                          style={{ backgroundColor: event.color || EVENT_COLORS[0].value }}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(event);
                          }}
                        >
                          {event.title}
        </div>
      );
    }

                    const pos = getEventPosition(event, day);
                    return (
                      <div
                        key={event.id}
                        className="week-timed-event"
                        style={{
                          top: `${pos.top}px`,
                          height: `${Math.max(pos.height, 20)}px`,
                          backgroundColor: event.color || EVENT_COLORS[0].value,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(event);
                        }}
                      >
                        <div className="event-time-display">
                          {format(new Date(event.start), "h:mm a")}
                        </div>
                        <div className="event-title-display">{event.title}</div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function renderDayView() {
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const dayEvents = events.filter((e) => {
      const eventStart = new Date(e.start);
      const eventEnd = new Date(e.end);
      return !(eventEnd < startOfDay(currentDate) || eventStart > endOfDay(currentDate));
    });

    function getEventPosition(event: Event) {
      if (event.allDay) return { top: 0, height: 40 };

      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      const dayStart = startOfDay(currentDate);
      const dayEnd = endOfDay(currentDate);

      const startInDay = eventStart > dayStart ? eventStart : dayStart;
      const endInDay = eventEnd < dayEnd ? eventEnd : dayEnd;

      const startMinutes = getHours(startInDay) * 60 + getMinutes(startInDay);
      const endMinutes = getHours(endInDay) * 60 + getMinutes(endInDay);
      const duration = endMinutes - startMinutes;

      return {
        top: (startMinutes / 60) * 60,
        height: (duration / 60) * 60 || 30,
      };
    }

    return (
      <div className="calendar-day-view">
        <div className="day-header">
          <div className="day-time-column"></div>
          <div className="day-content-column">
            <div className={`day-header-date ${isToday(currentDate) ? "today" : ""}`}>
              {format(currentDate, "EEEE, MMMM d, yyyy")}
            </div>
          </div>
        </div>
        <div className="day-body">
          <div className="day-time-column">
            {hours.map((hour) => (
              <div key={hour} className="day-hour-cell">
                {format(setHours(new Date(), hour), "h a")}
              </div>
            ))}
          </div>
          <div
            className="day-content-column"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickY = e.clientY - rect.top;
              const hour = Math.floor(clickY / 60);
              const minutes = Math.floor((clickY % 60) / 60) * 60;
              const clickTime = `${String(hour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
              openAddModal(currentDate, clickTime);
            }}
          >
            {hours.map((hour) => (
              <div key={hour} className="day-hour-cell"></div>
            ))}
            {dayEvents.map((event) => {
              if (event.allDay) {
                return (
                  <div
                    key={event.id}
                    className="day-all-day-event"
                    style={{ backgroundColor: event.color || EVENT_COLORS[0].value }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditModal(event);
                    }}
                  >
                    {event.title}
                  </div>
                );
              }

              const pos = getEventPosition(event);
              return (
                <div
                  key={event.id}
                  className="day-timed-event"
                  style={{
                    top: `${pos.top}px`,
                    height: `${Math.max(pos.height, 20)}px`,
                    backgroundColor: event.color || EVENT_COLORS[0].value,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditModal(event);
                  }}
                >
                  <div className="event-time-display">
                    {format(new Date(event.start), "h:mm a")} - {format(new Date(event.end), "h:mm a")}
                  </div>
                  <div className="event-title-display">{event.title}</div>
                  {event.description && (
                    <div className="event-desc-display">{event.description}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function renderAgendaView() {
    const sortedEvents = [...events].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

    return (
      <div className="calendar-agenda-view">
        {sortedEvents.length === 0 ? (
          <div className="agenda-empty">No events scheduled</div>
        ) : (
          sortedEvents.map((event) => {
            const startDate = new Date(event.start);
            const endDate = new Date(event.end);
            const isAllDay = event.allDay || false;

            return (
              <div
                key={event.id}
                className="agenda-item"
                onClick={() => openEditModal(event)}
              >
                <div className="agenda-date">
                  <div className="agenda-month">{format(startDate, "MMM")}</div>
                  <div className="agenda-day">{format(startDate, "d")}</div>
                </div>
                <div className="agenda-content">
                  <div className="agenda-title">{event.title}</div>
                  <div className="agenda-time">
                    {isAllDay
                      ? "All day"
                      : `${format(startDate, "h:mm a")} - ${format(endDate, "h:mm a")}`}
                  </div>
                  {event.description && (
                    <div className="agenda-description">{event.description}</div>
                  )}
                </div>
                <div
                  className="agenda-color-indicator"
                  style={{ backgroundColor: event.color || EVENT_COLORS[0].value }}
                ></div>
              </div>
            );
          })
        )}
      </div>
    );
  }

  function renderMiniCalendar() {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: startDate, end: addDays(startDate, 6 * 7 - 1) });

  return (
      <div className="mini-calendar">
        <div className="mini-calendar-header">
          {format(currentDate, "MMMM yyyy")}
        </div>
        <div className="mini-calendar-weekdays">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="mini-weekday">{d}</div>
          ))}
        </div>
        <div className="mini-calendar-grid">
          {days.map((day) => {
            const isCurrentMonth = day.getMonth() === monthStart.getMonth();
            const isTodayDate = isToday(day);
            const hasEvents = events.some((e) => {
              const eventStart = new Date(e.start);
              return isSameDay(eventStart, day);
            });

            return (
              <div
                key={day.toISOString()}
                className={`mini-day ${!isCurrentMonth ? "other-month" : ""} ${isTodayDate ? "today" : ""} ${hasEvents ? "has-events" : ""}`}
                onClick={() => {
                  setCurrentDate(day);
                  if (view !== "day") setView("day");
                }}
              >
                {format(day, "d")}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="calendar-app">
      <header className="calendar-header">
        <div className="header-left">
          <div className="logo">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" fill="none" />
              <path d="M3 8h18" stroke="currentColor" strokeWidth="2" />
              <circle cx="7" cy="12" r="1" fill="currentColor" />
              <circle cx="12" cy="12" r="1" fill="currentColor" />
              <circle cx="17" cy="12" r="1" fill="currentColor" />
            </svg>
            <h1>Vansh Calendar</h1>
          </div>
        </div>
        <div className="header-center">
          <div className="view-controls">
            <button
              className={view === "month" ? "active" : ""}
              onClick={() => setView("month")}
            >
              Month
            </button>
            <button
              className={view === "week" ? "active" : ""}
              onClick={() => setView("week")}
            >
              Week
            </button>
            <button
              className={view === "day" ? "active" : ""}
              onClick={() => setView("day")}
            >
              Day
            </button>
            <button
              className={view === "agenda" ? "active" : ""}
              onClick={() => setView("agenda")}
            >
              Agenda
            </button>
          </div>
          <div className="navigation-controls">
            <button onClick={navigatePrev} className="nav-button">‹</button>
            <button onClick={navigateToday} className="today-button">Today</button>
            <button onClick={navigateNext} className="nav-button">›</button>
          </div>
          <div className="current-date-display">
            {view === "month" && format(currentDate, "MMMM yyyy")}
            {view === "week" && `${format(startOfWeek(currentDate, { weekStartsOn: 0 }), "MMM d")} - ${format(addDays(startOfWeek(currentDate, { weekStartsOn: 0 }), 6), "MMM d, yyyy")}`}
            {view === "day" && format(currentDate, "EEEE, MMMM d, yyyy")}
            {view === "agenda" && "Upcoming Events"}
          </div>
        </div>
        <div className="header-right">
          <div className="google-header-actions">
            <button 
              className="icon-button" 
              onClick={() => setAppsMenuOpen(!appsMenuOpen)}
              title="Google apps"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z"/>
              </svg>
            </button>
            <div className="notification-container">
              <button 
                className="icon-button notification-button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                title="Notifications"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
                </svg>
                {upcomingReminders.length > 0 && (
                  <span className="notification-badge">{upcomingReminders.length}</span>
                )}
              </button>
              {notificationsOpen && (
                <div className="notifications-dropdown" onClick={(e) => e.stopPropagation()}>
                  <div className="notifications-header">
                    <h3>Upcoming Reminders</h3>
                    <button 
                      className="notifications-close"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="notifications-list">
                    {upcomingReminders.length === 0 ? (
                      <div className="notifications-empty">No upcoming reminders</div>
                    ) : (
                      upcomingReminders.map((event) => {
                        const eventTime = new Date(event.start);
                        const reminderTime = new Date(eventTime.getTime() - (event.reminderMinutesBefore || 0) * 60 * 1000);
                        const now = new Date();
                        const minutesUntilReminder = Math.floor((reminderTime.getTime() - now.getTime()) / (60 * 1000));
                        
                        return (
                          <div
                            key={event.id}
                            className="notification-item"
                            onClick={() => {
                              openEditModal(event);
                              setNotificationsOpen(false);
                            }}
                          >
                            <div className="notification-icon" style={{ backgroundColor: event.color || EVENT_COLORS[0].value }}>
                              ⏰
                            </div>
                            <div className="notification-content">
                              <div className="notification-title">{event.title}</div>
                              <div className="notification-time">
                                {minutesUntilReminder > 60
                                  ? `In ${Math.floor(minutesUntilReminder / 60)}h ${minutesUntilReminder % 60}m`
                                  : minutesUntilReminder > 0
                                  ? `In ${minutesUntilReminder}m`
                                  : "Now"}
                              </div>
                              <div className="notification-event-time">
                                Event: {format(eventTime, "MMM d, h:mm a")}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            <button 
              className="icon-button"
              onClick={() => setSettingsMenuOpen(!settingsMenuOpen)}
              title="Settings"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.64l-1.92-3.32c-.12-.22-.37-.31-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94L14.4 2.81c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.09-.47 0-.59.22L2.74 7.87c-.12.22-.08.49.12.64l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.64l1.92 3.32c.12.22.37.31.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.49-.12-.64l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
            </button>
            {user ? (
              <div className="user-menu-container">
                <button 
                  className="user-avatar-button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  title={user.email}
                >
                  <img src={user.avatar} alt={user.name} className="user-avatar" />
                </button>
                {userMenuOpen && (
                  <div className="user-menu-dropdown">
                    <div className="user-menu-header">
                      <img src={user.avatar} alt={user.name} className="user-avatar-large" />
                      <div>
                        <div className="user-name">{user.name}</div>
                        <div className="user-email">{user.email}</div>
                      </div>
                    </div>
                    <div className="user-menu-divider"></div>
                    <button className="user-menu-item">Manage your Google Account</button>
                    <div className="user-menu-divider"></div>
                    <button 
                      className="user-menu-item"
                      onClick={() => {
                        setUser(null);
                        setUserMenuOpen(false);
                      }}
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button className="sign-in-button" onClick={() => handleSignIn()}>
                <span className="sign-in-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/>
                  </svg>
                </span>
                Sign in
              </button>
            )}
          </div>
          
          {appsMenuOpen && (
            <div className="apps-menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <div className="apps-grid">
                <div className="app-icon" title="Calendar">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#4285f4">
                    <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"/>
                  </svg>
                  <span>Calendar</span>
                </div>
                <div className="app-icon" title="Gmail">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#ea4335">
                    <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/>
                  </svg>
                  <span>Gmail</span>
                </div>
                <div className="app-icon" title="Drive">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#34a853">
                    <path d="M7.71 6.5L1.15 20l3.36 6.5H18.3l-3.36-6.5H7.71zm2.43-4.7L9.7 4.5h7.36l.56-2.7-7.36 1.3zm5.61 14.8h-7.36L4.3 23.5h7.36l3.43-6.7z"/>
                  </svg>
                  <span>Drive</span>
                </div>
                <div className="app-icon" title="Photos">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#4285f4">
                    <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>
                  </svg>
                  <span>Photos</span>
                </div>
              </div>
            </div>
          )}

          {settingsMenuOpen && (
            <div className="settings-menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="settings-menu-item">Settings</button>
              <button className="settings-menu-item">Keyboard shortcuts</button>
              <button className="settings-menu-item">Print</button>
              <div className="settings-menu-divider"></div>
              <button className="settings-menu-item">Send feedback</button>
              <button className="settings-menu-item">Help</button>
            </div>
          )}
        </div>
      </header>

      <div className="calendar-content">
        <aside className="calendar-sidebar">
          {renderMiniCalendar()}
          <div className="sidebar-section">
            <h3>Quick Actions</h3>
            <button className="sidebar-button" onClick={() => openAddModal()}>
              <span>➕</span> New Event
            </button>
            <button className="sidebar-button" onClick={navigateToday}>
              <span>📅</span> Go to Today
            </button>
          </div>
        </aside>

        <main className="calendar-main">
          {view === "month" && renderMonthView()}
          {view === "week" && renderWeekView()}
          {view === "day" && renderDayView()}
          {view === "agenda" && renderAgendaView()}
        </main>
      </div>

      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modalMode === "add" ? "Create Event" : "Edit Event"}</h2>
              <button className="modal-close" onClick={() => setModalOpen(false)}>×</button>
            </div>

            <div className="modal-body">
              {error && (
                <div className="error-message">
                  {error}
                  <button className="error-close" onClick={() => setError(null)}>×</button>
                </div>
              )}
              {loading && (
                <div className="loading-indicator">Saving...</div>
              )}
              <div className="form-group">
                <label>Title *</label>
            <input
              type="text"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  placeholder="Add title"
                  autoFocus
                  disabled={loading}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Start</label>
                  <input
                    type={eventForm.allDay ? "date" : "datetime-local"}
                    value={eventForm.start}
                    onChange={(e) => setEventForm({ ...eventForm, start: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>End</label>
                  <input
                    type={eventForm.allDay ? "date" : "datetime-local"}
                    value={eventForm.end}
                    onChange={(e) => setEventForm({ ...eventForm, end: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={eventForm.allDay}
                    onChange={(e) => setEventForm({ ...eventForm, allDay: e.target.checked })}
                  />
                  All day
                </label>
              </div>

              <div className="form-group">
                <label>Description</label>
            <textarea
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  placeholder="Add description"
                  rows={4}
                />
              </div>

              <div className="form-group">
                <label>Color</label>
                <div className="color-picker">
                  {EVENT_COLORS.map((color) => (
                    <button
                      key={color.value}
                      className={`color-option ${eventForm.color === color.value ? "selected" : ""}`}
                      style={{ backgroundColor: color.value }}
                      onClick={() => setEventForm({ ...eventForm, color: color.value })}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Notification reminder (minutes before event starts)</label>
                <input
                  type="number"
                  min="0"
                  value={eventForm.reminderMinutesBefore}
                  onChange={(e) => setEventForm({ ...eventForm, reminderMinutesBefore: e.target.value })}
                  placeholder="e.g. 10 (leave empty for no reminder)"
                />
              </div>
            </div>

            <div className="modal-footer">
              {modalMode === "edit" && (
                <button className="delete-button" onClick={handleDelete}>
                  Delete
                </button>
              )}
              <div className="modal-actions">
                <button className="cancel-button" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button className="save-button" onClick={handleSave} disabled={loading}>
                  {modalMode === "add" ? "Create" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}