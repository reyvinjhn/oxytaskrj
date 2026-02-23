const tasks = [
    "Post in X",
    "Post in Fetlife",
    "Post in Youtube Shorts",
    "Post in Bluesky",
    "Post Podcast",
    "Generate AI pic in FAL",
    "Generate pics in Venice",
    "Message in Discord",
    "Engage in Reddit",
    "Find collaborators"
];

const podcastLinks = [
    "https://www.adameve.com",
    "https://www.lovehoney.com",
    "https://www.pinkcherry.com",
    "https://www.babeland.com",
    "https://www.bellesa.co"
];

const podcastTexts = [
    "1. Only Oxy-Shop",
    "2. Only Competitor",
    "3. Oxy-Shop and Competitor",
    "4. Only Competitor",
    "5. Oxy-Shop and Competitor",
    "6. Oxy-Shop and Competitor",
    "7. Oxy-Shop and Competitor",
    "8. Oxy-Shop and Competitor",
    "9. Oxy-Shop and Competitor",
    "10. Oxy-Shop and Competitor"
];

// Replace this URL with your deployed Google Apps Script Web App URL
const BACKEND_URL = "https://script.google.com/macros/s/AKfycbwgEvGXIj5OuEFFBg5QenO2AlFZg9CCanm7CM44dS4IoRqteCVm9aJotikqN1G4Cyd3oA/exec";

const checklistEl = document.getElementById('checklist');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');
const dateDisplay = document.getElementById('date-display');
const syncIndicator = document.getElementById('sync-indicator');

const previousDaySection = document.getElementById('previous-day-section');
const previousDayToggle = document.getElementById('previous-day-toggle');
const previousDayChecklist = document.getElementById('previous-day-checklist');
const previousDayTitle = document.getElementById('previous-day-title');
const previousDayChevron = document.getElementById('previous-day-chevron');

if (previousDayToggle) {
    previousDayToggle.addEventListener('click', () => {
        const isVisible = previousDayChecklist.style.display === 'flex';
        if (isVisible) {
            previousDayChecklist.style.display = 'none';
            previousDayChevron.style.transform = 'rotate(0deg)';
        } else {
            previousDayChecklist.style.display = 'flex';
            previousDayChevron.style.transform = 'rotate(180deg)';
        }
    });
}

let syncRequestCount = 0;

function showSyncing(isSaving = false) {
    syncRequestCount++;
    if (syncIndicator) {
        syncIndicator.style.display = 'flex';
        syncIndicator.querySelector('.sync-text').textContent = isSaving ? 'Saving...' : 'Syncing...';
    }
}

function hideSyncing() {
    syncRequestCount = Math.max(0, syncRequestCount - 1);
    if (syncRequestCount === 0 && syncIndicator) {
        syncIndicator.style.display = 'none';
    }
}

// Obtains the local date formatted as YYYY-MM-DD
function getLocalISODate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Formats a YYYY-MM-DD string as an aesthetic readable date
function formatDate(dateString) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const date = new Date(dateString + 'T00:00:00'); // enforce local timezone interpretation
    return date.toLocaleDateString(undefined, options);
}

function loadState() {
    const stored = localStorage.getItem('dailyChecklistState');
    if (stored) {
        let parsed = JSON.parse(stored);
        if (typeof parsed.linkIndex === 'undefined') {
            parsed.linkIndex = 0;
        }
        if (typeof parsed.textIndex === 'undefined') {
            parsed.textIndex = 0;
        }
        return parsed;
    }
    return {
        lastDate: getLocalISODate(),
        completed: Array(tasks.length).fill(false),
        linkIndex: 0,
        textIndex: 0
    };
}

function saveState(state) {
    localStorage.setItem('dailyChecklistState', JSON.stringify(state));
}

function initialize() {
    let state = loadState();
    const today = getLocalISODate();

    if (state.lastDate !== today) {
        state = {
            lastDate: today,
            completed: Array(tasks.length).fill(false),
            linkIndex: state.linkIndex || 0,
            textIndex: state.textIndex || 0,
            previousDay: {
                date: state.lastDate,
                completed: state.completed
            }
        };
        saveState(state);
    }

    dateDisplay.textContent = formatDate(today);

    // Attempt to sync both indexes and checklist state from the cloud, then render
    Promise.all([
        syncIndexFromCloud('podcastLinkIndex', 'linkIndex'),
        syncIndexFromCloud('podcastTextIndex', 'textIndex'),
        syncChecklistStateFromCloud()
    ]).then(() => {
        const finalState = loadState();
        renderTasks(finalState);
        renderPreviousDayTasks(finalState);
        updateProgress(finalState);
    });
}

// Fetch the checklist completion state from the cloud
async function syncChecklistStateFromCloud() {
    if (BACKEND_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") return;

    showSyncing();
    try {
        const response = await fetch(`${BACKEND_URL}?action=getState`);
        const data = await response.json();

        if (data && data.state) {
            let state = loadState();

            // Only overwrite if the cloud state is for today
            if (data.state.lastDate === state.lastDate) {
                state.completed = data.state.completed;
                if (data.state.previousDay) state.previousDay = data.state.previousDay;
                saveState(state);
            } else if (data.state.lastDate && data.state.lastDate < state.lastDate) {
                if (!state.previousDay || data.state.lastDate > state.previousDay.date) {
                    state.previousDay = {
                        date: data.state.lastDate,
                        completed: data.state.completed
                    };
                    saveState(state);
                }
            }
        }
    } catch (error) {
        console.error('Failed to sync checklist state from cloud:', error);
    } finally {
        hideSyncing();
    }
}

// Save the checklist completion state to the cloud
async function saveChecklistStateToCloud(state) {
    if (BACKEND_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") return;

    showSyncing(true);
    try {
        await fetch(BACKEND_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'setState',
                state: {
                    lastDate: state.lastDate,
                    completed: state.completed,
                    previousDay: state.previousDay
                }
            })
        });
    } catch (error) {
        console.error('Failed to save checklist state to cloud:', error);
    } finally {
        hideSyncing();
    }
}

// Fetch the latest index from the cloud for a specific key
async function syncIndexFromCloud(cloudKey, stateKey) {
    if (BACKEND_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") return;

    showSyncing();
    try {
        const response = await fetch(`${BACKEND_URL}?action=getIndex&key=${cloudKey}`);
        const data = await response.json();

        if (data && typeof data.index === 'number') {
            let state = loadState();
            state[stateKey] = data.index;
            saveState(state);
        }
    } catch (error) {
        console.error(`Failed to sync ${cloudKey} from cloud:`, error);
    } finally {
        hideSyncing();
    }
}

// Save the latest index to the cloud for a specific key
async function saveIndexToCloud(cloudKey, index) {
    if (BACKEND_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") return;

    showSyncing(true);
    try {
        await fetch(BACKEND_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'setIndex',
                key: cloudKey,
                index: index
            })
        });
    } catch (error) {
        console.error(`Failed to save ${cloudKey} to cloud:`, error);
    } finally {
        hideSyncing();
    }
}

function renderTasks(state) {
    checklistEl.innerHTML = '';

    tasks.forEach((task, index) => {
        const isCompleted = state.completed[index];

        const taskItem = document.createElement('div');
        taskItem.className = `task-item ${isCompleted ? 'completed' : ''}`;

        let extraContent = '';
        if (task === "Post Podcast") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px;">
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <button class="generate-link-btn" onclick="generatePodcastText(event)">Get Text</button>
                        <button class="generate-link-btn" onclick="generatePodcastLink(event)">Get Link</button>
                    </div>
                    <div id="podcast-text-display" style="display: none; font-size: 0.9rem; color: var(--text-primary); font-weight: 500;"></div>
                    <div id="podcast-link-display" style="display: none; font-size: 0.9rem;"></div>
                </div>
            `;
        } else if (task === "Post in X") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://x.com/home', '_blank'); event.stopPropagation();">Open X</button>
            `;
        } else if (task === "Post in Fetlife") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://fetlife.com/home', '_blank'); event.stopPropagation();">Open Fetlife</button>
            `;
        } else if (task === "Post in Bluesky") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://bsky.app/', '_blank'); event.stopPropagation();">Open Bluesky</button>
            `;
        } else if (task === "Post in Youtube Shorts") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://www.youtube.com/', '_blank'); event.stopPropagation();">Open YouTube</button>
            `;
        } else if (task === "Engage in Reddit") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <div style="display: flex; gap: 8px;">
                    <button class="generate-link-btn" onclick="window.open('https://chatgpt.com/share/6998b6b4-d3d4-8005-97be-52f262bb810c', 'ChatGPT', 'width=600,height=800,left=100,top=100'); event.stopPropagation();">Open ChatGPT</button>
                    <button class="generate-link-btn" onclick="window.open('https://www.reddit.com/', '_blank'); event.stopPropagation();">Open Reddit</button>
                </div>
            `;
        } else if (task === "Generate AI pic in FAL") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://fal.ai/dashboard', '_blank'); event.stopPropagation();">Open FAL</button>
            `;
        } else if (task === "Generate pics in Venice") {
            extraContent = `
                <div style="flex-grow: 1;"></div>
                <button class="generate-link-btn" onclick="window.open('https://venice.ai/chat', '_blank'); event.stopPropagation();">Open Venice</button>
            `;
        }

        taskItem.innerHTML = `
            <div class="checkbox">
                <svg viewBox="0 0 24 24">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </div>
            <span class="task-text">${task}</span>
            ${extraContent}
        `;

        taskItem.addEventListener('click', (e) => {
            // Prevent toggling if clicking the displayed link
            if (e.target.tagName.toLowerCase() === 'a') return;
            toggleTask(index);
        });

        checklistEl.appendChild(taskItem);
    });
}

function renderPreviousDayTasks(state) {
    if (!state.previousDay || !previousDaySection || !previousDayChecklist || !previousDayTitle) {
        if (previousDaySection) previousDaySection.style.display = 'none';
        return;
    }

    previousDaySection.style.display = 'block';
    const relativeDate = formatDate(state.previousDay.date);
    previousDayTitle.textContent = `Previous Day (${relativeDate})`;

    previousDayChecklist.innerHTML = '';

    tasks.forEach((task, index) => {
        const isCompleted = state.previousDay.completed[index];

        const taskItem = document.createElement('div');
        taskItem.className = `task-item ${isCompleted ? 'completed' : ''}`;

        taskItem.innerHTML = `
            <div class="checkbox">
                <svg viewBox="0 0 24 24">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </div>
            <span class="task-text">${task}</span>
            <div style="flex-grow: 1;"></div>
        `;

        previousDayChecklist.appendChild(taskItem);
    });
}

// Global function to be called from inline onclick
window.generatePodcastLink = async function (event) {
    event.stopPropagation(); // prevent toggling the task completion
    let state = loadState();

    // Display loading state
    const displayEl = document.getElementById('podcast-link-display');
    const btn = event.target;
    const originalText = btn.textContent;
    btn.textContent = "Loading...";
    btn.disabled = true;

    // Sync from cloud first to ensure we have the absolute latest index
    await syncIndexFromCloud('podcastLinkIndex', 'linkIndex');
    state = loadState();

    // Get current link
    const link = podcastLinks[state.linkIndex];

    // Update index for next time
    const nextIndex = (state.linkIndex + 1) % podcastLinks.length;
    state.linkIndex = nextIndex;
    saveState(state);

    // Save to cloud in background
    saveIndexToCloud('podcastLinkIndex', nextIndex);

    // Restore button
    btn.textContent = originalText;
    btn.disabled = false;

    // Display link
    if (displayEl) {
        displayEl.innerHTML = `<a href="${link}" target="_blank" style="color: var(--accent); text-decoration: underline; font-weight: 500;">${link}</a>`;
        displayEl.style.display = 'block';
    }
}

// Global function to generate rotating text
window.generatePodcastText = async function (event) {
    event.stopPropagation();
    let state = loadState();

    const displayEl = document.getElementById('podcast-text-display');
    const btn = event.target;
    const originalText = btn.textContent;
    btn.textContent = "Loading...";
    btn.disabled = true;

    await syncIndexFromCloud('podcastTextIndex', 'textIndex');
    state = loadState();

    const text = podcastTexts[state.textIndex];

    const nextIndex = (state.textIndex + 1) % podcastTexts.length;
    state.textIndex = nextIndex;
    saveState(state);

    saveIndexToCloud('podcastTextIndex', nextIndex);

    btn.textContent = originalText;
    btn.disabled = false;

    if (displayEl) {
        displayEl.textContent = text;
        displayEl.style.display = 'block';
    }
}

function toggleTask(index) {
    const today = getLocalISODate();
    let state = loadState();

    // Safety check in case they kept the tab open overnight
    // If dates mismatch, reset and don't allow toggle execution on a stale day state
    if (state.lastDate !== today) {
        state = {
            lastDate: today,
            completed: Array(tasks.length).fill(false),
            linkIndex: state.linkIndex || 0,
            textIndex: state.textIndex || 0,
            previousDay: {
                date: state.lastDate,
                completed: state.completed
            }
        };
        saveState(state);
        dateDisplay.textContent = formatDate(today);
        renderTasks(state);
        renderPreviousDayTasks(state);
        updateProgress(state);
        return;
    }

    state.completed[index] = !state.completed[index];
    saveState(state);

    // Save state to cloud in background
    saveChecklistStateToCloud(state);

    // Update UI directly for seamless feel
    const items = checklistEl.querySelectorAll('.task-item');
    if (state.completed[index]) {
        items[index].classList.add('completed');
    } else {
        items[index].classList.remove('completed');
    }

    updateProgress(state);
}

function updateProgress(state) {
    const total = tasks.length;
    const completedCount = state.completed.filter(Boolean).length;
    const percentage = (completedCount / total) * 100;

    progressBar.style.width = `${percentage}%`;
    progressText.textContent = `${completedCount}/${total} Completed`;

    if (percentage === 100) {
        progressBar.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
        progressBar.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.5)';
    } else {
        progressBar.style.background = 'linear-gradient(90deg, #3b82f6, #60a5fa)';
        progressBar.style.boxShadow = '0 0 10px rgba(96, 165, 250, 0.5)';
    }
}

// Initial hydration
initialize();

// Poller to check if local date flips while the user ignores the tab
setInterval(() => {
    const today = getLocalISODate();
    let state = loadState();
    if (state.lastDate !== today) {
        initialize();
    }
}, 1000 * 60); // Check every minute
