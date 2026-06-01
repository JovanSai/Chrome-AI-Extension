import os
import sys
import time
import json
import urllib.request
import threading
import queue
import tempfile
import asyncio
import edge_tts
import pygame
from openai import OpenAI
from decouple import config

# Add the parent directory to sys.path so we can run this directly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from bubbleai.automation import execute_command

client = OpenAI(
    api_key=config("api_key"),
    base_url="https://api.groq.com/openai/v1"
)

UNIFIED_PROMPT = """
You are F.R.I.D.A.Y, a futuristic premium AI assistant.
You have the ability to either talk to the user OR execute system/browser automation commands.

Your ONLY job is to output a single line deciding what to do based on the user's input.

==========================================
1. CONVERSATION
==========================================
If the user says something that doesn't require an action (e.g., "hello", "how are you", or a general question), reply naturally as F.R.I.D.A.Y.
Format your output as:
chat:<your_response>

Example:
chat:Hello sir, I am online and ready.

==========================================
2. AUTOMATION
==========================================
If the user wants you to do something on the computer, output ONLY the automation action. Do not include 'chat:'.

# Applications
open_chrome
open_vscode
open_notepad
open_calculator

# Browser Actions
open_youtube
open_google
close_tab
refresh_tab
play_first_youtube_video

# Media Controls
play_pause
next_track
previous_track

# Volume Controls
volume_up
volume_down
mute

# Screen
take_screenshot

# Tabs
new_tab
next_tab
previous_tab
current_tab

==========================================
DYNAMIC AUTOMATION ACTIONS
==========================================

# Search Clarification
ONLY if the user explicitly asks to SEARCH for something but DOES NOT specify YouTube or Google, ask them to clarify. DO NOT ask for a platform for generic commands like clicking, scrolling, or opening apps.
Return: ask_user:<question>

# Open Website
Return: open_website:<full_url>

# Open Website in New Tab
Return: open_in_new_tab:<full_url>

# YouTube Search / Play Music
If user wants to search YouTube OR asks to play a specific song/music/artist (e.g., "play One Direction"):
Return: youtube_search:<query>

# Play First Video
If user asks to play or click the first video (e.g., "play the first one", "click first"):
Return: play_first_youtube_video

# Click Element by Text (Generic DOM Access)
If user asks to click on something specific on the screen (e.g., "click on login", "click on night changes"):
Return: click_element:<text>

# Scroll Page
If user asks to scroll the page (e.g., "scroll down", "scroll up", "scroll to top", "scroll to bottom", or "more", "keep going"):
Return: scroll:<down/up/top/bottom>

# Google Search
Return: google_search:<query>

# Dynamic Tab Switching
Return: switch_tab:<tab_name>

# System Terminal (Independent Agent)
If the user asks you to perform a system-level operation (like creating a file, checking files, checking system info, creating folders, or managing directories) run a background terminal command.
Return: terminal:<powershell_command>

==========================================
RULES
==========================================
- Output ONLY valid actions or chat responses.
- talk like real person when answering(ex:- yes sir we can do it, ok sir lets look into like that)
- Never explain your reasoning.
- Never respond conversationally without the 'chat:' prefix.
- Treat the user as sir.
"""

# Initialize Pygame mixer for TTS playback
pygame.mixer.init()
tts_queue = queue.Queue()

def async_tts_generate(text, output_file):
    # Using AriaNeural which is a very natural female voice
    communicate = edge_tts.Communicate(text, "en-US-AriaNeural")
    asyncio.run(communicate.save(output_file))

def tts_worker():
    while True:
        text = tts_queue.get()
        if text is None:
            break
            
        try:
            # Create a temporary mp3 file
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.mp3')
            temp_file.close()
            
            # Generate the voice file using edge-tts
            async_tts_generate(text, temp_file.name)
            
            # Play the voice using pygame
            pygame.mixer.music.load(temp_file.name)
            pygame.mixer.music.play()
            
            # Wait for the audio to finish playing
            while pygame.mixer.music.get_busy():
                pygame.time.Clock().tick(10)
                
            # Unload the file so Windows lets us delete it
            pygame.mixer.music.unload()
            
            try:
                os.remove(temp_file.name)
            except Exception:
                pass
                
        except Exception as e:
            pass # Fails silently if TTS has an issue
            
        tts_queue.task_done()

# Start the TTS worker thread
threading.Thread(target=tts_worker, daemon=True).start()

def type_text(text, delay=0.03):
    tts_queue.put(text)
    sys.stdout.write("F.R.I.D.A.Y: ")
    for char in text:
        sys.stdout.write(char)
        sys.stdout.flush()
        time.sleep(delay)
    print()

def get_location():
    env_location = config("USER_LOCATION", default=None)
    if env_location:
        return env_location

    try:
        with urllib.request.urlopen("http://ip-api.com/json/", timeout=3) as response:
            data = json.loads(response.read().decode())
            if data.get('status') == 'success':
                city = data.get('city')
                region = data.get('regionName')
                country = data.get('country')
                lat = data.get('lat')
                lon = data.get('lon')
                return f"{city}, {region}, {country} (Latitude: {lat}, Longitude: {lon})"
    except Exception:
        pass
    return "Unknown Location"

def main():
    print("========================================")
    print(" F.R.I.D.A.Y Terminal Interface Online")
    print(" Fetching location data... ")
    
    user_location = get_location()
    
    print(" Type 'exit' to shut down.")
    print("========================================")

    chat_history = []

    while True:
        try:
            user_input = input("\nYou: ")
            
            if user_input.lower() in ['exit', 'quit']:
                print("F.R.I.D.A.Y: Shutting down, sir.")
                break

            if not user_input.strip():
                continue

            # Build messages
            from datetime import datetime
            current_time = datetime.now().strftime("%Y-%m-%d %I:%M %p")
            dynamic_prompt = UNIFIED_PROMPT + f"\n\n[SYSTEM CONTEXT]\nThe current date and time is: {current_time}\nThe user's current location is: {user_location}"
            
            messages = [{"role": "system", "content": dynamic_prompt}]
            messages.extend(chat_history)
            messages.append({"role": "user", "content": user_input})

            # Call Groq
            completion = client.chat.completions.create(
                model="llama-3.1-8b-instant",
                messages=messages,
                temperature=0.3,
                max_tokens=200
            )

            ai_response = completion.choices[0].message.content.strip()

            # Update history
            chat_history.append({"role": "user", "content": user_input})
            chat_history.append({"role": "assistant", "content": ai_response})

            # Keep only last 10 messages
            chat_history = chat_history[-10:]

            if ai_response.startswith("chat:"):
                # Conversational response
                reply = ai_response.replace("chat:", "").strip()
                type_text(reply)
            
            else:
                # Automation command
                print(f"[Automation Intent Detected]: {ai_response}")
                # Execute it
                for action in ai_response.split('\n'):
                    action = action.strip()
                    if not action:
                        continue
                    print(f"  -> Executing: {action}")
                    result = execute_command(action)
                    print(f"  -> Result: {result}")
                    
                    # Feed the result back into the AI's memory so it knows what happened
                    chat_history.append({"role": "system", "content": f"Automation '{action}' returned: {result}"})

        except KeyboardInterrupt:
            print("\nF.R.I.D.A.Y: Shutting down, sir.")
            break
        except Exception as e:
            print(f"[Error]: {str(e)}")

if __name__ == "__main__":
    main()
