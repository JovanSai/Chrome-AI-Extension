from django.urls import path
from .views import ask_ollama

urlpatterns = [
    path("ask-ollama", ask_ollama),
]