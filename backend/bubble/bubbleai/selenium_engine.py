from selenium import webdriver

from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys

from selenium.webdriver.chrome.options import Options

import time


# ==========================================
# CHROME OPTIONS
# ==========================================

chrome_options = Options()

chrome_options.add_experimental_option(
    "detach",
    True
)


# ==========================================
# START DRIVER
# ==========================================

_driver = None

def get_driver():
    global _driver
    if _driver is None:
        _driver = webdriver.Chrome(options=chrome_options)
    else:
        try:
            # Check if the browser was closed manually by the user
            _ = _driver.window_handles
        except Exception:
            _driver = webdriver.Chrome(options=chrome_options)
    return _driver


# ==========================================
# OPEN WEBSITE
# ==========================================

def open_website(url):

    if not url.startswith("http"):
        url = "https://" + url

    get_driver().get(url)

    return f"Opened {url}"


# ==========================================
# OPEN YOUTUBE
# ==========================================

def open_youtube():

    get_driver().get("https://www.youtube.com")

    return "Opening YouTube"


# ==========================================
# OPEN GOOGLE
# ==========================================

def open_google():

    get_driver().get("https://www.google.com")

    return "Opening Google"


# ==========================================
# SEARCH YOUTUBE
# ==========================================

def search_youtube(query):

    get_driver().get("https://www.youtube.com")

    time.sleep(2)

    search_box = get_driver().find_element(
        By.NAME,
        "search_query"
    )

    search_box.clear()

    search_box.send_keys(query)

    search_box.send_keys(Keys.RETURN)

    return f"Searching YouTube for {query}"


# ==========================================
# SEARCH GOOGLE
# ==========================================

def search_google(query):

    get_driver().get("https://www.google.com")

    time.sleep(2)

    search_box = get_driver().find_element(
        By.NAME,
        "q"
    )

    search_box.clear()

    search_box.send_keys(query)

    search_box.send_keys(Keys.RETURN)

    return f"Searching Google for {query}"


# ==========================================
# NEW TAB
# ==========================================

def new_tab():

    get_driver().switch_to.new_window('tab')

    return "Opened new tab"


# ==========================================
# NEXT TAB
# ==========================================

def next_tab():

    tabs = get_driver().window_handles

    current = get_driver().current_window_handle

    index = tabs.index(current)

    next_index = (index + 1) % len(tabs)

    get_driver().switch_to.window(
        tabs[next_index]
    )

    return "Switched to next tab"


# ==========================================
# PREVIOUS TAB
# ==========================================

def previous_tab():

    tabs = get_driver().window_handles

    current = get_driver().current_window_handle

    index = tabs.index(current)

    previous_index = (index - 1) % len(tabs)

    get_driver().switch_to.window(
        tabs[previous_index]
    )

    return "Switched to previous tab"


# ==========================================
# DYNAMIC TAB SWITCH
# ==========================================

def switch_to_tab(tab_name):

    tab_name = tab_name.lower().strip()


    for handle in get_driver().window_handles:

        get_driver().switch_to.window(handle)

        title = get_driver().title.lower()

        current_url = get_driver().current_url.lower()


        # MATCH TITLE
        if tab_name in title:

            return f"Switched to {get_driver().title}"


        # MATCH URL
        if tab_name in current_url:

            return f"Switched to {get_driver().title}"


    return f"{tab_name} tab not found"


# ==========================================
# CURRENT TAB
# ==========================================

def current_tab():

    return get_driver().title


# ==========================================
# CLOSE CURRENT TAB
# ==========================================

def close_tab():

    get_driver().close()

    return "Closed current tab"


# ==========================================
# REFRESH CURRENT TAB
# ==========================================

def refresh_tab():

    get_driver().refresh()

    return "Refreshed current tab"


# ==========================================
# OPEN URL IN NEW TAB
# ==========================================

def open_in_new_tab(url):

    if not url.startswith("http"):
        url = "https://" + url

    get_driver().switch_to.new_window('tab')

    get_driver().get(url)

    return f"Opened {url} in new tab"


# ==========================================
# PLAY FIRST YOUTUBE VIDEO
# ==========================================

def play_first_youtube_video():

    try:
        time.sleep(2)
        first_video = get_driver().find_element(
            By.CSS_SELECTOR,
            "ytd-video-renderer a#video-title"
        )
        first_video.click()
        return "Playing the first video"
    except Exception as e:
        return f"Could not find a video to play: {str(e)}"


# ==========================================
# GENERIC DOM CLICK
# ==========================================

def click_element_by_text(text):

    try:
        driver = get_driver()
        script = """
        const searchText = arguments[0].toLowerCase();
        
        // 1. Find all elements on the page
        const allElements = Array.from(document.querySelectorAll('*'));
        
        // 2. Filter elements that contain the text and are visible
        const textMatches = allElements.filter(el => {
            return el.innerText && el.innerText.toLowerCase().includes(searchText) && el.offsetParent !== null;
        });

        if (textMatches.length === 0) return false;

        // 3. Find the deepest element (the one with the shortest text length that still matches)
        // This prevents us from clicking a giant container <div> instead of the actual link.
        textMatches.sort((a, b) => a.innerText.length - b.innerText.length);
        const targetNode = textMatches[0];

        // 4. If the deepest node isn't a link/button, traverse up to find its closest clickable parent
        const clickable = targetNode.closest('a, button, [role="button"], input[type="button"], input[type="submit"]') || targetNode;

        // Click it!
        clickable.click();
        return true;
        """
        result = driver.execute_script(script, text)
        if result:
            return f"Clicked on '{text}'"
        else:
            return f"Could not find anything clickable containing '{text}'"
    except Exception as e:
        return f"Error clicking element: {str(e)}"


# ==========================================
# SCROLL PAGE
# ==========================================

def scroll_page(direction):
    try:
        driver = get_driver()
        if direction == "down":
            driver.execute_script("window.scrollBy({top: window.innerHeight * 0.8, behavior: 'smooth'});")
            return "Scrolled down"
        elif direction == "up":
            driver.execute_script("window.scrollBy({top: -window.innerHeight * 0.8, behavior: 'smooth'});")
            return "Scrolled up"
        elif direction == "top":
            driver.execute_script("window.scrollTo({top: 0, behavior: 'smooth'});")
            return "Scrolled to top"
        elif direction == "bottom":
            driver.execute_script("window.scrollTo({top: document.body.scrollHeight, behavior: 'smooth'});")
            return "Scrolled to bottom"
        return "Unknown scroll direction"
    except Exception as e:
        return f"Error scrolling: {str(e)}"
