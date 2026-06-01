import os
import pyautogui
import time
import subprocess

from .selenium_engine import (

    open_youtube,
    open_google,
    search_youtube,
    search_google,
    new_tab,
    next_tab,
    previous_tab,
    switch_to_tab,
    current_tab,
    close_tab,
    refresh_tab,
    open_website,
    open_in_new_tab,
    play_first_youtube_video,
    click_element_by_text,
    scroll_page,
    youtube_next_video,
    youtube_previous_video

)


# ==========================================
# OPEN APPLICATIONS
# ==========================================

def open_chrome():

    os.system("start chrome")


def open_vscode():

    os.system("code")


def open_notepad():

    os.system("notepad")


def open_calculator():

    os.system("calc")


# ==========================================
# MEDIA CONTROLS
# ==========================================

def play_pause():

    pyautogui.press("playpause")


def next_track():

    pyautogui.press("nexttrack")


def previous_track():

    pyautogui.press("prevtrack")


# ==========================================
# VOLUME CONTROLS
# ==========================================

def volume_up(levels=5):

    for _ in range(levels):

        pyautogui.press("volumeup")


def volume_down(levels=5):

    for _ in range(levels):

        pyautogui.press("volumedown")


def mute():

    pyautogui.press("volumemute")


# ==========================================
# SCREENSHOT
# ==========================================

def take_screenshot():

    screenshot = pyautogui.screenshot()

    filename = f"screenshot_{int(time.time())}.png"

    screenshot.save(filename)

    return filename


# ==========================================
# MASTER ENGINE
# ==========================================

def execute_command(action):

    print(f"Executing command: '{action}'")
    action = action.lower()


    # ==========================================
    # SELENIUM / BROWSER ACTIONS
    # ==========================================

    # OPEN YOUTUBE
    if action == "open_youtube":

        return open_youtube()


    # OPEN GOOGLE
    elif action == "open_google":

        return open_google()


    # SEARCH YOUTUBE
    elif action.startswith("youtube_search:"):

        query = action.replace(
            "youtube_search:",
            ""
        )

        return search_youtube(query)


    # PLAY FIRST YOUTUBE VIDEO
    elif action in ["play_first_youtube_video", "open_first_youtube_video", "click_first_youtube_video"]:
        
        return play_first_youtube_video()



    # CLICK ELEMENT
    elif action.startswith("click_element:"):
        text = action.replace("click_element:", "").strip()
        return click_element_by_text(text)


    # SCROLL PAGE
    elif action.startswith("scroll:"):
        direction = action.replace("scroll:", "").strip()
        return scroll_page(direction)

    # SEARCH GOOGLE
    elif action.startswith("google_search:"):

        query = action.replace(
            "google_search:",
            ""
        )

        return search_google(query)


    # NEW TAB
    elif action == "new_tab":

        return new_tab()


    # NEXT TAB
    elif action == "next_tab":

        return next_tab()


    # PREVIOUS TAB
    elif action == "previous_tab":

        return previous_tab()


    # SWITCH TO SPECIFIC TAB
    elif action.startswith("switch_tab:"):

        tab_name = action.replace(
            "switch_tab:",
            ""
        )

        return switch_to_tab(tab_name)


    # CURRENT TAB
    elif action == "current_tab":

        return current_tab()


    # CLOSE TAB
    elif action == "close_tab":

        return close_tab()


    # REFRESH TAB
    elif action == "refresh_tab":

        return refresh_tab()


    # OPEN WEBSITE
    elif action.startswith("open_website:"):

        url = action.replace(
            "open_website:",
            ""
        )

        return open_website(url)


    # OPEN IN NEW TAB
    elif action.startswith("open_in_new_tab:"):

        url = action.replace(
            "open_in_new_tab:",
            ""
        )

        return open_in_new_tab(url)


    # ASK USER CLARIFICATION
    elif action.startswith("ask_user:"):

        question = action.replace(
            "ask_user:",
            ""
        )

        return question


    # ==========================================
    # SYSTEM TERMINAL (INDEPENDENT AGENT)
    # ==========================================
    
    elif action.startswith("terminal:"):
        cmd = action.replace("terminal:", "").strip()
        print(f"  -> Running background terminal command: {cmd}")
        try:
            result = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=15)
            output = result.stdout.strip()
            error = result.stderr.strip()
            
            if error and not output:
                return f"Error: {error}"
            elif output:
                return output[:500] + ("..." if len(output) > 500 else "")
            else:
                return "Command executed successfully with no output."
        except Exception as e:
            return f"Failed to execute command: {str(e)}"


    # ==========================================
    # SYSTEM APPLICATIONS
    # ==========================================

    elif action == "open_chrome":

        open_chrome()

        return "Opening Chrome"


    elif action == "open_vscode":

        open_vscode()

        return "Opening VS Code"


    elif action == "open_notepad":

        open_notepad()

        return "Opening Notepad"


    elif action == "open_calculator":

        open_calculator()

        return "Opening Calculator"


    # ==========================================
    # MEDIA CONTROLS
    # ==========================================

    elif action == "play_pause":

        play_pause()

        return "Toggling Media"


    elif action == "next_track":

        next_track()

        return "Playing Next Track"


    elif action == "previous_track":

        previous_track()

        return "Playing Previous Track"


    elif action == "youtube_next":
        
        return youtube_next_video()
        
        
    elif action == "youtube_previous":
    
        return youtube_previous_video()


    # ==========================================
    # VOLUME CONTROLS
    # ==========================================

    elif action == "volume_up":

        volume_up()

        return "Increasing Volume"


    elif action == "volume_down":

        volume_down()

        return "Decreasing Volume"


    elif action == "mute":

        mute()

        return "Muting Volume"


    # ==========================================
    # SCREENSHOT
    # ==========================================

    elif action == "take_screenshot":

        filename = take_screenshot()

        return f"Screenshot saved as {filename}"


    # ==========================================
    # UNKNOWN
    # ==========================================

    else:
        print(f"Failed to match command. Returning Unknown command for: '{action}'")
        return "Unknown command"

