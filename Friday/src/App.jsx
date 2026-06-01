import { useState, useEffect, useRef } from 'react';

// ==========================================
// SVG Icons
// ==========================================
const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </svg>
);

const WindowControls = () => (
  <div className="window-controls">
    <span>&#x2014;</span>
    <span className="square"></span>
    <span>&#x2715;</span>
  </div>
);

// ==========================================
// Main App Component
// ==========================================
function App() {
  const [isBooted, setIsBooted] = useState(false);
  const [systemPower, setSystemPower] = useState(false);
  const [isAwake, setIsAwake] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // HUD Text State
  const [mainText, setMainText] = useState("Hello, I'm Friday");
  const [subText, setSubText] = useState("How can I help you today?");
  const [statusText, setStatusText] = useState("Listening...");

  // Conversational Memory
  const [chatHistory, setChatHistory] = useState([]);

  const recognitionRef = useRef(null);
  const systemPowerRef = useRef(false);
  const isAwakeRef = useRef(false);

  // Setup Speech Recognition on mount
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {

        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (interimTranscript && isAwakeRef.current && !isProcessing) {
          setStatusText(`"${interimTranscript}"`);
        }

        if (finalTranscript) {
          const lowerCmd = finalTranscript.toLowerCase().trim();
          const cleanCmd = lowerCmd.replace(/[.,!?]/g, "").trim();

          // Interrupt Friday if she is speaking
          if (window.speechSynthesis && window.speechSynthesis.speaking) {
            if (cleanCmd.includes('stop') || cleanCmd.includes('quiet') || cleanCmd.includes('shut up') || cleanCmd.includes('friday stop')) {
              window.speechSynthesis.cancel();
              setStatusText("Interrupted.");
            }
            return; // Ignore other input to prevent feedback loops while speaking
          }

          if (!isAwakeRef.current) {
            if (cleanCmd.includes('wake up friday') || cleanCmd.includes('hello friday') || cleanCmd.includes('friday wake up') || cleanCmd.includes('hello')) {
              isAwakeRef.current = true;
              setIsAwake(true);
              speak("Online and ready, Sir.");
              setMainText("F.R.I.D.A.Y");
              setSubText("Online and ready, Sir.");
            }
          } else {
            if (cleanCmd.includes('go to sleep') || cleanCmd.includes('sleep friday') || cleanCmd.includes('goodbye friday') || cleanCmd === 'sleep') {
              isAwakeRef.current = false;
              setIsAwake(false);
              setChatHistory([]);
              speak("Standing by.");
              setMainText("SYSTEM STANDBY");
              setSubText("AWAITING WAKE PROTOCOL...");
              setStatusText("HIBERNATING...");
            } else {
              handleUserCommand(finalTranscript);
            }
          }
        }
      };

      recognition.onerror = (event) => {
        console.error("Speech error", event.error);
        if (event.error === 'not-allowed') {
          setSystemPower(false);
          systemPowerRef.current = false;
        }
      };

      recognition.onend = () => {
        if (systemPowerRef.current) {
          try {
            recognition.start();
          } catch (e) { }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
    } else {
      console.error("Speech Recognition API not supported in this browser.");
    }

    // Force load voices on mount for Chrome
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null; // Prevent restart loop
        recognitionRef.current.stop();
      }
    };
  }, []);

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      
      const voices = window.speechSynthesis.getVoices();
      // Search for British male voices (J.A.R.V.I.S style)
      const jarvisVoice = voices.find(v => v.name.includes('Google UK English Male')) || 
                          voices.find(v => v.name.includes('George')) ||
                          voices.find(v => v.lang === 'en-GB' && v.name.includes('Male')) ||
                          voices.find(v => v.lang === 'en-GB');

      if (jarvisVoice) {
        utterance.voice = jarvisVoice;
      }

      utterance.rate = 0.95; // Calm and deliberate
      utterance.pitch = 0.8; // Slightly deeper, sophisticated pitch

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    }
  };

  const playBootSound = () => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    // Sweep up oscillator
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.5);

    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.0);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 1.0);

    // High-tech beep
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(800, ctx.currentTime);
      gain2.gain.setValueAtTime(0.1, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start();
      osc2.stop(ctx.currentTime + 0.1);
    }, 400);
  };

  const handleVoiceClick = () => {
    if (!isBooted) {
      // First boot up sequence!
      setIsBooted(true);
      setSystemPower(true);
      systemPowerRef.current = true;
      setIsAwake(true);
      isAwakeRef.current = true;
      playBootSound();

      setTimeout(() => {
        speak("Friday systems online.");
      }, 1000);

      recognitionRef.current?.start();
      return;
    }

    if (systemPowerRef.current) {
      setSystemPower(false);
      systemPowerRef.current = false;
      isAwakeRef.current = false;
      setIsAwake(false);
      setIsBooted(false); // Can completely shut down to the single button
      recognitionRef.current?.stop();
      if (window.speechSynthesis.speaking) window.speechSynthesis.cancel();
    }
  };

  const handleUserCommand = async (command) => {
    setStatusText(`"${command}"`);
    setMainText("Processing");
    setSubText("Running automation checks...");
    setIsProcessing(true);

    const lowerCmd = command.toLowerCase();

    const automationKeywords = [
      'open', 'search', 'volume', 'mute', 'play', 'pause', 'next track', 'previous track',
      'youtube', 'chrome', 'vscode', 'notepad', 'calculator', 'click', 'switch', 'close', 'refresh', 'tab', 'screenshot'
    ];

    const isAutomation = automationKeywords.some(keyword => lowerCmd.includes(keyword));

    try {
      let endpoint = isAutomation ? "http://127.0.0.1:8000/execute-automation/" : "http://127.0.0.1:8000/ask-ai/";
      let payload = isAutomation ? { command: command, history: chatHistory } : { question: command };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok && data.status === "success" && data.response) {
        const aiResponse = data.response;
        
        if (isAutomation) {
            setChatHistory(prev => {
                const newHistory = [
                    ...prev,
                    { role: "user", content: command },
                    { role: "assistant", content: aiResponse }
                ];
                return newHistory.slice(-10);
            });
        }

        setMainText(isAutomation ? "Automation Complete" : "F.R.I.D.A.Y");
        setSubText(aiResponse);
        setStatusText("Listening...");
        speak(aiResponse);
      } else {
        throw new Error(data.error || "Unknown backend error");
      }
    } catch (error) {
      console.error("API Error:", error);
      setMainText("Error");
      setSubText("Could not reach backend servers.");
      speak("I'm sorry, Sir. I couldn't reach the backend server.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate massive waveform bars (60 bars)
  const renderWaveform = () => {
    const bars = [];
    const totalBars = 60;

    for (let i = 0; i < totalBars; i++) {
      // Create a bell curve effect for the heights (taller in middle)
      const distFromCenter = Math.abs(i - (totalBars / 2));
      const maxDist = totalBars / 2;
      const intensity = 1 - (distFromCenter / maxDist);

      // random delay for animation phase
      const delay = Math.random() * -2;
      // Base height
      const baseHeight = Math.max(10, intensity * 150);

      bars.push(
        <div
          key={i}
          className={`hud-bar ${isSpeaking ? 'speaking' : ''}`}
          style={{
            height: isSpeaking ? `${baseHeight}px` : '2px',
            animationDelay: `${delay}s`,
            opacity: isSpeaking ? Math.max(0.2, intensity) : 0.05
          }}
        ></div>
      );
    }
    return bars;
  };

  if (!isBooted) {
    return (
      <div className="pre-boot-container">
        <button className="pre-boot-orb" onClick={handleVoiceClick}>
          <MicIcon />
          <div className="pulse-ring"></div>
        </button>
        <div className="boot-hint">Click to initialize F.R.I.D.A.Y</div>
      </div>
    );
  }

  return (
    <div className={`hud-container ${isBooted ? 'booted' : ''}`}>
      {/* Corner Brackets */}
      <div className="corner top-left"></div>
      <div className="corner top-right"></div>
      <div className="corner bottom-left"></div>
      <div className="corner bottom-right"></div>

      {/* Top HUD Bar */}
      <div className="hud-top-bar">
        <div className="hud-logo">
          <div className="friday-title">FRIDAY</div>
          <div className="friday-subtitle">AI ASSISTANT</div>
        </div>

        <div className="hud-center-decor">
          <div className="line-dec"></div>
          <div className="hud-motto">Always at your service.</div>
          <div className="line-dec"></div>
        </div>

        <div className="hud-controls">
          <WindowControls />
          <div className="hud-online">
            <span className="dot"></span> ONLINE
          </div>
        </div>
      </div>

      {/* Massive Waveform */}
      <div className="hud-waveform">
        {renderWaveform()}
      </div>

      {/* Center Text Area (Moved to bottom above status) */}
      <div className="hud-bottom-container">
        <div className="hud-main-text">
          <h1 dangerouslySetInnerHTML={{ __html: mainText.replace('Friday', '<span class="text-blue">Friday</span>') }}></h1>
          <h2>{subText}</h2>
        </div>

        {/* Bottom Status Container */}
        <div className="hud-bottom-status">
          <div className="status-box" onClick={handleVoiceClick}>
            <span className="status-label">{isProcessing ? "Processing..." : statusText}</span>
            <div className="dotted-line"></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
