import json
import requests

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt


@csrf_exempt
def ask_ollama(request):

    try:

        if request.method != "POST":
            return JsonResponse(
                {"error": "Only POST method allowed"},
                status=405
            )

        data = json.loads(request.body)

        question = data.get("question")

        if not question:
            return JsonResponse(
                {"error": "Question required"},
                status=400
            )

        # Friday AI System Prompt
        system_prompt = """
You are Friday, a smart futuristic voice-controlled browser assistant.

Rules:
- Be concise and natural.
- Keep responses short unless detailed explanation is requested.
- Respond like a premium AI assistant similar to Jarvis.
- Never say you are just an AI language model.
- Focus on helping efficiently.
"""

        full_prompt = f"""
{system_prompt}

User: {question}

Assistant:
"""

        ollama_response = requests.post(
            "http://localhost:11434/api/generate",

            json={

                "model": "gemma:2b",

                "prompt": full_prompt,

                "stream": False,

                "keep_alive": "15m",

                "options": {

                    "temperature": 0.4,

                    "num_predict": 40,

                    "top_k": 20,

                    "top_p": 0.8,

                    "num_thread": 8
                }
            },

            timeout=120
        )

        if ollama_response.status_code != 200:

            return JsonResponse({

                "error": "Failed to get response from Ollama",

                "details": ollama_response.text

            }, status=500)

        response_data = ollama_response.json()

        ai_response = response_data.get("response", "").strip()

        return JsonResponse({

            "status": "success",

            "question": question,

            "response": ai_response

        }, status=200)

    except json.JSONDecodeError:

        return JsonResponse({

            "error": "Invalid JSON body"

        }, status=400)

    except requests.exceptions.ConnectionError:

        return JsonResponse({

            "error": "Could not connect to Ollama. Make sure Ollama is running."

        }, status=500)

    except requests.exceptions.Timeout:

        return JsonResponse({

            "error": "Ollama response timeout"

        }, status=500)

    except Exception as e:

        return JsonResponse({

            "error": str(e)

        }, status=500)