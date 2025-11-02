import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

// Bulk operations for events
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { operation, ids, data } = body;

    if (!operation || !ids || !Array.isArray(ids)) {
      return NextResponse.json(
        { error: 'operation and ids array are required' },
        { status: 400 }
      );
    }

    switch (operation) {
      case 'delete':
        // Bulk delete
        const deleteResult = await prisma.event.deleteMany({
          where: {
            id: { in: ids },
          },
        });

        return NextResponse.json({
          success: true,
          deleted: deleteResult.count,
          message: `Successfully deleted ${deleteResult.count} event(s)`,
        });

      case 'update':
        // Bulk update
        if (!data) {
          return NextResponse.json(
            { error: 'data is required for update operation' },
            { status: 400 }
          );
        }

        const updateData: any = {};
        if (data.color !== undefined) updateData.color = data.color;
        if (data.allDay !== undefined) updateData.allDay = data.allDay;
        if (data.reminderMinutesBefore !== undefined) {
          updateData.reminderMinutesBefore = data.reminderMinutesBefore;
        }

        const updateResult = await prisma.event.updateMany({
          where: {
            id: { in: ids },
          },
          data: updateData,
        });

        return NextResponse.json({
          success: true,
          updated: updateResult.count,
          message: `Successfully updated ${updateResult.count} event(s)`,
        });

      default:
        return NextResponse.json(
          { error: 'Invalid operation. Supported: delete, update' },
          { status: 400 }
        );
    }
  } catch (err) {
    console.error('Error in bulk operation:', err);
    return NextResponse.json(
      { error: 'Failed to perform bulk operation. Please try again.' },
      { status: 500 }
    );
  }
}

