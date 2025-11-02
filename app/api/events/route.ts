import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const start = url.searchParams.get('start');
    const end = url.searchParams.get('end');

    if (!start || !end) {
      return NextResponse.json(
        { error: 'start and end query params are required' },
        { status: 400 }
      );
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format. Use ISO 8601 format' },
        { status: 400 }
      );
    }

    if (startDate > endDate) {
      return NextResponse.json(
        { error: 'start date must be before end date' },
        { status: 400 }
      );
    }

    const events = await prisma.event.findMany({
      where: {
        AND: [
          { start: { lte: endDate } },
          { end: { gte: startDate } },
        ],
      },
      orderBy: { start: 'asc' },
    });

    // Expand recurring events if requested
    const expandRecurring = url.searchParams.get('expandRecurring') === 'true';
    let allEvents = events;

    if (expandRecurring) {
      const recurringEvents = events.filter(e => e.recurrenceRule);
      const expandedInstances: any[] = [];

      // Simple expansion for demo (full implementation would use a proper RRULE parser)
      for (const event of recurringEvents) {
        if (event.recurrenceRule?.includes('DAILY')) {
          let currentDate = new Date(event.start);
          let count = 0;
          while (currentDate <= endDate && count < 30) {
            const instanceEnd = new Date(currentDate.getTime() + (new Date(event.end).getTime() - new Date(event.start).getTime()));
            if (currentDate >= startDate) {
              expandedInstances.push({
                ...event,
                id: `${event.id}-${count}`,
                start: currentDate.toISOString(),
                end: instanceEnd.toISOString(),
                isRecurringInstance: true,
                originalEventId: event.id,
              });
            }
            currentDate = new Date(currentDate);
            currentDate.setDate(currentDate.getDate() + 1);
            count++;
          }
        }
      }

      allEvents = [...events.filter(e => !e.recurrenceRule), ...expandedInstances];
      allEvents.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    }

    return NextResponse.json(allEvents, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err) {
    console.error('Error fetching events:', err);
    return NextResponse.json(
      { error: 'Failed to fetch events. Please try again.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, start, end, allDay, description, color, recurrenceRule, reminderMinutesBefore } = body;

    // Validation
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return NextResponse.json(
        { error: 'Title is required and must be a non-empty string' },
        { status: 400 }
      );
    }

    if (!start || !end) {
      return NextResponse.json(
        { error: 'Start and end dates are required' },
        { status: 400 }
      );
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format. Use ISO 8601 format' },
        { status: 400 }
      );
    }

    if (endDate <= startDate) {
      return NextResponse.json(
        { error: 'End date must be after start date' },
        { status: 400 }
      );
    }

    // Check for overlap conflicts (optional - can be disabled by passing skipConflictCheck)
    const skipConflictCheck = body.skipConflictCheck === true;
    if (!skipConflictCheck && !body.allDay) {
      const conflicts = await prisma.event.findMany({
        where: {
          AND: [
            { start: { lt: endDate } },
            { end: { gt: startDate } },
          ],
        },
        select: {
          id: true,
          title: true,
          start: true,
          end: true,
        },
      });

      // Note: We allow overlaps but could warn or block based on business rules
      // For now, we allow overlaps (like Google Calendar does)
    }

    // Validate reminder
    let reminderValue: number | null = null;
    if (reminderMinutesBefore !== undefined && reminderMinutesBefore !== null && reminderMinutesBefore !== '') {
      const reminderNum = Number(reminderMinutesBefore);
      if (isNaN(reminderNum) || reminderNum < 0) {
        return NextResponse.json(
          { error: 'Reminder minutes must be a non-negative number' },
          { status: 400 }
        );
      }
      reminderValue = reminderNum;
    }

    const created = await prisma.event.create({
      data: {
        title: title.trim(),
        start: startDate,
        end: endDate,
        allDay: !!allDay,
        description: description?.trim() || null,
        color: color || null,
        recurrenceRule: recurrenceRule || null,
        reminderMinutesBefore: reminderValue,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error('Error creating event:', err);
    return NextResponse.json(
      { error: 'Failed to create event. Please try again.' },
      { status: 500 }
    );
  }
}
