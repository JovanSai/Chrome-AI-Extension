from openai import OpenAI
from decouple import config
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .automation import execute_command
import os

client = OpenAI(
    api_key=config("api_key"),
    base_url="https://api.groq.com/openai/v1"
)

SYSTEM_PROMPT = """
You are Friday, a futuristic premium AI assistant.

Rules:
- Be concise and intelligent.
- make human conversations
- Speak naturally
- Keep responses short unless explanation is needed.
- greet user as sir or boss
"""
@api_view(['POST'])
def ask_ai(request):
    try:
        question = request.data.get("question")
        if not question:
            return Response({
                "error": "Question is required"
            }, status=400)
        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {
                    "role": "system",
                    "content": SYSTEM_PROMPT
                },
                {
                    "role": "user",
                    "content": question
                }
            ],
            temperature=0.5,
            max_tokens=200
        )
        ai_response = completion.choices[0].message.content
        return Response({
            "status": "success",
            "question": question,
            "response": ai_response
        })
    except Exception as e:
        return Response({
            "error": str(e)
        }, status=500)


@api_view(['POST'])
def open_command(request):
    try:
        command = request.data.get("command", "").lower()
        if not command:
            return Response({
                "error": "Command is required"
            }, status=400)
        # OPEN CHROME
        if "open chrome" in command:
            os.system("start chrome")
            return Response({
                "status": "success",
                "message": "Opening Chrome"
            })
        # OPEN NOTEPAD
        elif "open notepad" in command:
            os.system("notepad")
            return Response({
                "status": "success",
                "message": "Opening Notepad"
            })
        # OPEN CALCULATOR
        elif "open calculator" in command:
            os.system("calc")
            return Response({
                "status": "success",
                "message": "Opening Calculator"
            })
        # OPEN VS CODE
        elif "open vscode" in command or "open vs code" in command:
            os.system("code")
            return Response({
                "status": "success",
                "message": "Opening VS Code"
            })
        else:
            return Response({
                "status": "failed",
                "message": "Unknown command"
            }, status=400)
    except Exception as e:
        return Response({
            "error": str(e)
        }, status=500)




# ==========================================
# AUTOMATION PROMPT
# ==========================================

automation_prompt = """
You are an AI intent detection engine.

Your ONLY job:
Convert user commands into ONE automation action.

IMPORTANT:
- Return ONLY the action text.
- No explanations.
- No extra sentences.
- No markdown.
- No quotes.

==========================================
AVAILABLE ACTIONS
==========================================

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
DYNAMIC ACTIONS
==========================================

# Search Clarification
ONLY if the user explicitly asks to SEARCH for something but DOES NOT specify YouTube or Google, ask them to clarify. DO NOT ask for a platform for generic commands like clicking, scrolling, or opening apps.

Return:
ask_user:<question>

Example:
ask_user:Which platform should I search on? YouTube or Google?

# Open Website
If user wants to open a specific website:

Return:
open_website:<full_url>

IMPORTANT: The URL MUST be a completely valid URL including https://www. and the domain extension (e.g., .com). Do not just return the name.

Example:
open_website:https://www.github.com

# Open Website in New Tab
If user wants to open a specific website in a new tab:

Return:
open_in_new_tab:<full_url>

IMPORTANT: The URL MUST be a completely valid URL including https://www. and the domain extension (e.g., .com). Do not just return the name.

Example:
open_in_new_tab:https://www.github.com

# YouTube Search / Play Music
If user wants to search YouTube OR asks to play a specific song/music/artist (e.g., "play One Direction"):

Return:
youtube_search:<query>

Example:
youtube_search:mr beast
youtube_search:One Direction song

# Play First Video
If user asks to play or click the first video (e.g., "play the first one", "click first"):

Return:
play_first_youtube_video

# Click Element by Text (Generic DOM Access)
If user asks to click on something specific on the screen (e.g., "click on login", "click on night changes"):

Return:
click_element:<text>

# Scroll Page
If user asks to scroll the page (e.g., "scroll down", "scroll up", "scroll to top", "scroll to bottom", or "more", "keep going"):

Return:
scroll:<down/up/top/bottom>

# Google Search
If user wants Google search:

Return:
google_search:<query>

Example:
google_search:python tutorials

# Dynamic Tab Switching
If user wants to switch to any browser tab:

Return:
switch_tab:<tab_name>

Examples:
switch_tab:youtube
switch_tab:gmail
switch_tab:github
switch_tab:chatgpt

==========================================
RULES
==========================================

- Output ONLY valid actions.
- Never explain.
- Never respond conversationally.
- Only automation actions are allowed.
- call as sir
"""


# ==========================================
# AUTOMATION API
# ==========================================

@api_view(['POST'])
def execute_automation(request):

    try:

        command = request.data.get("command")
        history = request.data.get("history", [])

        # VALIDATION
        if not command:

            return Response({

                "error": "Command is required"

            }, status=400)


        # ==========================================
        # CONSTRUCT MESSAGES
        # ==========================================
        
        messages = [
            {
                "role": "system",
                "content": automation_prompt
            }
        ]
        
        if isinstance(history, list):
            for msg in history:
                if isinstance(msg, dict) and "role" in msg and "content" in msg:
                    messages.append(msg)
                    
        messages.append({
            "role": "user",
            "content": command
        })


        # ==========================================
        # GROQ INTENT DETECTION
        # ==========================================

        completion = client.chat.completions.create(

            model="llama-3.1-8b-instant",

            messages=messages,

            temperature=0,

            max_tokens=50
        )


        # AI ACTION
        ai_action_text = completion.choices[0].message.content.strip()


        # ==========================================
        # AUTOMATION EXECUTION
        # ==========================================

        print(f"AI ACTIONS: {ai_action_text}")

        results = []
        for action in ai_action_text.split('\n'):
            action = action.strip()
            if action:
                results.append(str(execute_command(action)))
                
        result = "\n".join(results)


        # ==========================================
        # RESPONSE
        # ==========================================

        return Response({

            "status": "success",

            "user_command": command,

            "ai_action": ai_action_text,

            "response": result

        })


    except Exception as e:

        return Response({

            "status": "failed",

            "error": str(e)

        }, status=500)
