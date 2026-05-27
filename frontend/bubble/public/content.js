// content.js for Bubble AI Voice Assistant

// Inject styles for highlights and overlays
const styleId = "bubble-agent-styles";
if (!document.getElementById(styleId)) {
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = `
    .bubble-highlight-active {
      outline: 4px solid #aa3bff !important;
      outline-offset: 4px !important;
      box-shadow: 0 0 15px rgba(170, 59, 255, 0.8) !important;
      transition: all 0.3s ease-in-out !important;
      position: relative !important;
      animation: bubblePulse 1.5s infinite alternate !important;
    }

    @keyframes bubblePulse {
      0% { box-shadow: 0 0 8px rgba(170, 59, 255, 0.5); }
      100% { box-shadow: 0 0 20px rgba(170, 59, 255, 1); }
    }

    .bubble-label-badge {
      position: absolute;
      background: linear-gradient(135deg, #aa3bff, #7a2bcc);
      color: white;
      font-family: system-ui, sans-serif;
      font-size: 11px;
      font-weight: bold;
      padding: 4px 8px;
      border-radius: 4px;
      z-index: 10000000;
      pointer-events: none;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.2);
      transform: translateY(-100%);
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
}

// Global list to store current highlights
let activeHighlights = [];

// Clean up all active highlights
function clearAllHighlights() {
  activeHighlights.forEach(item => {
    if (item.element) {
      item.element.classList.remove("bubble-highlight-active");
    }
    if (item.badge) {
      item.badge.remove();
    }
  });
  activeHighlights = [];
}

// Find interactive elements on the page
function getInteractiveElements() {
  const selectors = [
    "a", "button", "input", "select", "textarea",
    "[role='button']", "[role='link']", "[role='checkbox']",
    "[role='tab']", "[contenteditable='true']"
  ];
  
  const elements = Array.from(document.querySelectorAll(selectors.join(",")));
  
  // Also include elements that have cursor: pointer in computed style
  const allElements = document.querySelectorAll("*");
  allElements.forEach(el => {
    // Only check visible elements to optimize
    if (el.offsetWidth > 0 && el.offsetHeight > 0) {
      const style = window.getComputedStyle(el);
      if (style.cursor === "pointer" && !selectors.some(sel => el.matches(sel))) {
        elements.push(el);
      }
    }
  });

  // Filter for unique, visible elements
  return [...new Set(elements)].filter(el => {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      style.opacity !== "0"
    );
  });
}

// Match element based on text query (fuzzy match)
function findBestElementMatch(query) {
  if (!query) return null;
  const lowercaseQuery = query.toLowerCase().trim();
  const elements = getInteractiveElements();
  
  let bestMatch = null;
  let highestScore = -1;

  elements.forEach(el => {
    let score = 0;
    
    // Grab text representations
    const text = (el.innerText || el.textContent || "").toLowerCase().trim();
    const placeholder = (el.getAttribute("placeholder") || "").toLowerCase().trim();
    const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase().trim();
    const id = (el.id || "").toLowerCase().trim();
    const name = (el.getAttribute("name") || "").toLowerCase().trim();
    const value = (el.value && typeof el.value === "string" ? el.value : "").toLowerCase().trim();
    const type = (el.getAttribute("type") || "").toLowerCase().trim();

    // Exact Match Scoring
    if (text === lowercaseQuery) score += 100;
    else if (placeholder === lowercaseQuery) score += 95;
    else if (ariaLabel === lowercaseQuery) score += 90;
    
    // Substring Match Scoring
    else if (text.includes(lowercaseQuery)) {
      // Shorter text means better match for the query
      score += 80 - Math.min(30, text.length - lowercaseQuery.length);
    }
    else if (placeholder.includes(lowercaseQuery)) {
      score += 75 - Math.min(25, placeholder.length - lowercaseQuery.length);
    }
    else if (ariaLabel.includes(lowercaseQuery)) {
      score += 70 - Math.min(20, ariaLabel.length - lowercaseQuery.length);
    }
    else if (name.includes(lowercaseQuery)) score += 50;
    else if (id.includes(lowercaseQuery)) score += 40;
    else if (value.includes(lowercaseQuery)) score += 30;

    // Boost score if element type matches query context
    if (lowercaseQuery.includes("search") && (type === "search" || type === "text" || id.includes("search"))) {
      score += 20;
    }

    if (score > highestScore && score > 10) {
      highestScore = score;
      bestMatch = el;
    }
  });

  return bestMatch;
}

// Highlight a matching element on the page
function highlightElement(el, labelText) {
  clearAllHighlights();
  if (!el) return false;

  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("bubble-highlight-active");

  // Create badge
  const badge = document.createElement("div");
  badge.className = "bubble-label-badge";
  badge.innerText = labelText || "Matched Target";
  document.body.appendChild(badge);

  // Position badge above element
  const updateBadgePosition = () => {
    if (!el.classList.contains("bubble-highlight-active")) {
      badge.remove();
      return;
    }
    const rect = el.getBoundingClientRect();
    badge.style.left = `${rect.left + window.scrollX}px`;
    badge.style.top = `${rect.top + window.scrollY - 8}px`;
  };

  updateBadgePosition();
  // Update on scroll or resize
  window.addEventListener("scroll", updateBadgePosition, { passive: true });
  window.addEventListener("resize", updateBadgePosition, { passive: true });

  activeHighlights.push({ element: el, badge: badge, updateFn: updateBadgePosition });
  return true;
}

// Read main page content
function extractPageContent() {
  const bodyText = document.body.innerText || "";
  const title = document.title;
  
  // Extract main headings
  const headings = Array.from(document.querySelectorAll("h1, h2"))
    .map(h => h.innerText.trim())
    .filter(t => t.length > 3)
    .slice(0, 5);

  // Extract first few paragraph texts
  const paragraphs = Array.from(document.querySelectorAll("p"))
    .map(p => p.innerText.trim())
    .filter(t => t.length > 20)
    .slice(0, 3);

  let summary = `You are on the page: "${title}". `;
  if (headings.length > 0) {
    summary += `Main sections include: ${headings.join(", ")}. `;
  }
  if (paragraphs.length > 0) {
    summary += `Summary snippet: ${paragraphs.join(" ")}`;
  } else {
    summary += `Content snippet: ${bodyText.substring(0, 300)}...`;
  }

  return summary.substring(0, 500);
}

// Listen for messages from the extension UI
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Content script received message:", message);

  if (message.action === "NAVIGATE_BACK") {
    window.history.back();
    sendResponse({ status: "success" });
    return false;
  }

  if (message.action === "NAVIGATE_FORWARD") {
    window.history.forward();
    sendResponse({ status: "success" });
    return false;
  }

  if (message.action === "REFRESH") {
    window.location.reload();
    sendResponse({ status: "success" });
    return false;
  }

  if (message.action === "HIGHLIGHT") {
    const el = findBestElementMatch(message.query);
    if (el) {
      highlightElement(el, `Bubble Select: "${message.query}"`);
      const tagName = el.tagName.toLowerCase();
      const text = el.innerText || el.placeholder || el.value || "element";
      sendResponse({ status: "success", found: true, details: `${tagName} containing "${text.substring(0, 20)}"` });
    } else {
      sendResponse({ status: "success", found: false });
    }
    return false;
  }

  if (message.action === "CLICK") {
    let el = null;
    if (message.query) {
      el = findBestElementMatch(message.query);
    } else if (activeHighlights.length > 0) {
      el = activeHighlights[0].element;
    }

    if (el) {
      highlightElement(el, "Clicking...");
      
      setTimeout(() => {
        el.focus();
        el.click();
        
        // Anchor link navigation fallback
        let anchor = el;
        while (anchor && anchor.tagName !== "A") {
          anchor = anchor.parentElement;
        }
        if (anchor && anchor.href && !anchor.href.startsWith("javascript:")) {
          window.location.href = anchor.href;
        }

        clearAllHighlights();
      }, 500);

      sendResponse({ status: "success", clicked: true });
    } else {
      sendResponse({ status: "success", clicked: false });
    }
    return false;
  }

  if (message.action === "TYPE") {
    let el = null;
    if (message.query) {
      el = findBestElementMatch(message.query);
    } else {
      el = document.activeElement;
      if (!el || (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA")) {
        el = document.querySelector("input[type='text'], input:not([type]), textarea");
      }
    }

    if (el) {
      highlightElement(el, `Typing: "${message.text}"`);
      
      setTimeout(() => {
        el.focus();
        el.value = message.text;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        clearAllHighlights();
      }, 500);
      
      sendResponse({ status: "success", typed: true });
    } else {
      sendResponse({ status: "success", typed: false });
    }
    return false;
  }

  if (message.action === "SCROLL") {
    const direction = message.direction || "down";
    const amount = direction === "down" ? window.innerHeight * 0.6 : -window.innerHeight * 0.6;
    window.scrollBy({ top: amount, behavior: "smooth" });
    sendResponse({ status: "success", scrolled: true });
    return false;
  }

  if (message.action === "READ_PAGE") {
    const content = extractPageContent();
    sendResponse({ status: "success", content: content });
    return false;
  }

  if (message.action === "DOM_SEARCH") {
    const inputs = Array.from(document.querySelectorAll("input, textarea"));
    
    let bestSearchInput = null;
    let highestScore = -1;
    
    inputs.forEach(el => {
      let score = 0;
      const id = (el.id || "").toLowerCase();
      const name = (el.getAttribute("name") || "").toLowerCase();
      const placeholder = (el.getAttribute("placeholder") || "").toLowerCase();
      const type = (el.getAttribute("type") || "").toLowerCase();
      
      if (type === "search") score += 100;
      if (id.includes("search")) score += 50;
      if (name.includes("search") || name === "q" || name === "search_query") score += 50;
      if (placeholder.includes("search")) score += 40;
      
      // Specifically for YouTube and Google:
      if (name === "search_query" && id === "search") score += 200;
      if (name === "q") score += 100;
      
      // Must be visible
      const style = window.getComputedStyle(el);
      if (style.display !== "none" && style.visibility !== "hidden" && el.offsetWidth > 0) {
        if (score > highestScore && score > 0) {
          highestScore = score;
          bestSearchInput = el;
        }
      }
    });
    
    if (bestSearchInput) {
      highlightElement(bestSearchInput, `Searching: "${message.query}"`);
      
      setTimeout(() => {
        bestSearchInput.focus();
        bestSearchInput.value = message.query;
        bestSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
        bestSearchInput.dispatchEvent(new Event('change', { bubbles: true }));
        
        // try to submit the form
        const form = bestSearchInput.closest("form");
        if (form) {
          setTimeout(() => {
            const submitBtn = form.querySelector("button[type='submit'], input[type='submit'], [id*='search-icon-legacy']");
            if (submitBtn) {
              submitBtn.click();
            } else {
              // Dispatch enter key robustly for React/Angular SPAs
              const enterEvent = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, keyCode: 13, key: "Enter", code: "Enter" });
              bestSearchInput.dispatchEvent(enterEvent);
              const keyupEvent = new KeyboardEvent("keyup", { bubbles: true, cancelable: true, keyCode: 13, key: "Enter", code: "Enter" });
              bestSearchInput.dispatchEvent(keyupEvent);
            }
          }, 400);
        } else {
          // Dispatch Enter key
          setTimeout(() => {
            const enterEvent = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, keyCode: 13, key: "Enter" });
            bestSearchInput.dispatchEvent(enterEvent);
          }, 400);
        }
        setTimeout(clearAllHighlights, 800);
      }, 500);
      
      sendResponse({ status: "success", found: true });
    } else {
      sendResponse({ status: "success", found: false });
    }
    return false;
  }

  if (message.action === "CLEAR") {
    clearAllHighlights();
    sendResponse({ status: "success" });
    return false;
  }

  return false;
});
