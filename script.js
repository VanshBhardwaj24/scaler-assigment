const calendarContainer = document.getElementById("calendar");
const modal = document.getElementById("eventModal");
const modalTitle = document.getElementById("modalTitle");
const eventTitle = document.getElementById("eventTitle");
const eventDesc = document.getElementById("eventDesc");
const cancelBtn = document.getElementById("cancelBtn");
const saveBtn = document.getElementById("saveBtn");

let selectedDate = null;
let events = [];

// API base (adjust port if backend runs on different one)
const API_BASE = "http://localhost:3000/api/events";

async function fetchEvents() {
  const res = await fetch(API_BASE);
  events = await res.json();
  renderCalendar();
}

function renderCalendar() {
  calendarContainer.innerHTML = "";
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year, month, day);
    const cell = document.createElement("div");
    cell.className = "day-cell";
    cell.innerHTML = `<strong>${day}</strong>`;

    const dayEvents = events.filter(
      (e) => new Date(e.start).toDateString() === date.toDateString()
    );

    dayEvents.forEach((e) => {
      const el = document.createElement("div");
      el.className = "event";
      el.textContent = e.title;
      el.onclick = (ev) => {
        ev.stopPropagation();
        editEvent(e);
      };
      cell.appendChild(el);
    });

    cell.onclick = () => openModal(date);
    calendarContainer.appendChild(cell);
  }
}

function openModal(date) {
  selectedDate = date;
  modalTitle.textContent = `Add Event - ${date.toDateString()}`;
  eventTitle.value = "";
  eventDesc.value = "";
  modal.classList.remove("hidden");
}

function editEvent(event) {
  selectedDate = new Date(event.start);
  modalTitle.textContent = `Edit Event - ${selectedDate.toDateString()}`;
  eventTitle.value = event.title;
  eventDesc.value = event.description || "";
  modal.classList.remove("hidden");

  saveBtn.onclick = async () => {
    await fetch(API_BASE, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: event.id,
        title: eventTitle.value,
        description: eventDesc.value,
        start: event.start,
        end: event.end,
      }),
    });
    closeModal();
    fetchEvents();
  };
}

saveBtn.onclick = async () => {
  await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: eventTitle.value,
      description: eventDesc.value,
      start: selectedDate,
      end: selectedDate,
    }),
  });
  closeModal();
  fetchEvents();
};

cancelBtn.onclick = closeModal;
function closeModal() {
  modal.classList.add("hidden");
}

fetchEvents();
