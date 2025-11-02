# Vansh Calendar - Google Calendar Clone

A high-fidelity fullstack clone of Google Calendar built with Next.js, React, Prisma, and SQLite.

## 🚀 Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Setup database:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

3. **Run the app:**
   ```bash
   npm run dev
   ```

4. **Open browser:**
   Visit [http://localhost:3000](http://localhost:3000)

## ✨ Features

### Calendar Views
- **Month View**: Full month calendar grid
- **Week View**: 7-day week with hourly time slots
- **Day View**: Single day with hourly breakdown
- **Agenda View**: List of all upcoming events

### Event Management
- ✅ Create events with title, description, time, and color
- ✅ Edit existing events
- ✅ Delete events
- ✅ All-day event support
- ✅ Color-coded events (8 colors)
- ✅ Event reminders with browser notifications

### UI Features
- Google Calendar-style header with view switcher
- Sidebar with mini calendar
- Event modal for creating/editing
- Responsive design for mobile and desktop
- Smooth transitions and hover effects

## 🏗️ Architecture

### Frontend
- **Framework**: Next.js 14 with App Router
- **UI Library**: React 18
- **Styling**: Custom CSS with Google Calendar-inspired design
- **Date Handling**: date-fns library

### Backend
- **API Routes**: Next.js API routes (`/api/events`)
- **Database**: SQLite with Prisma ORM
- **Data Model**: Event schema with title, dates, colors, reminders

### File Structure
```
app/
  ├── page.tsx          # Main calendar component
  ├── api/
  │   └── events/       # REST API endpoints
  ├── layout.tsx        # Root layout
  └── globals.css       # Global styles
lib/
  └── prisma.ts         # Database client
prisma/
  └── schema.prisma     # Database schema
style.css               # Calendar styles
```

## 📡 API Endpoints

### GET `/api/events?start={ISO}&end={ISO}`
Fetches events in a date range.

### POST `/api/events`
Creates a new event.

### PATCH `/api/events/[id]`
Updates an existing event.

### DELETE `/api/events/[id]`
Deletes an event.

## 🎯 Business Logic & Edge Cases

### Event Overlapping
Events can overlap - each event is displayed independently. The calendar handles multiple events per day gracefully.

### Date Range Queries
The API uses date range queries to efficiently fetch only relevant events for the current view.

### All-Day Events
All-day events span from start of day (00:00) to end of day (23:59:59).

### Reminders
- Reminders check every minute
- Browser notifications fire X minutes before event start
- Requires notification permission

### Timezone Handling
Currently uses browser's local timezone. All dates stored in ISO format.

## 🎨 UI/UX Implementation

### Animations
- Smooth hover effects on calendar cells
- Modal fade-in/out transitions
- Button hover states
- Event highlight on selection

### Interactions
- Click date to create event
- Click event to edit
- Click outside to close modals
- Keyboard navigation support

### Responsive Design
- Desktop: Full sidebar and calendar
- Mobile: Simplified layout, stackable elements
- Breakpoints at 1024px and 768px

## 🛠️ Technologies

- **Next.js 14** - React framework with API routes
- **React 18** - UI library
- **Prisma** - Type-safe database ORM
- **SQLite** - Lightweight database
- **date-fns** - Date utilities
- **TypeScript** - Type safety

## 📝 Key Implementation Details

### State Management
- React `useState` for component state
- Events fetched on view/date change
- Optimistic UI updates for instant feedback

### Data Flow
1. User action (click, edit, etc.)
2. Update local state immediately (optimistic)
3. Send API request
4. Update with server response
5. Refresh calendar view

### Calendar Rendering
- Month view: 7x6 grid (42 days including adjacent months)
- Week view: 7 columns with 24-hour time slots
- Day view: Single column with hourly slots
- Events positioned based on start/end time

## 🔮 Future Enhancements

- Recurring events (schema supports it)
- Drag and drop to reschedule
- Event search and filtering
- Multiple calendars
- Event sharing/invites
- Export to iCal format

## 👥 Authors

- Repository shared with:
  - https://github.com/Naman-Bhalla/
  - https://github.com/raun/

## 📄 License

Educational project for assessment purposes.

## Notes

This model is working alike clone of google calendar further imporvement may be done as needed.