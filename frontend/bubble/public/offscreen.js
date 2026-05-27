// offscreen.js - Runs in a background offscreen document to use SpeechRecognition

let recognition = null;

function setupRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  
  if (!SpeechRecognition) {
    chrome.runtime.sendMessage({ action: "SPEECH_ERROR", error: "not-supported" });
    return null;
  }

  const rec = new SpeechRecognition();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-US';

  rec.onstart = () => {
    chrome.runtime.sendMessage({ action: "SPEECH_START" });
  };

  rec.onresult = (event) => {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }

    chrome.runtime.sendMessage({
      action: "SPEECH_RESULT",
      interimTranscript,
      finalTranscript
    });
  };

  rec.onerror = (event) => {
    chrome.runtime.sendMessage({ action: "SPEECH_ERROR", error: event.error });
  };

  rec.onend = () => {
    chrome.runtime.sendMessage({ action: "SPEECH_END" });
  };

  return rec;
}

// Listen for commands from the side panel or background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target === "offscreen") {
    if (message.action === "START_LISTENING") {
      if (!recognition) {
        recognition = setupRecognition();
      }
      
      if (recognition) {
        try {
          recognition.start();
          sendResponse({ status: "started" });
        } catch (err) {
          console.warn("Speech recognition start error:", err);
          sendResponse({ status: "error", message: err.message });
        }
      } else {
        sendResponse({ status: "error", message: "Speech recognition not supported" });
      }
    } else if (message.action === "STOP_LISTENING") {
      if (recognition) {
        try {
          recognition.stop();
        } catch (err) {}
      }
      sendResponse({ status: "stopped" });
    }
  }
  return false;
});
