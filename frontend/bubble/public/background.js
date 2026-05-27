// background.js for Bubble AI Voice Assistant

// Open the side panel when the user clicks the extension's toolbar icon
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("Error setting panel behavior:", error));

  // Auto-inject content script into all currently open tabs so users
  // don't have to manually refresh each page after installing/reloading the extension.
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      if (
        tab.url &&
        !tab.url.startsWith("chrome://") &&
        !tab.url.startsWith("chrome-extension://") &&
        !tab.url.startsWith("edge://") &&
        !tab.url.startsWith("about:")
      ) {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"],
        }).catch((err) => {
          // Some tabs (e.g. PDF viewers) will reject injection — that's fine.
          console.warn(`Could not inject content.js into tab ${tab.id}:`, err.message);
        });
      }
    }
  });
});

// Listen for messages from the sidepanel React UI or Content Scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Background received message:", request);

  if (request.action === "OPEN_TAB") {
    chrome.tabs.create({ url: request.url }, (tab) => {
      sendResponse({ status: "success", tabId: tab.id });
    });
    return true; // Keep the message channel open for asynchronous response
  }

  if (request.action === "SEARCH") {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(request.query)}`;
    chrome.tabs.create({ url: searchUrl }, (tab) => {
      sendResponse({ status: "success", tabId: tab.id });
    });
    return true;
  }

  // Setup offscreen document for Speech Recognition
  if (request.action === "SETUP_OFFSCREEN") {
    setupOffscreenDocument().then(() => {
      sendResponse({ status: "success" });
    }).catch((err) => {
      console.error("Failed to setup offscreen document:", err);
      sendResponse({ status: "error", message: err.message });
    });
    return true;
  }

  // Force restart the offscreen document to refresh its permission state
  if (request.action === "RESTART_OFFSCREEN") {
    chrome.offscreen.closeDocument()
      .catch(() => {}) // Ignore errors if it doesn't exist
      .then(() => {
        // Wait 500ms to ensure the document is fully destroyed before recreating
        setTimeout(() => {
          setupOffscreenDocument()
            .then(() => sendResponse({ status: "success" }))
            .catch((err) => sendResponse({ status: "error", message: err.message }));
        }, 500);
      });
    return true;
  }

  // Inject content script on demand into a specific tab and retry the action
  if (request.action === "INJECT_AND_RETRY") {
    const { tabId, originalMessage } = request;
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ["content.js"],
    }).then(() => {
      // Wait a moment for script to initialize then resend
      setTimeout(() => {
        chrome.tabs.sendMessage(tabId, originalMessage, (response) => {
          sendResponse(response || { status: "retried" });
        });
      }, 300);
    }).catch((err) => {
      sendResponse({ status: "error", message: err.message });
    });
    return true;
  }

  return false;
});

// Helper function to manage offscreen document lifecycle
let creatingOffscreen; // A global promise to avoid race conditions
async function setupOffscreenDocument() {
  if (await chrome.offscreen.hasDocument()) {
    return;
  }
  
  if (creatingOffscreen) {
    await creatingOffscreen;
  } else {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['USER_MEDIA'],
      justification: 'Accessing microphone for Speech Recognition API'
    });
    await creatingOffscreen;
    creatingOffscreen = null;
  }
}
