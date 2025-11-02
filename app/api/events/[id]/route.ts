import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

// GET single event by ID
export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const event = await prisma.event.findUnique({
      where: { id },
    });

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(event);
  } catch (err) {
    console.error('Error fetching event:', err);
    return NextResponse.json(
      { error: 'Failed to fetch event. Please try again.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const body = await request.json();

    // Check if event exists
    const existingEvent = await prisma.event.findUnique({
      where: { id },
    });

    if (!existingEvent) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    // Check for overlap conflicts
    if (body.start || body.end) {
      const startDate = body.start ? new Date(body.start) : new Date(existingEvent.start);
      const endDate = body.end ? new Date(body.end) : new Date(existingEvent.end);

      // Check for overlapping events (excluding current event)
      const overlappingEvents = await prisma.event.findMany({
        where: {
          AND: [
            { id: { not: id } }, // Exclude current event
            { start: { lt: endDate } },
            { end: { gt: startDate } },
          ],
        },
      });

      // Note: We allow overlaps but return a warning
      if (overlappingEvents.length > 0) {
        // Still allow the update, but could add a flag for conflict detection
      }
    }

    // Validate and prepare update data
    const updateData: any = {};

    if (body.title !== undefined) {
      if (!body.title || typeof body.title !== 'string' || body.title.trim().length === 0) {
        return NextResponse.json(
          { error: 'Title must be a non-empty string' },
          { status: 400 }
        );
      }
      updateData.title = body.title.trim();
    }

    if (body.start !== undefined || body.end !== undefined) {
      const startDate = body.start ? new Date(body.start) : new Date(existingEvent.start);
      const endDate = body.end ? new Date(body.end) : new Date(existingEvent.end);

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

      if (body.start !== undefined) updateData.start = startDate;
      if (body.end !== undefined) updateData.end = endDate;
    }

    if (body.allDay !== undefined) {
      updateData.allDay = !!body.allDay;
    }

    if (body.description !== undefined) {
      updateData.description = body.description?.trim() || null;
    }

    if (body.color !== undefined) {
      updateData.color = body.color || null;
    }

    if (body.recurrenceRule !== undefined) {
      updateData.recurrenceRule = body.recurrenceRule || null;
    }

    if (body.reminderMinutesBefore !== undefined) {
      if (body.reminderMinutesBefore === null || body.reminderMinutesBefore === '') {
        updateData.reminderMinutesBefore = null;
      } else {
        const reminderNum = Number(body.reminderMinutesBefore);
        if (isNaN(reminderNum) || reminderNum < 0) {
          return NextResponse.json(
            { error: 'Reminder minutes must be a non-negative number' },
            { status: 400 }
          );
        }
        updateData.reminderMinutesBefore = reminderNum;
      }
    }

    const updated = await prisma.event.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error('Error updating event:', err);
    if (err.code === 'P2025') {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to update event. Please try again.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;

    // Check if event exists
    const existingEvent = await prisma.event.findUnique({
      where: { id },
    });

    if (!existingEvent) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    await prisma.event.delete({ where: { id } });
    
    return NextResponse.json({ success: true, message: 'Event deleted successfully' });
  } catch (err: any) {
    console.error('Error deleting event:', err);
    if (err.code === 'P2025') {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to delete event. Please try again.' },
      { status: 500 }
    );
  }
}
