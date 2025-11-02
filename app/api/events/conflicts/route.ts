import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

// Check for overlapping events (conflict detection)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { start, end, excludeEventId } = body;

    if (!start || !end) {
      return NextResponse.json(
        { error: 'start and end dates are required' },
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

    // Find overlapping events
    const whereClause: any = {
      AND: [
        { start: { lt: endDate } },
        { end: { gt: startDate } },
      ],
    };

    // Exclude specific event if provided (useful for edit operations)
    if (excludeEventId) {
      whereClause.AND.push({ id: { not: excludeEventId } });
    }

    const conflicts = await prisma.event.findMany({
      where: whereClause,
      select: {
        id: true,
        title: true,
        start: true,
        end: true,
        color: true,
      },
      orderBy: { start: 'asc' },
    });

    return NextResponse.json({
      hasConflicts: conflicts.length > 0,
      conflicts,
      count: conflicts.length,
    });
  } catch (err) {
    console.error('Error checking conflicts:', err);
    return NextResponse.json(
      { error: 'Failed to check conflicts. Please try again.' },
      { status: 500 }
    );
  }
}

