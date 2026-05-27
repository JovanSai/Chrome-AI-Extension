import { useState, useEffect, useRef } from 'react';
import './App.css';

// SVG Icons inlined for reliability and zero external asset dependencies
const MicIcon = () => (
  <svg className="mic-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
  </svg>
);

const SendIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13"></line>
    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
  </svg>
);

const HistoryIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <polyline points="12 6 12 12 16 14"></polyline>
  </svg>
);

const LightbulbIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A7.5 7.5 0 0 0 3 8c0 1 .4 2.5 1.5 3.5.7.8 1.3 1.5 1.5 2.5"></path>
    <line x1="9" y1="18" x2="15" y2="18"></line>
    <line x1="10" y1="22" x2="14" y2="22"></line>
  </svg>
);

const ShieldIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
  </svg>
);

const Typewriter = ({ text, speed = 25 }) => {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    setDisplayedText("");
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText(text.slice(0, i + 1));
        i++;
      } else {
        clearInterval(timer);
      }
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed]);

  return <span>{displayedText}{displayedText.length < text.length ? '...' : ''}</span>;
};

function App() {
  const [transcript, setTranscript] = useState('');
  const [commandText, setCommandText] = useState('');
  const [isListening, setIsListening] = useState(false); // Indicates actual speech engine active state
  const [micSystemOn, setMicSystemOn] = useState(false); // Indicates Friday's system power toggle
  const [isFridayAwake, setIsFridayAwake] = useState(false); // Indicates Friday's responsive wake state
  const [status, setStatus] = useState('idle'); // idle, listening, processing, success, error
  const [statusMessage, setStatusMessage] = useState('Friday is offline.');
  const [logs, setLogs] = useState([]);
  const [aiReplyText, setAiReplyText] = useState('');
  
  // Settings/Permissions
  const [pageAccessEnabled, setPageAccessEnabled] = useState(true);
  const [speechFeedbackEnabled, setSpeechFeedbackEnabled] = useState(true);

  const recognitionRef = useRef(null);
  const inputRef = useRef(null);
  
  // Refs for Speech Listeners (prevents closing over old react state)
  const isFridayAwakeRef = useRef(false);
  const micSystemOnRef = useRef(false);

  const isExtensionEnv = typeof chrome !== 'undefined' && chrome.tabs;

  // Handle Chrome Extension Mic Permission workaround (auto-requests on this special page)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('request_mic') === 'true') {
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then((stream) => {
          stream.getTracks().forEach(track => track.stop());
          addLog("Microphone permission granted successfully!", true);
          speakFeedback("Microphone permission granted. You can close this tab now.");
          setStatus('success');
          setStatusMessage("Permission granted! You can close this tab.");
        })
        .catch((err) => {
          console.error("Microphone permission denied:", err);
          setStatus('error');
          setStatusMessage("Permission denied.");
          addLog("Microphone permission was denied.", false);
        });
    }
  }, []);

  // Clean speech transcripts by removing punctuation
  const cleanSpeechString = (str) => {
    return str
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, " ") // Replace punctuation with space
      .replace(/\s{2,}/g, " ") // Collapse spaces
      .trim()
      .toLowerCase();
  };

  // Main Speech Processor
  const processFridaySpeech = (rawPhrase) => {
    const phrase = cleanSpeechString(rawPhrase);
    console.log("Friday heard (cleaned):", phrase);
    
    if (!phrase) return;

    // Expanded triggers to be much more forgiving and smart
    const awakeWords = [
      'wake up friday', 'hello friday', 'hi friday', 'good morning friday', 'hey friday', 'arise friday',
      'wake up', 'arise', 'hello', 'hi', 'hey', 'friday'
    ];
    
    const sleepWords = [
      'sleep', 'go to sleep', 'shutdown', 'shut down', 'deactivate', 
      'sleep friday', 'shutdown friday', 'shut down friday', 'standby', 'turn off',
      'bye', 'bye friday', 'goodbye', 'goodbye friday'
    ];

    const wakeResponses = [
      "Friday online. What can I do for you, Boss?",
      "At your service Sir.",
      "I'm listening, Sir.",
      "Yes, Sir?",
      "Friday activated. How can I help you Sir?",
      "Online and ready Sir.",
      "I am here Sir."
    ];

    const sleepResponses = [
      "Going standby, Boss. Just call if you need me.",
      "Powering down to standby.",
      "I'll be here when you need me.",
      "Standing by.",
      "Going quiet."
    ];

    const getRandomResponse = (arr) => arr[Math.floor(Math.random() * arr.length)];

    // 1. If awake, check for sleep/shutdown commands
    if (isFridayAwakeRef.current) {
      const matchedSleep = sleepWords.some(word => phrase === word || phrase.endsWith(' ' + word) || phrase.startsWith(word + ' '));
      if (matchedSleep) {
        isFridayAwakeRef.current = false;
        setIsFridayAwake(false);
        setStatus('idle');
        setStatusMessage('Friday is standby. Say "Wake up Friday".');
        addLog("Friday entered standby mode.", true, true);
        speakFeedback(getRandomResponse(sleepResponses));
        setTranscript('');
        return;
      }

      // If the final transcript is itself a wake word, skip it as a command.
      // The interim result already handled the activation — don't also search Google for "hello".
      const isJustWakeWord = awakeWords.some(word => phrase === word);
      if (isJustWakeWord) {
        console.log("[Friday] Final phrase was a wake word — skipping as command:", phrase);
        setTranscript('');
        return;
      }
    }

    // 2. If sleeping/standby, check for wake words
    if (!isFridayAwakeRef.current) {
      const matchedWake = awakeWords.some(word => phrase === word || new RegExp('\\b' + word + '\\b', 'i').test(phrase));
      if (matchedWake) {
        isFridayAwakeRef.current = true;
        setIsFridayAwake(true);
        setStatus('success');
        setStatusMessage('Friday is active and listening!');
        addLog("Friday activated via wake word.", true, true);
        speakFeedback(getRandomResponse(wakeResponses));
        setTranscript('');
      }
      return;
    }

    // 3. Otherwise, if Friday is awake, run the command!
    handleCommandSubmit(phrase);
  };

  // Initialize Web Speech API for voice recognition directly in the side panel
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
        setStatus('listening');
        setStatusMessage(isFridayAwakeRef.current ? 'Friday is listening...' : 'Friday is standby...');
      };

      rec.onresult = (event) => {
        // Ignore microphone input if Friday is currently speaking
        // This prevents infinite loops where she hears her own voice!
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
          return;
        }

        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        console.log("[Friday] interim:", interimTranscript, "| final:", finalTranscript);

        if (interimTranscript) {
          setTranscript(interimTranscript);

          // Check wake words on INTERIM results too — don't wait for final.
          if (!isFridayAwakeRef.current) {
            const cleaned = cleanSpeechString(interimTranscript);
            const awakeWords = [
              'wake up friday', 'hello friday', 'hi friday', 'good morning friday',
              'hey friday', 'arise friday', 'wake up', 'arise', 'hello', 'hi', 'hey', 'friday'
            ];
            const matchedWake = awakeWords.some(word => cleaned === word || cleaned.includes(word));
            if (matchedWake) {
              console.log("[Friday] Wake word detected on interim:", cleaned);
              isFridayAwakeRef.current = true;
              setIsFridayAwake(true);
              setStatus('success');
              setStatusMessage('Friday is active and listening!');
              addLog("Friday activated via wake word.", true, true);
              const wakeResponses = [
                "Friday online. What can I do for you, Sir?", 
                "At your service Sir.", 
                "I'm listening, Sir.", 
                "Yes, Sir?",
                "Friday activated. How can I help you Sir?",
                "Online and ready Sir.",
                "I am here Sir."
              ];
              speakFeedback(wakeResponses[Math.floor(Math.random() * wakeResponses.length)]);
              setTranscript('');
            }
          }
        }

        if (finalTranscript) {
          setTranscript(finalTranscript);
          setAiReplyText('');
          processFridaySpeech(finalTranscript);
        }
      };

      rec.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'aborted') return;

        setStatus('error');
        
        if (event.error === 'not-allowed') {
          setStatusMessage("Microphone access blocked. Opening permission tab...");
          speakFeedback("Microphone access blocked. Opening permission tab.");
          addLog("Microphone permission required. Opening tab...", false);
          
          if (isExtensionEnv) {
            chrome.tabs.create({ url: chrome.runtime.getURL("index.html?request_mic=true") });
          } else {
            navigator.mediaDevices.getUserMedia({ audio: true })
              .catch(err => console.error("Mic request failed:", err));
          }
          setMicSystemOn(false);
          micSystemOnRef.current = false;
        } else {
          setStatusMessage(`Speech error: ${event.error}`);
          addLog(`Speech Recognition Error: ${event.error}`, false);
        }
      };

      rec.onend = () => {
        if (micSystemOnRef.current) {
          setTimeout(() => {
            if (micSystemOnRef.current) {
              try {
                rec.start();
              } catch (err) {
                console.error("Failed to auto-restart Friday voice system:", err);
              }
            }
          }, 300);
        } else {
          setIsListening(false);
          setStatus('idle');
          setStatusMessage('Friday is offline.');
        }
      };

      recognitionRef.current = rec;
    } else {
      console.warn('Speech recognition not supported in this browser.');
      addLog('Speech recognition API not supported in browser.', false);
    }
  }, []);

  // Log action with timestamp
  const addLog = (message, success = true, infoOnly = false) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs(prev => [
      { id: Date.now(), time: timeStr, text: message, success, infoOnly },
      ...prev.slice(0, 49) // Keep last 50 entries
    ]);
  };

  // Speak voice feedback to the user - SLOWER Friday voice
  const speakFeedback = (text) => {
    if (!speechFeedbackEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  };

  // Safe wrapper to send messages to content script of the active tab
  const sendTabMessage = async (message) => {
    if (!isExtensionEnv) {
      console.warn("Chrome Extension APIs not active. Mocking DOM behavior for:", message);
      return { status: "mock", message: `Mocked ${message.action} in non-extension tab` };
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        throw new Error("No active tab found. Select a web page.");
      }
      
      if (tab.url.startsWith("chrome://") || tab.url.startsWith("edge://") || tab.url.startsWith("about:")) {
        throw new Error("Cannot interact with browser system pages.");
      }

      const response = await chrome.tabs.sendMessage(tab.id, message);
      return response;
    } catch (err) {
      console.error("DOM access failed:", err);
      throw new Error(err.message || "Failed to contact page. Try reloading the tab.");
    }
  };

  // Main Command Routing Logic
  const handleCommandSubmit = async (rawCommandStr) => {
    const commandStr = cleanSpeechString(rawCommandStr);
    if (!commandStr) return;
    
    setStatus('processing');
    setStatusMessage(`Running: "${rawCommandStr}"`);

    try {
      // 1. PAGE NAVIGATION HISTORY
      if (commandStr === 'go back' || commandStr === 'back' || commandStr === 'navigate back' || commandStr === 'go to previous page') {
        await sendTabMessage({ action: "NAVIGATE_BACK" });
        setStatus('success');
        setStatusMessage('Navigated back in history');
        addLog('Navigated back in tab history', true);
        speakFeedback('Going back');
        return;
      }

      if (commandStr === 'go forward' || commandStr === 'forward' || commandStr === 'navigate forward' || commandStr === 'go to next page') {
        await sendTabMessage({ action: "NAVIGATE_FORWARD" });
        setStatus('success');
        setStatusMessage('Navigated forward in history');
        addLog('Navigated forward in tab history', true);
        speakFeedback('Going forward');
        return;
      }

      if (commandStr === 'refresh' || commandStr === 'reload' || commandStr === 'refresh page' || commandStr === 'reload page') {
        await sendTabMessage({ action: "REFRESH" });
        setStatus('success');
        setStatusMessage('Refreshed tab page');
        addLog('Refreshed tab page', true);
        speakFeedback('Refreshing page');
        return;
      }

      // 2. CLEAR HIGHLIGHTS
      if (commandStr === 'clear' || commandStr === 'clear highlights' || commandStr === 'reset') {
        await sendTabMessage({ action: "CLEAR" });
        setStatus('success');
        setStatusMessage('Cleared highlights');
        addLog('Cleared screen highlights', true);
        speakFeedback('Highlights cleared');
        return;
      }

      // 2b. NUMBERED TAB NAVIGATION (must be before generic SWITCH TAB)
      // "first tab", "second tab", "third tab", "tab one", "tab 1", "tab 2", etc.
      const numMap = {
        'first': 1, 'second': 2, 'third': 3, 'fourth': 4, 'fifth': 5, 
        'sixth': 6, 'seventh': 7, 'eighth': 8, 'ninth': 9, 'tenth': 10,
        'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
        'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10
      };
      
      const tabNumMatch = commandStr.match(/^(?:go\s+to\s+|switch\s+to\s+|navigate\s+to\s+|open\s+)?(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)\s+tab$/i) ||
                          commandStr.match(/^(?:go\s+to\s+|switch\s+to\s+|navigate\s+to\s+|open\s+)?tab\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d+)$/i) ||
                          commandStr.match(/^(?:go\s+to\s+|switch\s+to\s+|navigate\s+to\s+|open\s+)?(?:the\s+)?(\d+)(?:st|nd|rd|th)?\s+tab$/i);
                          
      if (tabNumMatch && !commandStr.includes('previous') && !commandStr.includes('next')) {
         let targetStr = tabNumMatch[1].toLowerCase();
         let targetIndex = -1;
         
         if (targetStr === 'last') {
           targetIndex = -2; // special flag for last
         } else if (numMap[targetStr]) {
           targetIndex = numMap[targetStr] - 1; // 0-indexed
         } else {
           targetIndex = parseInt(targetStr) - 1;
         }

         if (targetIndex !== -1 && !isNaN(targetIndex)) {
           addLog(`Switching to numbered tab`, true);
           speakFeedback(`Switching to tab`);
           if (isExtensionEnv) {
             chrome.tabs.query({ currentWindow: true }, (tabs) => {
               let tabToSwitch = null;
               if (targetIndex === -2) {
                 tabToSwitch = tabs[tabs.length - 1];
               } else if (targetIndex >= 0 && targetIndex < tabs.length) {
                 tabToSwitch = tabs[targetIndex];
               }

               if (tabToSwitch) {
                 chrome.tabs.update(tabToSwitch.id, { active: true }, () => {
                   setStatus('success');
                   setStatusMessage(`Switched to tab ${targetIndex === -2 ? 'last' : targetIndex + 1}`);
                 });
               } else {
                 setStatus('error');
                 setStatusMessage(`Tab number ${targetIndex + 1} does not exist`);
                 speakFeedback(`I couldn't find that tab`);
               }
             });
           } else {
             setStatus('success');
             setStatusMessage(`Mock switched to numbered tab`);
           }
           return;
         }
      }

      // 3. SWITCH TAB — also handles "go back to X", "go to X", "go back X"
      const switchTabMatch = commandStr.match(/^(?:switch\s+to|go\s+to\s+tab|switch\s+tab\s+to|go\s+back\s+to|go\s+to|go\s+back)\s+(.+)$/i);
      if (switchTabMatch) {
        let target = switchTabMatch[1].trim();
        target = target.replace(/\s+(tab|page|website)$/i, '').trim();

        addLog(`Switching tab to: "${target}"`, true);
        speakFeedback(`Switching to ${target}`);

        if (isExtensionEnv) {
          console.log("Tab Switch Request: Target is", target);
          chrome.tabs.query({}, (tabs) => {
            console.log("All open tabs found:", tabs.map(t => ({ title: t.title, url: t.url, id: t.id })));
            
            const matchingTab = tabs.find(t => 
              (t.title && t.title.toLowerCase().includes(target)) || 
              (t.url && t.url.toLowerCase().includes(target))
            );

            console.log("Matching tab outcome:", matchingTab);

            if (matchingTab) {
              chrome.tabs.update(matchingTab.id, { active: true }, () => {
                if (chrome.runtime.lastError) {
                  console.error("Chrome Tab switch error:", chrome.runtime.lastError.message);
                  setStatus('error');
                  setStatusMessage(`Chrome error: ${chrome.runtime.lastError.message}`);
                  addLog(`Failed switch: ${chrome.runtime.lastError.message}`, false);
                  return;
                }
                
                chrome.windows.update(matchingTab.windowId, { focused: true }, () => {
                  if (chrome.runtime.lastError) {
                    console.warn("Failed to focus parent window:", chrome.runtime.lastError.message);
                  }
                  setStatus('success');
                  setStatusMessage(`Switched to tab: "${matchingTab.title}"`);
                });
              });
            } else {
              setStatus('error');
              setStatusMessage(`No tab found matching "${target}"`);
              addLog(`No tab found matching "${target}"`, false);
              speakFeedback(`I couldn't find an open tab for ${target}`);
            }
          });
        } else {
          setStatus('success');
          setStatusMessage(`Mock switched to tab: "${target}"`);
        }
        return;
      }

      // 4. NEXT/PREVIOUS TAB
      const prevTabMatch = commandStr.match(/^(?:go\s+to\s+|navigate\s+to\s+|switch\s+to\s+|open\s+)?(?:previous|last)\s+tab$/i) || commandStr === 'go back a tab';
      const nextTabMatch = commandStr.match(/^(?:go\s+to\s+|navigate\s+to\s+|switch\s+to\s+|open\s+)?next\s+tab$/i) || commandStr === 'go forward a tab';
      
      if (prevTabMatch || nextTabMatch || commandStr === 'next tab' || commandStr === 'previous tab') {
        const isNext = !!nextTabMatch || commandStr === 'next tab';
        addLog(`Switching to ${isNext ? 'next' : 'previous'} tab`, true);
        speakFeedback(`Switching tab`);

        if (isExtensionEnv) {
          chrome.tabs.query({ currentWindow: true }, (tabs) => {
            chrome.tabs.query({ active: true, currentWindow: true }, ([activeTab]) => {
              if (activeTab && tabs.length > 1) {
                const currentIndex = tabs.findIndex(t => t.id === activeTab.id);
                let newIndex = isNext ? currentIndex + 1 : currentIndex - 1;
                
                if (newIndex >= tabs.length) newIndex = 0;
                if (newIndex < 0) newIndex = tabs.length - 1;
                
                const targetTab = tabs[newIndex];
                chrome.tabs.update(targetTab.id, { active: true }, () => {
                  if (chrome.runtime.lastError) {
                    console.error("Tab switch error:", chrome.runtime.lastError.message);
                    return;
                  }
                  setStatus('success');
                  setStatusMessage(`Switched to "${targetTab.title}"`);
                });
              } else {
                setStatus('error');
                setStatusMessage('No other tabs in window');
                addLog('Only one tab is currently open', false);
              }
            });
          });
        } else {
          setStatus('success');
          setStatusMessage(`Mock switched tab`);
        }
        return;
      }

      // 4b. CLOSE TAB OR MODAL — "close", "close modal", "close gmail", "close this tab"
      const closeTabMatch = commandStr.match(/^close\s*(.*)$/i);
      if (closeTabMatch) {
        let target = closeTabMatch[1].trim();
        target = target.replace(/\s+(tabs|tab|pages|page|websites|website)$/i, '').trim();

        // Check if user is asking to close a modal or dialog
        if (target === 'modal' || target === 'this modal' || target === 'dialog' || target === 'popup' || target === 'the modal') {
          if (isExtensionEnv) {
            const response = await sendTabMessage({ action: "CLICK", query: "close" });
            if (response && response.clicked) {
              setStatus('success');
              setStatusMessage('Closed modal');
              addLog('Clicked close button on modal', true);
              speakFeedback('Closing modal');
            } else {
              throw new Error("Could not find a close button on the screen.");
            }
          } else {
            setStatus('success');
            setStatusMessage('Mock closed modal');
          }
          return;
        }

        // "close this" or "close current" or just "close" closes the active tab
        const closeCurrent = target === 'this' || target === 'current' || target === '' || target === 'the';
        const closeAll = target === 'all' || target === 'all the' || target === 'other' || target === 'all other';

        if (isExtensionEnv) {
          if (closeAll) {
            chrome.tabs.query({ currentWindow: true }, (tabs) => {
              const activeTabId = tabs.find(t => t.active)?.id;
              const tabIdsToRemove = tabs.filter(t => t.id !== activeTabId).map(t => t.id);
              if (tabIdsToRemove.length > 0) {
                chrome.tabs.remove(tabIdsToRemove, () => {
                  setStatus('success');
                  setStatusMessage(`Closed ${tabIdsToRemove.length} other tabs`);
                  addLog(`Closed ${tabIdsToRemove.length} other tabs`, true);
                  speakFeedback('All other tabs closed');
                });
              } else {
                setStatus('success');
                setStatusMessage('No other tabs to close');
                speakFeedback('There are no other tabs to close');
              }
            });
          } else if (closeCurrent) {
            chrome.tabs.query({ active: true, currentWindow: true }, ([activeTab]) => {
              if (activeTab) {
                chrome.tabs.remove(activeTab.id, () => {
                  setStatus('success');
                  setStatusMessage('Closed current tab');
                  addLog('Closed current tab', true);
                  speakFeedback('Tab closed');
                });
              }
            });
          } else {
            chrome.tabs.query({}, (tabs) => {
              const matchingTab = tabs.find(t =>
                (t.title && t.title.toLowerCase().includes(target)) ||
                (t.url && t.url.toLowerCase().includes(target))
              );

              if (matchingTab) {
                chrome.tabs.remove(matchingTab.id, () => {
                  if (chrome.runtime.lastError) {
                    setStatus('error');
                    setStatusMessage(`Could not close tab: ${chrome.runtime.lastError.message}`);
                    addLog(`Close failed: ${chrome.runtime.lastError.message}`, false);
                    return;
                  }
                  setStatus('success');
                  setStatusMessage(`Closed tab: "${matchingTab.title}"`);
                  addLog(`Closed tab: ${matchingTab.title}`, true);
                  speakFeedback(`Closed ${target}`);
                });
              } else {
                setStatus('error');
                setStatusMessage(`No open tab found matching "${target}"`);
                addLog(`No tab to close matching "${target}"`, false);
                speakFeedback(`I couldn't find an open tab for ${target}`);
              }
            });
          }
        } else {
          setStatus('success');
          setStatusMessage(`Mock closed tab: "${target}"`);
        }
        return;
      }

      // 4c. COMPOUND COMMAND: OPEN AND SEARCH
      const compoundOpenSearch = commandStr.match(/^open\s+(.+?)\s+and\s+(?:search|search\s+for)\s+(.+)$/i);
      if (compoundOpenSearch) {
        let site = compoundOpenSearch[1].replace(/\s+/g, '').toLowerCase();
        let query = compoundOpenSearch[2].trim();
        let searchUrl = '';

        if (site === 'youtube') searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        else if (site === 'amazon') searchUrl = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
        else if (site === 'google') searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        else searchUrl = `https://www.google.com/search?q=${encodeURIComponent(site + ' ' + query)}`;

        speakFeedback(`Opening ${compoundOpenSearch[1]} and searching for ${query}`);
        addLog(`Opening ${site} to search for: "${query}"`, true);

        if (isExtensionEnv) {
          chrome.runtime.sendMessage({ action: "OPEN_TAB", url: searchUrl }, (res) => {
            if (res && res.status === "success") {
              setStatus('success');
              setStatusMessage(`Opened ${site} and searched`);
            } else {
              setStatus('error');
              setStatusMessage('Failed to open tab');
            }
          });
        } else {
          window.open(searchUrl, '_blank');
          setStatus('success');
          setStatusMessage(`Mock compound search on ${site}`);
        }
        return;
      }

      // 5. OPEN A WEBSITE (smart: switches to existing tab if already open)

      const openMatch = commandStr.match(/^open\s+(.+)$/i);
      if (openMatch) {
        let site = openMatch[1].trim();
        let url = site;
        
        const siteKey = site.replace(/\s+/g, '').toLowerCase();
        
        if (siteKey === 'youtube') url = 'https://www.youtube.com';
        else if (siteKey === 'google') url = 'https://www.google.com';
        else if (siteKey === 'github') url = 'https://www.github.com';
        else if (siteKey === 'gmail') url = 'https://mail.google.com';
        else if (siteKey === 'wikipedia') url = 'https://www.wikipedia.org';
        else {
          if (!url.startsWith('http://') && !url.startsWith('https://')) {
            if (url.includes('.') && !url.includes(' ')) {
              url = `https://www.${url}`;
            } else {
              url = `https://www.google.com/search?q=${encodeURIComponent(openMatch[1])}`;
            }
          }
        }

        speakFeedback(`Opening ${openMatch[1]}`);

        if (isExtensionEnv) {
          // First check if a tab with this site is already open — switch to it instead
          chrome.tabs.query({}, (tabs) => {
            const existingTab = tabs.find(t =>
              (t.url && t.url.toLowerCase().includes(siteKey)) ||
              (t.title && t.title.toLowerCase().includes(siteKey))
            );

            if (existingTab) {
              // Tab already open — just switch to it
              chrome.tabs.update(existingTab.id, { active: true }, () => {
                chrome.windows.update(existingTab.windowId, { focused: true });
                setStatus('success');
                setStatusMessage(`Switched to existing ${openMatch[1]} tab`);
                addLog(`Switched to existing tab: ${existingTab.title}`, true);
              });
            } else {
              // No existing tab found — open a new one
              chrome.runtime.sendMessage({ action: "OPEN_TAB", url: url }, (res) => {
                if (res && res.status === "success") {
                  setStatus('success');
                  setStatusMessage(`Opened ${openMatch[1]}`);
                  addLog(`Opened new tab: ${url}`, true);
                } else {
                  setStatus('error');
                  setStatusMessage('Failed to open tab');
                }
              });
            }
          });
        } else {
          window.open(url, '_blank');
          setStatus('success');
          setStatusMessage(`Mock opened ${url}`);
        }
        return;
      }

      // 6. EXPLICIT SEARCH (Overrides context)
      let explicitSite = null;
      let explicitQuery = null;
      
      const ex1 = commandStr.match(/^(?:search for|search)\s+(.+?)\s+(?:on|in|at)\s+(google|youtube|amazon)/i);
      const ex2 = commandStr.match(/^(?:search for|search)\s+(?:on|in|at)\s+(google|youtube|amazon)\s+(?:for\s+)?(.+)/i);
      const ex3 = commandStr.match(/^(?:search for|search)\s+(google|youtube|amazon)\s+(?:for\s+)?(.+)/i);
      const ex4 = commandStr.match(/^(google|youtube|amazon)\s+(.+)/i);

      if (ex1) { explicitQuery = ex1[1]; explicitSite = ex1[2].toLowerCase(); }
      else if (ex2) { explicitSite = ex2[1].toLowerCase(); explicitQuery = ex2[2]; }
      else if (ex3) { explicitSite = ex3[1].toLowerCase(); explicitQuery = ex3[2]; }
      else if (ex4) { explicitSite = ex4[1].toLowerCase(); explicitQuery = ex4[2]; }
      
      if (explicitSite && explicitQuery) {
        const query = explicitQuery.trim();
        speakFeedback(`Searching ${explicitSite} for ${query}`);
        addLog(`Searching ${explicitSite} for: "${query}"`, true);
        
        let searchUrl = '';
        if (explicitSite === 'youtube') searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        else if (explicitSite === 'amazon') searchUrl = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
        else searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        
        if (isExtensionEnv) {
          // If the current tab is already the target site, just update it. Otherwise open new tab.
          chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
            const activeUrl = tabs[0]?.url || "";
            const isNewTab = activeUrl.startsWith("chrome://newtab") || activeUrl.startsWith("edge://newtab") || activeUrl.includes("chrome-extension://");
            const isOnTargetSite = activeUrl.includes(explicitSite + ".com") || activeUrl.includes(explicitSite + ".in");
            
            if (isOnTargetSite) {
              // Try physical DOM search first if we are already on the target site!
              const domResponse = await sendTabMessage({ action: "DOM_SEARCH", query: query }).catch(() => null);
              if (domResponse && domResponse.found) {
                setStatus('success');
                setStatusMessage(`Searched on page for "${query}"`);
                addLog(`Searched on page for "${query}"`, true);
                return;
              }
              
              // Fallback to URL update if DOM search fails
              chrome.tabs.update(tabs[0].id, { url: searchUrl }, () => {
                setStatus('success');
                setStatusMessage(`Searched ${explicitSite} for "${query}"`);
              });
            } else if (isNewTab) {
              chrome.tabs.update(tabs[0].id, { url: searchUrl }, () => {
                setStatus('success');
                setStatusMessage(`Searched ${explicitSite} for "${query}"`);
              });
            } else {
              chrome.runtime.sendMessage({ action: "OPEN_TAB", url: searchUrl }, (res) => {
                if (res && res.status === "success") {
                  setStatus('success');
                  setStatusMessage(`Opened ${explicitSite} and searched for "${query}"`);
                } else {
                  setStatus('error');
                  setStatusMessage('Failed to search');
                }
              });
            }
          });
        } else {
          window.open(searchUrl, '_blank');
          setStatus('success');
          setStatusMessage(`Mock explicit searched for: "${query}"`);
        }
        return;
      }

      // 7. CONTEXT-AWARE SEARCH (Detects active tab context first)
      const searchMatch = commandStr.match(/^(?:search for|search)\s+(.+)/i);
      if (searchMatch) {
        const query = searchMatch[1].trim();
        speakFeedback(`Searching for ${query}`);

        if (isExtensionEnv) {
          chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
            const activeUrl = tabs[0]?.url || "";
            const isNewTab = activeUrl.startsWith("chrome://newtab") || activeUrl.startsWith("edge://newtab") || activeUrl.includes("chrome-extension://");

            // 1. YouTube context — search YouTube directly
            if (activeUrl.includes("youtube.com")) {
              addLog(`Searching YouTube: "${query}"`, true);
              const domResponse = await sendTabMessage({ action: "DOM_SEARCH", query: query }).catch(() => null);
              if (domResponse && domResponse.found) {
                setStatus('success');
                setStatusMessage(`Searched YouTube for "${query}"`);
                addLog(`Searched YouTube for "${query}"`, true);
                return;
              }
              // Fallback: update the YouTube tab URL
              const ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
              chrome.tabs.update(tabs[0].id, { url: ytSearch }, () => {
                setStatus('success');
                setStatusMessage(`Searched YouTube for "${query}"`);
              });

            // 2. Amazon context — search Amazon directly
            } else if (activeUrl.includes("amazon.com") || activeUrl.includes("amazon.in")) {
              addLog(`Searching Amazon: "${query}"`, true);
              const domResponse = await sendTabMessage({ action: "DOM_SEARCH", query: query }).catch(() => null);
              if (domResponse && domResponse.found) {
                setStatus('success');
                setStatusMessage(`Searched Amazon for "${query}"`);
                addLog(`Searched Amazon for "${query}"`, true);
                return;
              }
              const amzSearch = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
              chrome.tabs.update(tabs[0].id, { url: amzSearch }, () => {
                setStatus('success');
                setStatusMessage(`Searched Amazon for "${query}"`);
              });

            // 3. New tab — search Google in the current tab
            } else if (isNewTab) {
              addLog(`Searching Google: "${query}"`, true);
              const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
              chrome.tabs.update(tabs[0].id, { url: googleSearchUrl }, () => {
                setStatus('success');
                setStatusMessage(`Searched for "${query}"`);
              });

            // 4. Other page — try DOM_SEARCH first, then open Google in new tab
            } else {
              addLog(`Searching for: "${query}"`, true);
              const domResponse = await sendTabMessage({ action: "DOM_SEARCH", query: query }).catch(() => null);
              if (domResponse && domResponse.found) {
                setStatus('success');
                setStatusMessage(`Searched on page for "${query}"`);
                addLog(`Searched on page for "${query}"`, true);
                return;
              }
              // No search bar found — check for existing Google tab or open a new one
              const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
              chrome.tabs.query({}, (allTabs) => {
                const googleTab = allTabs.find(t => t.url && t.url.includes("google.com/search"));
                
                if (googleTab) {
                  // Reuse existing Google search tab
                  chrome.tabs.update(googleTab.id, { url: googleSearchUrl, active: true });
                  chrome.windows.update(googleTab.windowId, { focused: true });
                  setStatus('success');
                  setStatusMessage(`Searched Google for "${query}"`);
                } else {
                  // Open in new tab since no Google tab exists
                  chrome.runtime.sendMessage({ action: "OPEN_TAB", url: googleSearchUrl }, (res) => {
                    if (res && res.status === "success") {
                      setStatus('success');
                      setStatusMessage(`Searched Google for "${query}"`);
                    } else {
                      setStatus('error');
                      setStatusMessage('Failed to search');
                    }
                  });
                }
              });
            }
          });
        } else {
          window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank');
          setStatus('success');
          setStatusMessage(`Mock searched for: "${query}"`);
        }
        return;
      }


      // --- ALL REMAINING COMMANDS REQUIRE DOM ACCESS ---
      if (!pageAccessEnabled) {
        throw new Error("Page control permission is disabled in settings.");
      }

      // 6b. MEDIA CONTROLS
      const mediaMatch = commandStr.match(/^(?:play|pause|stop|mute|unmute|volume\s+up|volume\s+down|increase\s+volume|decrease\s+volume|full\s+screen|fullscreen|exit\s+full\s+screen|exit\s+fullscreen)(?:\s+(?:the\s+|a\s+|this\s+|that\s+)?(?:video|music|audio|media|it|song))?$/i);
      if (mediaMatch) {
        let cmd = "";
        const lowerStr = commandStr.toLowerCase();
        if (lowerStr.includes("play")) cmd = "play";
        else if (lowerStr.includes("pause") || lowerStr.includes("stop")) cmd = "pause";
        else if (lowerStr.includes("unmute")) cmd = "unmute";
        else if (lowerStr.includes("mute")) cmd = "mute";
        else if (lowerStr.includes("volume up") || lowerStr.includes("increase volume")) cmd = "volume_up";
        else if (lowerStr.includes("volume down") || lowerStr.includes("decrease volume")) cmd = "volume_down";
        else if (lowerStr.includes("exit")) cmd = "exit_fullscreen";
        else if (lowerStr.includes("full screen") || lowerStr.includes("fullscreen")) cmd = "fullscreen";

        if (cmd) {
          const response = await sendTabMessage({ action: "MEDIA_CONTROL", command: cmd });
          if (response && response.status === "success") {
            setStatus('success');
            setStatusMessage(`Media: ${cmd}`);
            addLog(`Executed media command: ${cmd}`, true);
            // Optional: don't speak for media controls so it doesn't interrupt the video
            if (cmd === "pause" || cmd === "mute") speakFeedback(`Done`);
          } else {
            throw new Error(response ? response.message : "Could not control media");
          }
          return;
        }
      }

      // 7. SCROLL UP / DOWN
      const scrollMatch = commandStr.match(/^scroll\s+(up|down)$/i);
      if (scrollMatch || commandStr === 'scroll' || commandStr === 'scroll down') {
        const dir = scrollMatch ? scrollMatch[1] : "down";
        await sendTabMessage({ action: "SCROLL", direction: dir });
        setStatus('success');
        setStatusMessage(`Scrolled page ${dir}`);
        addLog(`Scrolled page ${dir}`, true);
        return;
      }

      // 8. READ PAGE / EXPLAIN CONTENT
      if (commandStr === 'read page' || commandStr === 'read content' || commandStr === 'summarize page' || commandStr === 'explain page') {
        const response = await sendTabMessage({ action: "READ_PAGE" });
        if (response && response.status === "success") {
          setStatus('success');
          setStatusMessage('Read page successfully');
          addLog(`Read page summary`, true);
          speakFeedback(response.content);
        } else {
          throw new Error("Could not extract page text.");
        }
        return;
      }

      // 8b. READ SELECTED TEXT — "read this", "read that", "read selected", "read selection"
      const readSelectionMatch = commandStr.match(/^(?:read\s+(?:this|that|it|selection|selected|selected\s+text|highlighted|highlighted\s+text|out|aloud)|what\s+does\s+(?:this|it)\s+say|read\s+me\s+this)$/i);
      if (readSelectionMatch) {
        const response = await sendTabMessage({ action: "READ_SELECTION" });
        if (response && response.text) {
          setStatus('success');
          const preview = response.text.length > 60 ? response.text.substring(0, 60) + '...' : response.text;
          setStatusMessage(`Reading: "${preview}"`);
          addLog(`Reading selected text`, true);
          speakFeedback(response.text);
        } else {
          setStatus('error');
          setStatusMessage('No text selected. Please highlight some text on the page first.');
          addLog('No text selected on page', false);
          speakFeedback('Please select some text on the page first, then say read this.');
        }
        return;
      }

      // 8c. EXPLAIN / SUMMARIZE SELECTED TEXT — uses local Ollama phi3 backend
      const explainMatch = commandStr.match(/^(?:explain\s+(?:this|that|it|selected|selection)|what\s+(?:is|does)\s+(?:this|it)\s+(?:mean|say)|tell\s+me\s+about\s+this)$/i);
      const summarizeMatch = commandStr.match(/^(?:summarize\s+(?:this|that|it|selected|selection)|give\s+me\s+a\s+summary\s+of\s+this|tldr\s+this)$/i);

      if (explainMatch || summarizeMatch) {
        const response = await sendTabMessage({ action: "READ_SELECTION" });
        if (response && response.text) {
          const selectedText = response.text;
          const prompt = explainMatch
            ? `Explain this in simple terms in 2-3 sentences: "${selectedText}"`
            : `Summarize this in 1-2 sentences: "${selectedText}"`;

          setStatus('processing');
          setStatusMessage(explainMatch ? 'Asking Friday AI to explain...' : 'Asking Friday AI to summarize...');
          addLog(explainMatch ? 'Explaining selected text via AI...' : 'Summarizing selected text via AI...', true);
          speakFeedback(explainMatch ? 'Let me explain that for you.' : 'Here is a quick summary.');

          try {
            const aiRes = await fetch('http://127.0.0.1:8000/ask-ollama', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ question: prompt })
            });
            const aiData = await aiRes.json();
            if (aiData.response) {
              setStatus('success');
              setStatusMessage(`AI: ${aiData.response.substring(0, 80)}...`);
              addLog('Friday AI responded successfully', true);
              speakFeedback(aiData.response);
            } else {
              throw new Error(aiData.error || 'No response from AI');
            }
          } catch (fetchErr) {
            setStatus('error');
            setStatusMessage(`AI backend error: ${fetchErr.message}. Is the Django server running?`);
            addLog(`AI error: ${fetchErr.message}`, false);
            // Fallback: just read the text
            speakFeedback(selectedText);
          }
        } else {
          setStatus('error');
          setStatusMessage('No text selected. Please highlight some text on the page first.');
          addLog('No text selected on page', false);
          speakFeedback('Please select some text on the page first, then say explain this.');
        }
        return;
      }

      // 9. TYPE / WRITE IN INPUT FIELD
      const typeInMatch = commandStr.match(/^(?:type|write)\s+(.+?)\s+(?:in|into|on|inside)\s+(.+)$/i);
      const fillWithMatch = commandStr.match(/^(?:fill|type in)\s+(.+?)\s+with\s+(.+)$/i);

      if (typeInMatch) {
        const textToType = typeInMatch[1].trim();
        const targetElement = typeInMatch[2].trim();
        
        const response = await sendTabMessage({ action: "TYPE", query: targetElement, text: textToType });
        if (response && response.typed) {
          setStatus('success');
          setStatusMessage(`Typed "${textToType}" in "${targetElement}"`);
          addLog(`Typed text in "${targetElement}"`, true);
          speakFeedback(`Typing ${textToType}`);
        } else {
          throw new Error(`Could not find text input matching "${targetElement}"`);
        }
        return;
      } else if (fillWithMatch) {
        const targetElement = fillWithMatch[1].trim();
        const textToType = fillWithMatch[2].trim();

        const response = await sendTabMessage({ action: "TYPE", query: targetElement, text: textToType });
        if (response && response.typed) {
          setStatus('success');
          setStatusMessage(`Filled "${targetElement}" with "${textToType}"`);
          addLog(`Filled input "${targetElement}"`, true);
          speakFeedback(`Typing into ${targetElement}`);
        } else {
          throw new Error(`Could not find text input matching "${targetElement}"`);
        }
        return;
      }

      // 10. CLICK AN ELEMENT
      const clickMatch = commandStr.match(/^(?:click\s+on|click|select|choose)\s+(.+)$/i);
      if (clickMatch) {
        let target = clickMatch[1].trim();
        target = target.replace(/^(?:on\s+the\s+|on\s+|the\s+|button\s+|link\s+)/i, '').trim();

        const response = await sendTabMessage({ action: "CLICK", query: target });
        if (response && response.clicked) {
          setStatus('success');
          setStatusMessage(`Clicked on "${target}"`);
          addLog(`Clicked element matching "${target}"`, true);
          speakFeedback(`Clicking ${target}`);
        } else {
          throw new Error(`Could not find clickable element matching "${target}"`);
        }
        return;
      }

      // 11. HIGHLIGHT / SELECT ELEMENT WITHOUT CLICKING
      const highlightMatch = commandStr.match(/^(?:highlight|find|select)\s+(.+)$/i);
      if (highlightMatch) {
        let target = highlightMatch[1].trim();
        target = target.replace(/^(?:on\s+the\s+|on\s+|the\s+|button\s+|link\s+)/i, '').trim();

        const response = await sendTabMessage({ action: "HIGHLIGHT", query: target });
        if (response && response.found) {
          setStatus('success');
          setStatusMessage(`Highlighted "${target}"`);
          addLog(`Found and highlighted: ${response.details}`, true);
          speakFeedback(`Found ${target}`);
        } else {
          throw new Error(`Could not find element matching "${target}"`);
        }
        return;
      }

      // 12. CONVERSATIONAL / CHAT FALLBACKS
      const lowerCmd = commandStr.toLowerCase();
      if (lowerCmd.match(/^(?:how are you|how are you doing|how is it going)/)) {
        const replies = ["I'm functioning perfectly, thank you.", "I'm doing well, Boss. How can I assist you?", "All systems are green."];
        const reply = replies[Math.floor(Math.random() * replies.length)];
        setStatus('success');
        setStatusMessage(`Chat: ${reply}`);
        speakFeedback(reply);
        return;
      }
      
      if (lowerCmd.match(/^(?:who are you|what is your name)/)) {
        const reply = "I am Friday, your personal AI web assistant.";
        setStatus('success');
        setStatusMessage(`Chat: ${reply}`);
        speakFeedback(reply);
        return;
      }
      
      if (lowerCmd.match(/^(?:thank you|thanks|thanks friday|thank you friday)/)) {
        const replies = ["You're welcome, Sir.", "Anytime Sir.", "Glad I could help Sir.", "My pleasure Sir."];
        const reply = replies[Math.floor(Math.random() * replies.length)];
        setStatus('success');
        setStatusMessage(`Chat: ${reply}`);
        speakFeedback(reply);
        return;
      }

      // FALLBACK: If nothing matches, ask the F.R.I.D.A.Y AI backend
      addLog(`Command not matched: "${rawCommandStr}". Asking F.R.I.D.A.Y AI...`, true, true);
      setStatusMessage('Asking F.R.I.D.A.Y AI...');
      
      try {
        const response = await fetch("http://127.0.0.1:8000/ask-ollama", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ question: rawCommandStr })
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === "success" && data.response) {
          const aiResponse = data.response;
          setAiReplyText(aiResponse);
          setStatus('success');
          setStatusMessage('AI Replied');
          addLog(` ${aiResponse}`, false);
          speakFeedback(aiResponse);
        } else {
          throw new Error(data.error || "Failed to get AI response");
        }
      } catch (err) {
        console.error("AI API Error:", err);
        addLog(`AI Error: ${err.message}`, false);
        speakFeedback("I'm sorry, I couldn't reach my brain right now.");
        setStatus('error');
        setStatusMessage('AI API Error');
      }

    } catch (error) {
      console.error(error);
      setStatus('error');
      setStatusMessage(error.message || 'Action failed.');
      addLog(error.message || 'Action execution failed.', false);
      speakFeedback(error.message || 'Action failed.');
    }
  };

  // Toggle voice recording system power
  const handleVoiceToggle = () => {
    if (!recognitionRef.current) {
      addLog("Voice API not available on your system.", false);
      return;
    }

    if (micSystemOn) {
      setMicSystemOn(false);
      micSystemOnRef.current = false;
      recognitionRef.current.stop();
      
      isFridayAwakeRef.current = false;
      setIsFridayAwake(false);
      setIsListening(false);
      setStatus('idle');
      setStatusMessage('Friday is offline.');
      addLog("Friday offline.", true, true);
    } else {
      setMicSystemOn(true);
      micSystemOnRef.current = true;
      setIsListening(true);
      
      isFridayAwakeRef.current = false;
      setIsFridayAwake(false);
      setStatus('idle');
      setStatusMessage('Friday is standby. Say "Wake up Friday".');
      addLog("Friday system powered ON (standby mode).", true, true);
      const currentHour = new Date().getHours();
      let greeting = "Good evening Sir.";
      if (currentHour < 12) greeting = "Good morning Sir.";
      else if (currentHour < 18) greeting = "Good afternoon Sir.";
      
      speakFeedback(`${greeting} Friday system online and in standby.`);
      
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error(err);
      }
    }
  };


  // Send manually typed text command
  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!commandText.trim()) return;
    
    const text = commandText;
    setCommandText('');
    setTranscript(text);
    setAiReplyText('');
    
    // Automatically wake up Friday if they manually type a command
    if (!isFridayAwakeRef.current) {
      isFridayAwakeRef.current = true;
      setIsFridayAwake(true);
      addLog("Friday activated via keyboard input.", true, true);
      speakFeedback("Friday active.");
    }

    handleCommandSubmit(text);
    
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 50);
  };

  const handleSuggestionClick = (suggestion) => {
    setTranscript(suggestion);
    // Wake up Friday if she was sleeping
    if (!isFridayAwakeRef.current) {
      isFridayAwakeRef.current = true;
      setIsFridayAwake(true);
      speakFeedback("Friday active.");
    }
    handleCommandSubmit(suggestion);
  };

  return (
    <>
      {/* Header Panel */}
      <header className="glass-panel header">
        <div className="logo-container">
          <div className="logo-bubble"></div>
        </div>
        <div>
          <h1>F.R.I.D.A.Y AI</h1>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Voice Assistant</span>
        </div>
        <div className={`status-badge ${status}`}>
          <span className="log-status-dot info" style={{
            background: !micSystemOn ? '#6b7280' : isFridayAwake ? '#10b981' : '#6366f1'
          }}></span>
          {!micSystemOn ? 'Offline' : isFridayAwake ? 'Listening' : 'Standby'}
        </div>
      </header>

      {/* Main Voice Activation Area */}
      <section className="glass-panel voice-orb-section">
        <div className="orb-container">
          <div className={`orb-glow-ring ${micSystemOn ? 'listening' : ''}`}></div>
          <button 
            type="button"
            className={`voice-orb-btn ${!micSystemOn ? '' : isFridayAwake ? 'awake' : 'standby'} ${status === 'processing' ? 'processing' : ''}`}
            onClick={handleVoiceToggle}
            title={micSystemOn ? "Power Off Friday" : "Power On Friday"}
          >
            <MicIcon />
          </button>
        </div>

        {/* Live Audio Waveform visualizer */}
        <div className={`waveform ${!micSystemOn ? '' : isFridayAwake ? 'active' : 'standby'}`}>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
        </div>

        {/* Live Transcript Display Area */}
        <div className="transcript-box">
          <span className="transcript-label">{!micSystemOn ? 'System Power Off' : isFridayAwake ? 'Active Command' : 'Wake Word Standby'}</span>
          <p className="transcript-text">
            {!micSystemOn 
              ? 'Click the mic button above to power on Friday.' 
              : transcript 
                ? `"${transcript}"` 
                : isFridayAwake 
                  ? 'Active! Say a command (or say "Sleep" to standby)...' 
                  : 'Standby... Say "Wake up Friday" to activate.'
            }
          </p>
          {aiReplyText && (
            <div style={{ marginTop: '12px', padding: '10px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '8px', borderLeft: '3px solid #6366f1', fontStyle: 'italic', fontSize: '13px', color: '#e0e7ff', lineHeight: '1.5' }}>
              <strong> </strong>"<Typewriter text={aiReplyText} speed={30} />"
            </div>
          )}
        </div>
      </section>

      {/* Text Command Input Bar */}
      <section className="glass-panel" style={{ padding: '12px' }}>
        <form onSubmit={handleTextSubmit} className="command-input-form">
          <div className="input-container">
            <span className="keyboard-icon">⌨</span>
            <input 
              ref={inputRef}
              type="text" 
              className="text-command-input"
              placeholder="Type command (e.g. click Login)..."
              value={commandText}
              onChange={(e) => setCommandText(e.target.value)}
            />
          </div>
          <button 
            type="submit" 
            className="send-btn"
            disabled={!commandText.trim()}
          >
            <SendIcon />
          </button>
        </form>
      </section>

      {/* Suggestions Container */}
      <section className="glass-panel suggestions-panel">
        <h2>
          <LightbulbIcon /> Suggestions
        </h2>
        <div className="suggestions-grid">
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("open youtube")}>Open YouTube</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("next tab")}>Next Tab</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("previous tab")}>Previous Tab</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("go back")}>Go Back</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("go forward")}>Go Forward</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("scroll down")}>Scroll Down</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("scroll up")}>Scroll Up</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("refresh page")}>Refresh Page</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("read page")}>Summarize Page</button>
          <button type="button" className="suggestion-chip" onClick={() => handleSuggestionClick("close this tab")}>Close This Tab</button>
        </div>
      </section>

      {/* Actions and Command logs */}
      <section className="glass-panel log-panel">
        <h2>
          <HistoryIcon /> Action Log
        </h2>
        <div className="log-list">
          {logs.length > 0 ? (
            logs.map(log => (
              <div className="log-item" key={log.id}>
                <span className="log-time">{log.time}</span>
                <span className={`log-status-dot ${log.infoOnly ? 'info' : log.success ? 'success' : 'error'}`}></span>
                <span className="log-message" title={log.text}>{log.text}</span>
              </div>
            ))
          ) : (
            <div className="log-empty">No actions logged yet.</div>
          )}
        </div>
      </section>

      {/* Settings / Controls */}
      <section className="glass-panel settings-panel">
        <h2>
          <ShieldIcon /> Permissions & Feedback
        </h2>
        <div className="setting-row">
          <div className="setting-label-group">
            <span className="setting-title">Page Control (DOM Access)</span>
            <span className="setting-desc">Allow extension to select/click items on active tabs</span>
          </div>
          <label className="switch">
            <input 
              type="checkbox" 
              checked={pageAccessEnabled}
              onChange={(e) => {
                setPageAccessEnabled(e.target.checked);
                addLog(`Page DOM Control toggled ${e.target.checked ? 'ON' : 'OFF'}`, true, true);
              }}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="setting-row">
          <div className="setting-label-group">
            <span className="setting-title">Voice Feedback</span>
            <span className="setting-desc">Read agent speech logs and results aloud</span>
          </div>
          <label className="switch">
            <input 
              type="checkbox" 
              checked={speechFeedbackEnabled}
              onChange={(e) => {
                setSpeechFeedbackEnabled(e.target.checked);
                addLog(`Voice readback toggled ${e.target.checked ? 'ON' : 'OFF'}`, true, true);
              }}
            />
            <span className="slider"></span>
          </label>
        </div>
      </section>
    </>
  );
}

export default App;
