from .views import open_command
from django.urls import path
from .views import ask_ai, execute_automation

urlpatterns = [
    path("ask-ai/", ask_ai),
    path("open_apps/",open_command),
    path("execute-automation/", execute_automation)
]