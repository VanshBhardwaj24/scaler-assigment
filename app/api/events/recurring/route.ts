import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { addDays, addWeeks, addMonths, addYears } from 'date-fns';

// Expand recurring events into instances
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { eventId, start, end } = body;

    if (!eventId || !start || !end) {
      return NextResponse.json(
        { error: 'eventId, start, and end are required' },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    if (!event.recurrenceRule) {
      return NextResponse.json(
        { error: 'Event does not have a recurrence rule' },
        { status: 400 }
      );
    }

    const startDate = new Date(start);
    const endDate = new Date(end);
    const instances: any[] = [];

    // Parse recurrence rule (simplified - supports DAILY, WEEKLY, MONTHLY, YEARLY)
    // Format: "FREQ=DAILY|WEEKLY|MONTHLY|YEARLY;INTERVAL=1;COUNT=10"
    const rule = event.recurrenceRule.toUpperCase();
    let currentDate = new Date(event.start);
    const eventDuration = new Date(event.end).getTime() - new Date(event.start).getTime();
    let count = 0;
    const maxInstances = 365; // Safety limit

    // Parse interval (default 1)
    const intervalMatch = rule.match(/INTERVAL=(\d+)/);
    const interval = intervalMatch ? parseInt(intervalMatch[1]) : 1;

    // Parse count limit
    const countMatch = rule.match(/COUNT=(\d+)/);
    const maxCount = countMatch ? parseInt(countMatch[1]) : maxInstances;

    while (currentDate <= endDate && count < maxCount && count < maxInstances) {
      if (currentDate >= startDate) {
        const instanceEnd = new Date(currentDate.getTime() + eventDuration);
        instances.push({
          id: `${event.id}-${count}`,
          title: event.title,
          description: event.description,
          start: currentDate.toISOString(),
          end: instanceEnd.toISOString(),
          allDay: event.allDay,
          color: event.color,
          reminderMinutesBefore: event.reminderMinutesBefore,
          originalEventId: event.id,
        });
      }

      // Increment based on frequency
      if (rule.includes('DAILY')) {
        currentDate = addDays(currentDate, interval);
      } else if (rule.includes('WEEKLY')) {
        currentDate = addWeeks(currentDate, interval);
      } else if (rule.includes('MONTHLY')) {
        currentDate = addMonths(currentDate, interval);
      } else if (rule.includes('YEARLY')) {
        currentDate = addYears(currentDate, interval);
      } else {
        // Default to daily
        currentDate = addDays(currentDate, interval);
      }

      count++;
    }

    return NextResponse.json({
      instances,
      count: instances.length,
      originalEvent: {
        id: event.id,
        title: event.title,
        recurrenceRule: event.recurrenceRule,
      },
    });
  } catch (err) {
    console.error('Error expanding recurring events:', err);
    return NextResponse.json(
      { error: 'Failed to expand recurring events. Please try again.' },
      { status: 500 }
    );
  }
}

