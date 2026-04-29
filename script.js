// Name used to save data in browser local storage
const STORAGE_KEY = "studyflow-data-v1";

// 25 minutes in seconds for the Pomodoro timer
const POMODORO_SECONDS = 25 * 60;

// Default data when the app starts for the first time
const defaultState = {
    tasks: [],
    notes: "",
    focusMinutes: 0,
    streak: 4,
};

// Load saved data from browser storage
let state = loadState();

// Start timer from 25 minutes
let timerSeconds = POMODORO_SECONDS;

// This will store the running timer
let timerInterval = null;

// Getting all needed HTML elements
const taskForm = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const priorityFilter = document.getElementById("priorityFilter");
const notesArea = document.getElementById("notesArea");
const timerDisplay = document.getElementById("timerDisplay");
const startTimerButton = document.getElementById("startTimer");
const resetTimerButton = document.getElementById("resetTimer");
const exportButton = document.getElementById("exportButton");
const seedButton = document.getElementById("seedButton");
const template = document.getElementById("taskCardTemplate");

// Adding events so buttons and inputs work
taskForm.addEventListener("submit", handleSubmit);
searchInput.addEventListener("input", renderTasks);
statusFilter.addEventListener("change", renderTasks);
priorityFilter.addEventListener("change", renderTasks);
notesArea.addEventListener("input", handleNotesInput);
startTimerButton.addEventListener("click", toggleTimer);
resetTimerButton.addEventListener("click", resetTimer);
exportButton.addEventListener("click", exportData);
seedButton.addEventListener("click", loadDemoData);

// Run the app when page opens
renderApp();

// Function to load saved data from local storage
function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);

  // If no saved data, return default data
    if (!raw) {
        return structuredClone(defaultState);
    }
    
    try {
    // Convert saved JSON string into JavaScript object
    return { ...structuredClone(defaultState), ...JSON.parse(raw) };
} catch (error) {
    console.error("Failed to parse stored data", error);
    
    // If error happens, use default data
    return structuredClone(defaultState);
    }
}

// Function to save current data in local storage
function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Function to add a new task when form is submitted
function handleSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData(taskForm);

  // Create a new task object
    const task = {
        id: crypto.randomUUID(),
        title: formData.get("title").toString().trim(),
        category: formData.get("category").toString(),
        priority: formData.get("priority").toString(),
        deadline: formData.get("deadline").toString(),
        description: formData.get("description").toString().trim(),
        status: "Pending",
        createdAt: new Date().toISOString(),
    };

// Stop if title or deadline is missing
if (!task.title || !task.deadline) {
    return;
}

// Add new task at the beginning of the list
    state.tasks.unshift(task);

  // Save and refresh screen
    saveState();
    taskForm.reset();
    renderApp();
}

// Function to save notes when user types
function handleNotesInput() {
    state.notes = notesArea.value;
    saveState();
}

// Main function to refresh all parts of app
function renderApp() {
    notesArea.value = state.notes;
    renderTasks(); 
    renderStats();
    renderTimer();
}

// Function to show tasks on screen
function renderTasks() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const statusValue = statusFilter.value;
    const priorityValue = priorityFilter.value;

    // Filter tasks based on search, status and priority
    const filteredTasks = state.tasks.filter((task) => {
        const matchesSearch =
        task.title.toLowerCase().includes(searchTerm) ||
        task.description.toLowerCase().includes(searchTerm) ||
        task.category.toLowerCase().includes(searchTerm);
        
        const matchesStatus = statusValue === "All" || task.status === statusValue;
        const matchesPriority =
        priorityValue === "All" || task.priority === priorityValue;
        return matchesSearch && matchesStatus && matchesPriority;
    });

    // Clear old task list before showing updated list
    taskList.innerHTML = "";

    // Show message if no task is found
    if (!filteredTasks.length) {
        taskList.innerHTML =
        '<div class="empty-state">No tasks found. Add your first task or change the filters.</div>';
        return;
    }

    // Show each task one by one
    filteredTasks.forEach((task) => {
        const fragment = template.content.cloneNode(true);
        const card = fragment.querySelector(".task-card");
        const title = fragment.querySelector(".task-title");
        const meta = fragment.querySelector(".task-meta");
        const priority = fragment.querySelector(".task-priority");
        const description = fragment.querySelector(".task-description");
        const completeButton = fragment.querySelector(".complete-btn");
        const deleteButton = fragment.querySelector(".delete-btn");

    // Put task data into HTML
    title.textContent = task.title;
    meta.textContent = `${task.category} | Due ${formatDate(task.deadline)} | ${task.status}`;
    description.textContent = task.description || "No description added.";
    priority.textContent = task.priority;
    priority.classList.add(`priority-${task.priority.toLowerCase()}`);

    // Change button text if task is already completed
    if (task.status === "Completed") {
        card.classList.add("completed");
        completeButton.textContent = "Mark Pending";
    } else {
        completeButton.textContent = "Mark Complete";
    }

    // Button actions
    completeButton.addEventListener("click", () => toggleTaskStatus(task.id));
    deleteButton.addEventListener("click", () => deleteTask(task.id));
    
    // Add task card to screen
    taskList.appendChild(fragment);
});
}

// Function to update stats numbers
function renderStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((task) => task.status === "Completed").length;
    const dueSoon = state.tasks.filter((task) => isDueSoon(task.deadline, task.status)).length;
    
    document.getElementById("totalTasks").textContent = total;
    document.getElementById("completedTasks").textContent = completed;
    document.getElementById("dueSoonTasks").textContent = dueSoon;
    document.getElementById("focusMinutes").textContent = state.focusMinutes;
    document.getElementById("heroCompleted").textContent = completed;
    document.getElementById("heroStreak").textContent = `${state.streak} Days`;
}

// Function to change task status between Pending and Completed
function toggleTaskStatus(taskId) {
    state.tasks = state.tasks.map((task) => {
        if (task.id !== taskId) {
            return task;    }

    return {
        ...task,
        status: task.status === "Completed" ? "Pending" : "Completed",
    };
});
saveState();
renderApp();
}

// Function to delete a task
function deleteTask(taskId) {
    state.tasks = state.tasks.filter((task) => task.id !== taskId);
    saveState();
    renderApp();
}

// Function to start or pause the timer
function toggleTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
        startTimerButton.textContent = "Start";
        return;
    }
    startTimerButton.textContent = "Pause";
    timerInterval = setInterval(() => {
        timerSeconds -= 1;
        renderTimer();

    // When timer becomes 0
    if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        timerSeconds = POMODORO_SECONDS;

    // Add 25 focus minutes and increase streak
    state.focusMinutes += 25;
    state.streak += 1;
    saveState();
    renderApp();
    alert("Great work! You completed a focus session.");
    startTimerButton.textContent = "Start";
}
}, 1000);
}

// Function to reset timer back to 25 minutes
function resetTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = POMODORO_SECONDS;
    startTimerButton.textContent = "Start";
    renderTimer();
}

// Function to show timer in mm:ss format
function renderTimer() {
    const minutes = Math.floor(timerSeconds / 60)
    .toString()
    .padStart(2, "0");
    const seconds = (timerSeconds % 60).toString().padStart(2, "0");
    timerDisplay.textContent = `${minutes}:${seconds}`;
}

// Function to download app data as JSON file
function exportData() {
    const file = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
});
const url = URL.createObjectURL(file);
const link = document.createElement("a");
link.href = url;
link.download = "studyflow-data.json";
link.click();
URL.revokeObjectURL(url);
}

// Function to load sample demo data
function loadDemoData() {
    state = {
        notes:
        "Prepare GitHub README.\nAdd project screenshots.\nPractice JavaScript interview questions.",
        focusMinutes: 125,
        streak: 6,
        tasks: [
            {
                id: crypto.randomUUID(),
                title: "Build portfolio landing page",
                category: "Coding",
                priority: "High",
                deadline: getFutureDate(2),
                description: "Complete homepage, skills section, and contact form.",
                status: "Pending",
                createdAt: new Date().toISOString(),
            },
            {
                id: crypto.randomUUID(),
                title: "Database management assignment",
                category: "Assignment",
                priority: "Medium",
                deadline: getFutureDate(1),
                description: "Write SQL queries and prepare normalization examples.",
                status: "Pending",
                createdAt: new Date().toISOString(),
            },
            {
                id: crypto.randomUUID(),
                title: "Practice DSA arrays problems",
                category: "Exam Prep",
                priority: "Low",
                deadline: getFutureDate(4),
                description: "Solve at least five array questions with time complexity notes.",
                status: "Completed",
                createdAt: new Date().toISOString(),
            },
        ],
    };
    
    saveState();
    renderApp();
}

// Function to check if deadline is within 2 days
function isDueSoon(deadline, status) {
    if (status === "Completed") {
        return false;
    }
    const today = new Date();
    const dueDate = new Date(deadline);
    const diffTime = dueDate.setHours(0, 0, 0, 0) - today.setHours(0, 0, 0, 0);
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 2;
}

// Function to change date into readable format
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
});
}

// Function to get a future date for demo tasks
function getFutureDate(daysAhead) {
    const date = new Date();
    date.setDate(date.getDate() + daysAhead);
    return date.toISOString().split("T")[0];
}
